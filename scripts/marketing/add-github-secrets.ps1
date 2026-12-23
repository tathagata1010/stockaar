# Copies the marketing keys from .env.local into this repository's GitHub Actions secrets.
# Run it yourself, from the project folder:
#   .\scripts\marketing\add-github-secrets.ps1 -Check   (lists what it would add; sends nothing)
#   .\scripts\marketing\add-github-secrets.ps1          (signs in to GitHub if needed, then adds them)
# Installs GitHub's command-line tool with winget if it is missing.
# Only the names below are read, and no value is ever printed.
param([switch]$Check, [string]$Repo = "tathagata1010/stockaar", [string]$EnvFile = ".env.local")

$names = @(
  "INSTAGRAM_ACCESS_TOKEN",
  "YOUTUBE_CLIENT_ID", "YOUTUBE_CLIENT_SECRET", "YOUTUBE_REFRESH_TOKEN",
  "BLUESKY_APP_PASSWORD", "MASTODON_ACCESS_TOKEN",
  "GROQ_API_KEY"
)

if (-not (Test-Path $EnvFile)) { Write-Host "$EnvFile not found. Run this from the project folder."; exit 2 }
$values = @{}
foreach ($line in [System.IO.File]::ReadAllLines((Resolve-Path $EnvFile))) {
  if ($line -match '^\s*([A-Z][A-Z0-9_]+)\s*=\s*(.*?)\s*$' -and $names -contains $Matches[1]) {
    $values[$Matches[1]] = $Matches[2].Trim('"').Trim("'")
  }
}
$missing = @($names | Where-Object { -not $values[$_] })
foreach ($n in $names) { if ($values[$n]) { Write-Host "found    $n" } else { Write-Host "missing  $n" } }
if ($Check) { Write-Host "Check only: nothing was sent."; exit $(if ($missing.Count) { 1 } else { 0 }) }

$cmd = Get-Command gh -ErrorAction SilentlyContinue
$gh = if ($cmd) { $cmd.Source } else { Join-Path $env:ProgramFiles "GitHub CLI\gh.exe" }
if (-not (Test-Path $gh)) {
  Write-Host "Installing GitHub's command-line tool (Windows may ask you to approve it)..."
  winget install --id GitHub.cli --exact --source winget
  $gh = Join-Path $env:ProgramFiles "GitHub CLI\gh.exe"
  if (-not (Test-Path $gh)) { Write-Host "It was not installed. Nothing was sent."; exit 2 }
}

& $gh auth status --hostname github.com *> $null
if ($LASTEXITCODE -ne 0) {
  & $gh auth login --hostname github.com --git-protocol https --web
  if ($LASTEXITCODE -ne 0) { Write-Host "Not signed in to GitHub. Nothing was sent."; exit 1 }
}

# Through standard input, so a value never appears in a command line. gh drops the final line break.
# Windows PowerShell otherwise puts an invisible byte-order mark before each value, which breaks the key.
$plain = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = $plain
$before = [Console]::InputEncoding
[Console]::InputEncoding = $plain
if ([Console]::InputEncoding.GetPreamble().Length -ne 0) { Write-Host "This terminal would damage the keys. Nothing was sent."; exit 1 }
$failed = 0
foreach ($n in $names) {
  if (-not $values[$n]) { continue }
  $values[$n] | & $gh secret set $n --repo $Repo
  if ($LASTEXITCODE -ne 0) { $failed++; Write-Host "could not add $n" }
}
[Console]::InputEncoding = $before
Write-Host "Added $($values.Count - $failed) of $($names.Count) secrets to $Repo."
exit $(if ($failed -or $missing.Count) { 1 } else { 0 })
