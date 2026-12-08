import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { colors } from '../theme';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
export function FilterTabs<T extends string>({ options, value, onChange, disabled = false }: { options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void; disabled?: boolean }) {
  const { fontScale } = useWindowDimensions();
  return <View style={{ height: Math.max(48, Math.ceil(20 * fontScale + 24)), flexShrink: 0, marginTop: 4, marginBottom: 14 }}><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ alignItems: 'center', gap: 8 }}>
    {options.map(option => <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected: value === option.value, disabled }} disabled={disabled} onPress={() => onChange(option.value)} style={[s.filter, value === option.value && { backgroundColor: colors.primary, borderColor: colors.primary }]}><Text numberOfLines={1} style={[s.filterText, value === option.value && { color: '#FFF' }]}>{option.label}</Text></Pressable>)}
  </ScrollView></View>;
}
export function StatusBadge({ status }: { status: 'approved' | 'pending' | 'rejected' }) {
  const tone = status === 'approved' ? { color: colors.success, background: colors.successSoft, icon: 'check-circle-outline' as const, text: 'Ырасталган' }
    : status === 'rejected' ? { color: colors.danger, background: colors.dangerSoft, icon: 'close-circle-outline' as const, text: 'Четке кагылган' }
    : { color: colors.warning, background: colors.warningSoft, icon: 'clock-outline' as const, text: 'Күтүүдө' };
  return <View accessibilityLabel={tone.text} style={[s.badge, { backgroundColor: tone.background }]}><MaterialCommunityIcons name={tone.icon} size={14} color={tone.color} /><Text style={[s.badgeText, { color: tone.color }]}>{tone.text}</Text></View>;
}

export function SearchField({ value, onChange, placeholder = 'Издөө' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <View style={s.search}><MaterialCommunityIcons name="magnify" size={21} color={colors.muted} /><TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={s.searchInput} />{!!value && <Pressable accessibilityRole="button" accessibilityLabel="Издөөнү тазалоо" onPress={() => onChange('')} hitSlop={10}><MaterialCommunityIcons name="close-circle" size={18} color={colors.muted} /></Pressable>}</View>;
}

export function EmptyState({ title, description, icon = 'inbox-outline' }: { title: string; description?: string; icon?: IconName }) {
  return <View style={s.empty}><View style={s.emptyIcon}><MaterialCommunityIcons name={icon} size={30} color={colors.primary} /></View><Text style={s.emptyTitle}>{title}</Text>{!!description && <Text style={s.emptyDescription}>{description}</Text>}</View>;
}

export function NavigationCard({ title, description, icon, badge, onPress }: { title: string; description: string; icon: IconName; badge?: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.navigation, pressed && { backgroundColor: colors.primarySoft }]}><View style={s.navigationIcon}><MaterialCommunityIcons name={icon} size={24} color={colors.primary} /></View><View style={{ flex: 1, gap: 5 }}><Text style={s.navigationTitle}>{title}</Text><Text style={s.navigationDescription}>{description}</Text></View>{!!badge && <View style={s.count}><Text style={s.countText}>{badge}</Text></View>}<MaterialCommunityIcons name="chevron-right" size={22} color={colors.muted} /></Pressable>;
}

const s = StyleSheet.create({
  filter: { minHeight: 44, justifyContent: 'center', alignItems: 'center', flexShrink: 0, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }, filterText: { fontSize: 12, lineHeight: 18, includeFontPadding: false, textAlignVertical: 'center', fontWeight: '600', color: colors.primary, flexShrink: 0 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5, alignSelf: 'flex-start' }, badgeText: { fontSize: 11, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, borderRadius: 14, paddingHorizontal: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, searchInput: { flex: 1, color: colors.ink, fontSize: 14, paddingVertical: 12 },
  empty: { alignItems: 'center', paddingVertical: 38, paddingHorizontal: 22, gap: 10 }, emptyIcon: { width: 64, height: 64, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }, emptyTitle: { color: colors.ink, fontSize: 16, fontWeight: '700', textAlign: 'center' }, emptyDescription: { color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  navigation: { flexDirection: 'row', alignItems: 'center', gap: 13, padding: 16, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }, navigationIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, navigationTitle: { color: colors.ink, fontSize: 15, fontWeight: '700', lineHeight: 21 }, navigationDescription: { color: colors.muted, fontSize: 12, lineHeight: 18 }, count: { backgroundColor: colors.primarySoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 }, countText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
});
