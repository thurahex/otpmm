# Sign the extracted OTPMM-release artifacts with an existing, private upload keystore.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Directory,
    [Parameter(Mandatory)][string]$Keystore,
    [Parameter(Mandatory)][string]$KeyAlias
)
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath $Directory).Path
$key = (Resolve-Path -LiteralPath $Keystore).Path
$jdk = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { "$env:ProgramFiles\Android\Android Studio\jbr" }
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$tool = Get-ChildItem -LiteralPath "$sdk\build-tools" -Directory |
    Where-Object { $_.Name -match '^\d+\.\d+\.\d+$' } |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (!$tool) { throw 'Install Android SDK build tools.' }
$apkSigner = Join-Path $tool.FullName 'lib\apksigner.jar'
$java = Join-Path $jdk 'bin\java.exe'
$jarSigner = Join-Path $jdk 'bin\jarsigner.exe'
$apk = Join-Path $folder 'OTPMM.apk'
$aab = Join-Path $folder 'OTPMM.aab'
foreach ($path in @($apk,$aab)) {
    if (Test-Path -LiteralPath $path) { throw "Already exists: $path" }
}
$checks = Get-Content -LiteralPath (Join-Path $folder 'SHA256SUMS')
foreach ($name in @('OTPMM-unsigned.aab','OTPMM-unsigned.apk')) {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $folder $name)).Hash
    if ($checks -notcontains "$hash  $name") { throw "Checksum mismatch for $name" }
}
& $java -jar $apkSigner sign --ks $key --ks-key-alias $KeyAlias --out $apk (Join-Path $folder 'OTPMM-unsigned.apk')
if ($LASTEXITCODE) { throw 'APK signing failed' }
& $java -jar $apkSigner verify --print-certs $apk
if ($LASTEXITCODE) { throw 'APK verification failed' }
& $jarSigner -keystore $key -signedjar $aab (Join-Path $folder 'OTPMM-unsigned.aab') $KeyAlias
if ($LASTEXITCODE) { throw 'Bundle signing failed' }
& $jarSigner -verify $aab
if ($LASTEXITCODE) { throw 'Bundle verification failed' }
Get-FileHash -Algorithm SHA256 -LiteralPath $apk,$aab
