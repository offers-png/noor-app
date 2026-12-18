import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, colors } from '../../components/Common/ui';
import { getDb } from '../../services/database/database';
import { WhyQuestions, type WhyQuestion } from '../../services/why/WhyQuestions';
import { whyLessons } from '../../content/why/whyIslam';
import { useAppStore } from '../../state/appStore';

const repository = async () => new WhyQuestions(await getDb(), () => useAppStore.getState().parentUnlocked);
const chapterTitle = (id: string) => whyLessons.find(lesson => lesson.id === id)?.title ?? id;

/** Parent-only list of the questions children saved in "Why Islam?". Nothing leaves the phone. */
export function WhyQuestionsCard() {
  const { children } = useAppStore();
  const [items, setItems] = useState<WhyQuestion[]>([]);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => setItems((await (await repository()).list()).reverse()), []);
  useFocusEffect(useCallback(() => { void load().catch(() => setMessage('Questions could not be loaded.')); }, [load]));
  const run = async (work: (store: WhyQuestions) => Promise<void>) => {
    setMessage('');
    try { await work(await repository()); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : 'Please try again.'); }
  };
  const open = items.filter(item => !item.answeredAt);
  return <Card>
    <Text style={styles.heading}>Questions from “Why Islam?”</Text>
    <Text style={styles.body}>{open.length ? `${open.length} question${open.length === 1 ? '' : 's'} waiting for you. Talk about them with your child, or ask a teacher or imam.` : 'No new questions.'}</Text>
    {items.slice(0, 30).map(item => {
      const child = children.find(entry => entry.id === item.childId);
      return <View key={item.id} style={styles.item}>
        <Text style={styles.body}>{child ? `${child.avatar} ${child.nickname}` : 'A child'} · {chapterTitle(item.chapterId)}{item.answeredAt ? ' · ✓ talked about' : ''}</Text>
        <Text style={styles.question}>“{item.text}”</Text>
        <View style={styles.row}>
          {!item.answeredAt && <Button label="We talked about it" secondary onPress={() => void run(store => store.markAnswered(item.id))} />}
          <Button label="Delete" secondary onPress={() => void run(store => store.remove(item.id))} />
        </View>
      </View>;
    })}
    {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
  </Card>;
}
const styles = StyleSheet.create({
  heading: { fontSize: 20, color: colors.ink },
  body: { fontSize: 15, lineHeight: 22, color: colors.muted },
  question: { fontSize: 17, lineHeight: 25, color: colors.ink },
  item: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
