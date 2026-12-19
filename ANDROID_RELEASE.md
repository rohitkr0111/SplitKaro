# SplitKaro Android release

SplitKaro is packaged with Capacitor around the existing React application. The
Supabase authentication, Realtime sync, Postgres/RLS schema, settlement logic,
receipt generation, and routes remain shared with the web build. Android adds
native back navigation, status-bar/splash handling, safe-area layout, and the
native share sheet.

## Prerequisites

- Android Studio with Android SDK Platform 35 and Build-Tools installed
- JDK 21 and the generated Gradle 8.11.1 wrapper
- A physical device or emulator running API 24+
- A permanent Play upload keystore stored outside Git

## Debug APK

```powershell
npm.cmd ci
npm.cmd run build
npx.cmd cap sync android
Set-Location android
cmd /c gradlew.bat :app:assembleDebug
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Signed release APK/AAB

Google Play requires an Android App Bundle for new apps. Create the upload key
once and keep it in a password manager or CI secret store:

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore splitkaro-upload.keystore -alias splitkaro-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

Configure release signing from developer-local Gradle properties or CI secrets;
never commit the keystore or passwords. Then run:

```powershell
npm.cmd run build
npx.cmd cap sync android
Set-Location android
cmd /c gradlew.bat :app:bundleRelease :app:assembleRelease
```

Artifacts:

- AAB: `android/app/build/outputs/bundle/release/app-release.aab`
- APK: `android/app/build/outputs/apk/release/app-release.apk`

The generated project uses application ID `com.splitkaro.app`, target/compile
API 35, and Internet permission only. Confirm the current Play target-API and
other policy requirements in Play Console before submission because Google
updates them over time.

## Submission checklist

1. Build with production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Test sign-in, invited-member matching, group/expense/advance CRUD, balances,
   settlement toggles, PDF receipts, copy/share/WhatsApp, rotation, Android
   back navigation, reconnect behavior, and multiple screen sizes.
3. Complete Play Console Data Safety, privacy policy, content rating, and
   account-deletion declarations. Never ship a Supabase `service_role` key.
4. Upload the signed AAB to an internal testing track before production.
