import type { Database } from '../database/types';

/** A question a child asked in "Why Islam?". It stays on this phone for a parent to answer in person: no AI, no upload. */
export interface WhyQuestion { id: string; childId: number | null; chapterId: string; text: string; askedAt: string; answeredAt?: string }
const KEY = 'why-questions';
export const MAX_QUESTION_LENGTH = 300;
const MAX_KEPT = 200;

export class WhyQuestions {
  constructor(private readonly db: Database, private readonly parentAllowed: () => boolean) {}
  async list(): Promise<WhyQuestion[]> {
    const row = await this.db.getFirstAsync<{ value_json: string }>('SELECT value_json FROM app_settings WHERE key=?', KEY);
    try { const value = row ? JSON.parse(row.value_json) as unknown : []; return Array.isArray(value) ? value as WhyQuestion[] : []; } catch { return []; }
  }
  private save(items: WhyQuestion[]) { return this.db.runAsync('INSERT OR REPLACE INTO app_settings VALUES (?,?)', KEY, JSON.stringify(items.slice(-MAX_KEPT))); }
  /** Anyone may ask; the text is trimmed and limited. */
  async ask(childId: number | null, chapterId: string, text: string, now = new Date()): Promise<WhyQuestion> {
    const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_LENGTH);
    if (!clean) throw new Error('Type your question first.');
    const item: WhyQuestion = { id: `${now.getTime()}-${Math.random().toString(36).slice(2, 8)}`, childId, chapterId, text: clean, askedAt: now.toISOString() };
    await this.save([...(await this.list()), item]);
    return item;
  }
  /** Parent only. */
  async markAnswered(id: string, now = new Date()) {
    if (!this.parentAllowed()) throw new Error('Parent PIN required.');
    await this.save((await this.list()).map(item => item.id === id ? { ...item, answeredAt: now.toISOString() } : item));
  }
  /** Parent only. */
  async remove(id: string) {
    if (!this.parentAllowed()) throw new Error('Parent PIN required.');
    await this.save((await this.list()).filter(item => item.id !== id));
  }
}
