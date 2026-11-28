param(
  [Parameter(Mandatory = $true)]
  [ValidateNotNullOrEmpty()]
  [string]$SourceDirectory
)

$ErrorActionPreference = "Stop"
$Branch = "feat/meshy-ui-assets-integration"
$TargetDirectory = Join-Path (Get-Location) "web/public/assets/ui"

$Assets = @(
  "fa-ui-frame-001.glb",
  "fa-ui-crest-001.glb",
  "fa-ui-hud-001.glb",
  "fa-ui-inv-001.glb",
  "fa-ui-char-001.glb",
  "fa-ui-skill-001.glb",
  "fa-ui-market-001.glb",
  "fa-ui-guild-001.glb",
  "fa-ui-map-001.glb",
  "fa-ui-quest-001.glb"
)

if (-not (Test-Path -LiteralPath $SourceDirectory -PathType Container)) {
  throw "Source directory not found: $SourceDirectory"
}
if (-not (Test-Path -LiteralPath (Join-Path (Get-Location) ".git"))) {
  throw "Run this script from the Freedom Arena repository root."
}

$Missing = @($Assets | Where-Object {
  -not (Test-Path -LiteralPath (Join-Path $SourceDirectory $_) -PathType Leaf)
})
if ($Missing.Count -gt 0) {
  throw ("Missing GLB files: " + ($Missing -join ", "))
}

New-Item -ItemType Directory -Force -Path $TargetDirectory | Out-Null
foreach ($Asset in $Assets) {
  $Source = Join-Path $SourceDirectory $Asset
  $Destination = Join-Path $TargetDirectory $Asset
  Copy-Item -LiteralPath $Source -Destination $Destination -Force
  $Bytes = (Get-Item -LiteralPath $Destination).Length
  if ($Bytes -lt 1024) {
    throw "Suspiciously small GLB file ($Bytes bytes): $Asset"
  }
  Write-Host ("OK  {0}  {1:N0} bytes" -f $Asset, $Bytes)
}

git switch $Branch
if ($LASTEXITCODE -ne 0) { throw "Could not switch to $Branch" }

git add -- "web/public/assets/ui/*.glb"
if ($LASTEXITCODE -ne 0) { throw "git add failed" }

git commit -m "assets(ui): add ten textured Meshy GLB models"
if ($LASTEXITCODE -ne 0) { throw "git commit failed (check git status; files may already be committed)" }

git push origin $Branch
if ($LASTEXITCODE -ne 0) { throw "git push failed" }

Write-Host "GLB import pushed. Verify the GitHub Actions checks and PR #38 before merging."
