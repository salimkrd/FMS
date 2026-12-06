# FESTIO Android APK — phase 1

Android test app that opens the existing https://www.festio.site/ PWA through Android Browser Helper / Trusted Web Activity. This does **not** bundle the website or make Firebase dashboards work offline.

## Test APK (no Play Store)

The GitHub Actions workflow `.github/workflows/android-apk.yml` builds an **Android debug-signed APK** on changes to this project. Open the workflow run, download the `FESTIO-Android-test-APK` artifact ZIP, unzip it, and install `app-debug.apk` on an Android phone (allow install from that source if Android asks).

Debug-signed builds are for testing, not permanent distribution. The GitHub-hosted runner may regenerate its debug signing certificate, making replacement updates fail on previously installed copies. Uninstall an older test APK if a new debug APK has a different signature. Do **not** use these APKs for long-term WhatsApp distribution.

## Required before sharing stable FESTIO.apk

1. Generate a private, long-lived release keystore, with strong passwords. **Never commit a keystore or passwords to Git.**
2. Implement signed release builds using secure GitHub Actions secrets (or a trusted local Android build), keeping the **same signing key** for every update.
3. Export that release certificate's SHA-256 fingerprint using `keytool -list -v -keystore your-release.keystore -alias your-alias`.
4. Publish `https://www.festio.site/.well-known/assetlinks.json` with `delegate_permission/common.handle_all_urls`, `package_name: site.festio.app`, and **the real release signing fingerprint**. Never invent or publish a placeholder fingerprint.
5. Confirm the Android app launches without browser toolbar when the Digital Asset Links verification succeeds. Browser UI can appear until it is configured.
6. Test Firebase login, admin/team/judge/participant, QR camera permissions, downloads, and app links on physical devices.

Package ID: `site.festio.app`. Once distributed, treat this identifier and the release signing key as permanent.

This is an Android app file. iPhone cannot install APK; iOS distribution requires separate build and Apple-approved signing/distribution.
