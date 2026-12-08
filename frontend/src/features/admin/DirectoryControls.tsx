import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../shared/theme';

export const directoryRoles = [{ value: 'all', label: 'Баары' }, { value: 'officers', label: 'Офицерлер' }, { value: 'warrant-sergeants', label: 'Прапорщик / сержант' }, { value: 'course_head', label: 'Окутуучулар' }, { value: 'doctor', label: 'Дарыгерлер' }] as const;
export const directorySorts = [{ value: 'role', label: 'Ролу боюнча' }, { value: 'name', label: 'Аты-жөнү боюнча' }, { value: 'number', label: 'Окуу номери боюнча' }] as const;
const statuses = [{ value: 'all', label: 'Баары' }, { value: 'pending', label: 'Күтүүдө' }, { value: 'approved', label: 'Ырасталган' }, { value: 'rejected', label: 'Четке кагылган' }] as const;
export type DirectoryRole = typeof directoryRoles[number]['value'];
export type DirectorySort = typeof directorySorts[number]['value'];
type Status = typeof statuses[number]['value'];

export function DirectoryControls({ status, role, sort, descending, count, total, showRoles, onStatus, onRole, onSort, onDescending }: { status: Status; role: DirectoryRole; sort: DirectorySort; descending: boolean; count: number; total: number; showRoles: boolean; onStatus: (v: Status) => void; onRole: (v: DirectoryRole) => void; onSort: (v: DirectorySort) => void; onDescending: (v: boolean) => void }) {
  const [menu, setMenu] = useState<'filter' | 'sort' | null>(null);
  const insets = useSafeAreaInsets();
  const active = Number(status !== 'all') + Number(showRoles && role !== 'all');
  const chip = (value: string, label: string, selected: boolean, onPress: () => void) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={[s.chip, selected && s.selected]}><Text style={[s.chipText, selected && { color: '#FFF' }]}>{label}</Text></Pressable>;
  return <>
    <View style={s.toolbar}>
      <Pressable accessibilityRole="button" onPress={() => setMenu('filter')} style={[s.tool, { flex: 1 }, active > 0 && { borderColor: colors.primary }]}><MaterialCommunityIcons name="filter-variant" size={20} color={colors.primary} /><Text style={[s.toolText, { flexShrink: 1, textAlign: 'center' }]}>Ролу жана абалы{active ? ` · ${active}` : ''}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => setMenu('sort')} style={[s.tool, { flex: 1 }]}><MaterialCommunityIcons name={descending ? 'sort-descending' : 'sort-ascending'} size={20} color={colors.primary} /><Text numberOfLines={2} style={[s.toolText, { flexShrink: 1, textAlign: 'center' }]}>{directorySorts.find(item => item.value === sort)?.label}</Text><MaterialCommunityIcons name="chevron-down" size={17} color={colors.muted} /></Pressable>
    </View>
    <View style={s.summary}><Text style={s.count}>{count} / {total} колдонуучу</Text>{active > 0 && <Pressable accessibilityRole="button" onPress={() => { onStatus('all'); onRole('all'); }} hitSlop={8}><Text style={s.reset}>Баарын көрсөтүү</Text></Pressable>}</View>
    <Modal visible={menu !== null} transparent animationType="slide" onRequestClose={() => setMenu(null)} statusBarTranslucent>
      <View style={s.overlay}><Pressable accessibilityLabel="Жабуу" style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} /><View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
        <View style={s.heading}><Text style={s.title}>{menu === 'filter' ? 'Ролу жана абалы' : 'Иреттөө'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Жабуу" style={s.close} onPress={() => setMenu(null)}><MaterialCommunityIcons name="close" size={23} color={colors.ink} /></Pressable></View>
        <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
          {menu === 'filter' ? <><Text style={s.label}>Абалы</Text><View style={s.chips}>{statuses.map(item => chip(item.value, item.label, status === item.value, () => onStatus(item.value)))}</View>{showRoles && <><Text style={s.label}>Ролу / категориясы</Text><View style={s.chips}>{directoryRoles.map(item => chip(item.value, item.label, role === item.value, () => onRole(item.value)))}</View></>}</> : <>
            {directorySorts.map(item => <Pressable key={item.value} accessibilityRole="radio" accessibilityState={{ checked: sort === item.value }} style={s.option} onPress={() => onSort(item.value)}><Text style={s.optionText}>{item.label}</Text><MaterialCommunityIcons name={sort === item.value ? 'radiobox-marked' : 'radiobox-blank'} size={23} color={sort === item.value ? colors.primary : colors.muted} /></Pressable>)}
            <Text style={s.label}>Багыты</Text><View style={s.chips}>{chip('ascending', 'Өсүү тартиби ↑', !descending, () => onDescending(false))}{chip('descending', 'Кемүү тартиби ↓', descending, () => onDescending(true))}</View>
          </>}
        </ScrollView>
        <Pressable accessibilityRole="button" style={s.done} onPress={() => setMenu(null)}><Text style={s.doneText}>Даяр · {count} колдонуучу</Text></Pressable>
      </View></View>
    </Modal>
  </>;
}
const s = StyleSheet.create({ toolbar: { flexDirection: 'row', gap: 8 }, tool: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12 }, toolText: { color: colors.primary, fontSize: 12, fontWeight: '600' }, summary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 38 }, count: { color: colors.muted, fontSize: 12 }, reset: { color: colors.primary, fontSize: 12, fontWeight: '600' }, overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142D2866' }, sheet: { maxHeight: '80%', paddingHorizontal: 20, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24 }, heading: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 18 }, title: { flex: 1, color: colors.ink, fontSize: 20, fontWeight: '700' }, close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.background }, label: { color: colors.ink, fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 12 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' }, selected: { backgroundColor: colors.primary, borderColor: colors.primary }, chipText: { color: colors.ink, fontSize: 13 }, option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 16, gap: 16 }, optionText: { color: colors.ink, fontSize: 15, flex: 1 }, done: { minHeight: 50, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginBottom: 4 }, doneText: { color: '#FFF', fontSize: 14, fontWeight: '700' } });
