const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/shared/updates/release.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exportsObject = {};
vm.runInNewContext(compiled, { exports: exportsObject, URL });
const parse = exportsObject.parseAndroidRelease;
const release = { version: '1.1.3', versionCode: 6, apkUrl: 'https://elkitep.gps.gov.kg/downloads/kutbilim-1.1.3.apk', sha256: 'ab'.repeat(32), size: 27000000, notes: ['New version'] };

test('accepts the published release format and normalizes the hash', () => {
  const result = parse({ ...release, sha256: release.sha256.toUpperCase() });
  assert.equal(result.versionCode, 6);
  assert.equal(result.sha256, release.sha256);
  assert.equal(result.apkUrl, release.apkUrl);
});
test('rejects untrusted origins, embedded credentials and mismatched APK versions', () => {
  for (const apkUrl of ['http://elkitep.gps.gov.kg/downloads/kutbilim-1.1.3.apk', 'https://example.com/downloads/kutbilim-1.1.3.apk', 'https://elkitep.gps.gov.kg.example.com/downloads/kutbilim-1.1.3.apk', 'https://user:password@elkitep.gps.gov.kg/downloads/kutbilim-1.1.3.apk', 'https://elkitep.gps.gov.kg/downloads/kutbilim-1.1.2.apk', release.apkUrl + '?redirect=1', release.apkUrl + '#fragment']) {
    assert.throws(() => parse({ ...release, apkUrl }));
  }
});
test('requires usable size, SHA256, version and integer build number', () => {
  for (const change of [{ size: 0 }, { size: 129 * 1024 * 1024 }, { size: 1.5 }, { sha256: '' }, { sha256: 'x'.repeat(64) }, { versionCode: -1 }, { versionCode: 6.5 }, { version: '../1.1.3' }, { apkUrl: null }]) {
    assert.throws(() => parse({ ...release, ...change }));
  }
  assert.throws(() => parse(null));
});
test('limits optional server notes without rejecting older manifests', () => {
  assert.equal(parse({ ...release, notes: undefined }).notes.length, 0);
  const result = parse({ ...release, notes: [null, ...Array(10).fill('x'.repeat(300))] });
  assert.equal(result.notes.length, 5);
  assert.equal(result.notes[0].length, 200);
});
