param(
  [Parameter(Mandatory = $true, ParameterSetName = "Archive")]
  [ValidateNotNullOrEmpty()]
  [string]$ArchivePath,

  [Parameter(Mandatory = $true, ParameterSetName = "Folder")]
  [ValidateNotNullOrEmpty()]
  [string]$SourceDirectory
)

$ErrorActionPreference = "Stop"
$Branch = "feat/meshy-ui-assets-integration"
$RepoRoot = (Get-Location).Path
$TargetDirectory = Join-Path $RepoRoot "web/public/assets/ui"
$TempDirectory = $null

# These are the ten files actually supplied in the current upload batch.
# Four material variants are kept under variants/ and are not mislabelled
# as the missing crest, guild, map or quest assets.
$Assets = @(
  @{ Name = "fa-ui-frame-001.glb"; Relative = "fa-ui-frame-001.glb" },
  @{ Name = "fa-ui-hud-001.glb"; Relative = "fa-ui-hud-001.glb" },
  @{ Name = "fa-ui-inv-001.glb"; Relative = "fa-ui-inv-001.glb" },
  @{ Name = "fa-ui-char-001.glb"; Relative = "fa-ui-char-001.glb" },
  @{ Name = "fa-ui-skill-001.glb"; Relative = "fa-ui-skill-001.glb" },
  @{ Name = "fa-ui-market-001.glb"; Relative = "fa-ui-market-001.glb" },
  @{ Name = "fa-ui-inv-material-variant-001.glb"; Relative = "variants/fa-ui-inv-material-variant-001.glb" },
  @{ Name = "fa-ui-char-material-variant-001.glb"; Relative = "variants/fa-ui-char-material-variant-001.glb" },
  @{ Name = "fa-ui-skill-material-variant-001.glb"; Relative = "variants/fa-ui-skill-material-variant-001.glb" },
  @{ Name = "fa-ui-market-material-variant-001.glb"; Relative = "variants/fa-ui-market-material-variant-001.glb" }
)

if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot ".git"))) {
  throw "Run this script from the Freedom Arena repository root."
}

if ($PSCmdlet.ParameterSetName -eq "Archive") {
  if (-not (Test-Path -LiteralPath $ArchivePath -PathType Leaf)) {
    throw "Archive not found: $ArchivePath"
  }
  $TempDirectory = Join-Path ([System.IO.Path]::GetTempPath()) ("fa-glb-" + [guid]::NewGuid().ToString("N"))
  New-Item -ItemType Directory -Path $TempDirectory | Out-Null
  Expand-Archive -LiteralPath $ArchivePath -DestinationPath $TempDirectory -Force
  $SourceDirectory = Join-Path $TempDirectory "web/public/assets/ui"
} elseif (-not (Test-Path -LiteralPath $SourceDirectory -PathType Container)) {
  throw "Source directory not found: $SourceDirectory"
}

try {
  $Missing = @($Assets | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $SourceDirectory $_.Name) -PathType Leaf)
  })
  if ($Missing.Count -gt 0) {
    throw ("Missing GLB files: " + (($Missing | ForEach-Object { $_.Name }) -join ", "))
  }

  foreach ($Asset in $Assets) {
    $Source = Join-Path $SourceDirectory $Asset.Name
    $Destination = Join-Path $TargetDirectory $Asset.Relative
    New-Item -ItemType Directory -Force -Path (Split-Path $Destination) | Out-Null

    $Bytes = [System.IO.File]::ReadAllBytes($Source)
    if ($Bytes.Length -lt 1024 -or [System.Text.Encoding]::ASCII.GetString($Bytes, 0, 4) -ne "glTF") {
      throw "Invalid or suspicious GLB file: $($Asset.Name)"
    }
    if ([BitConverter]::ToUInt32($Bytes, 8) -ne $Bytes.Length) {
      throw "GLB container length mismatch: $($Asset.Name)"
    }

    [System.IO.File]::WriteAllBytes($Destination, $Bytes)
    Write-Host ("OK  {0}  {1:N0} bytes" -f $Asset.Relative, $Bytes.Length)
  }

  git switch $Branch
  if ($LASTEXITCODE -ne 0) { throw "Could not switch to $Branch" }

  git add -- "web/public/assets/ui/*.glb" "web/public/assets/ui/variants/*.glb"
  if ($LASTEXITCODE -ne 0) { throw "git add failed" }

  git commit -m "assets(ui): add ten uploaded Meshy GLB models"
  if ($LASTEXITCODE -ne 0) { throw "git commit failed; inspect git status before retrying" }

  git push origin $Branch
  if ($LASTEXITCODE -ne 0) { throw "git push failed" }

  Write-Host "GLB batch pushed. Check GitHub Actions and PR #38 before merge."
}
finally {
  if ($TempDirectory -and (Test-Path -LiteralPath $TempDirectory)) {
    Remove-Item -LiteralPath $TempDirectory -Recurse -Force
  }
}
