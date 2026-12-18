import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { schema } from '../src/database/migrations/001';
import { whyLessons, WHY_IDS, sectionsForAge } from '../src/content/why/whyIslam';
import { allLessons } from '../src/content/lessons/catalog';
import { canParentPublishLesson, isPublishedForFamily, visibleLessons } from '../src/content/lessons/approval';
import { LessonReviewRepository } from '../src/content/lessons/reviewRepository';
import { loadStoredLessons, seedReviewLessons } from '../src/content/lessons/storage';
import { WhyQuestions } from '../src/services/why/WhyQuestions';
import { guideLessonIds } from '../src/features/salah/guideIds';
import type { Database } from '../src/services/database/types';

const tanzil = new Map<string, string>(readFileSync(new URL('./fixtures/tanzil/quran-uthmani-1.1.txt', import.meta.url), 'utf8').split('\n')
  .filter(line => /^\d+\|\d+\|/.test(line)).map(line => { const [s, a, text] = line.split('|'); return [`${s}:${a}`, text.trim()] as const; }));

function memoryDb(): { db: Database; close: () => void } {
  const sqlite = new DatabaseSync(':memory:');
  const db: Database = {
    execAsync: async sql => { sqlite.exec(sql); },
    runAsync: async (sql, ...params) => { const r = sqlite.prepare(sql).run(...(params as never[])); return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) }; },
    getFirstAsync: async <T>(sql: string, ...params: unknown[]) => (sqlite.prepare(sql).get(...(params as never[])) ?? null) as T | null,
    getAllAsync: async <T>(sql: string, ...params: unknown[]) => sqlite.prepare(sql).all(...(params as never[])) as T[],
    withTransactionAsync: async work => { sqlite.exec('BEGIN'); try { await work(db); sqlite.exec('COMMIT'); } catch (error) { sqlite.exec('ROLLBACK'); throw error; } },
  };
  return { db, close: () => sqlite.close() };
}

test('Why Islam? has six chapters, each with ayah cards, explanations and a quiz', () => {
  assert.deepEqual(WHY_IDS, ['why-maker', 'why-prophets', 'why-books', 'why-quran', 'why-family', 'why-friends']);
  for (const lesson of whyLessons) {
    assert.equal(lesson.category, 'why');
    assert.ok(lesson.sections.some(section => section.kind === 'source_fact'), `${lesson.id} quotes the Qur’an`);
    assert.ok(lesson.quiz.length >= 3);
    for (const question of lesson.quiz) {
      assert.equal(question.type, 'multiple-choice');
      if (question.type !== 'multiple-choice') continue;
      assert.ok(question.options.some(option => option.id === question.correctOptionId));
      assert.match(question.sourceReference ?? '', /\S/);
    }
    assert.ok(allLessons.some(item => item.id === lesson.id));
  }
});

test('every ayah is an exact excerpt of the Tanzil text, with a matching reference and audio key', () => {
  let count = 0;
  for (const section of whyLessons.flatMap(lesson => lesson.sections).filter(item => item.kind === 'source_fact')) {
    count++;
    const key = section.quranKey!;
    assert.match(key, /^\d+:\d+$/);
    const full = tanzil.get(key);
    assert.ok(full, `${key} exists`);
    assert.ok(section.arabic && full!.includes(section.arabic), `${key} Arabic is copied exactly`);
    assert.ok(section.arabic!.split(' ').length >= 2);
    assert.match(section.sourceReference ?? '', new RegExp(`^Qur'an ${key}( \\(part of the ayah\\))?$`));
    const whole = key.endsWith(':1') && key !== '1:1' ? full!.split(' ').slice(4).join(' ') : full!;
    assert.equal(section.sourceReference!.includes('part of'), section.arabic !== whole, `${key} marks partial ayahs`);
  }
  assert.ok(count >= 20);
});

