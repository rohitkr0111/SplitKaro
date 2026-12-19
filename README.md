# SplitKaro

SplitKaro is a mobile-first expense sharing app for trips, events, flats, and
friend groups. It records shared expenses and advance payments, calculates fair
balances, minimizes the number of settlement transactions, and produces a
shareable receipt.

The Android app is built with Capacitor around the existing React application.
The web and Android builds share the same UI, business rules, Supabase APIs,
Postgres database, Row Level Security policies, Realtime synchronization, and
receipt generation code.

> **Google Play:** use the verified upload bundle described in
> [ANDROID_RELEASE.md](ANDROID_RELEASE.md), not the MuMu APK. The Play ID
> is `io.github.rohitkr0111.splitkaro`. Production requires a verified backend,
> a monitored deletion process, live policy URLs, Play declarations and testing.
> [Listing assets and copy](play-listing/listing.md) are prepared locally.

## Mobile preview

[![Eight SplitKaro mobile screens, from welcome to profile](docs/mobile-preview.png)](docs/mobile-preview.png)

Screenshots use fictional data. The welcome illustration appears when signed
out. Returning users go straight to **Home**, where the eye icon hides the
group balance. **Analytics** shows the selected month by week, day or
category. Tap a bar to see the amount for that period, or a category row
to open its transactions. **Activity** searches and filters the month's
purchases. **Groups** opens shared bills and settlements, and **Profile**
shows the account and settlement summary.

## Features

- Create groups for trips, events, homes, or any shared activity.
- Add members by email address or phone number.
- Record expenses with category, payer, date, note, and custom participants.
- Record advance payments made before or during an event.
- Calculate each member's paid amount, share, and net balance.
- Generate minimum-transaction settlement instructions.
- Mark settlement pairs as completed.
- Track personal expenses without a group, including past months. Edit a
  purchase, change its date, or delete it from the monthly ledger.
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

The release targets and compiles against API 36 with AGP 8.10.1 and
Gradle 8.11.1. See
[Google's target API requirement](https://developer.android.com/google/play/requirements/target-sdk).

## Personal expenses

Open **Home → Expense** or **Groups → Personal**. For another month, switch
months in **Analytics** and tap **+**. Save a title, rupee amount, date,
category and optional note. In **Activity**, use the **Personal** filter
and tap a purchase to edit or delete it. Moving its
date moves the entry to that month. The tracker combines personal spending
and your share of shared bills. A private purchase never changes a group’s
balance, settlement, receipt or member bill. Monthly exports exclude personal
entries unless you explicitly include them.

**Existing Supabase deployment:** run only
[20261219_personal_expenses.sql](supabase/migrations/20261219_personal_expenses.sql)
in the project's SQL Editor for this feature. New installations already
include the table in [schema.sql](supabase/schema.sql). The table uses Auth
user IDs and owner-only read/write policies, independent of groups.

If the table is missing, purchases are kept in local storage keyed by the
signed-in user's ID. This is device storage, not encrypted backup. Do not
clear app data, uninstall, or clear site storage before syncing. Once the
table is ready, reopen the tracker on each device with pending purchases
and the original account. The tracker uploads pending entries with stable
IDs and loads the selected month. Verify the entries on a second device.
Group sync continues to work independently.

Run `node --test tests/personal-expenses.test.mjs` with Node 24 to check
calendar boundaries, account separation, amount validation and group totals.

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

Use `npm.cmd run android:play` on the configured signing machine. Follow
[the release guide](ANDROID_RELEASE.md) to configure keys and bundletool.
This command checks signatures and validates the bundle before copying it to
`play-output/`. The only Play upload is the resulting **.aab** file.

## Play Store release gates

Complete every item below before submitting to a production track.

### 1. Current target API

As of the current release policy, new apps and app updates submitted from
August 31, 2026 must target Android 16/API 36 or higher. The project now targets API 36.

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

- Keep `io.github.rohitkr0111.splitkaro` stable after publishing; package names are permanent.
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
npm.cmd run android:play
```

The repository currently has no automated end-to-end test suite. Treat the
manual matrix above as a release requirement and add automated coverage for
settlement calculations, authentication, CRUD flows, and receipt sharing before
calling the app production-ready.

## Deployment order

1. Configure and validate the production Supabase project.
2. Publish /privacy and /delete-account and test deletion processing.
3. Verify the current target API requirement.
4. Run the web build, lint, manual Android matrix, and security review.
5. Configure release signing and build the AAB.
6. Create the Play Console app using package ID `io.github.rohitkr0111.splitkaro`.
7. Complete store listing, Data safety, content rating, privacy, and review
   access forms.
8. Upload the AAB to **Internal testing** and verify installation and upgrade.
9. Promote to closed/open testing, resolve issues, then submit to production.

## License

This project is released under the MIT License. Add the repository's final
license file and copyright holder before publishing if they are not already
present.
