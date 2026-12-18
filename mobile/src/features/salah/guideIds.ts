import { WHY_IDS } from '../../content/why/whyIslam';

export type GuideId = 'guide-salah' | 'guide-wudu' | 'why';
/** The reviewed lessons a locked tile opens: one guide, or every chapter of Why Islam?. */
export const guideLessonIds = (id: GuideId): readonly string[] => id === 'why' ? WHY_IDS : [id];
