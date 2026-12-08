import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

type State = 'passed' | 'failed' | 'not_started' | 'in_progress' | 'partial' | 'not_available';
type TestResult = { id: number; title: string; state: State; grade: number | null; correct_answers: number | null; total: number | null; finished_at: string | null };
export type LearningResult = { passed: boolean; pass_grade: number; courses: { id: number; title: string; passed: boolean; modules: { module: number; state: State; passed_tests: number; total_tests: number; tests: TestResult[] }[] }[] };
const labels: Record<State, string> = { passed: 'Өттү', failed: 'Өткөн жок', not_started: 'Тапшыра элек', in_progress: 'Тапшырууда', partial: 'Толук эмес', not_available: 'Тест түзүлө элек' };

export function ModuleDot({ passed }: { passed?: boolean }) {
  return <View accessibilityLabel={passed === undefined ? 'Жыйынтык жеткиликсиз' : passed ? 'Эки модуль тең өттү' : 'Эки модуль толук өтө элек'} style={{ width: 9, height: 9, borderRadius: 5, flexShrink: 0, backgroundColor: passed === undefined ? colors.muted : passed ? colors.success : colors.danger }} />;
}
export function LearningReport({ result }: { result: LearningResult }) {
  return <View style={{ gap: 14 }}>
    <Text style={s.title}>Курстардын жыйынтыктары</Text>
    <Text style={s.hint}>Жашыл — эки модуль тең өттү. Кызыл — толук өтө элек. Өтүү баасы: {result.pass_grade}/5. Ар бир тесттин акыркы аракети эсептелет.</Text>
    {!result.courses.length && <Text style={s.hint}>Курска катталган эмес. Модулдардын жыйынтыгы жок.</Text>}
    {result.courses.map(course => <View key={course.id} style={s.course}>
      <View style={s.row}><ModuleDot passed={course.passed} /><Text style={s.courseTitle}>{course.title}</Text></View>
      {course.modules.map(module => <View key={module.module} style={s.module}>
        <View style={s.row}><Text style={s.moduleTitle}>{module.module}-модуль</Text><Text style={[s.state, { color: module.state === 'passed' ? colors.success : colors.danger }]}>{labels[module.state]}</Text></View>
        {!!module.total_tests && <Text style={s.hint}>Өткөн тесттер: {module.passed_tests}/{module.total_tests}</Text>}
        {module.tests.map(test => <View key={test.id} style={{ gap: 3, paddingTop: 7 }}><Text style={s.testTitle}>{test.title}</Text><Text style={s.hint}>{labels[test.state]}{test.grade !== null ? ` · Баасы: ${test.grade}/5 · Туура: ${test.correct_answers}/${test.total}` : ''}</Text>{test.finished_at && <Text style={s.date}>{new Date(test.finished_at).toLocaleString('ru-RU')}</Text>}</View>)}
      </View>)}
    </View>)}
  </View>;
}
const s = StyleSheet.create({ title: { color: colors.ink, fontSize: 18, fontWeight: '700' }, hint: { color: colors.muted, fontSize: 12, lineHeight: 18 }, course: { borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 14, gap: 12, backgroundColor: colors.surface }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 }, courseTitle: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '700' }, module: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 12, gap: 6 }, moduleTitle: { flex: 1, color: colors.ink, fontSize: 14, fontWeight: '700' }, state: { fontSize: 12, fontWeight: '600', flexShrink: 1 }, testTitle: { color: colors.ink, fontSize: 12 }, date: { color: colors.muted, fontSize: 11 } });
