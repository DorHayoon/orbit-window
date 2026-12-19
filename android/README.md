# Orbit Window for Android

The Android host packages the app and its vision model for offline use. Its package ID is `com.dorhayoon.orbitwindow`. Version 1.0.0 has version code 1, minimum API 26 and target API 36. It uses hardware acceleration and requires OpenGL ES 3.0. A recent Android System WebView with WebGL 2, offscreen rendering and WebAssembly SIMD is recommended.

## Rebuild on Windows

Install PowerShell 7, JDK 17, Android SDK Platform 37 and Android Build Tools 36.1.0. Set `JAVA_HOME` and `ANDROID_SDK_ROOT`, or pass `-JdkHome` and `-SdkRoot` to the script. Set `-Platform` to the SDK platform folder name if it differs from `android-37.0`. The shared web runtime and its licenses are in [app](../app). Run the command from the repository root.

```powershell
pwsh -File ./android/build.ps1
```

The script uses [Google bundletool 1.18.3](https://github.com/google/bundletool/releases/tag/1.18.3). It downloads this build dependency once and checks its SHA-256 against the release digest. For an offline build, supply the downloaded JAR with `-Bundletool` or place it in `android/tools/bundletool-all-1.18.3.jar`.

`aapt2` packages the native assets and resources. `javac` and D8 compile the Java host. The script builds and checks two unsigned outputs.

- `android/dist/OrbitWindow-unsigned.apk` is the standalone package, aligned with `zipalign`.
- `android/dist/OrbitWindow-unsigned.aab` is the Play bundle, validated with `bundletool validate`.

Sign the APK and bundle separately before installation or submission. The build script never reads signing credentials or uses the Android debug key. Keep keys, passwords and signing configuration outside this directory. The [Android signing guide](https://developer.android.com/studio/publish/app-signing) describes signing and key management. Increase the manifest version code for each new Play upload.

## Integration

The app loads `https://appassets.androidplatform.net/index.html` from the package. Every asset request is intercepted locally. The manifest requests CAMERA only. The host blocks external navigation, file access, microphone, geolocation and network loading. Camera capture requires a tap, a local request for video only and Android permission. The app requests the front camera when available. It stops capture on pause and on page exit. The permission dialog can itself pause the activity, so that request waits for the activity to resume. The app never automatically restarts camera tracking after leaving the app.

At build time the Android host replaces the desktop lifecycle script with `android-host.js`. The Java activity calls `window.orbitNativePause()` for cleanup and `window.orbitBack()` to dismiss settings before exiting. Android handles fullscreen and rotation. Only generic startup and error messages use the platform log tag `OrbitWindow`.

## Manual checks

1. Start in airplane mode. All three scenes should load. Switch languages and rotate the device.
2. Tap the camera control. Deny the first request, confirm the app still works with touch, then grant the camera permission and try again.
3. Confirm tracking status, recenter and switch scenes. Switch to another app and check that camera capture ends. Return and verify capture stays off until another tap.
4. Open settings, press Back to close them, then press Back again to exit. Verify the Android permission list contains only camera access.
