param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\app'),
    [string]$LauncherPath = (Join-Path $PSScriptRoot '..\launcher\Orbit Window.exe'),
    [string]$NoticesPath = ''
)
$ErrorActionPreference = 'Stop'
$id = [Guid]::NewGuid().ToString('N').Substring(0,12)
$qa = Join-Path $PSScriptRoot "qa-$id"
$key = "HKCU:\Software\OrbitWindow-Test-$id"
if ((Test-Path -LiteralPath $qa) -or (Test-Path -LiteralPath $key)) {throw 'Test location is already in use.'}
$target = Join-Path $qa 'Programs\Orbit Window'
$app = (Resolve-Path -LiteralPath $AppPath).Path
$launcher = (Resolve-Path -LiteralPath $LauncherPath).Path
$appExe = Join-Path $target 'Orbit Window.exe'
$un = Join-Path $target 'Uninstall.exe'
$menu = Join-Path $qa 'Start Menu\Orbit Window.lnk'
$desk = Join-Path $qa 'Desktop\Orbit Window.lnk'
$setup = Join-Path $qa 'OrbitWindow-Setup-1.0.0.exe'
$upgrade = Join-Path $qa 'OrbitWindow-Setup-1.0.1.exe'
function Test-Assertion([bool]$Condition, [string]$Label) {
    if (-not $Condition) {throw "Failed: $Label"}
}
function Invoke-TestExe([string]$Path, [string[]]$Options, [int]$Expected) {
    $process = Start-Process -FilePath $Path -ArgumentList $Options -WindowStyle Hidden -Wait -PassThru
    Test-Assertion ($process.ExitCode -eq $Expected) "$Path expected exit $Expected, got $($process.ExitCode)"
}
function Test-Integrity {
    Test-Assertion ((Get-FileHash -LiteralPath $launcher).Hash -eq (Get-FileHash -LiteralPath $appExe).Hash) 'launcher integrity'
    $i = 1
    foreach ($source in (Get-ChildItem -LiteralPath $app -Recurse -Force -File)) {
        $relative = $source.FullName.Substring($app.Length+1)
        if ($relative -eq 'tracker\README.md') {continue}
        $copy = Join-Path $target "app\$relative"
        Test-Assertion ((Get-FileHash -LiteralPath $source.FullName).Hash -eq (Get-FileHash -LiteralPath $copy).Hash) $relative
        $i++
    }
    if ($NoticesPath) {
        $copy = Join-Path $target 'THIRD-PARTY-NOTICES.txt'
        Test-Assertion ((Get-FileHash -LiteralPath $NoticesPath).Hash -eq (Get-FileHash -LiteralPath $copy).Hash) 'notices integrity'
        $i++
    }
    Write-Output "PASS SHA-256 verification of $i packaged files"
}
try {
    & "$PSScriptRoot\Build.ps1" -AppPath $app -LauncherPath $launcher -QaId $id -NoticesPath $NoticesPath | Out-Null
    & "$PSScriptRoot\Build.ps1" -AppPath $app -LauncherPath $launcher -QaId $id -NoticesPath $NoticesPath -Version '1.0.1' | Out-Null
    New-Item -Path $target -ItemType Directory -Force | Out-Null
    Set-Content -LiteralPath $appExe -Value 'Someone else owns this.' -NoNewline
    Invoke-TestExe $setup @('/S') 5
    Test-Assertion ((Get-Content -LiteralPath $appExe -Raw) -eq 'Someone else owns this.') 'existing folder'
    Test-Assertion (-not (Test-Path -LiteralPath $key)) 'no registration on failure'
    Remove-Item -LiteralPath $appExe
    [IO.Directory]::Delete($target,$false)
    Write-Output 'PASS unrelated installation refused and left unchanged'
    Invoke-TestExe $setup @('/S') 0
    Test-Integrity
    $reg = Get-ItemProperty -LiteralPath $key
    Test-Assertion ($reg.InstallLocation -eq $target -and $reg.DisplayVersion -eq '1.0.0') 'registration'
    Test-Assertion ($reg.QuietUninstallString -eq ('"' + $un + '" /S')) 'uninstall registration'
    $shell = New-Object -ComObject WScript.Shell
    Test-Assertion ($shell.CreateShortcut($menu).TargetPath -eq $appExe) 'start menu shortcut'
    Test-Assertion (-not (Test-Path -LiteralPath $desk)) 'desktop opt-in'
    Write-Output 'PASS per-user registration and shortcut target, no desktop link by default'
    $extra = Join-Path $target 'app\lib\unrelated-data.txt'
    Set-Content -LiteralPath $extra -Value 'Do not touch' -NoNewline
    $locked = [IO.File]::Open((Join-Path $target 'app\main.js'), 'Open', 'Read', 'None')
    try { Invoke-TestExe $upgrade @('/S','/DESKTOP') 5 } finally { $locked.Dispose() }
    Test-Integrity
    Test-Assertion ((Get-ItemProperty -LiteralPath $key).DisplayVersion -eq '1.0.0') 'upgrade rollback'
    Test-Assertion (-not (Test-Path -LiteralPath "$target\.orbit-next")) 'staging cleanup'
    Test-Assertion (-not (Test-Path -LiteralPath "$target\.orbit-previous")) 'backup cleanup'
    Test-Assertion (-not (Test-Path -LiteralPath $desk)) 'shortcut rollback'
    Write-Output 'PASS locked application asset rolls back interrupted upgrade'
    $locked = [IO.File]::Open($appExe, 'Open', 'Read', 'None')
    try { Invoke-TestExe $upgrade @('/S') 5 } finally { $locked.Dispose() }
    Write-Output 'PASS in-use launcher blocks upgrade'
    Invoke-TestExe $upgrade @('/S','/DESKTOP') 0
    Test-Integrity
    Test-Assertion ((Get-ItemProperty -LiteralPath $key).DisplayVersion -eq '1.0.1') 'successful upgrade'
    Test-Assertion ($shell.CreateShortcut($desk).TargetPath -eq $appExe) 'desktop shortcut'
    Invoke-TestExe $setup @('/S') 5
    Test-Assertion ((Get-ItemProperty -LiteralPath $key).DisplayVersion -eq '1.0.1') 'downgrade protection'
    Write-Output 'PASS upgrade, desktop link, downgrade protection'
    $locked = [IO.File]::Open((Join-Path $target 'app\main.js'), 'Open', 'Read', 'None')
    try {
        # NSIS may spawn an uninstaller child after exiting its bootstrap process.
        $attempt = Start-Process -FilePath $un -ArgumentList '/S' -WindowStyle Hidden -Wait -PassThru
        Start-Sleep -Milliseconds 250
        Test-Assertion (Test-Path -LiteralPath $appExe) 'preflight preserved launcher'
        Test-Assertion (Test-Path -LiteralPath $key) 'preflight preserved registration'
    } finally { $locked.Dispose() }
    Test-Integrity
    Write-Output 'PASS locked uninstall preflight preserves all package files'
    Remove-Item -LiteralPath (Join-Path $target 'app\main.js')
    Invoke-TestExe $un @('/S') 0
    Start-Sleep -Milliseconds 300
    foreach ($gone in $menu,$desk,$key,$un,$appExe) {Test-Assertion (-not (Test-Path -LiteralPath $gone)) "cleanup $gone"}
    Test-Assertion ((Get-Content -LiteralPath $extra -Raw) -eq 'Do not touch') 'preserved user data'
    Test-Assertion (@(Get-ChildItem -LiteralPath $target -File -Recurse -Force).Count -eq 1) 'only user data left'
    Write-Output 'PASS clean uninstall preserves unrelated files, registry test key removed'
} finally {
    if ((Test-Path -LiteralPath $key) -and (Test-Path -LiteralPath $un)) {
        $reg = Get-ItemProperty -LiteralPath $key
        if ($reg.InstallLocation -eq $target) {
            Start-Process -FilePath $un -ArgumentList '/S' -WindowStyle Hidden -PassThru -Wait | Out-Null
        }
    }
    if (Test-Path -LiteralPath $key) {throw "QA key still present $key. Inspect test output."}
    if (Test-Path -LiteralPath $qa) {
        $resolvedQa = (Resolve-Path -LiteralPath $qa).Path
        $base = (Resolve-Path -LiteralPath $PSScriptRoot).Path
        if ($resolvedQa -eq (Join-Path $base "qa-$id") -and $id -match '^[a-f0-9]{12}$') {
            Remove-Item -LiteralPath $resolvedQa -Recurse -Force
        }
    }
}