test('deeper cards are shown only to older children; with no age saved everything shows', () => {
  const quran = whyLessons.find(lesson => lesson.id === 'why-quran')!;
  assert.ok(quran.sections.some(section => section.minAge === 10));
  assert.equal(sectionsForAge(quran, null).length, quran.sections.length);
  assert.ok(sectionsForAge(quran, 6).length < sectionsForAge(quran, 12).length);
  assert.ok(sectionsForAge(quran, 6).every(section => !section.minAge || section.minAge <= 6));
  for (const lesson of whyLessons) assert.ok(sectionsForAge(lesson, 5).length >= 3, `${lesson.id} has cards for young children`);
});

test('the chapters stay hidden until a parent opens them all at once with PIN, name and confirmation', async () => {
  const { db, close } = memoryDb();
  try {
    await db.execAsync(schema);
    await seedReviewLessons(db);
    assert.equal(visibleLessons(await loadStoredLessons(db), false).filter(lesson => lesson.category === 'why').length, 0);
    for (const id of WHY_IDS) assert.ok(canParentPublishLesson((await loadStoredLessons(db)).find(lesson => lesson.id === id)!), `${id} is parent-reviewable`);
    let unlocked = false;
    const repo = new LessonReviewRepository(db, () => unlocked);
    await assert.rejects(repo.openForFamily('why-maker', { reviewer: 'Imam', ageRange: { min: 5, max: 15 }, confirmed: true }), /PIN/);
    unlocked = true;
    assert.deepEqual(guideLessonIds('why'), WHY_IDS);
    for (const id of guideLessonIds('why')) await repo.openForFamily(id, { reviewer: 'Imam', ageRange: { min: 7, max: 15 }, confirmed: true });
    const stored = (await loadStoredLessons(db)).filter(lesson => WHY_IDS.includes(lesson.id));
    assert.equal(stored.length, 6);
    for (const lesson of stored) {
      assert.equal(isPublishedForFamily(lesson), true);
      const original = whyLessons.find(item => item.id === lesson.id)!;
      assert.deepEqual(lesson.sections.map(s => [s.arabic, s.quranKey, s.minAge]), original.sections.map(s => [s.arabic, s.quranKey, s.minAge]), 'Arabic, audio keys and ages survive approval');
    }
  } finally { close(); }
});

test('a child can save a question; only a parent can mark it answered or delete it', async () => {
  const { db, close } = memoryDb();
  try {
    await db.execAsync(schema);
    let unlocked = false;
    const store = new WhyQuestions(db, () => unlocked);
    await assert.rejects(store.ask(1, 'why-books', '   '), /question/);
    const asked = await store.ask(1, 'why-books', '  Why   do Christians call   ‘Isa the son of God? ' + 'x'.repeat(400));
    assert.ok(asked.text.startsWith('Why do Christians call ‘Isa the son of God?'));
    assert.equal(asked.text.length, 300);
    await assert.rejects(store.markAnswered(asked.id), /PIN/);
    await assert.rejects(store.remove(asked.id), /PIN/);
    unlocked = true;
    await store.markAnswered(asked.id);
    assert.ok((await store.list())[0].answeredAt);
    await store.remove(asked.id);
    assert.deepEqual(await store.list(), []);
  } finally { close(); }
});

test('Why Islam? says only respectful things about other faiths', () => {
  const text = whyLessons.flatMap(lesson => [lesson.title, lesson.subtitle, ...lesson.sections.map(section => `${section.title} ${section.body}`), ...lesson.quiz.flatMap(q => [q.prompt, ...(q.type === 'multiple-choice' ? q.options.map(o => o.label) : [])])]).join(' ');
  assert.doesNotMatch(text, /\b(stupid|evil|liars?|hate|enem(y|ies)|kafir|infidels?)\b/i);
});

test('a passed chapter quiz earns quiz points under the chapter’s name', async () => {
  const { awardForProgress } = await import('../src/services/rewards/progressAwards');
  const calls: { title: string; kind: string }[] = [];
  const repository = { submit: async (input: { title: string; kind: string }) => { calls.push(input); return undefined; } };
  await awardForProgress({} as Database, 1, 'why:why-books', 100, repository as never);
  assert.equal(calls[0].kind, 'quiz');
  assert.match(calls[0].title, /^Why Islam\? · /);
});
