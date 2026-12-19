#Requires -Version 7.0
[CmdletBinding()]
param(
    [string]$NsisZip,
    [string]$Version = '1.0.0',
    [switch]$TestInstaller
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (-not $IsWindows) { throw 'Use PowerShell 7 on Windows to build Orbit Window.' }
if ($Version -notmatch '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$') { throw 'Use a version such as 1.0.0.' }

$build = Join-Path $PSScriptRoot 'build'
$stage = Join-Path $build ([Guid]::NewGuid().ToString('N').Substring(0,8))
$dist = Join-Path $PSScriptRoot 'dist'
$app = Join-Path $PSScriptRoot 'app'
$notices = Join-Path $PSScriptRoot 'THIRD-PARTY-NOTICES.txt'
New-Item -ItemType Directory -Force -Path $build,$dist | Out-Null
$expected = 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8'
if (-not $NsisZip) {
    $NsisZip = Join-Path $build 'nsis-3.13.zip'
    if (-not (Test-Path -LiteralPath $NsisZip) -or
        (Get-FileHash -LiteralPath $NsisZip -Algorithm SHA256).Hash -ne $expected) {
        $url = 'https://downloads.sourceforge.net/project/nsis/NSIS%203/3.13/nsis-3.13.zip'
        Write-Host 'Downloading the portable NSIS 3.13 compiler archive'
        $curl = Join-Path $env:WINDIR 'System32\curl.exe'
        & $curl --fail --silent --show-error --location --proto '=https' --max-time 90 --output $NsisZip $url
        if ($LASTEXITCODE -ne 0) { throw 'Could not download NSIS. Supply a local archive with -NsisZip.' }
    }
}
$NsisZip = (Resolve-Path -LiteralPath $NsisZip).Path
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $NsisZip).Hash -ne $expected) {
    throw 'Unexpected NSIS archive digest. Download the official nsis-3.13.zip and pass its path with -NsisZip.'
}

# Isolate the compiler, generated payload, executable and QA copies from source.
$launcherDir = Join-Path $stage 'launcher'
$setupDir = Join-Path $stage 'winsetup'
$iconDir = Join-Path $stage 'app'
New-Item -ItemType Directory -Path $launcherDir,$setupDir,$iconDir | Out-Null
foreach ($name in 'Build.ps1','OrbitWindow.cs') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot "launcher\$name") -Destination $launcherDir
}
foreach ($name in 'Build.ps1','Test.ps1','Brand.ps1','Setup.nsi') {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot "winsetup\$name") -Destination $setupDir
}
Copy-Item -LiteralPath (Join-Path $app 'favicon.ico') -Destination $iconDir
Copy-Item -LiteralPath $NsisZip -Destination (Join-Path $setupDir 'nsis.zip')
Write-Host 'Compiling the Windows launcher'
& (Join-Path $launcherDir 'Build.ps1')
$parameters = @{
    AppPath = $app
    LauncherPath = Join-Path $launcherDir 'Orbit Window.exe'
    NoticesPath = $notices
}
if ($TestInstaller) {
    Write-Host 'Testing isolated installer variants'
    & (Join-Path $setupDir 'Test.ps1') @parameters
}
Write-Host 'Packaging Orbit Window'
& (Join-Path $setupDir 'Build.ps1') @parameters -Version $Version | Out-Null
$name = "OrbitWindow-Setup-$Version.exe"
$setup = Join-Path $dist $name
Copy-Item -LiteralPath (Join-Path $setupDir $name) -Destination $setup -Force
Get-FileHash -Algorithm SHA256 -LiteralPath $setup | Format-List Path,Hash
