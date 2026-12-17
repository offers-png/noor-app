import type { Database } from '../database/types';
import type { HadithRecord } from '../../types/lessons';
import type { QuizQuestion } from '../../types/quiz';

/**
 * Parent-added Hadith and Dua readings. The text is always the unchanged Sunnah.com source record
 * fetched through the content server; a parent reads it, picks a category and confirms before it
 * appears for children. Nothing here is written by the app.
 */
export const HADITH_CATEGORIES = ['Parents', 'Respect for mothers', 'Kindness', 'Honesty', 'Prayer', 'Cleanliness', 'Generosity', 'Patience', 'Good manners', '40 Hadith an-Nawawi'] as const;
export const DUA_CATEGORIES = ['Eating', 'Sleeping and waking', 'Bathroom', 'Home', 'Wudu', 'Travel', 'Forgiveness', 'Parents', 'Protection', 'Knowledge', 'Morning and evening', 'Other daily duas'] as const;
export type ImportKind = 'hadith' | 'dua';

/** Collections the parent can look up. Availability depends on the server's Sunnah.com access. */
export const COLLECTIONS: readonly { id: string; title: string }[] = Object.freeze([
  { id: 'bukhari', title: 'Sahih al-Bukhari' }, { id: 'muslim', title: 'Sahih Muslim' }, { id: 'riyadussalihin', title: 'Riyad as-Salihin' },
  { id: 'abudawud', title: 'Sunan Abi Dawud' }, { id: 'tirmidhi', title: 'Jami` at-Tirmidhi' }, { id: 'nasai', title: 'Sunan an-Nasa\'i' },
  { id: 'ibnmajah', title: 'Sunan Ibn Majah' }, { id: 'adab', title: 'Al-Adab Al-Mufrad' }, { id: 'nawawi40', title: '40 Hadith Nawawi' },
]);
/**
 * Starting points for a parent's search. These are lookup references only: the app shows the source
 * text Sunnah.com returns and the parent confirms it matches the topic before adding it.
 */
export const SUGGESTED_HADITH: readonly { category: typeof HADITH_CATEGORIES[number]; collection: string; number: string }[] = Object.freeze([
  { category: 'Respect for mothers', collection: 'bukhari', number: '5971' },
  { category: 'Honesty', collection: 'bukhari', number: '6094' },
  { category: 'Prayer', collection: 'bukhari', number: '528' },
  { category: 'Cleanliness', collection: 'muslim', number: '223' },
  { category: 'Generosity', collection: 'muslim', number: '2588' },
  { category: 'Patience', collection: 'bukhari', number: '6114' },
  { category: 'Good manners', collection: 'bukhari', number: '6035' },
  { category: 'Kindness', collection: 'bukhari', number: '6013' },
]);

/**
 * Small, complete sets a parent can add in one step. The numbers are Sunnah.com's own numbering
 * (40 Hadith an-Nawawi has 42 entries there, as in the book). Every record is still fetched from the
 * source and shown to the parent before anything is added.
 */
export const HADITH_SETS: readonly { collection: string; title: string; category: typeof HADITH_CATEGORIES[number]; count: number }[] = Object.freeze([
  { collection: 'nawawi40', title: '40 Hadith an-Nawawi', category: '40 Hadith an-Nawawi', count: 42 },
]);
export function setReferences(collection: string): string[] {
  const set = HADITH_SETS.find(item => item.collection === collection);
  return set ? Array.from({ length: set.count }, (_, index) => String(index + 1)) : [];
}
/**
 * Fetches a set one record at a time with a pause between requests. When the source is busy
 * (rate limit, server error, dropped connection) it waits longer and tries the same number again.
 * A missing hadith or bad data stops at once.
 */
export async function fetchSet(getHadith: (reference: string) => Promise<HadithRecord>, references: string[], options: { wait?: (ms: number) => Promise<void>; spacingMs?: number; retryDelaysMs?: number[]; onProgress?: (done: number, total: number) => void; keepGoing?: () => boolean } = {}): Promise<HadithRecord[]> {
  const wait = options.wait ?? (ms => new Promise<void>(resolve => setTimeout(resolve, ms)));
  const delays = options.retryDelaysMs ?? [3000, 6000, 12000, 20000];
  const records: HadithRecord[] = [];
  for (const reference of references) {
    if (options.keepGoing && !options.keepGoing()) throw new Error('Your parent session ended. Enter your PIN again.');
    options.onProgress?.(records.length, references.length);
    for (let attempt = 0; ; attempt++) {
      try { records.push(await getHadith(reference)); break; }
      catch (error) {
        const status = (error as { status?: number }).status; const code = (error as { code?: string }).code;
        const busy = status === 429 || (status !== undefined && status >= 500) || code === 'network';
        if (!busy || attempt >= delays.length) throw error;
        await wait(delays[attempt]);
      }
    }
    if (records.length < references.length) await wait(options.spacingMs ?? 1000);
  }
  options.onProgress?.(records.length, references.length);
  return records;
}

