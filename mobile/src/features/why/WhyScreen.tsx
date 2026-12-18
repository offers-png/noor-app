import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Body, Button, Card, Field, Screen, colors } from '../../components/Common/ui';
import { QuizEngine } from '../../components/Quiz/QuizEngine';
import { AudioControls } from '../../services/audio/AudioControls';
import { NarrationButton } from '../../services/audio/NarrationButton';
import { arabicDisplayProps } from '../../services/quran/presentation';
import { publisherAudioUrl } from '../../services/quran/QuranPublisherAudio';
import { getDb } from '../../services/database/database';
import { MAX_QUESTION_LENGTH, WhyQuestions } from '../../services/why/WhyQuestions';
import { WHY_EMOJI, sectionsForAge } from '../../content/why/whyIslam';
import { useAppStore } from '../../state/appStore';
import type { EducationLesson, LessonSection } from '../../types/lessons';
import { useWhy } from './useWhy';

type Step = { name: 'home' } | { name: 'chapter'; lesson: EducationLesson; step: number } | { name: 'quiz'; lesson: EducationLesson } | { name: 'ask'; lesson: EducationLesson };
const TITLE = 'Why Islam?';

function ayahAudio(key?: string) {
  const [surah, ayah] = (key ?? '').split(':').map(Number);
  const uri = surah && ayah ? publisherAudioUrl(surah, ayah) : null;
  return uri ? [{ id: key!, title: `Ayah ${key}`, uri, sourceLabel: 'Mishary Alafasy · Islamic Network' }] : [];
}

function SectionCard({ section, fontSize, audio, network }: { section: LessonSection; fontSize: number; audio: boolean; network: boolean }) {
  if (section.kind === 'source_fact') {
    const tracks = ayahAudio(section.quranKey);
    return <Card>
      <Text style={styles.label}>Allah says in the Qur’an</Text>
      {!!section.arabic && <Text selectable accessibilityLanguage="ar" style={[styles.arabic, arabicDisplayProps(fontSize)]}>{section.arabic}</Text>}
      <Text style={styles.label}>Simple meaning in our own words (not a translation)</Text>
      <Text style={styles.body}>{section.body}</Text>
      {audio && tracks.length > 0 && (network
        ? <AudioControls key={section.quranKey} tracks={tracks} networkAllowed={network} />
        : <Text style={styles.caption}>To hear this ayah recited, a parent can turn on network access in Parent Mode.</Text>)}
      {audio && <NarrationButton text={section.body} label="▶ Hear the meaning" />}
      <Text style={styles.caption}>{section.sourceReference} · Arabic: Tanzil Project</Text>
    </Card>;
  }
  return <Card>
    <Text style={styles.label}>{section.kind === 'activity' ? 'Try this' : 'Let’s learn'}</Text>
    <Text style={styles.heading}>{section.title}</Text>
    <Text style={styles.body}>{section.body}</Text>
    {audio && <NarrationButton text={`${section.title}. ${section.body}`} label="▶ Hear this" />}
  </Card>;
}

