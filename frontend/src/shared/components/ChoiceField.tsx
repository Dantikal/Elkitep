import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { EmptyState, SearchField } from './Interface';

type Option = { value: string; label: string; description?: string };
export function ChoiceField({ label, value, options, onChange, placeholder = 'Тандаңыз', disabled = false, initiallyOpen = false }: { label: string; value: string | null; options: Option[]; onChange: (value: string) => void; placeholder?: string; disabled?: boolean; initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();
  const selected = options.find(option => option.value === value);
  const filtered = options.filter(option => `${option.label} ${option.description ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`} disabled={disabled} onPress={() => { setQuery(''); setOpen(true); }} style={[s.control, disabled && { opacity: 0.6 }]}><View style={{ flex: 1 }}><Text style={[s.value, !selected && { color: colors.muted }]}>{selected?.label ?? placeholder}</Text>{!!selected?.description && <Text style={s.description}>{selected.description}</Text>}</View><MaterialCommunityIcons name="chevron-down" size={22} color={colors.muted} /></Pressable>
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Жабуу" onPress={() => setOpen(false)} />
        <View accessibilityViewIsModal style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={s.handle} /><View style={s.header}><Text style={s.title}>{label}</Text><Pressable accessibilityRole="button" accessibilityLabel="Жабуу" onPress={() => setOpen(false)} style={s.close}><MaterialCommunityIcons name="close" size={22} color={colors.ink} /></Pressable></View>
          <SearchField value={query} onChange={setQuery} placeholder="Тизмеден издөө" />
          <FlatList data={filtered} keyExtractor={option => option.value} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingVertical: 12 }} ListEmptyComponent={<EmptyState title="Табылган жок" description="Башка сөз менен издеп көрүңүз." icon="magnify" />} renderItem={({ item }) => <Pressable accessibilityRole="radio" accessibilityState={{ checked: value === item.value }} onPress={() => { onChange(item.value); setOpen(false); }} style={[s.option, value === item.value && { backgroundColor: colors.primarySoft }]}><View style={{ flex: 1 }}><Text style={s.optionLabel}>{item.label}</Text>{!!item.description && <Text style={s.description}>{item.description}</Text>}</View><MaterialCommunityIcons name={value === item.value ? 'check-circle' : 'circle-outline'} size={22} color={value === item.value ? colors.primary : colors.border} /></Pressable>} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  </View>;
}

const s = StyleSheet.create({ field: { marginTop: 18 }, label: { color: colors.ink, fontSize: 13, fontWeight: '600', marginBottom: 8 }, control: { minHeight: 54, flexDirection: 'row', gap: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: colors.surface, padding: 14 }, value: { color: colors.ink, fontSize: 14, lineHeight: 20 }, description: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 }, overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142D2866' }, sheet: { height: '75%', backgroundColor: colors.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20 }, handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginTop: 12 }, header: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 }, title: { color: colors.ink, fontWeight: '700', fontSize: 20, flex: 1 }, close: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }, option: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 16, minHeight: 58, borderRadius: 14, marginBottom: 4 }, optionLabel: { color: colors.ink, fontSize: 15, lineHeight: 21 },
});
