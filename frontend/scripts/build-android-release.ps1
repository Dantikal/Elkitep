param(
    [string]$SigningConfig = "$env:LOCALAPPDATA\Elkitep\signing\signing.json",
    [string]$ApiUrl = 'https://elkitep.gps.gov.kg/api/auth',
    [switch]$LocalPreview
)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
if (-not $env:JAVA_HOME) {
    $java = Get-ChildItem "$env:USERPROFILE\Downloads\AndroidJava" -Directory -Filter 'jdk-*' | Select-Object -First 1
    if (-not $java) { throw 'Set JAVA_HOME to JDK 17 or newer; React Native also needs a JDK 17 toolchain.' }
    $env:JAVA_HOME = $java.FullName
}
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:JAVA_OPTS = "$env:JAVA_OPTS -Djava.net.preferIPv4Stack=true"
$env:JAVA_TOOL_OPTIONS = "$env:JAVA_TOOL_OPTIONS -Djava.net.preferIPv4Stack=true"
$env:EXPO_PUBLIC_API_URL = $ApiUrl
$env:EXPO_NO_DOTENV = '1'
Write-Host "Build API: $ApiUrl"
$env:NODE_ENV = 'production'
$env:CI = '1'
if ($LocalPreview) { $env:ELKITEP_LOCAL_PREVIEW = '1' }
else { Remove-Item Env:ELKITEP_LOCAL_PREVIEW -ErrorAction SilentlyContinue }
$credentials = Get-Content -LiteralPath $SigningConfig -Raw | ConvertFrom-Json
$env:ELKITEP_STORE_FILE = $credentials.storeFile
$env:ELKITEP_STORE_PASSWORD = $credentials.storePassword
$env:ELKITEP_KEY_ALIAS = $credentials.keyAlias
$env:ELKITEP_KEY_PASSWORD = $credentials.keyPassword
try {
    New-Item -ItemType Directory -Path '.expo' -Force | Out-Null
    @{ apiUrl = $ApiUrl } | ConvertTo-Json | Set-Content -LiteralPath '.expo\release-environment.json' -Encoding utf8
    & npx.cmd expo prebuild --platform android --no-install
    if ($LASTEXITCODE -ne 0) { throw 'Android prebuild failed.' }
    # React Native's autolinking cache does not track the Android package name.
    Remove-Item -LiteralPath 'android\build\generated\autolinking\autolinking.json' -ErrorAction SilentlyContinue
    # Gradle does not track EXPO_PUBLIC_* variables as bundle task inputs.
    Remove-Item -LiteralPath 'android\app\build\generated\assets\react\release\index.android.bundle' -ErrorAction SilentlyContinue
    & '.\android\gradlew.bat' -p android ':app:assembleRelease' '-PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64' '-Pexpo.useLegacyPackaging=true' '--max-workers=2' '--console=plain' '--no-daemon' '--init-script' (Join-Path $PSScriptRoot 'gradle-compat.init.gradle')
    if ($LASTEXITCODE -ne 0) { throw 'Android release build failed.' }
    $output = Join-Path (Get-Location) 'android\app\build\outputs\apk\release\app-release.apk'
    Write-Host "Release APK: $output"
} finally {
    Remove-Item Env:ELKITEP_STORE_PASSWORD,Env:ELKITEP_KEY_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:ELKITEP_LOCAL_PREVIEW -ErrorAction SilentlyContinue
}
