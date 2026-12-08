export const updateOrigin = 'https://elkitep.gps.gov.kg';
export const androidApplicationId = 'kg.kutbilim.mobile';
export type AndroidRelease = { version: string; versionCode: number; apkUrl: string; sha256: string; size: number; notes: string[] };

export function parseAndroidRelease(value: unknown): AndroidRelease {
  const fail = () => { throw new Error('Жаңыртуу жөнүндө маалымат туура эмес.'); };
  if (!value || typeof value !== 'object') return fail();
  const data = value as Record<string, unknown>;
  if (typeof data.version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(data.version) ||
      typeof data.versionCode !== 'number' || !Number.isSafeInteger(data.versionCode) || data.versionCode < 1 ||
      typeof data.apkUrl !== 'string' || typeof data.sha256 !== 'string' || !/^[a-f\d]{64}$/i.test(data.sha256) ||
      typeof data.size !== 'number' || !Number.isSafeInteger(data.size) || data.size < 1 || data.size > 128 * 1024 * 1024) return fail();
  let url: URL;
  try { url = new URL(data.apkUrl); } catch { return fail(); }
  if (url.origin !== updateOrigin || url.username || url.password || url.search || url.hash ||
      url.pathname !== `/downloads/kutbilim-${data.version}.apk`) return fail();
  const notes = Array.isArray(data.notes) ? data.notes.filter((item): item is string => typeof item === 'string').slice(0, 5).map(item => item.slice(0, 200)) : [];
  return { version: data.version, versionCode: data.versionCode, apkUrl: url.href, sha256: data.sha256.toLowerCase(), size: data.size, notes };
}
