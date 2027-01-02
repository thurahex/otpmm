# OTPMM Android companion

Open android/ as a standalone project with JDK 17, SDK 36 and Gradle 8.11.1. Run gradle assembleDebug bundleRelease. The debug APK is for testing. Sign the release AAB with your private upload key before Play Console submission.

## Firebase
1. Register com.otpmm.app in Firebase. Put google-services.json in android/ locally or its raw contents in the GitHub Actions secret GOOGLE_SERVICES_JSON. Without it the app builds with push disabled.
2. Enable Firebase Cloud Messaging HTTP v1. Give a dedicated service account permission to send FCM messages. Store its JSON as FCM_SERVICE_ACCOUNT in Vercel server environment only. Never put this key in Android or GitHub. Redeploy the web backend.
3. In the signed-in website Security page generate a code. Enter it in the app within five minutes. This replaces any previous phone and authorizes read-only access for 30 days. Revoke from Security if lost. Local cached data remains on the device until disconnect, app data reset or the next failed authorization.
4. Enable push under Account on a Google Play services device. Send a test customer announcement from admin, check the private notification and open the app to refresh. Disable alerts and verify silence. Test a second account cannot see the first inbox.

No background timer. The app syncs on launch and manual refresh. Public listings cache per selection. FCM dispatch runs after account actions or order sync. Delivery is best effort, pending updates retry on subsequent events. Staff-only alerts and native payment flows are outside this first build. Before publication review privacy disclosures, account deletion, signing, Play eligibility and Data safety.
