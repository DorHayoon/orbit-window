# Orbit Window launcher

The launcher starts a local server and opens Chrome in a dedicated app window. If Chrome is unavailable it tries Microsoft Edge. It uses the browser's regular profile, permission prompts and GPU settings. The app requests the webcam only through a user action. The launcher and the local heartbeat do not call the camera API.

The executable looks for a sibling directory named **app** containing the [web runtime](../app). It binds only to 127.0.0.1, preferring port 42731. A second instance uses an available local port. The browser connects to its own origin and local blob or data URLs. The server excludes symbolic links and junctions inside the app directory.

[orbit-host.js](../app/orbit-host.js) holds a local event stream open while the page is in use. After the last page closes, the server waits nine seconds to allow a reload. If no page connects on startup, it exits after two minutes. The launcher does not install a service.

## Build

The [Windows build](../build-windows.ps1) compiles the launcher using the .NET Framework 4.x C# compiler and embeds [the app icon](../app/favicon.ico). See the [installer instructions](../winsetup/README.md). The checked-in icon can be regenerated from [Orbit.svg](Orbit.svg) with Python and CairoSVG by running [render_icon.py](render_icon.py). Regeneration is optional.

## Test without opening a window

Run these commands from the installed application directory. They start the server without opening the browser.

    $exe = (Resolve-Path -LiteralPath '.\Orbit Window.exe').Path
    $server = Start-Process -FilePath $exe -ArgumentList '--serve-only','42731' -WindowStyle Hidden -PassThru

Open http://127.0.0.1:42731/ in a browser and verify the scene loads. In this mode a busy port results in exit code 1. Close the page and check that $server.WaitForExit(16000) returns true and $server.ExitCode equals 0. In browser automation, wait for scene readiness because the local event stream can keep the network active.
