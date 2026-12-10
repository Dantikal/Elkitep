import { ReactNode, useEffect, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DoctorScreen } from '../diet/DietScreen';
import { api, Profile } from '../../shared/api';
import { appName, logoSource } from '../../shared/branding';
import { AdminDashboard } from '../admin/AdminDashboard';
import { AboutScreen } from '../about/AboutScreen';
import { AchievementsScreen } from '../achievements/AchievementsScreen';
import { ProfileScreen } from '../profile/ProfileScreen';
import { ReferralsScreen } from '../referrals/ReferralsScreen';
import { QuizScreen } from '../quizzes/QuizScreen';
import { MyQuizResultsScreen } from '../quizzes/MyQuizResultsScreen';
import { QuizScope } from '../quizzes/types';
import { TrainingPlanScreen } from '../training/TrainingPlanScreen';
import { CoursesScreen, Section as CourseSection } from '../courses/CoursesScreen';
import { CourseQuizScreen } from '../courses/CourseQuizScreen';
import { MyCoursesScreen } from '../courses/MyCoursesScreen';
import { TrainingScreen } from '../training/TrainingScreen';
import { SectionId, trainingSections } from '../training/sections';
import { colors } from '../../shared/theme';
import { useAppUpdates } from '../../shared/updates/AppUpdates';

