import { appName } from '../../shared/branding';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api, Profile } from '../../shared/api';
import { CancelledReferrals } from './CancelledReferrals';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { UserAccountEditor, EditableAccount } from './UserAccountEditor';
import { UserDetails } from './UserDetails';
import { UserAvatar } from '../../shared/components/UserAvatar';
import { ModuleDot } from '../../shared/components/LearningReport';
import { colors } from '../../shared/theme';
import { DirectoryControls, DirectoryRole, DirectorySort } from './DirectoryControls';
import { EmptyState, FilterTabs, NavigationCard, SearchField, StatusBadge } from '../../shared/components/Interface';
import { confirmDelete } from '../../shared/components/AdminActions';

type Application = { modules_passed?: boolean; role: Profile['role']; id: number; email: string; full_name?: string; study_number: string; military_unit: string; training_category: Profile['training_category']; status: 'pending' | 'approved' | 'rejected'; date_joined: string; has_photo: boolean; registration_course_title: string | null };
type Page = { count: number; next: string | null; results: Application[] };
type Deputy = { id: number; study_number: string; email: string; status: 'pending' | 'approved' | 'rejected' };
type DeputyGroup = { military_unit: string; deputies: Deputy[] };
type UnitUser = { has_photo?: boolean; modules_passed?: boolean; military_unit?: string; id: number; email: string; full_name?: string; study_number: string; role: Profile['role']; training_category: Profile['training_category']; status: 'pending' | 'approved' | 'rejected' };
type QuizReportUser = { id: number; email: string; full_name?: string; study_number: string; submitted: boolean };
type QuizHistory = { user: { id: number; email: string; full_name?: string; study_number: string; military_unit: string; training_category: string }; attempts: { id: number; title: string; topic: string; date: string; status: string; grade: number; correct_answers: number; total: number }[] };
const filters = [{ value: 'pending', label: 'Күтүүдө' }, { value: 'approved', label: 'Ырасталган' }, { value: 'rejected', label: 'Четке кагылган' }, { value: 'all', label: 'Баары' }] as const;

