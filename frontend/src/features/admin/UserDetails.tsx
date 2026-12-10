import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../shared/api';
import { colors } from '../../shared/theme';
import { UserAvatar } from '../../shared/components/UserAvatar';
import { LearningReport, LearningResult, ModuleDot } from '../../shared/components/LearningReport';
import { StatusBadge } from '../../shared/components/Interface';
import { EditableAccount } from './UserAccountEditor';

type Person = EditableAccount & { role: string; training_category: string; military_unit?: string; has_photo?: boolean; modules_passed?: boolean; status: 'approved' | 'pending' | 'rejected'; date_joined?: string; learning?: LearningResult };
export function UserDetails({ person, unit, token, roleTitle, teamCount, onTeam, onEdit, onDelete, deleting, onClose }: { person: Person; unit?: string; token: string; roleTitle: string; teamCount: number; onTeam: () => void; onEdit: () => void; onDelete: () => void; deleting: boolean; onClose: () => void }) {
  const [detail, setDetail] = useState<Person>(person);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    let active = true; setLoading(true); setError('');
    api<Person>(`admin/users/${person.id}`, {}, token).then(result => { if (active) setDetail(result); }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Жыйынтыктар жүктөлгөн жок.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [person.id, token, revision]);
  return <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}><View style={s.overlay}><View style={[s.panel, { marginTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) }]}>
    <View style={s.heading}><Text style={s.title}>Колдонуучунун маалыматы</Text><Pressable accessibilityRole="button" accessibilityLabel="Жабуу" style={s.close} onPress={onClose}><MaterialCommunityIcons name="close" size={24} color={colors.ink} /></Pressable></View>
    <ScrollView contentContainerStyle={{ gap: 18, paddingBottom: 20 }}>
      <View style={s.identity}><UserAvatar user={detail} token={token} size={72} photoPath={`admin/applications/${person.id}/photo/`} /><View style={{ flex: 1, gap: 8 }}><Text style={s.name}>{detail.full_name || detail.study_number}</Text><View style={s.role}><ModuleDot passed={detail.modules_passed} /><Text style={s.text}>{roleTitle}</Text></View><StatusBadge status={detail.status} /></View></View>
      <View style={s.info}>{[{ label: 'Аты-жөнү', value: detail.full_name || 'Көрсөтүлгөн эмес' }, { label: 'Gmail / Email', value: detail.email }, { label: 'Окуу номери', value: detail.study_number }, { label: 'Аскер бөлүк', value: detail.military_unit || unit || '—' }, { label: 'Категория', value: detail.training_category === 'officers' ? 'Офицерлер' : 'Прапорщиктер жана сержанттар' }, ...(detail.date_joined ? [{ label: 'Катталган күнү', value: new Date(detail.date_joined).toLocaleDateString('ru-RU') }] : [])].map(field => <View key={field.label} style={{ gap: 4 }}><Text style={s.label}>{field.label}</Text><Text selectable style={s.text}>{field.value}</Text></View>)}</View>
      {person.role === 'deputy' && <Pressable style={s.team} onPress={onTeam}><Text style={s.link}>Бөлүктүн кызматкерлери · {teamCount} →</Text></Pressable>}
      {loading ? <ActivityIndicator color={colors.primary} /> : error ? <Pressable onPress={() => setRevision(value => value + 1)}><Text style={{ color: colors.danger }}>{error} · Кайра жүктөө</Text></Pressable> : detail.learning ? <LearningReport result={detail.learning} /> : <Text style={s.label}>Жыйынтыктар жеткиликсиз. Кайра жүктөңүз.</Text>}
    </ScrollView>
    <Pressable style={s.edit} accessibilityRole="button" onPress={onEdit}><MaterialCommunityIcons name="pencil-outline" size={18} color="#FFF" /><Text style={s.editText}>Аты-жөнү, почта жана сырсөз</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={deleting} onPress={onDelete} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>{deleting ? <ActivityIndicator color={colors.danger} /> : <Text style={{ color: colors.danger, fontWeight: '700' }}>Колдонуучуну өчүрүү</Text>}</Pressable>
  </View></View></Modal>;
}
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142D2866' }, panel: { flex: 1, paddingHorizontal: 20, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }, heading: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 }, title: { flex: 1, color: colors.ink, fontSize: 19, fontWeight: '700' }, close: { width: 44, height: 44, backgroundColor: colors.background, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, identity: { flexDirection: 'row', alignItems: 'center', gap: 14 }, name: { color: colors.ink, fontSize: 18, fontWeight: '700' }, role: { flexDirection: 'row', gap: 7, alignItems: 'center' }, text: { color: colors.ink, fontSize: 13, lineHeight: 20, flexShrink: 1 }, info: { backgroundColor: colors.background, padding: 16, borderRadius: 16, gap: 13 }, label: { color: colors.muted, fontSize: 12, lineHeight: 18 }, team: { borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 15 }, link: { color: colors.primary, fontSize: 14, fontWeight: '600' }, edit: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.primary, borderRadius: 14, minHeight: 50 }, editText: { color: '#FFF', fontSize: 13, fontWeight: '700' } });