export function UserHomeScreen({ user, token, onLogout, onProfileSaved }: { user: Profile; token: string; onLogout: () => Promise<void>; onProfileSaved: (user: Profile, token: string) => Promise<void> }) {
  const [doctorOpen, setDoctorOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [referralsOpen, setReferralsOpen] = useState(false);
  const [referralsUnread, setReferralsUnread] = useState(0);
  async function refreshReferrals() { try { const result = await api<{ unread: number }>('referrals/unread', {}, token); setReferralsUnread(result.unread); } catch {} }
  useEffect(() => { void refreshReferrals(); const timer = setInterval(() => void refreshReferrals(), 15000); return () => clearInterval(timer); }, [token]);
  async function refreshNotifications() { try { const result = await api<{ unread: number }>('diet/notifications', {}, token); setUnread(result.unread); } catch {} }
  useEffect(() => { void refreshNotifications(); const timer = setInterval(() => void refreshNotifications(), 15000); return () => clearInterval(timer); }, [token]);
  const [quizScope, setQuizScope] = useState<QuizScope | null>(null);
  const [courseQuiz, setCourseQuiz] = useState<{ course: CourseSection; create: boolean } | null>(null);
  const [myCoursesOpen, setMyCoursesOpen] = useState(false);
  const [courseTestsRevision, setCourseTestsRevision] = useState(0);
  const fullScreen = !!quizScope || !!courseQuiz;
  const { setPromptsBlocked } = useAppUpdates();
  useEffect(() => { setPromptsBlocked(fullScreen); return () => setPromptsBlocked(false); }, [fullScreen, setPromptsBlocked]);
  const [adminOpen, setAdminOpen] = useState(false);
  const [personalResultsOpen, setPersonalResultsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [sectionId, setSectionId] = useState<SectionId>('home');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const planCategory = user.is_superuser ? categoryId : user.training_category;
  const section = trainingSections.find(item => item.id === sectionId);
  function selectSection(id: SectionId) { setSectionId(id); setCategoryId(null); setMyCoursesOpen(false); }
  function goBack() {
    if (doctorOpen) setDoctorOpen(false);
    else if (adminOpen) setAdminOpen(false);
    else if (personalResultsOpen) setPersonalResultsOpen(false);
    else if (profileOpen) setProfileOpen(false);
    else if (categoryId) setCategoryId(null);
    else selectSection('home');
  }
  useEffect(() => {
    if (fullScreen || (sectionId === 'courses' && !profileOpen && !adminOpen)) return;
    if (sectionId === 'command' && (planCategory === 'officers' || planCategory === 'warrant-sergeants') && !profileOpen && !adminOpen) return;
    if (!doctorOpen && !adminOpen && !profileOpen && !personalResultsOpen && sectionId === 'home') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (doctorOpen) setDoctorOpen(false);
      else if (adminOpen) setAdminOpen(false);
      else if (personalResultsOpen) setPersonalResultsOpen(false);
      else if (profileOpen) setProfileOpen(false);
      else if (categoryId) setCategoryId(null);
      else { setSectionId('home'); setCategoryId(null); }
      return true;
    });
    return () => listener.remove();
  }, [doctorOpen, adminOpen, profileOpen, personalResultsOpen, sectionId, categoryId, planCategory, fullScreen]);

  if (adminOpen && (user.is_superuser || user.role === 'course_head' || user.role === 'deputy')) return <AdminDashboard user={user} token={token} onLogout={onLogout} onBack={() => setAdminOpen(false)} />;

  if (profileOpen) return <ProfileScreen user={user} token={token} onLogout={onLogout} onBack={goBack} onProfileSaved={onProfileSaved} />;
  if (referralsOpen) return <ReferralsScreen token={token} onBack={() => { setReferralsOpen(false); setReferralsUnread(0); void refreshReferrals(); }} />;
  if (achievementsOpen) return <View style={[s.root, { paddingHorizontal: 24, paddingTop: 8 }]}><AchievementsScreen token={token} onBack={() => setAchievementsOpen(false)} /></View>;
  if (aboutOpen) return <AboutScreen token={token} onBack={() => setAboutOpen(false)} />;
  if (personalResultsOpen) return <MyQuizResultsScreen token={token} onBack={() => setPersonalResultsOpen(false)} />;

  return <View style={s.root}>
    {quizScope && <QuizScreen token={token} isAdmin={user.is_superuser} scope={quizScope} onBack={() => setQuizScope(null)} />}
    {courseQuiz && <CourseQuizScreen key={`${courseQuiz.course.id}/${courseQuiz.create}`} token={token} course={courseQuiz.course} canManage={courseQuiz.course.can_manage} startCreating={courseQuiz.create} onBack={() => { setCourseQuiz(null); setCourseTestsRevision(value => value + 1); }} />}
    <View style={[s.header, fullScreen && { display: 'none' }]}>
      <View style={s.brand}><Image source={logoSource} resizeMode="contain" style={s.logo} /><View style={{ flex: 1 }}><Text style={s.brandText}>{appName}</Text><Text style={s.brandCaption}>{user.is_superuser ? 'Администратор' : user.role === 'course_head' ? 'Курстун башчысы' : 'Жеке окуу кабинети'}</Text></View></View>
      <Pressable accessibilityRole="button" accessibilityLabel={referralsUnread > 0 ? `Билдирүүлөр, ${referralsUnread} жаңы` : 'Билдирүүлөр'} onPress={() => setReferralsOpen(true)} style={({ pressed }) => [s.bell, pressed && { opacity: 0.6 }]}><MaterialCommunityIcons name="bell-outline" size={23} color={colors.ink} />{referralsUnread > 0 && <View style={s.bellBadge}><Text style={s.badgeText}>{referralsUnread > 9 ? '9+' : referralsUnread}</Text></View>}</Pressable>
    </View>
    <ScrollView key={`${sectionId}/${categoryId ?? ''}`} style={{ flex: 1, display: fullScreen ? 'none' : 'flex' }} contentContainerStyle={s.content}>
      {doctorOpen ? <><Pressable onPress={() => setDoctorOpen(false)} style={{ paddingVertical: 16 }}><Text>← Башкы бет</Text></Pressable><DoctorScreen token={token} isDoctor={user.role === 'doctor'} onChanged={() => void refreshNotifications()} /></> : sectionId === 'command' && (planCategory === 'officers' || planCategory === 'warrant-sergeants') ? <TrainingPlanScreen isVisible={!quizScope} onTests={(month, topic) => setQuizScope({ section: sectionId, category: planCategory, month, topic })} section={sectionId} key={`${sectionId}/${planCategory}`} category={planCategory} token={token} isAdmin={user.is_superuser} onBack={() => user.is_superuser ? setCategoryId(null) : selectSection('home')} /> : sectionId === 'courses' ? (myCoursesOpen ? <MyCoursesScreen token={token} isVisible={!fullScreen} testsRevision={courseTestsRevision} onBack={() => setMyCoursesOpen(false)} onTests={(course, create) => setCourseQuiz({ course, create })} /> : <CoursesScreen token={token} isAdmin={user.is_superuser} isCourseHead={user.role === 'course_head'} isVisible={!fullScreen} onBack={() => selectSection('home')} onTests={course => setCourseQuiz({ course, create: false })} onMyCourses={() => setMyCoursesOpen(true)} />) : section ? <TrainingScreen token={token} section={section} categoryId={categoryId} onCategory={setCategoryId} onBack={goBack} /> : <>
        <View style={s.welcome}><Text style={s.eyebrow}>ЖЕКЕ КАБИНЕТ</Text><Text style={s.title}>{user.full_name ? `Саламатсызбы, ${user.full_name.split(/\s+/)[0]}!` : 'Кош келиңиз!'}</Text><Text style={s.description}>Курстар, материалдар жана жыйынтыктар — бир жерде.</Text><View style={s.studyBadge}><MaterialCommunityIcons name="card-account-details-outline" size={16} color={colors.primary} /><Text style={s.studyText}>Окуу № {user.study_number}</Text></View></View>
        {(user.is_superuser || user.role === 'course_head' || user.role === 'deputy') && <Pressable accessibilityRole="button" onPress={() => setAdminOpen(true)} style={({ pressed }) => [s.manageCard, pressed && { opacity: 0.9 }]}><View style={s.manageIcon}><MaterialCommunityIcons name={user.is_superuser ? 'view-dashboard-outline' : 'inbox-outline'} size={25} color="#FFF" /></View><View style={{ flex: 1, gap: 5 }}><Text style={s.manageTitle}>{user.is_superuser ? 'Башкаруу панели' : 'Каттоо өтүнмөлөрү'}</Text><Text style={s.manageCaption}>{user.is_superuser ? 'Өтүнмөлөр жана колдонуучулар' : (user.role === 'deputy' ? `Аскер бөлүк ${user.military_unit} · колдонуучулар` : 'Өз курстарыңызга катталгандар')}</Text></View><MaterialCommunityIcons name="chevron-right" size={24} color="#C9E4D8" /></Pressable>}
        <Text style={s.sectionHeading}>Даярдоо бөлүмдөрү</Text>
        <View style={s.grid}>
          <IconTile icon="clipboard-check-outline" color="#2f8a5b" label="Тесттердин жыйынтыгы" onPress={() => setPersonalResultsOpen(true)} />
          <IconTile icon="trophy-outline" color="#c08a2b" label="Менин жетишкендиктерим" onPress={() => setAchievementsOpen(true)} />
          {trainingSections.map(item => <IconTile key={item.id} icon={sectionIcons[item.id].icon} color={sectionIcons[item.id].color} label={item.title} onPress={() => selectSection(item.id)} />)}
          <IconTile icon="stethoscope" color="#b3473e" label={user.role === 'doctor' ? 'Пациенттер' : 'Дарыгер'} badge={unread} onPress={() => setDoctorOpen(true)} />
          <IconTile icon="information-outline" color="#3a7d7b" label="Тиркеме жөнүндө" onPress={() => setAboutOpen(true)} />
        </View>
      </>}
    </ScrollView>
    <View style={[s.bottomBar, fullScreen && { display: 'none' }]}>
      {([{ label: 'Башкы бет', icon: 'home-outline', active: sectionId === 'home' && !doctorOpen, action: () => selectSection('home') }, { label: 'Курстар', icon: 'school-outline', active: sectionId === 'courses', action: () => selectSection('courses') }, { label: 'Профиль', icon: 'account-outline', active: false, action: () => setProfileOpen(true) }] as const).map(item => <Pressable key={item.label} accessibilityRole="tab" accessibilityState={{ selected: item.active }} onPress={item.action} style={s.bottomItem}><View style={[s.bottomIcon, item.active && { backgroundColor: colors.primarySoft }]}><MaterialCommunityIcons name={item.icon} size={23} color={item.active ? colors.primary : colors.muted} /></View><Text style={[s.bottomLabel, item.active && { color: colors.primary }]}>{item.label}</Text></Pressable>)}
    </View>
  </View>;
}
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
const sectionIcons: Record<typeof trainingSections[number]['id'], { icon: IconName; color: string }> = {
  command: { icon: 'shield-star-outline', color: '#806c32' },
  physical: { icon: 'run-fast', color: '#2d6f9e' },
  courses: { icon: 'school-outline', color: '#6b4fa0' },
};

