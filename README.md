# Orbit Window

Move your head to look around a 3D scene. Orbit Window changes the perspective using a webcam or your phone’s front camera. Try it with a mouse or touch first. No account required.

[**Download now · Windows**](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-Setup-1.0.0.exe) &nbsp; | &nbsp; [**Download now · Android APK**](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-1.0.0.apk) &nbsp; | &nbsp; [Watch the film · 0:24](https://www.youtube.com/shorts/VPNREOyp3fU)

[![Saturn, Golden Knot and bioluminescent jellyfish in Orbit Window](preview.png)](https://www.youtube.com/shorts/VPNREOyp3fU)

## Windows 10 and 11

Use a recent Chrome or Edge with WebGL 2. [Get the installer](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-Setup-1.0.0.exe) and open it, or run this in PowerShell from your download folder for a silent installation.

```powershell
.\OrbitWindow-Setup-1.0.0.exe /S
```

The installer has no Windows publisher signature. Check the [release hashes](SHA256SUMS.txt) before opening it. Setup adds a Start menu shortcut for the current user. You can uninstall from Windows Settings.

1. Open **Orbit Window** from Start. Center your webcam above the screen and sit in your usual position.
2. Choose **Start camera** and allow access. Look straight ahead for a moment, then lean to one side. Press **C** to recenter.
3. For a closer match to your setup, enter your viewing distance and physical screen height in **Display settings**.

| Shortcut | Action |
| --- | --- |
| 1, 2, 3 | Golden Knot, Rings of Saturn, Into the Deep |
| C | Recenter |
| F | Toggle full screen |
| Space | Pause or resume motion |
| M | Switch between demo and mouse control when the camera is off |

## Android

[Download the signed APK](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-1.0.0.apk) on your phone. This is a direct install outside Google Play. Verify the source and file before installation. Android may ask you to allow installation from the app that opened the file. Availability depends on device policy and regional requirements.

Use Android 8 or later with OpenGL ES 3, WebGL 2 and a current Android System WebView. Drag to look around, pinch to zoom or double-tap to recenter. For tracking, hold the screen at eye level and tap **Start camera**. Tracking stops when the app goes into the background.

## Privacy

The app processes frames on your device. It saves language and display preferences. It does not save or send camera images or face landmarks. The viewer can run offline. The Android app requests only camera access. The Windows launcher serves the viewer on the local computer’s loopback address. See [privacy and camera use](docs/privacy.html).

## התקנה בעברית

[הורדה ל־Windows](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-Setup-1.0.0.exe) · [הורדה ישירה ל־Android](https://github.com/DorHayoon/orbit-window/releases/download/v1.0.0/OrbitWindow-1.0.0.apk) · [לסרטון בן 24 שניות](https://www.youtube.com/shorts/VPNREOyp3fU)

במחשב הפעילו את המתקין ופתחו את Orbit Window מתפריט ההתחלה. בטלפון פתחו את קובץ ה־APK החתום. אפשר לנסות את שלוש הסצנות בלי מצלמה. למעקב ראש בחרו **הפעלת מצלמה**, הביטו למרכז המסך ואז זוזו מעט הצידה. ניתן לעבור לעברית בהגדרות התצוגה.

## Build from source

Run the commands from the project root with PowerShell 7 on Windows. Build outputs do not include release signing keys.

| Target | Command | Requirements and tests |
| --- | --- | --- |
| [Windows](winsetup/README.md) | `pwsh -File ./build-windows.ps1 -TestInstaller` | .NET Framework 4.x compiler and NSIS 3.13. Runs isolated installation, rollback and removal checks. |
| [Android](android/README.md) | `pwsh -File ./android/build.ps1` | JDK 17, Android SDK and bundletool. Generates an unsigned APK and AAB. |
| Download page | `cd site`, then `npm ci` and `npm run build` | Node.js 22 with npm. The static page is written to `docs/`. |

The viewer is in [app](app/), the [Windows launcher](launcher/) is in C#, and the [Android host](android/src/) is in Java. The Saturn texture generator in `tools/textures.cjs` uses Node.js and FFmpeg. The generated maps ship with the viewer.

Version 1.0.0 was tested on a Galaxy S22 Ultra running Android 14. Other devices, cameras and WebView versions can give different results.

See [third-party notices](THIRD-PARTY-NOTICES.txt) for dependencies and their licenses.
