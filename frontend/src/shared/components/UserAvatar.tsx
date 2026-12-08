import { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '../api';
import { colors } from '../theme';

type AvatarUser = { id?: number; email: string; full_name?: string; has_photo?: boolean };
export function UserAvatar({ user, token, size = 44, photoPath }: { user: AvatarUser; token: string; size?: number; photoPath?: string }) {
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const uri = `${API_URL}/${photoPath ?? `photo/?user=${user.id ?? 'self'}`}`;
  useEffect(() => { setFailed(false); setOpen(false); }, [uri, token, user.has_photo]);
  const source = { uri, headers: { Authorization: `Token ${token}` } };
  const available = user.has_photo !== false && !failed;
  const dimensions = { width: size, height: size, borderRadius: size * 0.3 };
  return <>
    <Pressable accessibilityRole={available ? 'button' : undefined} accessibilityLabel={available ? 'Сүрөттү чоңойтуу' : 'Профиль сүрөтү жок'} disabled={!available} onPress={event => { event.stopPropagation(); setOpen(true); }} style={[s.frame, dimensions]}>
      {available ? <Image accessibilityLabel="Профиль сүрөтү" source={source} onError={() => setFailed(true)} style={dimensions} /> : <Text style={[s.initial, { fontSize: size * 0.32 }]}>{(user.full_name?.trim() || user.email).slice(0, 2).toUpperCase()}</Text>}
    </Pressable>
    {open && <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => setOpen(false)}><View style={[s.viewer, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={s.header}><Text numberOfLines={2} style={s.name}>{user.full_name || user.email}</Text><Pressable accessibilityRole="button" accessibilityLabel="Сүрөттү жабуу" onPress={() => setOpen(false)} style={s.close}><MaterialCommunityIcons name="close" size={28} color="#FFF" /></Pressable></View>
      <Image source={source} resizeMode="contain" style={{ flex: 1, width: '100%' }} accessibilityLabel="Чоңойтулган профиль сүрөтү" />
    </View></Modal>}
  </>;
}
const s = StyleSheet.create({ frame: { backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, initial: { color: colors.primary, fontWeight: '700' }, viewer: { flex: 1, backgroundColor: '#101A17' }, header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 12 }, name: { flex: 1, color: '#FFF', fontSize: 16, fontWeight: '600' }, close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' } });