/** Readings in source order: by collection, then by the source's hadith number. */
export function sourceOrder(items: ImportedReading[]): ImportedReading[] {
  const key = (value: string) => { const match = /^(\d+)([a-z]?)$/.exec(value); return match ? [Number(match[1]), match[2]] as const : [Number.MAX_SAFE_INTEGER, value] as const; };
  return [...items].sort((a, b) => {
    if (a.record.collection !== b.record.collection) return a.record.collection.localeCompare(b.record.collection);
    const [an, as] = key(a.record.hadithNumber); const [bn, bs] = key(b.record.hadithNumber);
    return an - bn || as.localeCompare(bs);
  });
}

export interface ImportedReading { id: string; kind: ImportKind; category: string; record: HadithRecord; addedAt: string; attestation: { parentReadSource: true; recordedAt: string } }
function guard(parentAllowed: () => boolean) { if (!parentAllowed()) throw new Error('Enter your parent PIN to continue.'); }
export function collectionTitle(id: string): string { return COLLECTIONS.find(item => item.id === id)?.title ?? id; }

export class ImportedLibrary {
  constructor(private readonly db: Database, private readonly now: () => Date = () => new Date()) {}
  async add(record: HadithRecord, kind: ImportKind, category: string, confirmation: { parentReadSource: boolean }, parentAllowed: () => boolean): Promise<ImportedReading> {
    guard(parentAllowed);
    const categories: readonly string[] = kind === 'hadith' ? HADITH_CATEGORIES : DUA_CATEGORIES;
    if (!categories.includes(category)) throw new Error('Choose a category.');
    if (confirmation.parentReadSource !== true) throw new Error('Confirm that you read the source text and it suits your child.');
    if (record.developmentOnly || record.textScope !== 'complete-source-record' || !record.canonicalText.trim() || !record.translation.trim() || !/^[a-z0-9_-]+:[0-9]+[a-z]?$/.test(record.id)) throw new Error('Only complete records fetched from Sunnah.com can be added.');
    const recordedAt = this.now().toISOString();
    const reading: ImportedReading = { id: `${kind}:${record.id}`, kind, category, record, addedAt: recordedAt, attestation: { parentReadSource: true, recordedAt } };
    await this.db.runAsync('INSERT OR REPLACE INTO imported_sources(id,kind,category,payload_json,added_at) VALUES (?,?,?,?,?)', reading.id, kind, category, JSON.stringify(reading), recordedAt);
    return reading;
  }
  /** Adds a whole reviewed set; nothing is written unless every record passes the same checks as add(). */
  async addAll(records: HadithRecord[], category: string, confirmation: { parentReadSource: boolean }, parentAllowed: () => boolean): Promise<ImportedReading[]> {
    guard(parentAllowed);
    if (!records.length) throw new Error('There is nothing to add.');
    const added: ImportedReading[] = [];
    await this.db.withTransactionAsync(async db => { const library = new ImportedLibrary(db, this.now); for (const record of records) added.push(await library.add(record, 'hadith', category, confirmation, parentAllowed)); });
    return added;
  }
  async list(kind: ImportKind): Promise<ImportedReading[]> {
    const rows = await this.db.getAllAsync<{ payload_json: string }>('SELECT payload_json FROM imported_sources WHERE kind=? ORDER BY category, added_at', kind);
    return sourceOrder(rows.map(row => JSON.parse(row.payload_json) as ImportedReading).filter(item => item.attestation?.parentReadSource === true && item.record?.textScope === 'complete-source-record'));
  }
  async remove(id: string, parentAllowed: () => boolean): Promise<void> {
    guard(parentAllowed);
    await this.db.runAsync('DELETE FROM imported_sources WHERE id=?', id);
  }
}

/** Questions built only from the source record's own metadata, so nothing religious is invented. */
export function sourceQuiz(reading: ImportedReading, others: ImportedReading[]): QuizQuestion[] {
  const title = collectionTitle(reading.record.collection);
  const distractors = [...new Set(COLLECTIONS.map(item => item.title).filter(item => item !== title))].slice(0, 2);
  const questions: QuizQuestion[] = [{ id: `${reading.id}:collection`, type: 'multiple-choice', prompt: `Which collection is this ${reading.kind === 'dua' ? 'dua' : 'hadith'} from?`,
    options: [{ id: '0', label: distractors[0] }, { id: '1', label: title }, { id: '2', label: distractors[1] }], correctOptionId: '1', explanation: `It is from ${title}, number ${reading.record.hadithNumber}.` }];
  const category = others.find(item => item.category !== reading.category)?.category;
  if (category) questions.push({ id: `${reading.id}:category`, type: 'multiple-choice', prompt: 'Which topic is this about?',
    options: [{ id: '0', label: category }, { id: '1', label: reading.category }], correctOptionId: '1', explanation: `Your parent added it under ${reading.category}.` });
  return questions;
}