export default function WhyScreen() {
  const router = useRouter();
  const { settings, children, selectedChildId, saveProgress, progress } = useAppStore();
  const child = children.find(item => item.id === selectedChildId);
  const state = useWhy(settings.developmentContent, child?.age);
  const [view, setView] = useState<Step>({ name: 'home' });
  const [question, setQuestion] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const audio = settings.audioEnabled;
  const home = () => { setMessage(''); setView({ name: 'home' }); };

  if (state.status === 'loading') return <Screen title={TITLE}><Body>Opening…</Body></Screen>;
  if (state.status === 'error') return <Screen title={TITLE}><Body>This could not open. Please try again.</Body></Screen>;
  if (state.status === 'hidden') return <Screen title={TITLE}><Card><Text style={styles.heading}>Coming soon</Text><Text style={styles.body}>A parent opens these chapters after checking them. Ask your parent to tap the button below.</Text><Button label="Parent: open Why Islam?" onPress={() => router.push({ pathname: '/guide-approve', params: { id: 'why' } })} /></Card></Screen>;

  if (view.name === 'chapter') {
    const sections = sectionsForAge(view.lesson, child?.age);
    const section = sections[view.step];
    const last = view.step === sections.length - 1;
    return <Screen title={`${WHY_EMOJI[view.lesson.id] ?? ''} ${view.lesson.title}`} back={home}>
      <Text style={styles.caption}>Card {view.step + 1} of {sections.length}</Text>
      {section && <SectionCard section={section} fontSize={settings.fontSize} audio={audio} network={settings.networkEnabled} />}
      <View style={styles.row}>
        <Button label="Previous" secondary disabled={view.step === 0} onPress={() => setView({ ...view, step: view.step - 1 })} />
        {last ? <Button label="Quiz time ⭐" onPress={() => setView({ name: 'quiz', lesson: view.lesson })} /> : <Button label="Next" onPress={() => setView({ ...view, step: view.step + 1 })} />}
      </View>
      <Button label="🙋 I have a question" secondary onPress={() => { setQuestion(''); setMessage(''); setView({ name: 'ask', lesson: view.lesson }); }} />
    </Screen>;
  }
  if (view.name === 'quiz') {
    return <Screen title={`Quiz: ${view.lesson.title}`} back={home}>
      <QuizEngine questions={view.lesson.quiz} title={view.lesson.title} networkAllowed={settings.networkEnabled} audioEnabled={audio}
        onComplete={async score => { if (selectedChildId) await saveProgress(`why:${view.lesson.id}`, score).catch(() => undefined); }} />
      <Button label="Back to chapters" secondary onPress={home} />
    </Screen>;
  }
  if (view.name === 'ask') {
    const send = async () => {
      setBusy(true); setMessage('');
      try {
        await new WhyQuestions(await getDb(), () => useAppStore.getState().parentUnlocked).ask(selectedChildId ?? null, view.lesson.id, question);
        setQuestion(''); setMessage('Saved! Your parent will see your question and talk about it with you.');
      } catch (error) { setMessage(error instanceof Error ? error.message : 'Your question could not be saved. Please try again.'); }
      finally { setBusy(false); }
    };
    return <Screen title="🙋 I have a question" back={() => setView({ name: 'chapter', lesson: view.lesson, step: 0 })}>
      <Body>Asking questions is good! Write your question and it will be kept on this phone. Your parent will see it and talk about it with you.</Body>
      <Card>
        <Field label="My question" value={question} onChangeText={setQuestion} maxLength={MAX_QUESTION_LENGTH} multiline editable={!busy} />
        <Button label="Save my question" disabled={busy || !question.trim()} onPress={() => void send()} />
        {!!message && <Text accessibilityRole="alert" style={styles.body}>{message}</Text>}
      </Card>
    </Screen>;
  }
  const done = new Set(progress.map(item => item.lesson_id));
  return <Screen title={TITLE}>
    {state.preview && <Card><Text style={styles.review}>Preview</Text><Text style={styles.body}>These chapters are shown as a preview.</Text></Card>}
    <Body>Big questions, answered from the Qur’an. Pick a question to explore.</Body>
    {state.chapters.map(lesson => <Card key={lesson.id}>
      <Text style={styles.heading}>{WHY_EMOJI[lesson.id]} {lesson.title}{done.has(`why:${lesson.id}`) ? ' ✓' : ''}</Text>
      <Text style={styles.body}>{lesson.subtitle}</Text>
      <Button label="Start" onPress={() => setView({ name: 'chapter', lesson, step: 0 })} />
    </Card>)}
  </Screen>;
}
const styles = StyleSheet.create({
  heading: { fontSize: 20, fontWeight: '700', color: colors.ink },
  body: { fontSize: 17, lineHeight: 26, color: colors.ink },
  label: { fontSize: 14, fontWeight: '600', color: colors.muted },
  caption: { fontSize: 14, lineHeight: 20, color: colors.muted },
  review: { fontSize: 16, fontWeight: '700', color: '#71491b' },
  arabic: { color: colors.ink },
  row: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
});
