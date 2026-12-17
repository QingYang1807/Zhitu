$ErrorActionPreference = "Stop"
$version = (Get-Content "$PSScriptRoot/package.json" -Raw -Encoding UTF8 | ConvertFrom-Json).version
$dist = (Resolve-Path "$PSScriptRoot/../dist/windows").Path
$prefix = "Zhitu-$version-Windows-x64"
$root = Join-Path ([System.IO.Path]::GetTempPath()) ("Zhitu-" + [guid]::NewGuid())

function Test-ZhituPackage([string]$directory) {
    $exe = Join-Path $directory "Zhitu.exe"
    foreach ($file in "Zhitu.exe", "resources/app.asar", "resources/web/index.html", "README-Zhitu.txt", "NOTICE-Zhitu.txt", "LICENSE-Zhitu.txt") {
        if (!(Test-Path (Join-Path $directory $file))) { throw "Missing $file in $directory" }
    }
    if ((Get-Item $exe).VersionInfo.ProductVersion -notlike "$version*") { throw "Unexpected executable version" }
    $stdout = Join-Path $root "stdout.log"
    $stderr = Join-Path $root "stderr.log"
    $process = Start-Process -FilePath $exe -ArgumentList "--self-test" -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    if (!$process.WaitForExit(90000)) { throw "Launch timed out: $directory" }
    Get-Content -Path $stdout, $stderr -Tail 30
    if ($process.ExitCode -ne 0) { throw "Smoke test failed in $directory with exit code $($process.ExitCode)" }
    Write-Host "Verified packaged app, version, 44 templates, native clipboard, storage and protected model key in $directory"
}

$portable = Join-Path $root "免安装 Zhitu"
Expand-Archive -LiteralPath "$dist/$prefix.zip" -DestinationPath $portable
Test-ZhituPackage $portable

$installed = Join-Path $root "Installed Zhitu"
$installer = Start-Process -FilePath "$dist/$prefix-Setup.exe" -ArgumentList "/S /currentuser /D=$installed" -PassThru -Wait
if ($installer.ExitCode -ne 0) { throw "Installation failed: $($installer.ExitCode)" }
Test-ZhituPackage $installed
$uninstaller = Get-ChildItem -Path $installed -Filter "Uninstall*.exe" | Select-Object -First 1
if (!$uninstaller) { throw "Missing uninstaller" }
$remove = Start-Process -FilePath $uninstaller.FullName -ArgumentList "/S" -PassThru -Wait
if ($remove.ExitCode -ne 0 -or (Test-Path "$installed/Zhitu.exe")) { throw "Uninstallation failed" }
Write-Host "Verified silent uninstall"

foreach ($name in "$prefix-Setup.exe","$prefix.zip") {
    $hash = (Get-FileHash -Algorithm SHA256 "$dist/$name").Hash.ToLowerInvariant()
    "$hash  $name`n" | Set-Content "$dist/$name.sha256" -Encoding ascii -NoNewline
    Write-Host "$hash  $name"
}
