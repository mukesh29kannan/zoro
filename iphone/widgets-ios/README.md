# Home Screen Widgets & Lock Screen Live Activity

## Android (Enabled Automatically in APK)
The Expo config plugin at `iphone/plugins/withAndroidWidget.js` automatically compiles a native Android Home Screen Widget (`FORM Today`) into every APK build. Long-press your Android home screen → **Widgets** → **FORM Today** to add today's workout and live daily step count.

## iPhone (Lock Screen Rest Timer + Optional WidgetKit/ActivityKit)
- **Unsigned / Sideloaded IPAs (AltStore, SideStore, Sideloadly, TrollStore)**: Lock Screen rest timer alerts are enabled automatically via local notifications—when you lock your iPhone during rest, the Lock Screen wakes with an alert and sound right at `0:00` with zero paid entitlements required.
- **Paid Apple Developer Account (Xcode)**: To attach the full SwiftUI Home Screen Widget + Dynamic Island Live Activity, open `iphone/ios/FORM.xcworkspace` in Xcode, add a **Widget Extension** target (`com.formfitness.app.widget`) with App Group `group.com.formfitness.app`, and include `FormWidgetExtension.swift`.
