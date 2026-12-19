#Requires -Version 7.0
[CmdletBinding()]
param(
    [string]$AppDir,
    [string]$SdkRoot = $env:ANDROID_SDK_ROOT,
    [string]$JdkHome = $env:JAVA_HOME,
    [string]$BuildTools = '36.1.0',
    [string]$Platform = 'android-37.0',
    [string]$Bundletool = (Join-Path $PSScriptRoot 'tools/bundletool-all-1.18.3.jar')
)

$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
if (!$SdkRoot) { $SdkRoot=$env:ANDROID_HOME }
if (!$SdkRoot) { $SdkRoot=Join-Path $env:LOCALAPPDATA 'Android/Sdk' }
if (!$JdkHome) { throw 'Set JAVA_HOME to a JDK 17 directory or supply -JdkHome.' }
if (!$AppDir) { $AppDir=Join-Path $PSScriptRoot '../app' }
$AppDir=(Resolve-Path -LiteralPath $AppDir).Path
$SdkRoot=(Resolve-Path -LiteralPath $SdkRoot).Path
$JdkHome=(Resolve-Path -LiteralPath $JdkHome).Path
$bin=Join-Path $SdkRoot "build-tools/$BuildTools"
$androidJar=Join-Path $SdkRoot "platforms/$Platform/android.jar"
$java=Join-Path $JdkHome 'bin/java.exe'
$javac=Join-Path $JdkHome 'bin/javac.exe'
$bundleHash='A099CFA1543F55593BC2ED16A70A7C67FE54B1747BB7301F37FDFD6D91028E29'
if (!(Test-Path -LiteralPath $Bundletool)) {
    New-Item -ItemType Directory -Force (Split-Path $Bundletool) | Out-Null
    Invoke-WebRequest -Uri 'https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar' -OutFile $Bundletool
}
$Bundletool=(Resolve-Path -LiteralPath $Bundletool).Path
if ((Get-FileHash -LiteralPath $Bundletool -Algorithm SHA256).Hash -ne $bundleHash) {
    throw 'bundletool 1.18.3 hash mismatch'
}
foreach ($item in $java,$javac,$androidJar,"$bin/aapt2.exe","$bin/lib/d8.jar","$bin/zipalign.exe","$AppDir/index.html","$AppDir/main.js") {
    if (!(Test-Path -LiteralPath $item -PathType Leaf)) { throw "Missing build input: $item" }
}

function Invoke-OrbitBuildTool([string]$File,[string[]]$Arguments) {
    & $File @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$File exited $LASTEXITCODE" }
}