export function AdminDashboard({ token, user, onLogout, onBack }: { token: string; user: Profile; onLogout: () => Promise<void>; onBack: () => void }) {
  const applicationsOnly = !user.is_superuser;
  const isDeputy = !user.is_superuser && user.role === 'deputy';
  const [selectedPerson, setSelectedPerson] = useState<UnitUser | null>(null);
  const [teamOpen, setTeamOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<EditableAccount | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<DirectoryRole>('all');
  const [userSort, setUserSort] = useState<DirectorySort>('role');
  const [sortDescending, setSortDescending] = useState(false);
  const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [overview, setOverview] = useState<{ pending: number | null; total: number | null }>({ pending: null, total: null });
  const [overviewError, setOverviewError] = useState('');
  const [overviewRevision, setOverviewRevision] = useState(0);
  const [section, setSection] = useState(applicationsOnly);
  const [cancelledOpen, setCancelledOpen] = useState(false);
  const [cancelledUnread, setCancelledUnread] = useState(0);
  useEffect(() => { if (applicationsOnly || cancelledOpen) return; api<{ unread: number }>('admin/cancelled-referrals', {}, token).then(d => setCancelledUnread(d.unread)).catch(() => undefined); }, [applicationsOnly, cancelledOpen, token]);
  const [usersSectionOpen, setUsersSectionOpen] = useState(false);
  const [quizResultsOpen, setQuizResultsOpen] = useState(false);
  const [quizUnits, setQuizUnits] = useState<string[]>([]);
  const [quizUnit, setQuizUnit] = useState<string | null>(null);
  const [quizCategory, setQuizCategory] = useState<'officers' | 'warrant-sergeants' | null>(null);
  const [quizReportUsers, setQuizReportUsers] = useState<QuizReportUser[]>([]);
  const [quizReportUserId, setQuizReportUserId] = useState<number | null>(null);
  const [quizHistory, setQuizHistory] = useState<QuizHistory | null>(null);
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const [deputyGroups, setDeputyGroups] = useState<DeputyGroup[]>([]);
  const [unitUsers, setUnitUsers] = useState<UnitUser[]>([]);
  const [searchUsers, setSearchUsers] = useState<UnitUser[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [unitUsersLoading, setUnitUsersLoading] = useState(false); const [unitUsersError, setUnitUsersError] = useState(''); const [unitUsersRevision, setUnitUsersRevision] = useState(0);
  const [filter, setFilter] = useState<string>('pending');
  const [items, setItems] = useState<Application[]>([]);
  const [count, setCount] = useState(0); const [page, setPage] = useState(1); const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(false); const [error, setError] = useState('');
  const [saving, setSaving] = useState<number | null>(null); const [loggingOut, setLoggingOut] = useState(false);
  const requestId = useRef(0); const decisionInProgress = useRef(false);
  const applicationList = useRef<FlatList<Application>>(null);
  const usersScroll = useRef<ScrollView>(null);
  useEffect(() => { usersScroll.current?.scrollTo({ y: 0, animated: false }); }, [selectedUnit, teamOpen, userQuery, userFilter, userRoleFilter, userSort, sortDescending]);
  const load = useCallback(async (nextPage = 1) => {
    const id = ++requestId.current;
    setLoading(true); setError('');
    if (nextPage === 1) setPage(1);
    try {
      const result = await api<Page>(`admin/applications?status=${filter}&page=${nextPage}`, {}, token);
      if (id !== requestId.current) return;
      setItems(previous => nextPage === 1 ? result.results : [...previous, ...result.results]);
      if (nextPage === 1) requestAnimationFrame(() => applicationList.current?.scrollToOffset({ offset: 0, animated: false }));
      setCount(result.count); setPage(nextPage); setHasNext(Boolean(result.next));
    } catch (e) { if (id === requestId.current) setError(e instanceof Error ? e.message : 'Ката кетти.'); }
    finally { if (id === requestId.current) setLoading(false); }
  }, [filter, token]);
  useEffect(() => {
    if (section) { setItems([]); setHasNext(false); void load(); }
    return () => { requestId.current++; };
  }, [load, section]);
  useEffect(() => {
    if (!usersSectionOpen) return;
    let active = true; setUnitUsersLoading(true); setUnitUsersError('');
    const route = selectedUnit ? `admin/unit-users?military_unit=${encodeURIComponent(selectedUnit)}` : 'admin/unit-deputies';
    api<DeputyGroup[] | UnitUser[]>(route, {}, token).then(result => {
      if (!active) return;
      if (selectedUnit) setUnitUsers(result as UnitUser[]); else setDeputyGroups(result as DeputyGroup[]);
    }).catch(e => { if (active) setUnitUsersError(e instanceof Error ? e.message : 'Колдонуучулар жүктөлгөн жок.'); }).finally(() => { if (active) setUnitUsersLoading(false); });
    return () => { active = false; };
  }, [usersSectionOpen, selectedUnit, token, unitUsersRevision]);
  useEffect(() => {
    const search = userQuery.trim();
    if (!usersSectionOpen || selectedUnit || !search) { setSearchUsers([]); setSearchLoading(false); setSearchError(''); return; }
    let active = true;
    setSearchUsers([]); setSearchLoading(true); setSearchError('');
    const timer = setTimeout(() => {
      api<UnitUser[]>(`admin/unit-users?search=${encodeURIComponent(search)}`, {}, token)
        .then(rows => { if (active) setSearchUsers(rows); })
        .catch(e => { if (active) setSearchError(e instanceof Error ? e.message : 'Издөө ишке ашкан жок.'); })
        .finally(() => { if (active) setSearchLoading(false); });
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [usersSectionOpen, selectedUnit, userQuery, token]);
  useEffect(() => {
    if (!quizResultsOpen || quizUnit !== null) return;
    api<string[]>('admin/quiz-results/units', {}, token).then(setQuizUnits).catch(e => setError(e instanceof Error ? e.message : 'Жыйынтыктар жүктөлгөн жок.'));
  }, [quizResultsOpen, quizUnit, token]);
  useEffect(() => {
    if (!quizResultsOpen || quizUnit === null || quizCategory === null || quizReportUserId !== null) return;
    api<QuizReportUser[]>(`admin/quiz-results/unit/${encodeURIComponent(quizUnit)}/${quizCategory}`, {}, token).then(setQuizReportUsers).catch(e => setError(e instanceof Error ? e.message : 'Жыйынтыктар жүктөлгөн жок.'));
  }, [quizResultsOpen, quizUnit, quizCategory, quizReportUserId, token]);
  useEffect(() => {
    if (!quizResultsOpen || quizReportUserId === null) return;
    api<QuizHistory>(`admin/quiz-results/user/${quizReportUserId}/history`, {}, token).then(setQuizHistory).catch(e => setError(e instanceof Error ? e.message : 'Тест тарыхы жүктөлгөн жок.'));
  }, [quizResultsOpen, quizReportUserId, token]);

  useEffect(() => {
    if (applicationsOnly || section || usersSectionOpen || quizResultsOpen || cancelledOpen) return;
    let active = true;
    setOverviewError('');
    Promise.all([api<Page>('admin/applications?status=pending', {}, token), api<Page>('admin/applications?status=all', {}, token)])
      .then(([pending, all]) => { if (active) setOverview({ pending: pending.count, total: all.count }); })
      .catch(() => { if (active) setOverviewError('Маалымат жүктөлгөн жок. Кайра жүктөө'); });
    return () => { active = false; };
  }, [applicationsOnly, section, usersSectionOpen, quizResultsOpen, cancelledOpen, token, overviewRevision]);

  const goBack = useCallback(() => {
    if (saving !== null) return;
    setError('');
    if (cancelledOpen) setCancelledOpen(false);
    else if (section && !applicationsOnly) setSection(false);
    else if (usersSectionOpen && isDeputy) { setUsersSectionOpen(false); setSelectedUnit(null); setTeamOpen(false); setUserQuery(''); setUserFilter('all'); setSection(true); }
    else if (usersSectionOpen && teamOpen) { setTeamOpen(false); setUserQuery(''); setUserFilter('all'); }
    else if (usersSectionOpen && selectedUnit) { setSelectedUnit(null); setUserQuery(''); setUserFilter('all'); }
    else if (usersSectionOpen) { setUsersSectionOpen(false); setUserQuery(''); }
    else if (quizResultsOpen && quizReportUserId !== null) { setQuizReportUserId(null); setQuizHistory(null); }
    else if (quizResultsOpen && quizCategory !== null) setQuizCategory(null);
    else if (quizResultsOpen && quizUnit !== null) setQuizUnit(null);
    else if (quizResultsOpen) setQuizResultsOpen(false);
    else onBack();
  }, [saving, cancelledOpen, section, applicationsOnly, isDeputy, usersSectionOpen, selectedUnit, teamOpen, quizResultsOpen, quizReportUserId, quizCategory, quizUnit, onBack]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => listener.remove();
  }, [goBack]);
  const query = userQuery.trim().toLowerCase();
  const unitLeaders = unitUsers.filter(item => item.role === 'deputy');
  const displayedUsers = !teamOpen && unitLeaders.length ? unitLeaders : unitUsers.filter(item => item.role !== 'deputy');
  const showRoleFilter = teamOpen || !unitLeaders.length;
  const roleRank = (item: UnitUser) => item.role === 'deputy' ? 0 : item.role === 'course_head' ? 1 : item.role === 'doctor' ? 2 : item.training_category === 'officers' ? 3 : 4;
  const compareText = (a: string, b: string) => a.localeCompare(b, 'ru', { numeric: true, sensitivity: 'base' });
  const visibleUsers = displayedUsers.filter(item => (!query || `${item.full_name ?? ''} ${item.study_number} ${item.email} ${roleTitle(item)}`.toLowerCase().includes(query)) && (userFilter === 'all' || item.status === userFilter) && (!showRoleFilter || userRoleFilter === 'all' || (userRoleFilter === 'officers' || userRoleFilter === 'warrant-sergeants' ? item.role === 'user' && item.training_category === userRoleFilter : item.role === userRoleFilter))).sort((a, b) => {
    const result = userSort === 'role' ? roleRank(a) - roleRank(b) || compareText(a.full_name || a.study_number || a.email, b.full_name || b.study_number || b.email) : userSort === 'number' ? compareText(a.study_number, b.study_number) : compareText(a.full_name || a.study_number || a.email, b.full_name || b.study_number || b.email);
    return (result || a.id - b.id) * (sortDescending ? -1 : 1);
  });
  const visibleGroups = deputyGroups.filter(group => !query || `${group.military_unit} ${group.deputies.map(d => `${d.study_number} ${d.email}`).join(' ')}`.toLowerCase().includes(query));

  async function decide(item: Application, decision: 'approved' | 'rejected') {
    if (decisionInProgress.current) return;
    decisionInProgress.current = true; setSaving(item.id); setError('');
    try {
      await api(`admin/applications/${item.id}/decision`, { method: 'POST', body: JSON.stringify({ decision }) }, token);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Ката кетти.'); }
    finally { decisionInProgress.current = false; setSaving(null); }
  }
  async function deletePerson(item: UnitUser) {
    if (saving !== null || !await confirmDelete(`«${item.full_name || item.study_number}» колдонуучусун өчүрөсүзбү? Анын окуу жыйынтыктары жана башка жеке маалыматтары да өчүрүлөт. Бул аракетти артка кайтаруу мүмкүн эмес.${item.role === 'course_head' ? ' Ага таандык курстар жетекчисиз калат.' : ''}`)) return;
    setSaving(item.id); setError('');
    try {
      await api(`admin/users/${item.id}`, { method: 'DELETE' }, token);
      setSelectedPerson(null); setUnitUsersRevision(value => value + 1);
      if (section) await load();
    } catch (e) { Alert.alert('Өчүрүү мүмкүн болгон жок', e instanceof Error ? e.message : 'Кайра аракет кылыңыз.'); }
    finally { setSaving(null); }
  }
  function confirmDecision(item: Application, decision: 'approved' | 'rejected') {
    Alert.alert(decision === 'approved' ? 'Өтүнмөнү ырастоо' : 'Өтүнмөнү четке кагуу', item.email, [
      { text: 'Жокко чыгаруу', style: 'cancel' },
      { text: decision === 'approved' ? 'Ырастоо' : 'Четке кагуу', style: decision === 'approved' ? 'default' : 'destructive', onPress: () => { void decide(item, decision); } },
    ]);
  }
  async function logout() { setLoggingOut(true); try { await onLogout(); } catch { setError('Чыгуу мүмкүн болгон жок. Кайра аракет кылыңыз.'); } finally { setLoggingOut(false); } }
  function roleTitle(item: UnitUser) {
    if (item.role === 'doctor') return 'Дарыгер';
    if (item.role === 'deputy') return 'Аскер бөлүгүнүн күжүрмөн даярдоо боюнча орун басары';
    if (item.role === 'course_head') return 'Курстун башчысы';
    return item.training_category === 'officers' ? 'Офицер' : 'Прапорщик / сержант';
  }
  return <View style={s.root}>
    {selectedPerson && <UserDetails key={selectedPerson.id} person={selectedPerson} unit={selectedUnit ?? undefined} token={token} roleTitle={roleTitle(selectedPerson)} teamCount={unitUsers.filter(item => item.role !== 'deputy').length} deleting={saving === selectedPerson.id} onDelete={() => { void deletePerson(selectedPerson); }} onClose={() => { if (saving === null) setSelectedPerson(null); }} onTeam={() => { setSelectedPerson(null); setTeamOpen(true); setUserQuery(''); setUserFilter('all'); }} onEdit={() => { setEditingAccount(selectedPerson); setSelectedPerson(null); }} />}
    {editingAccount && <UserAccountEditor key={editingAccount.id} account={editingAccount} token={token} onClose={() => setEditingAccount(null)} onSaved={() => { setEditingAccount(null); setUnitUsersRevision(value => value + 1); if (section) void load(); Alert.alert('Маалымат сакталды', 'Почта же сырсөз өзгөртүлгөн болсо, колдонуучу кайра кириши керек.'); }} />}

    <View style={s.header}>
      <Pressable accessibilityRole="button" accessibilityLabel="Артка" disabled={saving !== null} onPress={goBack} style={s.iconButton}><MaterialCommunityIcons name="arrow-left" size={23} color={colors.ink} /></Pressable>
      <View style={{ flex: 1 }}><Text style={s.brand}>{appName}</Text><Text style={s.subtitle}>{applicationsOnly ? (user.role === 'deputy' ? `Аскер бөлүк ${user.military_unit}` : 'Курстун башчысы') : 'Администратор'}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Аккаунттан чыгуу" disabled={loggingOut || saving !== null} onPress={() => Alert.alert('Аккаунттан чыгуу?', 'Кайра кирүү үчүн почтаңыз жана сырсөзүңүз керек.', [{ text: 'Жокко чыгаруу', style: 'cancel' }, { text: 'Чыгуу', onPress: () => { void logout(); } }])} style={s.iconButton}>{loggingOut ? <ActivityIndicator color={colors.primary} /> : <MaterialCommunityIcons name="logout-variant" size={21} color={colors.muted} />}</Pressable>
    </View>
    {!!error && !section && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {cancelledOpen ? <CancelledReferrals token={token} onBack={() => setCancelledOpen(false)} /> : section ? <>
      <Text style={s.title}>Өтүнмөлөр</Text>
      {applicationsOnly && <Text style={s.detail}>{user.role === 'deputy' ? `Сиздин ${user.military_unit} аскер бөлүгүңүздүн өтүнмөлөрү.` : 'Өз курстарыңызга катталган колдонуучулардын өтүнмөлөрү.'}</Text>}
      {isDeputy && <NavigationCard title="Колдонуучулар" description="Өз аскер бөлүгүңүздүн колдонуучуларын башкаруу" icon="account-group-outline" onPress={() => { setUserQuery(''); setUserFilter('all'); setUserRoleFilter('all'); setTeamOpen(false); setSelectedUnit(user.military_unit); setSection(false); setUsersSectionOpen(true); }} />}
      <FilterTabs options={filters} value={filter} onChange={setFilter} disabled={saving !== null} />
      {error ? <View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{error}</Text><Pressable disabled={loading || saving !== null} onPress={() => load()}><Text style={s.link}>Кайра аракет кылуу</Text></Pressable></View> : null}
      <Text style={s.total}>Өтүнмөлөрдүн саны: {count}</Text>
      <FlatList ref={applicationList} style={{ flex: 1 }} data={items} keyExtractor={item => String(item.id)} contentContainerStyle={s.list} refreshControl={<RefreshControl refreshing={loading && page === 1} onRefresh={() => { if (saving === null) void load(); }} tintColor="#193f31" />} ListEmptyComponent={!loading && !error ? <Text style={s.empty}>Бул бөлүмдө өтүнмөлөр жок.</Text> : null} ListFooterComponent={loading ? <ActivityIndicator color="#193f31" style={{ padding: 16 }} /> : hasNext ? <Pressable disabled={saving !== null} onPress={() => load(page + 1)} style={s.more}><Text style={s.link}>Дагы көрсөтүү</Text></Pressable> : null} renderItem={({ item }) => <View style={s.card}>
        <Pressable onPress={() => setSelectedPerson(item)} style={s.person}><UserAvatar user={item} token={token} size={48} photoPath={`admin/applications/${item.id}/photo/`} /><View style={{ flex: 1 }}><Text style={s.email}>{item.full_name || item.email}</Text>{!!item.full_name && <Text style={s.caption} numberOfLines={1}>{item.email}</Text>}<Text style={s.date}>{new Date(item.date_joined).toLocaleDateString('ru-RU')}</Text></View><ModuleDot passed={item.modules_passed} /></Pressable>
        <Text style={s.detail}>Курс: {item.registration_course_title ?? 'Администраторго катталган'}</Text>
        <Text style={s.detail}>Роль: {item.role === 'doctor' ? 'Дарыгер' : item.role === 'deputy' ? 'Аскер бөлүгүнүн күжүрмөн даярдоо боюнча орун басары' : item.role === 'course_head' ? 'Курстун башчысы' : 'Колдонуучу'}</Text><Text style={s.detail}>Категория: {item.training_category === 'officers' ? 'Офицерлер' : 'Прапорщиктер жана сержанттар'}</Text><Text style={s.detail}>Окуу номери: {item.study_number}</Text><Text style={s.detail}>Аскер бөлүк: {item.military_unit}</Text><StatusBadge status={item.status} /><Pressable accessibilityRole="button" accessibilityLabel={`${item.study_number}: аккаунтту өзгөртүү`} onPress={() => setEditingAccount(item)} style={s.editButton}><MaterialCommunityIcons name="pencil-outline" size={17} color={colors.primary} /><Text style={s.link}>Маалыматты өзгөртүү</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`${item.study_number}: колдонуучуну өчүрүү`} disabled={saving !== null || loading} onPress={() => { void deletePerson(item); }} style={s.editButton}><MaterialCommunityIcons name="delete-outline" size={17} color={colors.danger} /><Text style={{ color: colors.danger, fontWeight: '600' }}>Колдонуучуну өчүрүү</Text></Pressable>
        {saving === item.id ? <ActivityIndicator color="#193f31" style={{ padding: 12 }} /> : <View style={s.actions}>{item.status !== 'approved' && <Pressable accessibilityRole="button" disabled={saving !== null || loading} onPress={() => confirmDecision(item, 'approved')} style={[s.action, s.approve, (saving !== null || loading) && s.disabled]}><Text style={s.white}>Ырастоо</Text></Pressable>}{item.status !== 'rejected' && <Pressable accessibilityRole="button" disabled={saving !== null || loading} onPress={() => confirmDecision(item, 'rejected')} style={[s.action, s.reject, (saving !== null || loading) && s.disabled]}><Text style={s.rejectText}>Четке кагуу</Text></Pressable>}</View>}
      </View>} />
    </> : quizResultsOpen ? <View style={s.unitUsersPage}>
      <Text style={s.title}>{quizReportUserId !== null ? quizHistory?.user.study_number ?? 'Колдонуучунун тест тарыхы' : quizCategory ? (quizCategory === 'officers' ? 'Офицерлер' : 'Прапорщиктер жана сержанттар') : quizUnit ?? 'Тесттердин жыйынтыктары'}</Text>
      {quizReportUserId !== null ? <ScrollView contentContainerStyle={s.unitList}>{quizHistory?.attempts.length ? quizHistory.attempts.map(item => <View key={item.id} style={s.card}><Text style={s.email}>{item.title}</Text><Text style={s.detail}>{item.topic} · {new Date(item.date).toLocaleDateString('ru-RU')}</Text><Text style={s.detail}>Баасы: {item.grade} · Туура жооп: {item.correct_answers}/{item.total}</Text><Text style={s.detail}>Абалы: {item.status === 'failed' ? 'Аяктаган жок' : item.status === 'timed_out' ? 'Убакыт бүттү' : 'Тапшырылды'}</Text></View>) : <Text style={s.empty}>Бул колдонуучу тест тапшыра элек.</Text>}</ScrollView> : quizUnit === null ? <ScrollView contentContainerStyle={s.unitList}>{quizUnits.map(unit => <Pressable key={unit} onPress={() => setQuizUnit(unit)} style={s.section}><Text style={s.sectionTitle}>{unit}</Text><Text style={s.arrow}>→</Text></Pressable>)}</ScrollView> : quizCategory === null ? <View style={{ gap: 12 }}><Pressable onPress={() => setQuizCategory('officers')} style={s.section}><Text style={s.sectionTitle}>Офицерлер</Text><Text style={s.arrow}>→</Text></Pressable><Pressable onPress={() => setQuizCategory('warrant-sergeants')} style={s.section}><Text style={s.sectionTitle}>Прапорщиктер жана сержанттар</Text><Text style={s.arrow}>→</Text></Pressable></View> : <><Text style={s.total}>{quizReportUsers.length} колдонуучу · жыйынтыкты көрүү үчүн басыңыз</Text><ScrollView contentContainerStyle={s.unitList} showsVerticalScrollIndicator={false}>{quizReportUsers.map(item => {
        const title = item.full_name || (item.study_number.includes('@') ? item.email : item.study_number) || item.email;
        return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${title}: тесттин жыйынтыктары`} onPress={() => { setQuizHistory(null); setQuizReportUserId(item.id); }} style={({ pressed }) => [s.resultRow, pressed && { backgroundColor: colors.primarySoft }]}>
          <UserAvatar user={item} token={token} size={42} photoPath={`admin/applications/${item.id}/photo/`} />
          <View style={{ flex: 1, gap: 5 }}><Text numberOfLines={1} style={s.userName}>{title}</Text>{title.toLowerCase() !== item.email.toLowerCase() && <Text numberOfLines={1} style={s.caption}>{item.email}</Text>}
            <View style={[s.resultStatus, { backgroundColor: item.submitted ? colors.successSoft : colors.background }]}><MaterialCommunityIcons name={item.submitted ? 'check-circle-outline' : 'clock-outline'} size={14} color={item.submitted ? colors.success : colors.muted} /><Text style={{ fontSize: 11, fontWeight: '600', color: item.submitted ? colors.success : colors.muted }}>{item.submitted ? 'Тапшырылды' : 'Тапшыра элек'}</Text></View>
          </View><MaterialCommunityIcons name="chevron-right" size={22} color={colors.muted} />
        </Pressable>;
      })}{!quizReportUsers.length && <EmptyState title="Колдонуучулар жок" description="Бул категорияда катталган колдонуучулар табылган жок." icon="account-group-outline" />}</ScrollView></>}
    </View> : usersSectionOpen ? <View style={s.unitUsersPage}>
      <Text style={s.eyebrow}>{selectedUnit ? 'АСКЕР БӨЛҮК' : 'АДМИНИСТРАЦИЯ'}</Text>
      <View style={s.pageHeading}><View style={{ flex: 1 }}><Text style={s.title}>{selectedUnit ?? 'Колдонуучулар'}</Text><Text style={s.caption}>{selectedUnit ? (teamOpen ? 'Бөлүктүн кызматкерлери' : unitLeaders.length ? 'Жетекчини тандаңыз → кызматкерлер' : 'Жетекчи катталган эмес · кызматкерлер') : 'Аскер бөлүктү тандаңыз'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Тизмени жаңылоо" disabled={unitUsersLoading} onPress={() => setUnitUsersRevision(value => value + 1)} style={s.iconButton}>{unitUsersLoading ? <ActivityIndicator color={colors.primary} /> : <MaterialCommunityIcons name="refresh" size={22} color={colors.primary} />}</Pressable></View>
      <View style={s.searchWrap}><SearchField value={userQuery} onChange={setUserQuery} placeholder={selectedUnit ? 'Аты, окуу номери же почта' : 'Бөлүк, окуу номери же почта'} /></View>
      {selectedUnit && <DirectoryControls status={userFilter} role={userRoleFilter} sort={userSort} descending={sortDescending} count={visibleUsers.length} total={displayedUsers.length} showRoles={showRoleFilter} onStatus={setUserFilter} onRole={setUserRoleFilter} onSort={setUserSort} onDescending={setSortDescending} />}
      {unitUsersError ? <View style={s.errorBox}><Text accessibilityRole="alert" style={s.error}>{unitUsersError}</Text><Pressable accessibilityRole="button" onPress={() => setUnitUsersRevision(value => value + 1)}><Text style={s.link}>Кайра жүктөө</Text></Pressable></View> : <ScrollView ref={usersScroll} style={{ flex: 1 }} contentContainerStyle={s.unitList} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" refreshControl={<RefreshControl refreshing={unitUsersLoading} onRefresh={() => setUnitUsersRevision(value => value + 1)} tintColor={colors.primary} />}>
        {selectedUnit ? <>
          {visibleUsers.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.full_name || item.study_number}, ${roleTitle(item)}: маалыматты көрүү`} onPress={() => setSelectedPerson(item)} style={({ pressed }) => [s.userCard, pressed && { backgroundColor: colors.primarySoft }]}>
            <View style={s.userTop}><UserAvatar user={item} token={token} size={42} photoPath={`admin/applications/${item.id}/photo/`} /><View style={{ flex: 1, gap: 3 }}><Text numberOfLines={1} style={s.userName}>{item.full_name || item.study_number || item.email}</Text><Text style={s.caption} numberOfLines={1}>{item.email}</Text></View><MaterialCommunityIcons name="chevron-right" size={21} color={colors.muted} /></View>
            <View style={[s.roleRow, { alignItems: 'center' }]}><ModuleDot passed={item.modules_passed} /><Text numberOfLines={2} style={s.userRole}>{roleTitle(item)}</Text><StatusBadge status={item.status} /></View>
          </Pressable>)}
          {!unitUsersLoading && !visibleUsers.length && <EmptyState icon={query ? 'magnify' : 'account-group-outline'} title={query || userFilter !== 'all' || (showRoleFilter && userRoleFilter !== 'all') ? 'Колдонуучу табылган жок' : 'Азырынча колдонуучулар жок'} description={query || userFilter !== 'all' || (showRoleFilter && userRoleFilter !== 'all') ? 'Издөө сөзүн же абал чыпкасын өзгөртүңүз.' : 'Катталган колдонуучулар ушул жерден көрүнөт.'} />}
        </> : <>
          {!!query && searchLoading && <ActivityIndicator color={colors.primary} />}
          {!!query && !!searchError && <Text accessibilityRole="alert" style={s.error}>{searchError}</Text>}
          {searchUsers.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.full_name || item.study_number}: маалыматты көрүү`} onPress={() => { setTeamOpen(item.role !== 'deputy'); setUserRoleFilter('all'); setUserFilter('all'); setUnitUsers([]); setSelectedUnit(item.military_unit ?? null); setUserQuery(''); setSelectedPerson(item); }} style={s.userCard}>
            <View style={s.userTop}><UserAvatar user={item} token={token} size={42} photoPath={`admin/applications/${item.id}/photo/`} /><View style={{ flex: 1, gap: 3 }}><Text style={s.userName}>{item.full_name || item.study_number}</Text><Text style={s.caption}>{item.study_number} · {item.email}</Text><Text style={s.caption}>Аскер бөлүк {item.military_unit}</Text></View><MaterialCommunityIcons name="chevron-right" size={21} color={colors.muted} /></View>
          </Pressable>)}
          {visibleGroups.map(group => <Pressable key={group.military_unit} accessibilityRole="button" onPress={() => { setTeamOpen(false); setUserRoleFilter('all'); setUnitUsers([]); setSelectedUnit(group.military_unit); setUserQuery(''); setUserFilter('all'); }} style={({ pressed }) => [s.unitCard, pressed && { backgroundColor: colors.primarySoft }]}><View style={s.unitIcon}><MaterialCommunityIcons name="shield-home-outline" size={24} color={colors.primary} /></View><View style={{ flex: 1, gap: 5 }}><Text style={s.unitName}>Аскер бөлүк {group.military_unit}</Text><Text style={s.caption}>{group.deputies.length ? `${group.deputies.length} орун басар · колдонуучуларды көрүү` : 'Колдонуучуларды көрүү'}</Text></View><MaterialCommunityIcons name="chevron-right" size={23} color={colors.muted} /></Pressable>)}
          {!unitUsersLoading && !searchLoading && !searchError && !visibleGroups.length && !searchUsers.length && <EmptyState icon="magnify" title="Эч нерсе табылган жок" description="Бөлүктүн номерин, окуу номерин же почтаны текшерип көрүңүз." />}
        </>}
      </ScrollView>}
    </View> : <ScrollView style={{ flex: 1 }} contentContainerStyle={s.home} showsVerticalScrollIndicator={false}>
      <View style={s.hero}><Text style={s.heroEyebrow}>АДМИНИСТРАЦИЯ</Text><Text style={s.heroTitle}>Башкаруу панели</Text><Text style={s.heroDescription}>Өтүнмөлөр, колдонуучулар жана окуу жыйынтыктары.</Text></View>
      <View style={s.stats}><Pressable accessibilityRole="button" onPress={() => { setFilter('pending'); setSection(true); }} style={s.stat}><View style={[s.statIcon, { backgroundColor: colors.warningSoft }]}><MaterialCommunityIcons name="inbox-arrow-down-outline" size={21} color={colors.warning} /></View><Text style={s.statValue}>{overview.pending ?? '—'}</Text><Text style={s.caption}>Күтүүдө</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { setUserQuery(''); setSelectedUnit(null); setUsersSectionOpen(true); }} style={s.stat}><View style={s.statIcon}><MaterialCommunityIcons name="account-group-outline" size={21} color={colors.primary} /></View><Text style={s.statValue}>{overview.total ?? '—'}</Text><Text style={s.caption}>Колдонуучулар</Text></Pressable></View>
      {!!overviewError && <Pressable accessibilityRole="button" onPress={() => setOverviewRevision(value => value + 1)}><Text style={s.error}>{overviewError}</Text></Pressable>}
      <Text style={s.groupTitle}>БАШКАРУУ БӨЛҮМДӨРҮ</Text>
      <NavigationCard title="Өтүнмөлөр" description="Жаңы каттоолорду карап, чечим кабыл алуу" icon="inbox-outline" badge={overview.pending ?? 0} onPress={() => setSection(true)} />
      <NavigationCard title="Колдонуучулар" description="Аскер бөлүктөрү, издөө жана аккаунттар" icon="account-group-outline" onPress={() => { setSelectedUnit(null); setUserQuery(''); setUsersSectionOpen(true); }} />
      <NavigationCard title="Тест жыйынтыктары" description="Колдонуучулардын баалары жана тест тарыхы" icon="chart-box-outline" onPress={() => { setQuizUnit(null); setQuizCategory(null); setQuizReportUserId(null); setQuizResultsOpen(true); }} />
      <NavigationCard title="Жокко чыгарылган жолдомолор" description="Курстун башчылары жөнөткөн себептер" icon="file-cancel-outline" badge={cancelledUnread} onPress={() => setCancelledOpen(true)} />
    </ScrollView>}

  </View>;
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  brand: { fontSize: 14, fontWeight: '800', letterSpacing: 0.8, color: colors.ink }, subtitle: { fontSize: 12, color: colors.muted, marginTop: 4 },
  link: { color: colors.primary, fontWeight: '600', fontSize: 12 }, home: { paddingTop: 8, paddingBottom: 28, gap: 12 },
  hero: { backgroundColor: colors.primaryDark, borderRadius: 24, padding: 22, gap: 10 }, heroEyebrow: { color: '#A6CDBF', fontSize: 10, letterSpacing: 1.8, fontWeight: '700' }, heroTitle: { color: '#FFF', fontSize: 25, fontWeight: '700', lineHeight: 32 }, heroDescription: { color: '#CEE3DA', fontSize: 13, lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 12, marginVertical: 4 }, stat: { flex: 1, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 8 }, statIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, statValue: { fontSize: 27, fontWeight: '700', color: colors.ink },
  groupTitle: { fontSize: 10, fontWeight: '700', color: colors.muted, letterSpacing: 1.5, marginTop: 10, marginBottom: 2 },
  unitUsersPage: { flex: 1 }, unitList: { paddingBottom: 28, paddingTop: 4, gap: 12 },
  eyebrow: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.7, marginTop: 8, marginBottom: 6 }, pageHeading: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 16 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18 }, searchWrap: { marginBottom: 12 },
  userCard: { padding: 14, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, gap: 10 }, userTop: { flexDirection: 'row', alignItems: 'center', gap: 12 }, userAvatar: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, userInitial: { color: colors.primary, fontSize: 14, fontWeight: '700' }, userName: { color: colors.ink, fontSize: 16, fontWeight: '700', lineHeight: 22 }, roleRow: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' }, userRole: { color: colors.muted, fontSize: 12, lineHeight: 18, flex: 1 },
  unitCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 19, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }, unitIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, unitName: { color: colors.ink, fontWeight: '700', fontSize: 15 },
  resultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, resultStatus: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 8 },
  title: { fontSize: 27, fontWeight: '700', color: colors.ink, marginBottom: 6, lineHeight: 34 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, padding: 18, borderRadius: 18, marginTop: 10, borderWidth: 1, borderColor: colors.border }, sectionTitle: { color: colors.ink, fontSize: 16, fontWeight: '700' }, arrow: { fontSize: 22, color: colors.primary }, back: { color: colors.primary, paddingVertical: 8 },
  filterBar: { flexGrow: 0, height: 46, marginTop: 2, marginBottom: 14 }, filter: { paddingHorizontal: 14, paddingVertical: 10, alignSelf: 'flex-start', borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, selected: { backgroundColor: colors.primary, borderColor: colors.primary }, white: { color: 'white', fontWeight: '600', fontSize: 12 }, total: { fontSize: 12, color: colors.muted, marginBottom: 12 }, list: { paddingBottom: 28, gap: 12 },
  card: { backgroundColor: colors.surface, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.border }, person: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 16 }, photo: { width: 48, height: 48, borderRadius: 16 }, initial: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, email: { color: colors.ink, fontWeight: '700', fontSize: 15 }, date: { fontSize: 11, color: colors.muted, marginTop: 5 }, detail: { color: '#5D756C', fontSize: 13, lineHeight: 20, marginBottom: 8 },
  editButton: { flexDirection: 'row', gap: 7, minHeight: 44, paddingVertical: 10, alignItems: 'center', alignSelf: 'flex-start' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 }, action: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingVertical: 13, borderRadius: 12 }, approve: { backgroundColor: colors.primary }, reject: { backgroundColor: colors.dangerSoft }, rejectText: { color: colors.danger, fontWeight: '600', fontSize: 12 }, error: { color: colors.danger, fontSize: 13, lineHeight: 20 }, errorBox: { gap: 12, marginBottom: 12, padding: 16, backgroundColor: colors.dangerSoft, borderRadius: 16 }, empty: { textAlign: 'center', color: colors.muted, paddingVertical: 36 }, more: { padding: 18, alignItems: 'center' }, disabled: { opacity: 0.5 },
});
