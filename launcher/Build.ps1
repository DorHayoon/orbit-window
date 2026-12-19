$ErrorActionPreference = "Stop"
$compiler = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = Join-Path $env:WINDIR "Microsoft.NET\Framework\v4.0.30319\csc.exe"
}
Push-Location -LiteralPath $PSScriptRoot
try {
    & $compiler /nologo /target:winexe "/out:Orbit Window.exe" /win32icon:..\app\favicon.ico /optimize+ /platform:anycpu /r:System.Windows.Forms.dll OrbitWindow.cs
    if ($LASTEXITCODE -ne 0) { throw "Compiler exit code was $LASTEXITCODE" }
} finally {
    Pop-Location
}
