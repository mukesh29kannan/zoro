# FORM for iPhone (React Native / Expo)

Native iPhone app for **FORM** with full workout & library parity with the web application, 100% offline local storage, automatic iPhone Motion & Fitness step tracking (no manual step entry or Apple Health file import needed), all 100 exercise guides and 200 bundled demonstration photos, web-compatible backup import/export, and an automated GitHub Actions unsigned `.ipa` build pipeline.

## Features

- **Onboarding & Profile**: Personalized name, optional date of birth (local age calculation), height (cm), weight (kg), and profile editor.
- **Training Splits & Custom Builder**:
  - All 12 preset splits (Full body 2/3d, Upper/Lower 4d, PPL 3/6d, original 5-day Hybrid with Monday Week A/B accessory rotation, Body-part 5d, Arnold 6d, Dumbbell 2/3d, Bodyweight 2/3d).
  - 4-question guided split recommender.
  - 7-day Custom Split Builder with training/recovery toggles, custom names, reordering, and 1–12 exercises per day.
- **Pre-Start Workout Review & Substitutions**: Warm-up preview (auto home vs gym mode), tappable illustrated exercise cards, alternate day switcher, movement-group exercise swaps, draft resume, and explicit replace-draft confirmation.
- **Active Workout Logger**:
  - One-at-a-time and All-exercises views with segmented progress bar.
  - Guided 3-step warm-ups tracked independently from working sets.
  - Set logging (weight in kg including `0 kg` bodyweight, reps, done checkboxes), previous performance recall, partial finish review, and completion celebration.
  - Pausable personalized motivational encouragement respecting iOS Reduce Motion.
- **Exercise Library & Insights**: All 100 exercises with 200 bundled local JPEG photos, Home/Gym/All filter, search, muscle & equipment filters, technique instructions, completed-set progress metrics, trend chart, and exercise history table.
- **Automatic Native iPhone Step Tracking (Apple Fitness Style)**:
  - Uses Apple's built-in CoreMotion `CMPedometer` (`expo-sensors`) to automatically read the iPhone motion coprocessor's last 7 days of steps on launch/foreground and stream live step updates while the app is open—no manual step logging or Apple Health file export/import needed.
  - Works on unsigned/sideloaded `.ipa` builds (AltStore, SideStore, Sideloadly, TrollStore) without requiring paid HealthKit entitlements.
  - Displays circular daily step goal ring (10,000 steps), 7-day mini bars, 7-day steps area chart, 10k goal streak, and estimated distance & active energy.
- **Backup & Cross-Device Transfer**:
  - 100% compatible with FORM web backups (`form-backup-YYYY-MM-DD.json`, format v1 and legacy `form.v1`).
  - Native iOS Share Sheet export and iOS Files picker import with preview and `form.recovery` rollback protection.

## Building an Unsigned `.ipa` in GitHub Actions

The workflow at `.github/workflows/build-iphone-unsigned.yml` runs automatically on pushes to `main` touching `iphone/` or manually via **Actions → Build Unsigned iPhone IPA → Run workflow**.

1. Runs TypeScript typechecking and domain unit tests.
2. Runs `npx expo prebuild --platform ios --clean --no-install` on `macos-15` to generate the native Xcode project, App Icons, Splash Screen, and Info.plist.
3. Installs CocoaPods (`pod install`).
4. Builds a Release ARM64 `iphoneos` archive with `CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGN_IDENTITY=""`.
5. Verifies `main.jsbundle` is embedded, removes residual signature metadata, packages `Payload/FORM.app` into `FORM-unsigned.ipa`, and uploads it as a downloadable GitHub Actions artifact.

### Installing the Unsigned `.ipa` on iPhone

Download `FORM-iphone-unsigned-ipa` from the GitHub Actions run and install `FORM-unsigned.ipa` using any iOS sideloading tool:
- **AltStore** or **SideStore** (re-signs with your personal Apple ID)
- **Sideloadly** (Windows / macOS)
- **TrollStore** (on supported iOS versions — installs unsigned/fake-signed directly)

## Local Development

```sh
cd iphone
npm ci
npm run typecheck
npm test
npm run export:ios
```

To re-sync exercise photos, catalog data, or icons from the root web project:

```sh
npm run sync-assets
```
