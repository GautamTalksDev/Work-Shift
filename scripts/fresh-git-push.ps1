# Fresh Git history (no secrets in any commit). Run from repo root: Work-Shift
# Usage: .\scripts\fresh-git-push.ps1

# Go to repo root (parent of scripts folder)
Set-Location (Split-Path -Parent $PSScriptRoot)

# 1. Remove existing Git history
if (Test-Path .git) {
    Remove-Item -Recurse -Force .git
    Write-Host "Removed .git"
}

# 2. Ensure secrets are not staged: .dev.vars and .env must be ignored
$ignorePath = "autopilot-mode\.gitignore"
if (-not (Select-String -Path $ignorePath -Pattern "\.dev\.vars" -Quiet)) {
    Write-Warning ".dev.vars not in autopilot-mode\.gitignore - add it to avoid committing secrets"
}

# 3. Fresh init and single commit
git init
git add .

# List any sensitive files that would be committed (should be none)
$sensitive = git diff --cached --name-only | Select-String -Pattern "\.dev\.vars|\.env$|\.env\.local"
if ($sensitive) {
    Write-Warning "Sensitive files are staged - unstage them: git reset HEAD -- autopilot-mode/services/workers/.dev.vars"
    exit 1
}

git commit -m "Initial commit: Work-Shift"

# 4. Use main and push (force to replace remote history)
git branch -M main
$remote = git remote get-url origin 2>$null
if (-not $remote) {
    git remote add origin https://github.com/GautamTalksDev/Work-Shift
}
git push -u origin main --force
Write-Host "Done. If push was rejected for secrets, the secret is still in a file on disk - ensure .dev.vars and .env are in .gitignore and not staged."