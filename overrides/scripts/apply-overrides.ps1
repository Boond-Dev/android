# Apply the Boond overlay onto a fresh upstream raindropio/android checkout.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if (-not (Test-Path 'overrides')) {
    throw 'overrides/ not found'
}

Get-ChildItem 'overrides' -Force | Where-Object { $_.Name -ne 'DELETE.txt' } | ForEach-Object {
    Copy-Item $_.FullName $root -Recurse -Force
}

# overrides/ can only add files: deletions live in overrides/DELETE.txt
$manifest = Join-Path 'overrides' 'DELETE.txt'
if (Test-Path $manifest) {
    Get-Content $manifest | ForEach-Object {
        $line = $_.Trim()
        if (-not $line -or $line.StartsWith('#')) { return }
        $target = Join-Path $root $line
        if (Test-Path $target) {
            Remove-Item $target -Recurse -Force
            Write-Host "removed $line"
        }
    }
}

Write-Host "Applied Boond Android overrides to $root"
