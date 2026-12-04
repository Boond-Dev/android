# Fails when overrides/ and the working tree disagree: the overlay must stay
# byte-identical to what the app actually builds from.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$overrides = Join-Path $root 'overrides'
$deleted = @()
$manifest = Join-Path $overrides 'DELETE.txt'
if (Test-Path $manifest) {
    $deleted = Get-Content $manifest | ForEach-Object { $_.Trim() } | Where-Object { $_ -and -not $_.StartsWith('#') }
}

$problems = @()

Get-ChildItem $overrides -Recurse -File | ForEach-Object {
    $relative = $_.FullName.Substring($overrides.Length + 1)
    if ($relative -eq 'DELETE.txt') { return }
    if ($deleted -contains $relative) { return }   # listed file is gone by design

    $target = Join-Path $root $relative
    if (-not (Test-Path $target)) {
        $problems += "missing in tree: $relative"
    } elseif ((Get-FileHash $_.FullName).Hash -ne (Get-FileHash $target).Hash) {
        $problems += "differs: $relative"
    }
}

foreach ($entry in $deleted) {
    if (Test-Path (Join-Path $root $entry)) {
        $problems += "should be deleted but exists: $entry"
    }
}

if ($problems.Count) {
    $problems | ForEach-Object { Write-Host "  $_" }
    Write-Host "overrides/ is out of sync ($($problems.Count) problem(s))"
    exit 1
}

Write-Host "overrides/ matches the working tree"