# The APK keeps binary resources. The AAB base module uses protobuf resources.
function Write-OrbitZip([string]$InputPath,[string]$OutputPath,[string]$DexPath,[bool]$Module) {
    $inputArchive=[IO.Compression.ZipFile]::OpenRead($InputPath)
    $outputArchive=[IO.Compression.ZipFile]::Open($OutputPath,[IO.Compression.ZipArchiveMode]::Create)
    $date=[DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
    try {
        foreach ($entry in $inputArchive.Entries) {
            # Some Windows aapt2 versions use backslashes below assets/.
            # Android's AssetManager expects POSIX separators inside the ZIP.
            $name=$entry.FullName.Replace('\','/')
            if ($Module -and $name -eq 'AndroidManifest.xml') { $name='manifest/AndroidManifest.xml' }
            $level=if ($name -eq 'resources.arsc' -or $name -match '\.(webp|woff2|png)$') {
                [IO.Compression.CompressionLevel]::NoCompression
            } else { [IO.Compression.CompressionLevel]::Optimal }
            $out=$outputArchive.CreateEntry($name,$level)
            $out.LastWriteTime=$date
            $i=$entry.Open()
            $o=$out.Open()
            try { $i.CopyTo($o) } finally { $i.Dispose(); $o.Dispose() }
        }
        $dexName=if ($Module) { 'dex/classes.dex' } else { 'classes.dex' }
        $dex=$outputArchive.CreateEntry($dexName,[IO.Compression.CompressionLevel]::NoCompression)
        $dex.LastWriteTime=$date
        $i=[IO.File]::OpenRead($DexPath)
        $o=$dex.Open()
        try { $i.CopyTo($o) } finally { $i.Dispose(); $o.Dispose() }
    } finally { $inputArchive.Dispose(); $outputArchive.Dispose() }
}

$here=$PSScriptRoot
$stage=Join-Path $here ('build/'+[guid]::NewGuid().ToString('N').Substring(0,8))
$dist=Join-Path $here 'dist'
$oldTmp=$env:TMP
$oldTemp=$env:TEMP
$oldAndroidHome=$env:ANDROID_USER_HOME
$assets="$stage/assets/web"
New-Item -Force -ItemType Directory -Path $assets,"$stage/dex","$stage/gen","$stage/classes","$stage/tmp","$stage/home",$dist | Out-Null
$env:TMP="$stage/tmp"
$env:TEMP="$stage/tmp"
$env:ANDROID_USER_HOME="$stage/home"
Push-Location -LiteralPath $here
try {
    # Restrict the package to runtime web content. The Windows lifecycle script
    # is replaced by a local camera gate for the Android host.
    $allow='^([a-zA-Z0-9._-]+/)*[a-zA-Z0-9._-]+\.(js|mjs|css|html|txt|md|woff2|ico|png|jpg|webp|svg|task|wasm|json|bin)$'
    $utf8=[Text.UTF8Encoding]::new($false)
    foreach ($file in Get-ChildItem -LiteralPath $AppDir -Recurse -File) {
        $relative=[IO.Path]::GetRelativePath($AppDir,$file.FullName).Replace('\','/')
        if ($relative -eq 'orbit-host.js' -or $relative -eq 'android-host.js') { continue }
        if ($relative -cnotmatch $allow -or $relative -match '(^|/)\.|(^|/)(node_modules|test|private)/|keystore|password|secret' -or $file.LinkType) {
            throw "Unexpected file in web assets: $relative"
        }
        $to=Join-Path $assets $relative
        New-Item -Path (Split-Path $to) -ItemType Directory -Force | Out-Null
        if ($relative -eq 'index.html') {
            $html=[IO.File]::ReadAllText($file.FullName).Replace('orbit-host.js','android-host.js')
            if (!$html.Contains('android-host.js')) {
                $html=$html.Replace('</head>','<script defer src="./android-host.js"></script></head>')
            }
            if (!$html.Contains('android-host.js')) {throw 'Missing Android capture guard'}
            [IO.File]::WriteAllText($to,$html,$utf8)
        } else { [IO.File]::Copy($file.FullName,$to) }
    }
    Copy-Item -LiteralPath "$here/android-host.js" -Destination $assets
    Write-Host 'Compiling resources and native Android host'
    Invoke-OrbitBuildTool "$bin/aapt2.exe" @('compile','--dir','res','-o',"$stage/res.zip")
    $link=@('link','--manifest','AndroidManifest.xml','-I',$androidJar,'-A',"$stage/assets","$stage/res.zip")
    Invoke-OrbitBuildTool "$bin/aapt2.exe" ($link+@('--java',"$stage/gen",'-o',"$stage/binary.ap_"))
    Invoke-OrbitBuildTool "$bin/aapt2.exe" ($link+@('--proto-format','-o',"$stage/protobuf.ap_"))
    $sources=@((Get-ChildItem -Path 'src',"$stage/gen" -Recurse -File -Filter '*.java').FullName)
    Invoke-OrbitBuildTool $javac (@('-encoding','UTF-8','--release','8','-g:none','-classpath',$androidJar,'-d',"$stage/classes")+$sources)
    $classes=@((Get-ChildItem -Path "$stage/classes" -Recurse -File -Filter '*.class').FullName)
    $jvm=@("-Duser.home=$stage/home","-Djava.io.tmpdir=$stage/tmp",'-Dfile.encoding=UTF-8')
    Invoke-OrbitBuildTool $java ($jvm+@('-cp',"$bin/lib/d8.jar",'com.android.tools.r8.D8','--release','--min-api','26','--lib',$androidJar,'--output',"$stage/dex")+$classes)
    Write-Host 'Packaging and aligning the standalone unsigned APK'
    Write-OrbitZip "$stage/binary.ap_" "$stage/raw.apk" "$stage/dex/classes.dex" $false
    Invoke-OrbitBuildTool "$bin/zipalign.exe" @('-P','16','4',"$stage/raw.apk","$stage/OrbitWindow-unsigned.apk")
    Invoke-OrbitBuildTool "$bin/zipalign.exe" @('-c','-P','16','4',"$stage/OrbitWindow-unsigned.apk")
    Write-Host 'Packaging and validating the unsigned Android App Bundle'
    Write-OrbitZip "$stage/protobuf.ap_" "$stage/base.zip" "$stage/dex/classes.dex" $true
    Invoke-OrbitBuildTool $java ($jvm+@('-jar',$Bundletool,'build-bundle',"--modules=$stage/base.zip","--output=$stage/OrbitWindow-unsigned.aab"))
    Invoke-OrbitBuildTool $java ($jvm+@('-jar',$Bundletool,'validate',"--bundle=$stage/OrbitWindow-unsigned.aab"))
    foreach ($file in 'OrbitWindow-unsigned.aab','OrbitWindow-unsigned.apk') {
        $archive=[IO.Compression.ZipFile]::OpenRead("$stage/$file")
        $prefix=if ($file.EndsWith('.aab')) { 'base/' } else { '' }
        try {
            if ($archive.Entries.FullName -match '\\') { throw 'Non-portable archive paths' }
            foreach ($item in Get-ChildItem -LiteralPath $assets -File -Recurse) {
                $rel=[IO.Path]::GetRelativePath($assets,$item.FullName).Replace('\','/')
                $asset=$archive.GetEntry($prefix+'assets/web/'+$rel)
                if (!$asset -or $item.Length -ne $asset.Length) { throw "Missing or incomplete asset $rel" }
            }
        } finally { $archive.Dispose() }
        Copy-Item -LiteralPath "$stage/$file" -Destination $dist -Force
        Get-Item -LiteralPath "$dist/$file" | Select-Object FullName,Length
    }
} finally {
    $env:TMP=$oldTmp
    $env:TEMP=$oldTemp
    $env:ANDROID_USER_HOME=$oldAndroidHome
    Pop-Location
}
