import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import { File } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as IntentLauncher from 'expo-intent-launcher';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme';
import { androidApplicationId, AndroidRelease, parseAndroidRelease, updateOrigin } from './release';

type Phase = 'idle' | 'checking' | 'downloading' | 'verifying' | 'ready' | 'installing';
type UpdateContext = { check: (manual?: boolean) => Promise<void>; show: () => void; setPromptsBlocked: (blocked: boolean) => void; phase: Phase; release: AndroidRelease | null; message: string };
const Updates = createContext<UpdateContext | null>(null);
export function useAppUpdates() { const context = useContext(Updates); if (!context) throw new Error('AppUpdateProvider is required'); return context; }

export function AppUpdateProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>('idle');
  const [release, setRelease] = useState<AndroidRelease | null>(null);
  const [message, setMessage] = useState('');
  const [visible, setVisible] = useState(false);
  const [promptsBlocked, setPromptsBlocked] = useState(false);
  const [progress, setProgress] = useState(0);
  const locked = useRef(false);
  const request = useRef<AbortController | null>(null);
  const task = useRef<FileSystem.DownloadResumable | null>(null);
  const downloaded = useRef<{ uri: string; sha256: string } | null>(null);
  const cancelled = useRef(false);
  const prompted = useRef<number | null>(null);
  const supported = Platform.OS === 'android' && Application.applicationId === androidApplicationId;

  async function check(manual = true) {
    if (locked.current) return;
    if (!supported) { if (manual) setMessage('Жаңыртууну орнотулган Android тиркемесинен текшериңиз.'); return; }
    locked.current = true; setPhase('checking'); if (manual) setMessage('');
    const controller = new AbortController(); request.current = controller;
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`${updateOrigin}/downloads/android-latest.json?t=${Date.now()}`, { signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Жаңыртуу текшерилген жок. Кайра аракет кылыңыз.');
      const next = parseAndroidRelease(await response.json());
      const installed = Number(Application.nativeBuildVersion);
      if (!Number.isSafeInteger(installed) || installed < 1) throw new Error('Тиркеменин версиясы аныкталган жок.');
      if (next.versionCode <= installed) { setRelease(null); if (manual) setMessage('Сизде акыркы версия орнотулган.'); return; }
      setRelease(next); setMessage(`Жаңы версия: ${next.version}`);
      if (manual || prompted.current !== next.versionCode) { prompted.current = next.versionCode; setVisible(true); }
    } catch (error) {
      if (manual) setMessage(controller.signal.aborted ? 'Сервер жооп берген жок. Кайра аракет кылыңыз.' : error instanceof Error ? error.message : 'Жаңыртуу текшерилген жок.');
    } finally { clearTimeout(timeout); request.current = null; locked.current = false; setPhase('idle'); }
  }

  async function installer(uri: string) {
    setPhase('installing');
    setMessage('Android терезесинде орнотууну ырастаңыз. Уруксат суралса, ушул тиркемеден орнотууга уруксат бериңиз.');
    try {
      const contentUri = await FileSystem.getContentUriAsync(uri);
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: contentUri, type: 'application/vnd.android.package-archive', flags: 1 });
    } catch { setMessage('Орнотуу ачылган жок. «Орнотуу» баскычын кайра басыңыз.'); }
    finally { setPhase('ready'); }
  }

  async function update() {
    if (locked.current || !release || !supported) return;
    locked.current = true; cancelled.current = false;
    if (downloaded.current?.sha256 === release.sha256) {
      try { await installer(downloaded.current.uri); } finally { locked.current = false; }
      return;
    }
    let uri: string | null = null;
    let timedOut = false; let oversized = false;
    const timeout = setTimeout(() => { timedOut = true; void task.current?.cancelAsync().catch(() => undefined); }, 120000);
    try {
      if (!FileSystem.cacheDirectory) throw new Error('Жүктөө үчүн орун жеткиликтүү эмес.');
      const directory = `${FileSystem.cacheDirectory}updates/`;
      await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
      // Only this app's update cache is cleared; user documents stay untouched.
      for (const name of await FileSystem.readDirectoryAsync(directory)) {
        if (/^kutbilim-\d+\.apk$/.test(name)) await FileSystem.deleteAsync(directory + name, { idempotent: true });
      }
      downloaded.current = null;
      uri = `${directory}kutbilim-${release.versionCode}.apk`;
      setPhase('downloading'); setProgress(0); setMessage('Жаңыртуу жүктөлүүдө…');
      const download = FileSystem.createDownloadResumable(release.apkUrl, uri, {}, data => {
        if (data.totalBytesWritten > release.size) { oversized = true; void task.current?.cancelAsync().catch(() => undefined); return; }
        setProgress(Math.min(1, data.totalBytesWritten / release.size));
      });
      task.current = download;
      const result = await download.downloadAsync();
      clearTimeout(timeout); task.current = null;
      if (timedOut) throw new Error('Жүктөө убактысы бүттү. Интернетти текшерип, кайра аракет кылыңыз.');
      if (oversized) throw new Error('Файлдын өлчөмү туура эмес. Кайра жүктөңүз.');
      if (cancelled.current || !result) throw new Error('Жүктөө токтотулду.');
      if (result.status !== 200) throw new Error('Жаңыртуу жүктөлгөн жок. Кайра аракет кылыңыз.');
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists || info.size !== release.size) throw new Error('Файл толук жүктөлгөн жок. Кайра аракет кылыңыз.');
      setPhase('verifying'); setMessage('Файл текшерилүүдө…');
      const bytes = new Uint8Array(await new File(uri).arrayBuffer());
      const hash = Array.from(new Uint8Array(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes))).map(value => value.toString(16).padStart(2, '0')).join('');
      if (hash !== release.sha256) throw new Error('Файлдын текшерүүсү өтпөдү. Кайра жүктөңүз.');
      downloaded.current = { uri, sha256: hash };
      await installer(uri);
    } catch (error) {
      if (uri && !downloaded.current) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
      setPhase('idle');
      setMessage(cancelled.current ? 'Жүктөө токтотулду.' : timedOut ? 'Жүктөө убактысы бүттү. Кайра аракет кылыңыз.' : error instanceof Error ? error.message : 'Жаңыртуу жүктөлгөн жок.');
    } finally { clearTimeout(timeout); task.current = null; locked.current = false; }
  }
  async function cancel() { cancelled.current = true; await task.current?.cancelAsync().catch(() => undefined); }
  useEffect(() => {
    const timer = setTimeout(() => { void check(false); }, 2000);
    return () => { clearTimeout(timer); request.current?.abort(); void task.current?.cancelAsync().catch(() => undefined); };
  }, []);
  const busy = phase === 'downloading' || phase === 'verifying' || phase === 'installing';
  return <Updates.Provider value={{ check, phase, release, message, setPromptsBlocked, show: () => setVisible(true) }}>{children}
    <Modal visible={visible && !promptsBlocked} transparent animationType="slide" statusBarTranslucent onRequestClose={() => { if (!busy) setVisible(false); }}>
      <View style={s.overlay}><View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <View style={s.heading}><View style={s.icon}><MaterialCommunityIcons name="cellphone-arrow-down" size={28} color={colors.primary} /></View><View style={{ flex: 1 }}><Text style={s.title}>Жаңыртуу бар</Text><Text style={s.detail}>Жаңы версия: {release?.version}</Text></View></View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 10, paddingBottom: 18 }}>
          {release?.notes.map((note, index) => <Text key={index} style={s.detail}>• {note}</Text>)}
          <Text style={s.detail}>{release ? `${(release.size / 1048576).toFixed(1)} МБ · ` : ''}Аккаунтуңуз сакталат. Android орнотууну ырастоону сурайт.</Text>
          {phase === 'downloading' && <><View style={s.track}><View style={[s.progress, { width: `${Math.round(progress * 100)}%` }]} /></View><Text style={s.detail}>{Math.round(progress * 100)}%</Text></>}
          {!!message && <Text accessibilityRole="alert" style={s.detail}>{message}</Text>}
        </ScrollView>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => { void update(); }} style={[s.primary, busy && { opacity: 0.65 }]}>{busy ? <ActivityIndicator color="#FFF" /> : <Text style={s.primaryText}>{phase === 'ready' ? 'Орнотуу' : 'Жаңыртуу'}</Text>}</Pressable>
        {phase === 'downloading' ? <Pressable onPress={() => { void cancel(); }} style={s.later}><Text style={s.laterText}>Жүктөөнү токтотуу</Text></Pressable> : !busy && <Pressable onPress={() => setVisible(false)} style={s.later}><Text style={s.laterText}>Кийинчерээк</Text></Pressable>}
      </View></View>
    </Modal>
  </Updates.Provider>;
}
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#142D2866' }, sheet: { maxHeight: '80%', backgroundColor: colors.surface, padding: 24, borderTopLeftRadius: 26, borderTopRightRadius: 26 }, heading: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 20 }, icon: { width: 54, height: 54, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }, title: { color: colors.ink, fontSize: 22, fontWeight: '700', marginBottom: 5 }, detail: { color: colors.muted, fontSize: 13, lineHeight: 20 }, track: { height: 8, borderRadius: 4, backgroundColor: colors.primarySoft, overflow: 'hidden', marginTop: 8 }, progress: { height: 8, backgroundColor: colors.primary }, primary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, primaryText: { color: '#FFF', fontSize: 15, fontWeight: '700' }, later: { minHeight: 48, alignItems: 'center', justifyContent: 'center' }, laterText: { color: colors.primary, fontSize: 14, fontWeight: '600' } });
