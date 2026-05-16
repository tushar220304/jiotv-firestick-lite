# Build debug APK for Fire Stick Lite
# Run from the JioTVFireStickLite directory

$ErrorActionPreference = "Stop"

Write-Host "=== JioTV Fire Stick Lite - Debug Build ===" -ForegroundColor Cyan

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "Installing dependencies..." -ForegroundColor Yellow
    npm install
}

# Generate debug keystore if needed
$keystorePath = "android/app/debug.keystore"
if (-not (Test-Path $keystorePath)) {
    Write-Host "Generating debug keystore..." -ForegroundColor Yellow
    keytool -genkey -v -keystore $keystorePath -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
}

# Build APK
Write-Host "Building debug APK..." -ForegroundColor Yellow
Push-Location android
./gradlew assembleDebug
Pop-Location

$apkPath = "android/app/build/outputs/apk/debug/app-debug.apk"
if (Test-Path $apkPath) {
    Write-Host "`nBuild successful!" -ForegroundColor Green
    Write-Host "APK: $apkPath" -ForegroundColor Cyan
    Write-Host "`nTo install on Fire Stick:" -ForegroundColor Yellow
    Write-Host "  adb connect <fire-stick-ip>:5555"
    Write-Host "  adb install $apkPath"
} else {
    Write-Host "Build failed - APK not found" -ForegroundColor Red
}
