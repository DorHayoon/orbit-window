# Building Orbit Window for Windows

Use PowerShell 7 on Windows with the .NET Framework 4.x C# compiler. It normally resides under the Windows Microsoft.NET Framework64 or Framework directory. Keep the shared [app directory](../app), the [launcher source](../launcher), the installer source and [third-party notices](../THIRD-PARTY-NOTICES.txt) together. Build from the repository root.

    pwsh -File ./build-windows.ps1

The build compiles the launcher, creates the wizard artwork and packages the bilingual setup executable under **dist/OrbitWindow-Setup-1.0.0.exe**. The archive cache, compiler and temporary files stay under **build/**. The installer is unsigned. The build does not access certificates or install software.

## Compiler and offline builds

The build downloads the [official NSIS 3.13 ZIP](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/nsis-3.13.zip/download) on first use and verifies its SHA-256 before extraction. For an offline build, obtain that ZIP in advance and pass its path.

    pwsh -File ./build-windows.ps1 -NsisZip 'D:\Tools\nsis-3.13.zip'

The expected SHA-256 from the [distribution listing](https://sourceforge.net/projects/nsis/files/NSIS%203/3.13/) is

    ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8

The setup uses standard NSIS Modern UI 2, language resources, stock plug-ins and zlib compression. The [NSIS licensing page](https://nsis.sourceforge.io/License) lists the applicable zlib/libpng terms. A copy of the original notices is included in the downloaded NSIS archive.

## Installer tests

To run the installer checks before generating the final executable, add the test switch.

    pwsh -File ./build-windows.ps1 -TestInstaller

The test builds two variants with installation and shortcut paths redirected to a newly generated local fixture. It creates a unique temporary registry key under the current user's Software branch. It checks file hashes, shortcut targets, registration, conflict detection, upgrades, rollback on locked files, downgrade refusal and clean removal. The test verifies that its registry key is gone and removes its temporary fixture. It does not open the webcam or touch the production installation.

## Installing and removing

The installer adds a Start menu shortcut for the current user. A desktop shortcut is optional. The app runs in Chrome or Edge. To install silently from PowerShell, use the following commands.

    $setup = (Resolve-Path -LiteralPath '.\dist\OrbitWindow-Setup-1.0.0.exe').Path
    $p = Start-Process -FilePath $setup -ArgumentList '/S' -PassThru -Wait
    $p.ExitCode

An exit code of 0 indicates success. Add '/DESKTOP' as a second argument to create a desktop shortcut. Silent installation does not launch Orbit Window.

Files are installed in %LOCALAPPDATA%\Programs\Orbit Window. Setup writes a per-user uninstall entry in Windows Settings. It rejects unmanaged folders and newer installations. Updates stage a fresh payload and keep backups until commit. The uninstaller checks for locked files and removes only listed release paths and managed shortcuts. Unrelated files remain. If a future version retires a filename, include an explicit migration for that filename.

To remove the app, close the window, wait ten seconds and use Installed apps in Windows Settings. For silent removal in PowerShell, run

    Start-Process -FilePath "$env:LOCALAPPDATA\Programs\Orbit Window\Uninstall.exe" -ArgumentList '/S' -Wait
