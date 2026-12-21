# FORM Mobile App — iPhone (IPA) & Android (APK)

Native React Native (Expo SDK 54) app for **FORM** targeting both **iPhone** and **Android** from a single codebase, sharing its core business logic with the Next.js website via [`packages/form-core/`](../packages/form-core).

Created by Mukesh Kannan for free.

## Architecture

- **`packages/form-core/`**: Single source of truth for workouts, splits, profile validation, PR/1RM calculations, units & barbell plate math, consistency heatmaps, Apple Health parsing, and backup serialization—re-exported by both the web app (`src/lib/`) and the mobile app (`iphone/src/lib/`).
- **`iphone/`**: React Native / Expo app containing all mobile screens, native CoreMotion & Android Health Connect step tracking, 3D animated shareable workout cards, local training reminders, built-in rest timer, and 200 bundled offline demonstration photos.

## GitHub Actions Workflows

1. **Unsigned iPhone IPA** — [`.github/workflows/build-iphone-unsigned.yml`](../.github/workflows/build-iphone-unsigned.yml) (`macos-15` → `FORM-unsigned.ipa`)
2. **Android Release APK** — [`.github/workflows/build-android-apk.yml`](../.github/workflows/build-android-apk.yml) (`ubuntu-latest` → `FORM-android.apk`)
3. **Automated GitHub Releases + AltStore/SideStore Source** — [`.github/workflows/release.yml`](../.github/workflows/release.yml)
   - Trigger via tag (`git tag v1.1.0 && git push origin v1.1.0`) or **Actions → Release iPhone IPA + Android APK + AltStore Source → Run workflow**.
   - Builds both `FORM-vX.Y.Z-unsigned.ipa` and `FORM-vX.Y.Z-android.apk`, generates `SHA256SUMS.txt`, publishes a GitHub Release, and automatically updates [`docs/altstore/apps.json`](../docs/altstore/apps.json).

## AltStore / SideStore One-Tap Updates (iPhone)

After running your first Release workflow, add this Source URL inside **AltStore** or **SideStore** (**Browse → Sources → +**):

```text
https://raw.githubusercontent.com/mukesh29kannan/zoro/main/docs/altstore/apps.json
```

Every time you publish a new GitHub Release, AltStore/SideStore automatically detects the update.

## Persistent Android Release Signing (GitHub Secrets)

By default, Android APKs fall back to Expo's debug keystore if secrets are absent. To enable **in-place Android upgrades without uninstalling or losing local data**, generate a permanent release keystore once and add 4 GitHub Repository Secrets (**Settings → Secrets and variables → Actions**):

1. Generate your keystore (requires JDK `keytool`):
   ```sh
   keytool -genkeypair -v -storetype PKCS12 -keystore form-release.keystore -alias form-release -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Base64-encode the keystore:
   - **PowerShell (Windows)**: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("form-release.keystore")) | Set-Clipboard`
   - **macOS / Linux**: `base64 -w 0 form-release.keystore` (or `base64 -i form-release.keystore | pbcopy` on macOS)
3. Add these 4 GitHub Secrets:
   - `ANDROID_KEYSTORE_BASE64` — the Base64 string from step 2
   - `ANDROID_KEYSTORE_PASSWORD` — keystore password
   - `ANDROID_KEY_ALIAS` — `form-release`
   - `ANDROID_KEY_PASSWORD` — key password

Keep `form-release.keystore` backed up privately (never commit it to git).

## Local Verification

```sh
# Web app (repo root)
npm test
npm run typecheck

# Mobile app (iphone/)
cd iphone
npm ci
npm run typecheck
npm test
npm run export:android
npm run export:ios
```
