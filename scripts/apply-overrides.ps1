# Apply the Boond overlay onto a fresh upstream raindropio/android checkout.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if (-not (Test-Path 'overrides')) {
    throw 'overrides/ not found'
}
Get-ChildItem 'overrides' -Force | ForEach-Object {
    Copy-Item $_.FullName $root -Recurse -Force
}
Write-Host "Applied Boond Android overrides to $root"
