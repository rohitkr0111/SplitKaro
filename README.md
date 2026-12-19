# SplitKaro

SplitKaro is a mobile-first expense sharing app for trips, events, flats, and
friend groups. It records shared expenses and advance payments, calculates fair
balances, minimizes the number of settlement transactions, and produces a
shareable receipt.

The Android app is built with Capacitor around the existing React application.
The web and Android builds share the same UI, business rules, Supabase APIs,
Postgres database, Row Level Security policies, Realtime synchronization, and
receipt generation code.

> **Release status:** the Android project and build workflow are included, but
> this repository is not automatically Play-ready. Before submission, update
> the Android target API to the current Play requirement, add account deletion
> and a public privacy policy, configure production Supabase credentials, sign
> the release, and complete Play Console declarations. See [Play Store release
> gates](#play-store-release-gates).

## Features

- Create groups for trips, events, homes, or any shared activity.
- Add members by email address or phone number.
- Record expenses with category, payer, date, note, and custom participants.
- Record advance payments made before or during an event.
- Calculate each member's paid amount, share, and net balance.
- Generate minimum-transaction settlement instructions.
- Mark settlement pairs as completed.
- View personal bills and monthly expense analytics.
- Generate a detailed PDF receipt and printable receipt view.
- Copy receipts, share through the Android share sheet, or open WhatsApp.
- Sign in across devices with Supabase Auth.
- Sync groups, members, expenses, advances, and settlements in real time.
- Enforce private group membership with Supabase Row Level Security.
- Support Android back navigation, status-bar styling, splash handling, and
  safe-area layout.

## Technology

| Layer | Technology |
| --- | --- |
| UI | React 19, TypeScript 7, Tailwind CSS 4, Lucide React |
| Web build | Vite 8 |
| Mobile runtime | Capacitor 7, Android Gradle project |
| State | Zustand 5 |
| Routing | React Router 7 |
| Backend | Supabase Auth, Postgres, Realtime, and RLS |
| Documents | jsPDF and html2canvas |
| Utilities | date-fns and uuid |

## Project structure

```text
SplitKaro/
├── android/                 # Generated Capacitor Android project
├── public/                  # App icons and static web assets
├── src/
│   ├── components/          # Navigation, avatars, and toast UI
│   ├── lib/                 # Supabase client, auth helpers, native runtime
│   ├── pages/                # Groups, expenses, analytics, receipts, auth
│   ├── App.tsx               # Authenticated routes and app shell
│   ├── auth.tsx              # Supabase session and sign-in flows
│   ├── store.ts              # Supabase-backed Zustand store
│   ├── types.ts              # Domain models
│   └── utils.ts              # Balances, settlements, formatting, receipts
├── supabase/
│   ├── schema.sql            # Initial schema, RLS policies, Realtime setup
│   └── migrations/           # Existing database migrations
├── capacitor.config.json    # Android application ID and plugin settings
├── ANDROID_RELEASE.md       # Short Android build runbook
└── package.json              # Web and Android scripts
```

## Prerequisites

### Web development

- Node.js 20 or newer
- npm 10 or newer
- A Supabase project

### Android development

- Android Studio
- Android SDK Platform 36 for current Play submissions
- Android SDK Build-Tools matching the installed SDK
- JDK 21
- A physical Android device or emulator for testing
- A permanent Play upload keystore stored outside the repository

The generated project currently records `compileSdkVersion` and
`targetSdkVersion` as 35 in `android/variables.gradle`. For a new app or app
update submitted after August 31, 2026, change both to API 36 or later and
verify the Android Gradle Plugin and Capacitor versions support it. See
[Google's target API requirement](https://developer.android.com/google/play/requirements/target-sdk).

## Configure Supabase

1. Create a Supabase project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the complete [supabase/schema.sql](supabase/schema.sql) script.
4. If upgrading an older database, run the required scripts in
   [supabase/migrations/](supabase/migrations/).
5. Enable the authentication providers required by the product.
6. Confirm that Realtime is enabled for the groups, members, expenses,
   advances, and settlements tables.
7. Copy the project URL and **anon public** key. Never put the Supabase
   `service_role` key in this project or in an Android build.

Create a local `.env` or `.env.local` beside `package.json`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
```

These values are embedded into the client build. They are intended to be
public browser configuration values; database protection must come from the
Supabase RLS policies, not from hiding the anon key.

## Install, run, and build the web app

```powershell
npm.cmd ci
npm.cmd run dev
```

Open `http://127.0.0.1:5173` and verify sign-in and the Supabase connection.

Production web build:

```powershell
npm.cmd run build
npm.cmd run preview
```

Available scripts:

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check and create `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | Run oxlint |
| `npm run android:sync` | Build web assets and sync Capacitor |
| `npm run android:debug` | Build web assets and copy them to Android |
| `npm run android:open` | Open the project in Android Studio |
| `npm run android:run` | Run on a configured Android device/emulator |
| `npm run android:release` | Build release AAB and APK after signing is configured |

## Android development

Build and sync the web bundle:

```powershell
npm.cmd run android:sync
```

Open Android Studio:

```powershell
npm.cmd run android:open
```

Build a debug APK:

```powershell
npm.cmd run build
npx.cmd cap sync android
Set-Location android
cmd /c gradlew.bat :app:assembleDebug
```

Output:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Install it with Android Studio or:

```powershell
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## Signed release builds

Google Play distributes optimized APKs from an uploaded Android App Bundle.
Build and upload the AAB; use the release APK only for direct testing.

Create an upload keystore once. Store it in a password manager or CI secret
store, not in Git:

```powershell
keytool -genkeypair -v -storetype PKCS12 `
  -keystore splitkaro-upload.keystore `
  -alias splitkaro-upload `
  -keyalg RSA -keysize 2048 -validity 10000
```

Configure Gradle signing with developer-local properties or CI secrets. Do not
commit `*.keystore`, `*.jks`, passwords, or signing configuration containing
secrets. Then build:

```powershell
npm.cmd run build
npx.cmd cap sync android
Set-Location android
cmd /c gradlew.bat :app:bundleRelease :app:assembleRelease
```

Artifacts:

```text
android/app/build/outputs/bundle/release/app-release.aab
android/app/build/outputs/apk/release/app-release.apk
```

For CI, inject signing credentials through the CI secret manager, run the
build with the production Supabase environment variables, and retain the
keystore independently of the repository.

## Play Store release gates

Complete every item below before submitting to a production track.

### 1. Current target API

As of the current release policy, new apps and app updates submitted from
August 31, 2026 must target Android 16/API 36 or higher. The repository's
generated project is API 35 today, so update and test
`android/variables.gradle` before submission:

```gradle
compileSdkVersion = 36
targetSdkVersion = 36
```

Confirm the current requirement in the official
[target API documentation](https://developer.android.com/google/play/requirements/target-sdk).

### 2. Account deletion

This app creates user accounts. Google Play requires an in-app path to request
account deletion and a discoverable web path outside the app. Implement and
test deletion of the Supabase Auth user and all associated profile/group data,
with a documented retention exception if one is legally required. Do not mark
this gate complete until the flow is live and its URL is ready for Play
Console. See [Google's account deletion
requirements](https://support.google.com/googleplay/android-developer/answer/13327111).

### 3. Privacy policy and Data safety

Publish a non-editable, publicly accessible privacy-policy URL that names the
developer/app and explains authentication, identifiers, group membership,
financial expense data, Supabase storage, Realtime sync, PDF/share behavior,
retention, deletion, and support contact details.

Complete the Play Console Data safety form based on the production behavior of
the app and every included SDK. The app currently handles names, email or phone
identifiers, authentication data, group membership, expense/advance records,
and settlement information. Validate the exact declarations with the final
privacy policy and Supabase configuration. See [Google's Data safety
guidance](https://support.google.com/googleplay/android-developer/answer/10787469).

### 4. Store listing and review access

Prepare:

- App name: `SplitKaro`
- Short and full descriptions
- App icon, feature graphic, screenshots, and tablet/phone layouts as needed
- Category, content rating, target audience, and contact email
- Public privacy-policy URL and account-deletion URL
- Review instructions and a non-production demo account if sign-in is required
- A support URL and a clear explanation of group invitations

Google Play requires accurate app metadata, a privacy policy, Data safety
information, and review access where the app requires login. See [Play Console
requirements](https://support.google.com/googleplay/android-developer/answer/10788890).

### 5. Signing and package identity

- Keep `com.splitkaro.app` stable after publishing; package names are permanent.
- Use Play App Signing where appropriate.
- Keep the upload keystore backed up securely.
- Increment `versionCode` for every upload and update `versionName` for user-
  visible releases.
- Never upload a debug build or an unsigned release.

## Release validation checklist

Run this matrix on at least one current Android device and one smaller or older
supported device before uploading the AAB:

- Create account, sign in, sign out, and restore a session after restart.
- Test invited-member matching by email and by phone identifier.
- Create, edit, and delete groups, members, expenses, and advances.
- Verify balance calculations and minimum settlements with uneven splits.
- Mark settlement pairs complete and verify Realtime updates on a second device.
- Generate a receipt, save/print the PDF, copy it, share it, and open WhatsApp.
- Test Android back navigation from every route and from the root screen.
- Test rotation, keyboard behavior, safe areas, dark system bars, and small screens.
- Test airplane mode, reconnect, expired sessions, and Supabase errors.
- Verify no secrets appear in the APK, source map, logs, or repository.
- Verify the production privacy policy, account deletion, and Data safety answers.
- Run the signed AAB through an internal Play testing track before production.

## Verification commands

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run lint
git diff --check
```

Android verification requires a configured SDK and device/emulator:

```powershell
npm.cmd run android:release:check
```

The repository currently has no automated end-to-end test suite. Treat the
manual matrix above as a release requirement and add automated coverage for
settlement calculations, authentication, CRUD flows, and receipt sharing before
calling the app production-ready.

## Deployment order

1. Configure and validate the production Supabase project.
2. Implement account deletion and publish the privacy policy.
3. Update and verify the current target API requirement.
4. Run the web build, lint, manual Android matrix, and security review.
5. Configure release signing and build the AAB.
6. Create the Play Console app using package ID `com.splitkaro.app`.
7. Complete store listing, Data safety, content rating, privacy, and review
   access forms.
8. Upload the AAB to **Internal testing** and verify installation and upgrade.
9. Promote to closed/open testing, resolve issues, then submit to production.

## License

This project is released under the MIT License. Add the repository's final
license file and copyright holder before publishing if they are not already
present.
