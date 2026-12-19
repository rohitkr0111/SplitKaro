# Publish SplitKaro on Google Play

**Upload [SplitKaro-1.2.1-4-play.aab](play-output/SplitKaro-1.2.1-4-play.aab) to internal testing.** This file is generated locally, not checked into Git. It is upload-key signed, not a Play-distributed APK. Local validation is not approval by Google.

| Item | Value |
| --- | --- |
| Release ID | `io.github.rohitkr0111.splitkaro` — confirm availability in Play Console |
| Version | 1.2.1, code 4 |
| Android | Minimum 23; compile/target 36 |
| Signing | RSA-3072 upload certificate, alias `splitkaro-upload` |
| Upload certificate SHA-256 | `20:09:EE:C5:48:43:84:09:AE:21:90:20:EE:BF:4F:9E:D6:EE:27:DD:36:72:98:1A:5B:2E:6D:CE:3A:25:5F:55` |

The MuMu debug app retains `com.splitkaro.app`. That ID is already [listed by another developer](https://play.google.com/store/apps/details?id=com.splitkaro.app). The Play build is a new installation, **not** an update to the sideload. Do not uninstall the old app until you have verified that any device-only personal purchases are synced or saved. Remote data uses the same configured Supabase project. Neither an APK, a key, a certificate, a ZIP nor a checksum belongs in the app bundle upload field.

## 1. Check ownership and signing

1. Log into [Play Console](https://play.google.com/console/developer/) with the developer account and complete any account, device, payment or identity checks shown by Google.
2. Check the app list first. This release is for a **new** listing, not an update to a different developer's app. Confirm the name, developer identity, public support address and rights to the brand. If there is already a listing you control, match its package and upload certificate before uploading anything.
3. For a new app, choose **Create app**, choose the language, title and App (not Game). Set free or paid deliberately. Accept only declarations that are true. Check package registration and verification prompts before locking in the ID.
4. Under **Test and release → Testing → Internal testing**, create a release. Choose [Play App Signing](https://support.google.com/googleplay/android-developer/answer/9842756) with a Google-generated app signing key for a new app. The local key signs uploads, not user installs.
5. Upload **only the AAB above**, confirm the displayed ID, version and target, add the release notes from [the listing kit](play-listing/listing.md), and save the draft. Resolve any validation errors. Never retry with a new key if the first upload was accepted. Increase versionCode before the next upload.
6. Before distributing, complete the backend checks below. Use a small internal test list and opt-in link. Test fresh installation, login, receipts and deletion on a disposable account. Check app integrity and the pre-launch report. Do not use live financial records for testing.

## 2. Finish the backend and public pages before wider testing

- Set `VITE_SUPPORT_EMAIL` to the monitored public support address before the production build. Confirm the correct production Supabase project. Do not put service-role credentials in Vite, the app or public hosting.
- The read-only backend check returned a missing personal-expense table. Apply [the personal migration](supabase/migrations/20261219_personal_expenses.sql) as project admin, verify per-account isolation and reopen the original device with its original account for pending sync. Never drop a populated schema.
- **Access control:** the checked-in invitation function uses editable metadata and the project auto-confirms signups. Mobile numbers are aliases, not proof of phone ownership. Before real users share financial records, require verified contact ownership for automatic membership or use owner-approved invitations. Review the broad profile-read policy and test with unrelated accounts. Do not simply enable email confirmations on the phone alias domain; those users cannot receive email there.
- Host the web build (`dist/`) at the root of a public HTTPS site with SPA fallback to `index.html`. The included `_redirects` works on hosts supporting that convention. Publish only the web output, not this repository or the APK. Check **/privacy** and **/delete-account** directly in a signed-out browser. Provide their full working URLs in Play Console. Localhost URLs are not valid. Review the policy against actual support, retention, deletion timelines, storage, backups, data sharing and SDK practices.
- **Deletion is a request, not an automatic purge.** Profile → Delete account and the external page use the same authenticated request. The account owner must designate a reviewer and monitor requests. See [the private review runbook](docs/account-deletion.md). Test the full administrator process with disposable data before promising it in [Data safety](https://support.google.com/googleplay/android-developer/answer/13327111).

## 3. Submit for review

- Use the [listing copy, icon, feature graphic and phone screenshots](play-listing/listing.md). Confirm the support email, category, countries, pricing, app access, financial features, ads, content rating, audience, privacy and Data safety declarations. Supply an isolated, reusable reviewer login privately in Play Console.
- If the personal developer account was created after 13 November 2023, [Google requires closed testing](https://support.google.com/googleplay/android-developer/answer/14151465) with at least 12 testers continuously opted in for 14 days before applying for production access. Internal testing does not count. Follow the account's dashboard, collect real feedback and resolve issues.
- When eligible, promote the tested release to production, select countries, review changes and send to Google for review. Do not claim the app is live until the production status and listing confirm it.

## Build again on this Windows machine

The upload key is outside Git in `%USERPROFILE%\.splitkaro-play`. The password is encrypted using Windows DPAPI for the original Windows user. **Before losing access to that profile, create a portable password-protected backup and store it offline.** Copying the encrypted password file alone is not recovery. Never share the password, keystore, Supabase secrets or Play credentials in chat.

Set JDK 21, Android SDK platform 36, build-tools 35.0.0 and the [official bundletool](https://developer.android.com/tools/bundletool) JAR at `%ANDROID_HOME%\bundletool-all-1.18.3.jar`. In PowerShell, from this repository:

```powershell
$env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.12.101-hotspot'
$env:ANDROID_HOME = (Resolve-Path '..\android-sdk').Path
npm.cmd ci
node.exe --test tests/personal-expenses.test.mjs
npm.cmd run android:play
```

The [build script](scripts/build-play.ps1) runs web and Capacitor builds, Gradle tests, signing, strict JAR and APK signature checks, bundletool validation and manifest checks. Only a successful build copies a versioned AAB and SHA-256 file into `play-output/`. In CI provide `SPLITKARO_UPLOAD_STORE` (absolute file path) and `SPLITKARO_UPLOAD_PASSWORD` via secret storage; if different, supply `SPLITKARO_UPLOAD_ALIAS` and `SPLITKARO_KEY_PASSWORD`. Do not generate a new key on each build. For a debug-only build use `npm.cmd run android:sync` and `.\android\gradlew.bat -p android :app:assembleDebug`.

For a portable backup, run the following **yourself in a private terminal**. Choose a new strong backup password at the keytool prompt and save it in a password manager. Select a new private destination outside Git. This copies the existing upload key; it does not rotate it.

```powershell
$vault = Join-Path $env:USERPROFILE '.splitkaro-play'
$secret = Get-Content -LiteralPath "$vault\password.dpapi" -Raw | ConvertTo-SecureString
try {
    $env:SK_SOURCE_PASSWORD = [System.Net.NetworkCredential]::new('upload', $secret).Password
    $backup = Join-Path $vault 'portable-backup.p12'
    if (Test-Path -LiteralPath $backup) { throw 'Backup already exists' }
    & "$env:JAVA_HOME\bin\keytool.exe" -importkeystore -srckeystore "$vault\upload.p12" -srcstoretype PKCS12 -srcstorepass:env SK_SOURCE_PASSWORD -destkeystore $backup -deststoretype PKCS12
    if ($LASTEXITCODE -ne 0) { throw 'Backup failed' }
    & "$env:JAVA_HOME\bin\keytool.exe" -list -v -keystore $backup -alias splitkaro-upload
} finally {
    $env:SK_SOURCE_PASSWORD = $null
    $secret.Dispose()
}
```

Verify the backup fingerprint matches the table above, then store the backup on secure offline media. Never upload a private key to the release attachment field.
