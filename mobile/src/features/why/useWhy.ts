import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getDb } from '../../services/database/database';
import { loadStoredLessons } from '../../content/lessons/storage';
import { isPublishedForFamily, lessonFitsAge } from '../../content/lessons/approval';
import { WHY_IDS } from '../../content/why/whyIslam';
import type { EducationLesson } from '../../types/lessons';

export type WhyState = { status: 'loading' } | { status: 'hidden' } | { status: 'error' }
  | { status: 'ready'; preview: boolean; chapters: EducationLesson[] };

/** Chapters a parent has published (for this child's age), or all of them as a labelled preview when review content is on. */
export function useWhy(developmentContent: boolean, childAge?: number | null): WhyState {
  const [state, setState] = useState<WhyState>({ status: 'loading' });
  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      const stored = (await loadStoredLessons(await getDb())).filter(item => WHY_IDS.includes(item.id));
      const ordered = WHY_IDS.map(id => stored.find(item => item.id === id)).filter((item): item is EducationLesson => !!item);
      const published = ordered.filter(item => isPublishedForFamily(item) && lessonFitsAge(item, childAge));
      if (!active) return;
      if (published.length) setState({ status: 'ready', preview: false, chapters: published });
      else if (developmentContent && ordered.length) setState({ status: 'ready', preview: true, chapters: ordered });
      else setState({ status: 'hidden' });
    })().catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [developmentContent, childAge]));
  return state;
}
