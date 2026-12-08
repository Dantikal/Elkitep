import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Application from 'expo-application';
import { useAppUpdates } from '../updates/AppUpdates';
import { colors } from '../theme';

export function AppUpdateCard() {
  const { check, phase, release, message, show } = useAppUpdates();
  if (Platform.OS !== 'android') return null;
  const busy = phase === 'checking' || phase === 'downloading' || phase === 'verifying' || phase === 'installing';
  return <View style={s.card}>
    <Text style={s.title}>Тиркемени жаңыртуу</Text>
    <Text style={s.detail}>Версия: {Application.nativeApplicationVersion ?? 'иштеп чыгуу'}</Text>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => { if (release) show(); else void check(true); }} style={[s.button, busy && { opacity: 0.6 }]}>{busy ? <ActivityIndicator color={colors.primary} /> : <Text style={s.buttonText}>{release ? `Жаңыртуу · ${release.version}` : 'Жаңыртууну текшерүү'}</Text>}</Pressable>
    {!!message && <Text accessibilityRole="alert" style={s.detail}>{message}</Text>}
  </View>;
}
const s = StyleSheet.create({ card: { width: '100%', maxWidth: 460, alignSelf: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 16, backgroundColor: colors.surface, padding: 18, gap: 10, marginVertical: 18 }, title: { color: colors.ink, fontWeight: '700', fontSize: 16 }, detail: { color: colors.muted, fontSize: 13, lineHeight: 20 }, button: { borderWidth: 1, borderColor: colors.primary, minHeight: 48, padding: 13, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: colors.primary, fontWeight: '600', fontSize: 14 } });
