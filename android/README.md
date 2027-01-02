# OTPMM Android companion

Open android/ as a standalone project with JDK 17, SDK 36 and Gradle 8.11.1. Run gradle assembleDebug bundleRelease. The debug APK is for testing. Sign the release AAB with your private upload key before Play Console submission.

## Firebase
1. Register com.otpmm.app in Firebase. Put google-services.json in android/ locally or its raw contents in the GitHub Actions secret GOOGLE_SERVICES_JSON. CI rejects absent or mismatched Firebase configuration. Local builds without it disable push.
2. Enable Firebase Cloud Messaging HTTP v1. Give a dedicated service account permission to send FCM messages. Store its JSON as FCM_SERVICE_ACCOUNT in Vercel server environment only. Never put this key in Android or GitHub. Redeploy the web backend.
3. In the signed-in website Security page generate a code. Enter it in the app within five minutes. This replaces any previous phone and authorizes read-only access for 30 days. Revoke from Security if lost. Local cached data remains on the device until disconnect, app data reset or the next failed authorization.
4. Enable push under Account on a Google Play services device. Send a test customer announcement from admin, check the private notification and open the app to refresh. Disable alerts and verify silence. Test a second account cannot see the first inbox.

No background timer. The app syncs on launch and manual refresh. Public listings cache per selection. FCM dispatch runs after account actions or order sync. Delivery is best effort, pending updates retry on subsequent events. Staff-only alerts and native payment flows are outside this first build. Before publication review privacy disclosures, account deletion, signing, Play eligibility and Data safety.

## Signing and sharing

Download OTPMM-test for device checks. It contains a debug-signed APK with a temporary CI certificate. Uninstall this copy before switching to Play or a differently signed APK. Uninstalling clears local data. Never publish a debug build.

For production use your registered upload keystore. For the first release only, if you have no key, create a private upload key with Android Studio or with the following interactive commands. Store it outside the repository and keep a secure backup. Never share the key or its passwords.

```powershell
& "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -keystore "$HOME\otpmm-upload.jks" -alias upload -keyalg RSA -keysize 3072 -validity 10000
# Extract the OTPMM-release archive, then run from the repo root
.\android\Sign-Release.ps1 -Directory "$HOME\Downloads\OTPMM-release" -Keystore "$HOME\otpmm-upload.jks" -KeyAlias upload
```

Alternatively configure the four GitHub Actions secrets OTPMM_KEYSTORE_BASE64 (base64 of the upload keystore), OTPMM_STORE_PASSWORD, OTPMM_KEY_ALIAS and OTPMM_KEY_PASSWORD. Run Android on main. Other branches always produce unsigned release files. Keep signing secrets separate from Firebase.

Share only OTPMM.apk. Upload OTPMM.aab to Play internal testing. The Play app signing certificate can differ from your upload certificate, so switching installation channels may require uninstalling. Increase versionCode for each new Play upload. Keep mapping.txt for crash symbolication.
