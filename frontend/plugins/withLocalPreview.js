const { withAndroidManifest } = require('expo/config-plugins');

// Only the separate emulator preview needs HTTP access to the local API.
module.exports = config => withAndroidManifest(config, result => {
  result.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = process.env.ELKITEP_LOCAL_PREVIEW === '1' ? 'true' : 'false';
  return result;
});
