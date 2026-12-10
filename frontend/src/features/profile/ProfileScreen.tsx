import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, Profile } from '../../shared/api';
import { UserAvatar } from '../../shared/components/UserAvatar';
import { AppUpdateCard } from '../../shared/components/AppUpdateCard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LearningReport, LearningResult } from '../../shared/components/LearningReport';
import { colors } from '../../shared/theme';
import { UserAccountEditor } from '../admin/UserAccountEditor';

type UnitUser = { id: number; email: string; study_number: string; role: Profile['role']; training_category: Profile['training_category']; status: 'pending' | 'approved' };
export function ProfileScreen({ user, token, onLogout, onBack, onProfileSaved }: { user: Profile; token: string; onLogout: () => Promise<void>; onBack: () => void; onProfileSaved: (user: Profile, token: string) => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [learning, setLearning] = useState<LearningResult | null>(null);
  const [learningError, setLearningError] = useState('');
  async function loadLearning() { try { setLearningError(''); setLearning(await api<LearningResult>('course-progress', {}, token)); } catch (e) { setLearningError(e instanceof Error ? e.message : 'Жыйынтыктар жүктөлгөн жок.'); } }
  useEffect(() => { void loadLearning(); }, [token]);
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const [unitUsers, setUnitUsers] = useState<UnitUser[]>([]); const [usersLoading, setUsersLoading] = useState(user.role === 'deputy'); const [usersError, setUsersError] = useState('');
  async function loadUnitUsers() {
    setUsersLoading(true); setUsersError('');
    try { setUnitUsers(await api<UnitUser[]>('unit/users', {}, token)); }
    catch (e) { setUsersError(e instanceof Error ? e.message : 'Колдонуучулар жүктөлгөн жок.'); }
    finally { setUsersLoading(false); }
  }
  useEffect(() => { if (user.role === 'deputy') void loadUnitUsers(); }, [user.role, token]);
  async function logout() { setBusy(true); try { await onLogout(); } catch { setError('Чыгуу мүмкүн болгон жок. Кайра аракет кылыңыз.'); } finally { setBusy(false); } }
  function roleTitle(item: Pick<UnitUser, 'role' | 'training_category'>) {
    if (item.role === 'deputy') return 'Аскер бөлүгүнүн күжүрмөн даярдоо боюнча орун басары';
    if (item.role === 'doctor') return 'Дарыгер';
    if (item.role === 'course_head') return 'Курстун башчысы';
        return item.training_category === 'officers' ? 'Офицер' : 'Прапорщик / сержант';
  }
  return <View style={s.page}>
    {editing && <UserAccountEditor account={user} token={token} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} onSelfSaved={onProfileSaved} />}
    <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Башкы бетке кайтуу" onPress={onBack} style={s.backButton}><MaterialCommunityIcons name="arrow-left" size={23} color={colors.ink} /></Pressable><Text style={s.headerTitle}>Менин профилим</Text></View>
    <ScrollView contentContainerStyle={s.content}><View style={s.identity}><UserAvatar user={user} token={token} size={64} /><View style={{ flex: 1, gap: 6 }}><Text style={s.title}>{user.full_name || user.study_number}</Text><Text style={s.userMeta}>{user.is_superuser ? 'Администратор' : roleTitle(user)}</Text><View style={s.verified}><MaterialCommunityIcons name="check-decagram" size={14} color={colors.success} /><Text style={s.badge}>Аккаунт ырасталган</Text></View></View></View>
      <View style={s.card}>{[{ label: 'Gmail', value: user.email }, { label: 'Окуу номери', value: user.study_number }, { label: 'Аскер бөлүк', value: user.military_unit }].map(field => <View key={field.label} style={s.field}><Text style={s.label}>{field.label}</Text><Text selectable style={s.value}>{field.value}</Text></View>)}</View>
      <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={s.edit}><MaterialCommunityIcons name="pencil-outline" size={19} color={colors.primary} /><Text style={s.back}>Профилди өзгөртүү</Text></Pressable>
      {user.role === 'deputy' && <View style={s.usersSection}>
        <Text style={s.usersHeading}>Колдонуучулар · {user.military_unit}</Text>
        {usersLoading ? <ActivityIndicator color="#193f31" /> : usersError ? <View><Text accessibilityRole="alert" style={s.error}>{usersError}</Text><Pressable accessibilityRole="button" onPress={() => void loadUnitUsers()} style={s.retry}><Text style={s.back}>Кайра жүктөө</Text></Pressable></View> : unitUsers.length === 0 ? <Text style={s.userMeta}>Бул аскер бөлүктө колдонуучулар жок.</Text> : unitUsers.map(item => <View key={item.id} style={s.userCard}><Text style={s.userTitle}>{item.study_number}</Text><Text selectable style={s.userMeta}>{item.email}</Text><Text style={s.userMeta}>{roleTitle(item)} · {item.status === 'approved' ? 'Ырасталган' : 'Күтүүдө'}</Text></View>)}
        {!usersLoading && !usersError && <Pressable accessibilityRole="button" onPress={() => void loadUnitUsers()} style={s.retry}><Text style={s.back}>Жаңылоо</Text></Pressable>}
      </View>}
      <View style={{ marginTop: 20 }}>{learning ? <LearningReport result={learning} /> : learningError ? <Pressable onPress={() => void loadLearning()}><Text style={s.error}>{learningError} · Кайра жүктөө</Text></Pressable> : <ActivityIndicator color={colors.primary} />}</View>
      <AppUpdateCard />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}<Pressable disabled={busy} accessibilityRole="button" onPress={logout} style={[s.button, busy && { opacity: 0.6 }]}>{busy ? <ActivityIndicator color={colors.danger} /> : <Text style={s.buttonText}>Чыгуу</Text>}</Pressable>
    </ScrollView>
  </View>;
}
const s = StyleSheet.create({
  edit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 14, marginTop: 8 },
  page: { flex: 1, backgroundColor: colors.background }, header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 14 }, backButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }, back: { color: colors.primary, fontWeight: '600', fontSize: 14 }, headerTitle: { color: colors.ink, fontWeight: '700', fontSize: 19, flex: 1 },
  content: { padding: 20, paddingTop: 8, paddingBottom: 32 }, identity: { flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: colors.surface, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: colors.border }, title: { color: colors.ink, fontSize: 21, fontWeight: '700' }, verified: { flexDirection: 'row', alignItems: 'center', gap: 5 }, badge: { color: colors.success, fontSize: 11, fontWeight: '600' },
  card: { backgroundColor: colors.surface, paddingHorizontal: 18, borderRadius: 20, marginTop: 16, marginBottom: 8, borderWidth: 1, borderColor: colors.border }, field: { paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, gap: 6 }, label: { color: colors.muted, fontSize: 12 }, value: { color: colors.ink, fontSize: 15, fontWeight: '600' }, usersSection: { gap: 12, marginTop: 22, marginBottom: 14 }, usersHeading: { color: colors.ink, fontSize: 17, fontWeight: '700', marginBottom: 4 }, userCard: { backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 6 }, userTitle: { color: colors.ink, fontSize: 15, fontWeight: '700' }, userMeta: { color: colors.muted, fontSize: 12, lineHeight: 18 }, retry: { paddingVertical: 10 }, button: { borderWidth: 1, borderColor: '#EFCFD3', backgroundColor: colors.dangerSoft, minHeight: 50, padding: 15, borderRadius: 14, alignItems: 'center' }, buttonText: { color: colors.danger, fontWeight: '600', fontSize: 14 }, error: { color: colors.danger, marginBottom: 16 },
});
