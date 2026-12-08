const { withAppBuildGradle } = require('expo/config-plugins');

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, result => {
    let contents = result.modResults.contents;
    contents = contents.replace('extraPackagerArgs = ["--reset-cache"]', '// extraPackagerArgs = []');
    contents = contents.replace('// nodeExecutableAndArgs = ["node"]', 'nodeExecutableAndArgs = ["node", "--require", new File(projectRoot, "scripts/with-build-environment.cjs").absolutePath]');
    if (!contents.includes('// Elkitep release signing')) {
      contents = contents.replace('    buildTypes {', `    // Elkitep release signing: credentials are supplied only by the build environment.
    signingConfigs {
        elkitepRelease {
            if (System.getenv('ELKITEP_STORE_FILE')) {
                storeFile file(System.getenv('ELKITEP_STORE_FILE'))
                storePassword System.getenv('ELKITEP_STORE_PASSWORD')
                keyAlias System.getenv('ELKITEP_KEY_ALIAS')
                keyPassword System.getenv('ELKITEP_KEY_PASSWORD')
            }
        }
    }
    buildTypes {`);
    }
    contents = contents.replace(/(release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.elkitepRelease');
    result.modResults.contents = contents;
    return result;
  });
};
