const fs = require('node:fs');
const path = require('node:path');

// Gradle on Windows can retain a previous process environment. Read the API
// selected by the build script explicitly before Expo transforms the bundle.
const config = JSON.parse(fs.readFileSync(path.join(__dirname, '../.expo/release-environment.json'), 'utf8').replace(/^\uFEFF/, ''));
if (typeof config.apiUrl !== 'string' || !/^https?:\/\//.test(config.apiUrl)) throw new Error('Missing build API URL');
process.env.EXPO_PUBLIC_API_URL = config.apiUrl;
process.env.EXPO_NO_DOTENV = '1';
process.env.NODE_ENV = 'production';
