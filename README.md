# button

A super simple React Native (Expo) app. One button that counts presses. iOS-only focus.

## Develop

```bash
npm install        # first time only
npm run ios        # open in iOS Simulator (needs Xcode)
npm start          # then scan the QR code with the Expo Go app on your iPhone
```

Edit `App.js` to change the UI — it hot-reloads.

## Deploy to the Apple App Store

Deployment uses [EAS](https://docs.expo.dev/eas/) (Expo Application Services), so you
don't need to manage Xcode signing, certificates, or provisioning profiles by hand.

### One-time setup

1. Create a free Expo account at https://expo.dev and log in:
   ```bash
   eas login
   ```
2. Link this project to EAS (creates an Expo project ID and writes it into `app.json`):
   ```bash
   eas init
   ```
3. You need an **Apple Developer Program** membership ($99/yr): https://developer.apple.com/programs/
4. In [App Store Connect](https://appstoreconnect.apple.com), create a new app with
   bundle ID `com.peterugh.button`. Then fill in the placeholders in `eas.json`:
   - `ascAppId` — the app's Apple ID number from App Store Connect (App Information page).
   - `appleTeamId` — your 10-character Apple Developer Team ID (Membership page).

### Build + submit

```bash
eas build --platform ios --profile production    # builds in the cloud, handles signing
eas submit --platform ios --profile production    # uploads the build to App Store Connect
```

After submit, go to App Store Connect to add screenshots/metadata and send for review.

To ship an update later, bump nothing manually — `autoIncrement` in `eas.json` bumps the
build number for you. Just re-run the two commands above. For a new user-facing version,
bump `"version"` in `app.json` first.
