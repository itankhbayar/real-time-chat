#Requires -Version 5.1
<#
.SYNOPSIS
  Bootstrap Railway API after Hobby plan is active.

.DESCRIPTION
  Creates project + service, sets env from apps/server/.env.production,
  deploys Docker image, generates public domain.

.EXAMPLE
  .\scripts\railway-bootstrap.ps1
#>

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $Root

$EnvFile = Join-Path $Root "apps\server\.env.production"
if (-not (Test-Path $EnvFile)) {
  throw "Missing $EnvFile — create it from apps/server/.env.production.example"
}

Write-Host "==> Checking Railway auth..."
railway whoami | Out-Host

Write-Host "==> Creating project real-time-chat (if needed)..."
try {
  railway status 2>$null | Out-Null
  if ($LASTEXITCODE -ne 0) {
    railway init --name real-time-chat --json
  }
} catch {
  railway init --name real-time-chat --json
}

Write-Host "==> Ensuring service 'api' exists..."
$servicesJson = railway service list --json 2>$null
$hasApi = $false
if ($servicesJson) {
  try {
    $svc = $servicesJson | ConvertFrom-Json
    if ($svc -is [array]) {
      $hasApi = $svc | Where-Object { $_.name -eq "api" }
    } else {
      $hasApi = $svc.name -eq "api"
    }
  } catch { $hasApi = $false }
}
if (-not $hasApi) {
  railway add --service api --json
}
railway service link api

Write-Host "==> Loading env vars (skip redeploy until all set)..."
Get-Content $EnvFile | ForEach-Object {
  $line = $_.Trim()
  if (-not $line -or $line.StartsWith("#")) { return }
  $eq = $line.IndexOf("=")
  if ($eq -lt 1) { return }
  $key = $line.Substring(0, $eq).Trim()
  $val = $line.Substring($eq + 1)
  Write-Host "  set $key"
  # stdin avoids PowerShell mangling special characters
  $val | railway variable set $key --stdin --skip-deploys --service api
}

Write-Host "==> Deploying..."
railway up --service api --detach --ci --message "bootstrap production api"

Write-Host "==> Generating public domain..."
railway domain --service api --port 4000 --json

Write-Host ""
Write-Host "Done. Next:"
Write-Host "  1. railway logs --service api"
Write-Host "  2. Open https://<domain>/api/health/ready"
Write-Host "  3. Deploy Vercel frontend with NEXT_PUBLIC_SOCKET_URL + API_INTERNAL_URL"
Write-Host "  4. Set CORS_ORIGIN to your Vercel URL and redeploy"
