import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { api, Profile } from '../../shared/api';
import { appName, logoSource } from '../../shared/branding';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ChoiceField } from '../../shared/components/ChoiceField';
import { colors } from '../../shared/theme';
import { AppUpdateCard } from '../../shared/components/AppUpdateCard';

import { militaryUnits } from '../../shared/units';
type Props = { onLogin: (token: string, user: Profile) => Promise<void> };
type RegistrationCourse = { id: number; title: string; head_study_number: string };
export function AuthScreen({ onLogin }: Props) {
  const insets = useSafeAreaInsets();
  const scrollView = useRef<ScrollView>(null);
  const scrollOffset = useRef(0);
  const revealFocusedInput = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!input) return;
    scrollView.current?.getNativeScrollRef()?.measureInWindow((_x, viewportTop, _width, viewportHeight) => {
      input.measureInWindow((_inputX, inputTop, _inputWidth, inputHeight) => {
        const visibleBottom = Math.min(viewportTop + viewportHeight, Keyboard.metrics()?.screenY ?? Infinity) - 16;
        const bottomOverflow = inputTop + inputHeight - visibleBottom;
        const adjustment = bottomOverflow > 0 ? bottomOverflow : Math.min(0, inputTop - viewportTop - 16);
        if (adjustment !== 0) scrollView.current?.scrollTo({ y: Math.max(0, scrollOffset.current + adjustment), animated: true });
      });
    });
  }, []);
  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => requestAnimationFrame(revealFocusedInput));
    return () => subscription.remove();
  }, [revealFocusedInput]);
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const formAnimation = useRef(new Animated.Value(1)).current;
  const tabAnimation = useRef(new Animated.Value(0)).current;
  const [tabsWidth, setTabsWidth] = useState(0);
  useEffect(() => {
    formAnimation.setValue(0);
    const animation = Animated.parallel([
      Animated.timing(formAnimation, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(tabAnimation, { toValue: tab === 'login' ? 0 : 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [tab, formAnimation, tabAnimation]);
  const [trainingCategory, setTrainingCategory] = useState<Profile['training_category'] | 'deputy' | null>(null);
  const [registrationRole, setRegistrationRole] = useState<'doctor' | 'course_head' | 'user' | null>(null);
  const [registrationCourses, setRegistrationCourses] = useState<RegistrationCourse[]>([]);
  const [registrationCourse, setRegistrationCourse] = useState<number | null>(null);
  const [coursesLoading, setCoursesLoading] = useState(false);
  const [coursesError, setCoursesError] = useState('');
  const [coursesRevision, setCoursesRevision] = useState(0);
  const hasTrainingCategory = trainingCategory === 'officers' || trainingCategory === 'warrant-sergeants';
  const regularRegistration = hasTrainingCategory && registrationRole === 'user';
  useEffect(() => {
    if (tab !== 'register') return;
    let active = true;
    setCoursesLoading(true); setCoursesError('');
    api<RegistrationCourse[]>('registration-courses').then(rows => { if (active) setRegistrationCourses(rows); })
      .catch(() => { if (active) setCoursesError('Курстар жүктөлгөн жок. Кайра аракет кылыңыз.'); })
      .finally(() => { if (active) setCoursesLoading(false); });
    return () => { active = false; };
  }, [tab, coursesRevision]);
  const [focusedLabel, setFocusedLabel] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [confirm, setConfirm] = useState(''); const [number, setNumber] = useState('');
  const [unit, setUnit] = useState(''); const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [success, setSuccess] = useState('');
  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (!result.canceled) {
        const selected = result.assets[0];
        if (selected.fileSize && selected.fileSize > 5 * 1024 * 1024) { setError('Сүрөт 5 МБ ашпашы керек.'); return; }
        setPhoto(selected); setError('');
      }
    } catch { setError('Сүрөт тандоо мүмкүн болгон жок.'); }
  }
  async function submit() {
    if (busy) return;
    setError(''); setSuccess('');
    if (!(tab === 'register' ? /^[^\s@]+@gmail\.com$/i.test(email.trim()) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) || !password) { setError('Gmail жана сырсөздү туура киргизиңиз.'); return; }
    if (tab === 'register' && (!number.trim() || !unit.trim() || !photo || !trainingCategory)) { setError('Бардык талааларды толтуруп, сүрөт тандаңыз.'); return; }
    if (tab === 'register' && hasTrainingCategory && !registrationRole) { setError('Дарыгер, окутуучу же окуучу экениңизди тандаңыз.'); return; }
    if (tab === 'register' && (password.length < 8 || password !== confirm)) { setError('Сырсөз кеминде 8 белгиден туруп, эки талаада бирдей болушу керек.'); return; }
    setBusy(true);
    try {
      if (tab === 'login') {
        const result = await api<{ token: string; user: Profile }>('login', { method: 'POST', body: JSON.stringify({ email: email.trim(), password }) });
        await onLogin(result.token, result.user);
      } else {
        const form = new FormData();
        const role = trainingCategory === 'deputy' ? 'deputy' : registrationRole!;
        const category = trainingCategory === 'deputy' ? 'officers' : trainingCategory!;
        form.append('full_name', fullName.trim()); form.append('role', role); form.append('training_category', category); form.append('email', email.trim()); form.append('password', password); form.append('study_number', number.trim()); form.append('military_unit', unit.trim());
        if (role === 'user' && registrationCourse !== null) form.append('registration_course', String(registrationCourse));
        form.append('photo', { uri: photo!.uri, name: photo!.fileName || 'profile.jpg', type: photo!.mimeType || 'image/jpeg' } as unknown as Blob);
        const result = await api<{ message: string }>('register', { method: 'POST', body: form });
        setFullName(''); setSuccess(result.message); setVisiblePasswords({}); setPassword(''); setConfirm(''); setPhoto(null); setNumber(''); setUnit(''); setTrainingCategory(null); setRegistrationRole(null); setRegistrationCourse(null); setTab('login');
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Ката кетти.'); }
    finally { setBusy(false); }
  }
  const field = (label: string, value: string, update: (v: string) => void, secure = false, isEmail = false) => <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <View style={s.inputRow}>
      <TextInput accessibilityLabel={label} editable={!busy} style={[s.input, secure && s.passwordInput, focusedLabel === label && s.inputFocused]} value={value} onChangeText={update} onFocus={() => { setFocusedLabel(label); requestAnimationFrame(revealFocusedInput); }} onBlur={() => setFocusedLabel(null)} secureTextEntry={secure && !visiblePasswords[label]} autoCapitalize="none" autoCorrect={false} keyboardType={isEmail ? 'email-address' : 'default'} placeholder={isEmail ? 'example@gmail.com' : label} placeholderTextColor="#91a097" />
      {secure && <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${visiblePasswords[label] ? 'Сырсөздү жашыруу' : 'Сырсөздү көрсөтүү'}`} accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => setVisiblePasswords(previous => ({ ...previous, [label]: !previous[label] }))} style={s.visibilityButton}><MaterialCommunityIcons name={visiblePasswords[label] ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.primary} /></Pressable>}
    </View>
  </View>;
  return <KeyboardAvoidingView style={s.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={insets.top}><ScrollView ref={scrollView} style={{ flex: 1 }} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} onLayout={() => { if (Keyboard.isVisible()) requestAnimationFrame(revealFocusedInput); }}>
    <View style={s.authBrand}>{logoSource && <Image source={logoSource} style={s.logo} resizeMode="contain" />}<View style={{ flex: 1 }}><Text style={s.brand}>{appName}</Text><Text style={s.brandCaption}>Окуу жана даярдоо платформасы</Text></View></View>
    <View style={s.card}><View style={s.tabs} onLayout={event => setTabsWidth(event.nativeEvent.layout.width)}>
      <Animated.View pointerEvents="none" style={[s.tabIndicator, { width: Math.max(0, (tabsWidth - 8) / 2), transform: [{ translateX: tabAnimation.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, (tabsWidth - 8) / 2)] }) }] }]} />{(['login', 'register'] as const).map(t => <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === t }} disabled={busy} key={t} onPress={() => { setTab(t); setVisiblePasswords({}); setError(''); setSuccess(''); }} style={s.tab}><Text style={[s.tabText, tab === t && s.activeText]}>{t === 'login' ? 'Кирүү' : 'Каттоо'}</Text></Pressable>)}</View>
      <Animated.View style={{ opacity: formAnimation, transform: [{ translateY: formAnimation.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <Text style={s.heading}>{tab === 'login' ? 'Кош келиңиз!' : 'Каттоо өтүнмөсү'}</Text><Text style={s.hint}>{tab === 'login' ? 'Билим берүү платформаңызга кириңиз' : 'Өтүнмөңүз текшерүүгө жөнөтүлөт'}</Text>
      {success ? <Text accessibilityRole="alert" style={s.success}>{success}</Text> : null}
      {tab === 'register' && <>
        {field('Аты-жөнү (милдеттүү эмес)', fullName, setFullName)}
        <ChoiceField label="Категория" value={trainingCategory} disabled={busy} onChange={value => { setTrainingCategory(value as NonNullable<typeof trainingCategory>); setRegistrationRole(null); setRegistrationCourse(null); }} options={[{ value: 'officers', label: 'Офицерлер' }, { value: 'warrant-sergeants', label: 'Прапорщиктер жана сержанттар' }, { value: 'deputy', label: 'Аскер бөлүгүнүн күжүрмөн даярдоо боюнча орун басары' }]} />
        {hasTrainingCategory && <ChoiceField key={trainingCategory} initiallyOpen label="Сиз кимсиз?" value={registrationRole} disabled={busy} onChange={value => { setRegistrationRole(value as NonNullable<typeof registrationRole>); setRegistrationCourse(null); }} options={[{ value: 'doctor', label: 'Дарыгер' }, { value: 'course_head', label: 'Окутуучу', description: 'Курстун башчысы' }, { value: 'user', label: 'Окуучу' }]} />}
        {field('Окуу номери', number, setNumber)}
        <ChoiceField label="Аскер бөлүк" value={unit || null} disabled={busy} onChange={setUnit} options={militaryUnits.map(item => ({ value: item, label: `Аскер бөлүк ${item}` }))} />
        <View style={s.field}><Text style={s.label}>Профиль сүрөтү</Text><Pressable disabled={busy} accessibilityRole="button" onPress={pickPhoto} style={s.photo}>{photo ? <Image source={{ uri: photo.uri }} style={s.avatar} /> : <View style={s.photoIcon}><MaterialCommunityIcons name="camera-plus-outline" size={24} color={colors.primary} /></View>}<View style={{ flex: 1 }}><Text style={s.photoText}>{photo ? 'Сүрөттү өзгөртүү' : 'Сүрөт тандоо'}</Text><Text style={s.hint}>JPEG, PNG, WebP · 5 МБ чейин</Text></View><MaterialCommunityIcons name="chevron-right" size={21} color={colors.muted} /></Pressable></View>
      </>}
      {tab === 'register' && regularRegistration && <>
        <ChoiceField label="Катталуу багыты" value={registrationCourse === null ? 'admin' : String(registrationCourse)} disabled={busy} onChange={value => setRegistrationCourse(value === 'admin' ? null : Number(value))} options={[{ value: 'admin', label: 'Администраторго', description: 'Жалпы каттоо өтүнмөсү' }, ...registrationCourses.map(course => ({ value: String(course.id), label: course.title, description: `Курстун башчысы: ${course.head_study_number}` }))]} />
        {coursesLoading && <ActivityIndicator color={colors.primary} style={{ marginTop: 10 }} />}
        {!!coursesError && <Pressable disabled={busy || coursesLoading} onPress={() => setCoursesRevision(value => value + 1)}><Text style={s.error}>{coursesError}</Text></Pressable>}
        {registrationCourse !== null && <Text style={s.hint}>Өтүнмөңүздү курстун башчысы же администратор карайт.</Text>}
      </>}
      {field('Gmail', email, setEmail, false, true)}{field('Сырсөз', password, setPassword, true)}{tab === 'register' && field('Сырсөздү кайталаңыз', confirm, setConfirm, true)}
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={submit} style={[s.button, busy && { opacity: 0.6 }]}>{busy ? <ActivityIndicator color="white" /> : <Text style={s.buttonText}>{tab === 'login' ? 'Кирүү' : 'Өтүнмөнү жөнөтүү'}  →</Text>}</Pressable>
      <Text style={s.note}>Кирүү өтүнмө ырасталгандан кийин жеткиликтүү.</Text>
      </Animated.View>
    </View><AppUpdateCard /><Text style={s.footer}>БИЛИМ · ТАРТИП · ДАЯРДЫК</Text>
  </ScrollView></KeyboardAvoidingView>;
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingTop: 12, alignItems: 'center', flexGrow: 1 }, authBrand: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%', maxWidth: 460, marginBottom: 24, paddingVertical: 6 }, logo: { width: 42, height: 50 }, brand: { fontSize: 17, fontWeight: '800', letterSpacing: 0.7, color: colors.ink }, brandCaption: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 5 },
  card: { width: '100%', maxWidth: 460, backgroundColor: colors.surface, borderRadius: 24, padding: 20, borderWidth: 1, borderColor: colors.border }, tabs: { flexDirection: 'row', backgroundColor: colors.background, padding: 4, borderRadius: 13, marginBottom: 24 }, tab: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center' }, tabIndicator: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 10, backgroundColor: colors.primary }, tabText: { fontSize: 14, fontWeight: '600', color: colors.muted }, activeText: { color: '#FFF' }, heading: { fontSize: 25, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 }, hint: { fontSize: 12, color: colors.muted, marginTop: 6, lineHeight: 18 },
  field: { marginTop: 18 }, label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 8 }, inputRow: { position: 'relative' }, input: { minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 13, padding: 14, fontSize: 15, color: colors.ink, backgroundColor: '#FBFCFC' }, inputFocused: { borderColor: colors.primary, backgroundColor: colors.surface }, passwordInput: { paddingRight: 52 }, visibilityButton: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 48, justifyContent: 'center', alignItems: 'center' },
  photo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: '#FBFCFC' }, photoIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, photoText: { fontSize: 14, fontWeight: '600', color: colors.ink }, avatar: { width: 42, height: 42, borderRadius: 13 }, button: { backgroundColor: colors.primary, minHeight: 52, padding: 16, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 24 }, buttonText: { color: '#FFF', fontWeight: '700', fontSize: 15 }, note: { fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: 'center', marginTop: 16 }, error: { color: colors.danger, marginTop: 14, fontSize: 13, lineHeight: 20 }, success: { backgroundColor: colors.successSoft, padding: 13, borderRadius: 12, color: colors.success, marginTop: 16, lineHeight: 20 }, footer: { color: colors.muted, fontSize: 9, letterSpacing: 1.6, marginTop: 14, marginBottom: 10 },
});
