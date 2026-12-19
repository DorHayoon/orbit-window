param(
    [string]$AppPath = (Join-Path $PSScriptRoot '..\app'),
    [string]$LauncherPath = (Join-Path $PSScriptRoot '..\launcher\Orbit Window.exe'),
    [string]$Version = '1.0.0',
    [string]$QaId = '',
    [string]$NoticesPath = ''
)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$') { throw 'Expected a version of the form 1.0.0' }
if ($QaId -and $QaId -notmatch '^[A-Za-z0-9]{8,24}$') { throw 'Expected a unique alphanumeric test ID' }
$nsis = Join-Path $PSScriptRoot 'compiler\nsis-3.13\makensis.exe'
$compilerArchive = Join-Path $PSScriptRoot 'nsis.zip'
if (-not (Test-Path -LiteralPath $nsis)) {
    if ((Get-FileHash -LiteralPath $compilerArchive -Algorithm SHA256).Hash -ne 'BA63DFFC4410EE89193E1CB5A41989991BD77C61068DA17E3156D136B7B0B3D8') {
        throw 'Expected the official NSIS 3.13 ZIP. See README.md.'
    }
    Expand-Archive -LiteralPath $compilerArchive -DestinationPath (Join-Path $PSScriptRoot 'compiler')
}
$app = (Resolve-Path -LiteralPath $AppPath).Path
$launcher = (Resolve-Path -LiteralPath $LauncherPath).Path
foreach ($required in 'index.html','orbit-host.js','main.js','tracker\assets\face_landmarker.task','tracker\assets\vision_wasm_internal.wasm') {
    if (-not (Test-Path -LiteralPath (Join-Path $app $required) -PathType Leaf)) {throw "Missing required app asset $required"}
}
$build = Join-Path $PSScriptRoot 'build'
New-Item -ItemType Directory -Force -Path $build | Out-Null
$destination = Join-Path $PSScriptRoot "OrbitWindow-Setup-$Version.exe"
if ($QaId) {
    $qa = Join-Path $PSScriptRoot "qa-$QaId"
    New-Item -ItemType Directory -Force -Path $qa | Out-Null
    $destination = Join-Path $qa "OrbitWindow-Setup-$Version.exe"
}
$files = [ordered]@{}
$files['Orbit Window.exe'] = $launcher
foreach ($item in (Get-ChildItem -LiteralPath $app -Recurse -Force | Sort-Object FullName)) {
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Unsupported link: $item" }
    if ($item.PSIsContainer) { continue }
    $rel = $item.FullName.Substring($app.Length+1)
    if ($rel -match '(^|\\)(\.git|node_modules|__pycache__)(\\|$)|\.(map|py|exe|ps1|cmd|bat|cs|cpp|zip|tmp|log|bak)$') {throw "Unexpected development or executable file: $rel"}
    if ($rel -eq 'tracker\README.md') {continue}
    $files["app\$rel"] = $item.FullName
}
if ($NoticesPath) { $files['THIRD-PARTY-NOTICES.txt'] = (Resolve-Path -LiteralPath $NoticesPath).Path }
foreach ($path in @($files.Keys) + @($files.Values) + @($destination,$build)) {
    if ($path -match '["$\r\n]') {throw "Unsupported path for NSIS: $path"}
}
$dirs = @($files.Keys | ForEach-Object {
    $dir = [IO.Path]::GetDirectoryName($_)
    while ($dir) { $dir; $dir = [IO.Path]::GetDirectoryName($dir) }
} | Sort-Object -Unique)
$bytes = 0
foreach ($source in $files.Values) { $bytes += (Get-Item -LiteralPath $source).Length }
$output = @(
    '!define OUTFILE "'+$destination+'"'
    '!define VER "'+$Version+'"'
    '!define SIZE_KB '+[Math]::Ceiling($bytes/1024+160)
    '!define ART "'+(Join-Path $build 'art.bmp')+'"'
    '!define ICONFILE "'+(Join-Path $PSScriptRoot '..\app\favicon.ico')+'"'
    if ($QaId) {
        '!define QA_ROOT "'+$qa+'"'
        '!define QA_ID "'+$QaId+'"'
    }
    '!macro ExtractFiles'
    foreach ($rel in $files.Keys) {
        $directory = [IO.Path]::GetDirectoryName($rel)
        if($directory) { '  SetOutPath "$Stage\'+$directory+'"' } else { '  SetOutPath "$Stage"' }
        '  File "/oname='+[IO.Path]::GetFileName($rel)+'" "'+$files[$rel]+'"'
    }
    '!macroend'
    '!macro Files Action'
    foreach ($rel in (@($files.Keys) + @('Uninstall.exe','OrbitWindow.install.ini'))) {
        '  !insertmacro ${Action} "'+$rel+'"'
    }
    '!macroend'
    '!macro Dirs Action Base'
    foreach ($dir in $dirs) {
        '  !insertmacro ${Action} "${Base}\'+$dir+'"'
    }
    '!macroend'
    '!macro CleanDirs Base'
    foreach ($dir in ($dirs | Sort-Object -Descending)) {
        '  RMDir "${Base}\'+$dir+'"'
    }
    '  RMDir "${Base}"'
    '!macroend'
)
[IO.File]::WriteAllLines((Join-Path $build 'payload.nsh'), [string[]]$output, [Text.UTF8Encoding]::new($true))
if (-not (Test-Path -LiteralPath (Join-Path $build 'art.bmp'))) {
    & (Join-Path $PSScriptRoot 'Brand.ps1')
}
& $nsis /V2 /INPUTCHARSET UTF8 (Join-Path $PSScriptRoot 'Setup.nsi')
if ($LASTEXITCODE -ne 0) { throw "NSIS exited with code $LASTEXITCODE" }
Get-Item -LiteralPath $destination | Select-Object FullName,Length

