import type { EducationLesson, LessonSection, LessonSource } from '../../types/lessons';
import type { QuizQuestion } from '../../types/quiz';
import { reviewDraft } from '../lessons/sources';
import chapters from './chapters.json';

/**
 * "Why Islam?": six chapters that answer children's questions from the Qur'an.
 * Every Arabic line is an exact excerpt of Tanzil Uthmani 1.1 (a test compares each one with the
 * publisher file). The English under each ayah is a simple meaning in our own words, not a
 * translation, and the explanations are original teaching text: the whole set ships unapproved
 * and children see it only after a parent (ideally with an imam or teacher) reviews and opens it.
 */
interface Card { kind: 'ayah' | 'explain' | 'activity'; title?: string; body?: string; key?: string; arabic?: string; meaning?: string; reference?: string; minAge?: number }
interface Chapter { id: string; emoji: string; title: string; question: string; cards: Card[]; quiz: { prompt: string; correct: string; wrong: string[]; reference: string }[] }

export const WHY_SOURCE: LessonSource = Object.freeze({
  sourceName: 'Tanzil Project', sourceReference: "Qur'an (Tanzil Uthmani 1.1)", sourceUrl: 'https://tanzil.net/',
  translationName: 'Simple meaning in our own words (not a published translation)', translator: null,
  contentVersion: 'why-islam-1+tanzil-uthmani-1.1', verifiedAt: '2026-12-18',
  license: 'Arabic: Tanzil Uthmani 1.1, CC BY 3.0, text unchanged. English meanings and explanations: original teaching text for review.',
  licenseUrl: 'https://tanzil.net/docs/Text_License',
});

function section(card: Card): LessonSection {
  const base = card.minAge ? { minAge: card.minAge } : {};
  if (card.kind === 'ayah') return { ...base, kind: 'source_fact', title: card.title ?? card.reference!, body: card.meaning!, arabic: card.arabic, quranKey: card.key, sourceReference: card.reference };
  return { ...base, kind: card.kind === 'activity' ? 'activity' : 'explanation', title: card.title!, body: card.body! };
}
function quiz(chapter: Chapter): QuizQuestion[] {
  return chapter.quiz.map((item, index) => {
    const labels = [...item.wrong]; const at = index % (labels.length + 1); labels.splice(at, 0, item.correct);
    return { id: `${chapter.id}-${index + 1}`, type: 'multiple-choice', prompt: item.prompt, options: labels.map((label, i) => ({ id: String(i), label })),
      correctOptionId: String(at), explanation: item.correct, sourceReference: item.reference };
  });
}

const CHAPTERS = chapters as Chapter[];
export const WHY_EMOJI: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(CHAPTERS.map(c => [c.id, c.emoji])));
export const whyLessons: EducationLesson[] = CHAPTERS.map(chapter => ({
  id: chapter.id, category: 'why', title: chapter.title, subtitle: chapter.question, topic: 'Why Islam?', source: WHY_SOURCE,
  review: reviewDraft(), stepByStep: true, sections: chapter.cards.map(section), discussion: chapter.question, quiz: quiz(chapter),
}));
export const WHY_IDS: readonly string[] = Object.freeze(whyLessons.map(lesson => lesson.id));

/** Sections suited to the child's age. With no age saved, everything shows so a parent can choose. */
export function sectionsForAge(lesson: EducationLesson, childAge?: number | null): LessonSection[] {
  return lesson.sections.filter(item => childAge == null || !item.minAge || childAge >= item.minAge);
}
