# Captures one phone screenshot into docs/play-store/screenshots/raw and checks
# it against the Play Store requirements.
#
#   pwsh -File docs/play-store/screenshots/capture.ps1 -Name 01-collections
#   pwsh -File docs/play-store/screenshots/capture.ps1 -Name 02-list -Serial emulator-5554

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Name,
    [string]$Serial = '',
    [string]$Adb = '',
    [string]$OutDir = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
if (-not $OutDir) { $OutDir = Join-Path $PSScriptRoot 'raw' }
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force $OutDir | Out-Null }

function Find-Adb {
    if ($Adb) { return $Adb }
    $candidates = @()
    if ($env:ANDROID_HOME) { $candidates += Join-Path $env:ANDROID_HOME 'platform-tools/adb.exe' }
    if ($env:ANDROID_SDK_ROOT) { $candidates += Join-Path $env:ANDROID_SDK_ROOT 'platform-tools/adb.exe' }
    $candidates += "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
    $candidates += 'adb'
    foreach ($c in $candidates) {
        $cmd = Get-Command $c -ErrorAction SilentlyContinue
        if ($cmd) { return $cmd.Source }
    }
    throw 'adb not found. Pass -Adb <path to adb.exe> or set ANDROID_HOME.'
}

function Get-PngSize([string]$path) {
    $bytes = [System.IO.File]::ReadAllBytes($path)
    if ($bytes.Length -lt 24 -or $bytes[1] -ne 0x50 -or $bytes[2] -ne 0x4E -or $bytes[3] -ne 0x47) {
        throw "$path is not a PNG"
    }
    $w = ($bytes[16] -shl 24) -bor ($bytes[17] -shl 16) -bor ($bytes[18] -shl 8) -bor $bytes[19]
    $h = ($bytes[20] -shl 24) -bor ($bytes[21] -shl 16) -bor ($bytes[22] -shl 8) -bor $bytes[23]
    return @{ Width = $w; Height = $h }
}

$adb = Find-Adb
$deviceArgs = @()
if ($Serial) { $deviceArgs = @('-s', $Serial) }

& $adb @deviceArgs wait-for-device | Out-Null
$remote = '/sdcard/boond-capture.png'
& $adb @deviceArgs shell screencap -p $remote | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'screencap failed' }

$safe = ($Name -replace '[^A-Za-z0-9._-]+', '-')
$local = Join-Path $OutDir "$safe.png"
& $adb @deviceArgs pull $remote $local | Out-Null
& $adb @deviceArgs shell rm $remote | Out-Null
if (-not (Test-Path $local)) { throw 'pull failed' }

$size = Get-PngSize $local
$long = [Math]::Max($size.Width, $size.Height)
$short = [Math]::Min($size.Width, $size.Height)
$ratio = [Math]::Round($long / $short, 2)

Write-Host ("{0}  {1}x{2}  aspect {3}" -f $local, $size.Width, $size.Height, $ratio)

if ($short -lt 320) { Write-Warning 'shorter side is below the 320 px minimum' }
if ($long -gt 3840) { Write-Warning 'longer side exceeds the 3840 px maximum' }
if ($ratio -gt 2.0) {
    Write-Warning ("aspect {0} exceeds 2:1; the kit will letterbox this to 9:16 when it builds the final set" -f $ratio)
}
