import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, Profile } from '../../shared/api';
import { colors } from '../../shared/theme';

export type EditableAccount = { id: number; email: string; study_number: string; full_name?: string };
export function UserAccountEditor({ account, token, onClose, onSaved, onSelfSaved }: { account: EditableAccount; token: string; onClose: () => void; onSaved: () => void; onSelfSaved?: (user: Profile, token: string) => Promise<void> }) {
  const [original, setOriginal] = useState(account);
  const [name, setName] = useState(account.full_name ?? '');
  const [studyNumber, setStudyNumber] = useState(account.study_number);
  const [email, setEmail] = useState(account.email);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [operatorPassword, setOperatorPassword] = useState('');
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const saving = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const insets = useSafeAreaInsets();
  const sensitive = email.trim().toLowerCase() !== original.email || password.length > 0;
  const changed = name.trim() !== (original.full_name ?? '') || (!!onSelfSaved && studyNumber.trim() !== original.study_number) || email.trim().toLowerCase() !== original.email || password.length > 0;
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    api<EditableAccount>(onSelfSaved ? 'me' : `admin/users/${account.id}`, {}, token).then(value => {
      if (active) { setOriginal(value); setName(value.full_name ?? ''); setStudyNumber(value.study_number); setEmail(value.email); setReady(true); }
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Маалымат жүктөлгөн жок.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [account.id, token, revision, !!onSelfSaved]);
  const reveal = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    if (!input) return;
    scroll.current?.getNativeScrollRef()?.measureInWindow((_x, top, _width, height) => input.measureInWindow((_ix, y, _iw, h) => {
      const overflow = y + h - Math.min(top + height, Keyboard.metrics()?.screenY ?? Infinity) + 16;
      const adjustment = overflow > 0 ? overflow : Math.min(0, y - top - 16);
      if (adjustment !== 0) scroll.current?.scrollTo({ y: Math.max(0, offset.current + adjustment), animated: true });
    }));
  }, []);
  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidShow', () => requestAnimationFrame(reveal));
    return () => listener.remove();
  }, [reveal]);
  async function save() {
    if (saving.current || !ready || !changed) return;
    setError('');
    if (password && (password.length < 8 || password !== confirm)) { setError('Жаңы сырсөз кеминде 8 белгиден туруп, эки талаада бирдей болушу керек.'); return; }
    if (sensitive && !operatorPassword) { setError('Өзгөртүүнү ырастоо үчүн өзүңүздүн сырсөзүңүздү киргизиңиз.'); return; }
    const body: Record<string, string> = {};
    if (name.trim() !== (original.full_name ?? '')) body.full_name = name.trim();
    if (onSelfSaved && studyNumber.trim() !== original.study_number) body.study_number = studyNumber.trim();
    if (email.trim().toLowerCase() !== original.email) body.email = email.trim().toLowerCase();
    if (password) body.new_password = password;
    if (sensitive) body.operator_password = operatorPassword;
    saving.current = true; setBusy(true);
    try {
      if (onSelfSaved) {
        const result = await api<{ user: Profile; token: string }>('me', { method: 'PATCH', body: JSON.stringify(body) }, token);
        await onSelfSaved(result.user, result.token);
      } else await api(`admin/users/${account.id}`, { method: 'PATCH', body: JSON.stringify(body) }, token);
      onSaved();
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Сакталган жок.'); }
    finally { saving.current = false; setBusy(false); }
  }
  function field(label: string, value: string, update: (value: string) => void, secret = false) {
    return <View key={label} style={s.field}><Text style={s.label}>{label}</Text><View style={s.inputRow}><TextInput accessibilityLabel={label} value={value} onChangeText={update} editable={ready && !busy} secureTextEntry={secret && !visible[label]} autoComplete="off" importantForAutofill="no" autoCapitalize={secret || label.includes('Email') ? 'none' : 'words'} autoCorrect={false} keyboardType={label.includes('Email') ? 'email-address' : 'default'} maxLength={secret ? (label === 'Сиздин учурдагы сырсөзүңүз' ? 4096 : 128) : label.includes('Email') ? 254 : 150} onFocus={() => { if (Keyboard.isVisible()) requestAnimationFrame(reveal); }} style={[s.input, secret && { paddingRight: 48 }]} />{secret && <Pressable accessibilityRole="button" accessibilityLabel={visible[label] ? 'Сырсөздү жашыруу' : 'Сырсөздү көрсөтүү'} disabled={busy} onPress={() => setVisible(current => ({ ...current, [label]: !current[label] }))} style={s.eye}><MaterialCommunityIcons name={visible[label] ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.primary} /></Pressable>}</View></View>;
  }
  return <Modal visible transparent animationType="slide" onRequestClose={() => { if (!busy) onClose(); }} statusBarTranslucent><KeyboardAvoidingView style={s.overlay} behavior="padding">
    <View accessibilityViewIsModal style={[s.panel, { paddingBottom: Math.max(16, insets.bottom) }]}>
      <View style={s.header}><View style={{ flex: 1, gap: 5 }}><Text style={s.title}>Аккаунтту өзгөртүү</Text><Text style={s.hint}>Окуу № {account.study_number}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Жабуу" disabled={busy} onPress={onClose} style={s.close}><MaterialCommunityIcons name="close" size={23} color={colors.ink} /></Pressable></View>
      <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="none" onScroll={event => { offset.current = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} onLayout={() => { if (Keyboard.isVisible()) requestAnimationFrame(reveal); }}>
        {loading && <ActivityIndicator color={colors.primary} />}
        {field('Аты-жөнү', name, setName)}
        {onSelfSaved && field('Окуу номери', studyNumber, setStudyNumber)}
        {field('Gmail / Email — кирүү логини', email, setEmail)}
        <Text style={s.hint}>{onSelfSaved ? 'Почта же сырсөз өзгөрсө, башка түзмөктөрдөн кайра кирүү керек.' : 'Почта же сырсөз өзгөрсө, колдонуучу аккаунтка кайра кирет.'}</Text>
        {field('Жаңы сырсөз', password, setPassword, true)}
        <Text style={s.hint}>Сырсөздү өзгөртпөсөңүз, бул талааны бош калтырыңыз.</Text>
        {field('Жаңы сырсөздү кайталаңыз', confirm, setConfirm, true)}
        {field('Сиздин учурдагы сырсөзүңүз', operatorPassword, setOperatorPassword, true)}
        <Text style={s.hint}>{onSelfSaved ? 'Почта же сырсөз өзгөрсө, учурдагы сырсөзүңүз менен ырастаңыз.' : 'Почта же сырсөз өзгөрсө, ырастоо үчүн өзүңүздүн сырсөзүңүз керек. Колдонуучунун эски сырсөзү талап кылынбайт.'}</Text>
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {!loading && !ready && <Pressable onPress={() => setRevision(value => value + 1)}><Text style={s.link}>Кайра жүктөө</Text></Pressable>}
      </ScrollView>
      <Pressable accessibilityRole="button" disabled={busy || loading || !ready || !changed} onPress={() => { void save(); }} style={[s.save, (busy || !ready || !changed) && { opacity: 0.5 }]}>{busy ? <ActivityIndicator color="#FFF" /> : <Text style={s.saveText}>Өзгөртүүлөрдү сактоо</Text>}</Pressable>
    </View>
  </KeyboardAvoidingView></Modal>;
}
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142D2866' }, panel: { flex: 1, maxHeight: '94%', paddingHorizontal: 20, backgroundColor: colors.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26 }, header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 20 }, title: { fontSize: 21, fontWeight: '700', color: colors.ink }, hint: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6 }, close: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }, field: { marginTop: 16 }, label: { fontSize: 13, fontWeight: '600', color: colors.ink, marginBottom: 8 }, inputRow: { position: 'relative' }, input: { minHeight: 52, padding: 14, borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: '#FBFCFC', color: colors.ink, fontSize: 14 }, eye: { position: 'absolute', top: 0, right: 0, bottom: 0, width: 46, alignItems: 'center', justifyContent: 'center' }, error: { color: colors.danger, fontSize: 13, lineHeight: 20, marginTop: 16 }, link: { color: colors.primary, marginTop: 12, fontWeight: '600' }, save: { backgroundColor: colors.primary, minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 10 }, saveText: { color: '#FFF', fontSize: 14, fontWeight: '700' } });
