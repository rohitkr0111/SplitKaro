# Build a release with the current user's DPAPI-protected upload key, or use CI environment variables.
[CmdletBinding()]
param([string]$Bundletool)

$ErrorActionPreference = 'Stop'
$privateDir = Join-Path $env:USERPROFILE '.splitkaro-play'
$injected = $false
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = (Resolve-Path '..\android-sdk').Path }
    if (-not $env:JAVA_HOME) { throw 'Set JAVA_HOME to JDK 21.' }
    if (-not $Bundletool) { $Bundletool = Join-Path $env:ANDROID_HOME 'bundletool-all-1.18.3.jar' }
    if (-not (Test-Path -LiteralPath $Bundletool)) { throw 'Supply -Bundletool with the path to the official bundletool JAR.' }
    $java = Join-Path $env:JAVA_HOME 'bin\java.exe'
    $signer = Join-Path $env:JAVA_HOME 'bin\jarsigner.exe'
    $apksigner = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat'
    $aab = 'android\app\build\outputs\bundle\release\app-release.aab'
    $apk = 'android\app\build\outputs\apk\release\app-release.apk'

    node.exe scripts/check-play-env.mjs
    if ($LASTEXITCODE -ne 0) { throw 'Invalid app configuration' }
    npm.cmd run android:sync
    if ($LASTEXITCODE -ne 0) { throw 'Web build or Capacitor sync failed.' }

    if (-not $env:SPLITKARO_UPLOAD_STORE -and -not $env:SPLITKARO_UPLOAD_PASSWORD) {
        $injected = $true
        $env:SPLITKARO_UPLOAD_STORE = Join-Path $privateDir 'upload.p12'
        $secret = Get-Content -LiteralPath (Join-Path $privateDir 'password.dpapi') -Raw | ConvertTo-SecureString
        $env:SPLITKARO_UPLOAD_PASSWORD = [System.Net.NetworkCredential]::new('upload', $secret).Password
        $secret.Dispose()
    }
    if (-not $env:SPLITKARO_UPLOAD_STORE -or -not $env:SPLITKARO_UPLOAD_PASSWORD) { throw 'Both upload signing variables must be set.' }
    $aliasName = if ($env:SPLITKARO_UPLOAD_ALIAS) { $env:SPLITKARO_UPLOAD_ALIAS } else { 'splitkaro-upload' }
    & .\android\gradlew.bat -p android --no-daemon --no-configuration-cache --max-workers=3 --console=plain :app:testDebugUnitTest :app:bundleRelease :app:assembleRelease
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed. Do not use any stale output.' }
    & $signer -verify -strict -keystore $env:SPLITKARO_UPLOAD_STORE -storepass:env SPLITKARO_UPLOAD_PASSWORD $aab $aliasName
    if ($LASTEXITCODE -ne 0) { throw 'AAB signature did not verify with the upload key.' }
    if ($injected) { $env:SPLITKARO_UPLOAD_PASSWORD = $null }
    & $apksigner verify --verbose $apk
    if ($LASTEXITCODE -ne 0) { throw 'Release APK signature invalid.' }
    & $java -jar $Bundletool validate "--bundle=$aab"
    if ($LASTEXITCODE -ne 0) { throw 'Bundle validation failed.' }
    $manifestText = & $java -jar $Bundletool dump manifest "--bundle=$aab" '--module=base'
    if ($LASTEXITCODE -ne 0) { throw 'Cannot read the packaged manifest.' }
    [xml]$manifest = $manifestText -join [Environment]::NewLine
    $android = 'http://schemas.android.com/apk/res/android'
    $root = $manifest.DocumentElement
    $id = $root.GetAttribute('package')
    $version = $root.GetAttribute('versionName',$android)
    $code = $root.GetAttribute('versionCode',$android)
    $target = $root.SelectSingleNode('uses-sdk').GetAttribute('targetSdkVersion',$android)
    if ($id -ne 'io.github.rohitkr0111.splitkaro' -or [int]$target -lt 36 -or $root.SelectSingleNode('application').GetAttribute('debuggable',$android) -eq 'true') {
        throw 'Unexpected package, target or debug build.'
    }
    $output = Join-Path (Get-Location) 'play-output'
    [void][IO.Directory]::CreateDirectory($output)
    $file = "SplitKaro-$version-$code-play.aab"
    $dest = Join-Path $output $file
    Copy-Item -LiteralPath $aab -Destination $dest
    $hash = (Get-FileHash -LiteralPath $dest).Hash
    if ($hash -ne (Get-FileHash -LiteralPath $aab).Hash) { throw 'Output hash mismatch.' }
    "$hash  $file" | Set-Content -LiteralPath "$dest.sha256" -Encoding Ascii
    Write-Output "Verified: $id ($version, $code), target API $target"
    Write-Output "Play upload: $dest"
    Write-Output "SHA256: $hash"
} finally {
    if ($injected) {
        $env:SPLITKARO_UPLOAD_PASSWORD = $null
        $env:SPLITKARO_UPLOAD_STORE = $null
    }
    Pop-Location
}
