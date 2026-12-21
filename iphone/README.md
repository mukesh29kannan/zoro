# FORM Mobile App — iPhone (IPA) & Android (APK)

Native React Native (Expo SDK 54) app for **FORM** targeting both **iPhone** and **Android** from a single codebase, with full workout & library parity with the web application, 100% offline local storage, automatic native step tracking, all 100 exercise guides and 200 bundled demonstration photos, web-compatible backup import/export, and two separate GitHub Actions workflows for building the unsigned iOS `.ipa` and installable Android `.apk`.

Created by Mukesh Kannan for free.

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
  - Pausable personalized motivational encouragement respecting OS Reduce Motion.
- **Exercise Library & Insights**: All 100 exercises with 200 bundled local JPEG photos (with tap-to-zoom), Home/Gym/All filter, search, muscle & equipment filters, technique instructions, completed-set progress metrics, trend chart, and exercise history table.
- **Automatic Native Step Tracking**:
  - **iPhone**: Uses Apple's built-in CoreMotion `CMPedometer` (`expo-sensors`) to automatically read the last 7 days of hardware-recorded steps + live updates without needing paid HealthKit entitlements.
  - **Android**: Uses Android's built-in hardware step counter (`ACTIVITY_RECOGNITION` + `Pedometer.watchStepCount`) to track daily steps automatically.
  - Displays circular daily step goal ring (10,000 steps), 7-day mini bars, 7-day steps chart, 10k goal streak, and estimated distance & active energy.
- **Backup & Cross-Device Transfer**:
  - 100% compatible with FORM web backups (`form-backup-YYYY-MM-DD.json`, format v1 and legacy `form.v1`).
  - Native Share Sheet export and Files/Document Picker import with preview and `form.recovery` rollback protection.

## GitHub Actions Builds

Two separate workflows are configured under `.github/workflows/`:

### 1. Unsigned iPhone IPA — `.github/workflows/build-iphone-unsigned.yml`
Runs on `macos-15` (on push to `main` touching `iphone/` or manually via **Actions → Build Unsigned iPhone IPA → Run workflow**).
- Runs typecheck & tests, `npx expo prebuild --platform ios --clean --no-install`, `pod install`, builds an unsigned Release ARM64 `iphoneos` archive (`CODE_SIGNING_ALLOWED=NO`), packages `FORM-unsigned.ipa`, and uploads **`FORM-iphone-unsigned-ipa`**.
- Install on iPhone using **AltStore**, **SideStore**, **Sideloadly**, or **TrollStore**.

### 2. Android Release APK — `.github/workflows/build-android-apk.yml`
Runs on `ubuntu-latest` (on push to `main` touching `iphone/` or manually via **Actions → Build Android APK → Run workflow**).
- Runs typecheck & tests, `npx expo prebuild --platform android --clean --no-install`, builds Release APK via `./gradlew assembleRelease`, verifies `index.android.bundle` and APK signature, and uploads **`FORM-android-apk`** (`FORM-android.apk`).
- Download `FORM-android.apk` on your Android phone and tap to install directly.

## Local Verification

```sh
cd iphone
npm ci
npm run typecheck
npm test
npm run export:ios
npm run export:android
```
