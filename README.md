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

Already done: logged into EAS (`eas login`) and linked the project (`eas init` —
the project ID is in `app.json`). You have an Apple Developer account.

### Build + submit

```bash
eas build --platform ios --profile production    # builds in the cloud, handles signing
eas submit --platform ios --profile production   # uploads the build to App Store Connect
```

The **first** build will ask you to log into your Apple Developer account (expect a
2FA prompt). EAS then auto-creates the signing certificate and provisioning profile and
remembers them. On first `submit`, EAS detects your team and offers to create the
App Store Connect app for bundle ID `com.peterugh.button` — just say yes.

After submit, go to [App Store Connect](https://appstoreconnect.apple.com) to add
screenshots/metadata and send the build for review.

To ship an update later, bump nothing manually — `autoIncrement` in `eas.json` bumps the
build number for you. Just re-run the two commands above. For a new user-facing version,
bump `"version"` in `app.json` first.