function IconTile({ icon, color, label, badge = 0, onPress }: { icon: IconName; color: string; label: string; badge?: number; onPress: () => void }): ReactNode {
  return <Pressable accessibilityRole="button" accessibilityLabel={badge > 0 ? `${label}, ${badge} жаңы` : label} onPress={onPress} style={({ pressed }) => [s.tile, pressed && { opacity: 0.6, transform: [{ scale: 0.96 }] }]}>
    <View style={[s.tileIcon, { backgroundColor: `${color}1f` }]}>
      <MaterialCommunityIcons name={icon} size={26} color={color} />
      {badge > 0 && <View style={s.badge}><Text style={s.badgeText}>{badge > 99 ? '99+' : badge}</Text></View>}
    </View>
    <Text style={s.tileLabel} numberOfLines={3}>{label}</Text>
  </Pressable>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 14, backgroundColor: colors.background }, brand: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }, logo: { width: 34, height: 40 }, brandText: { color: colors.ink, fontSize: 15, fontWeight: '800', letterSpacing: 0.6 }, brandCaption: { color: colors.muted, fontSize: 11, marginTop: 4 }, bell: { width: 44, height: 44, borderRadius: 15, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, bellBadge: { position: 'absolute', top: -4, right: -4, minWidth: 19, height: 19, paddingHorizontal: 4, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.background }, badgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  content: { padding: 20, paddingTop: 8, paddingBottom: 28 }, welcome: { paddingVertical: 12, gap: 10 }, eyebrow: { color: colors.muted, fontSize: 10, fontWeight: '700', letterSpacing: 1.6 }, title: { color: colors.ink, fontSize: 29, fontWeight: '700', letterSpacing: -0.5 }, description: { color: colors.muted, fontSize: 14, lineHeight: 21, maxWidth: 340 }, studyBadge: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10, backgroundColor: colors.primarySoft, marginTop: 3 }, studyText: { color: colors.primary, fontSize: 12, fontWeight: '600' },
  manageCard: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: colors.primaryDark, padding: 18, borderRadius: 22, marginTop: 14 }, manageIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#FFFFFF18', alignItems: 'center', justifyContent: 'center' }, manageTitle: { color: '#FFF', fontSize: 16, fontWeight: '700' }, manageCaption: { color: '#C9E4D8', fontSize: 12, lineHeight: 18 },
  sectionHeading: { color: colors.ink, fontSize: 18, fontWeight: '700', marginTop: 28, marginBottom: 14 }, grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }, tile: { width: '48%', minHeight: 128, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 13 }, tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, tileLabel: { color: colors.ink, fontSize: 14, fontWeight: '600', lineHeight: 20 }, badge: { position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface },
  bottomBar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 7, paddingBottom: 7 }, bottomItem: { flex: 1, alignItems: 'center', gap: 4 }, bottomIcon: { width: 58, height: 32, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, bottomLabel: { fontSize: 10, fontWeight: '600', color: colors.muted },
});
