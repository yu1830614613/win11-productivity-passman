param(
  [int]$Port = 8000,
  [switch]$SkipInitDb,
  [switch]$Force
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$backendDir = Join-Path $root 'backend'
$runtimeDir = Join-Path $root '.runtime'
$metaFile = Join-Path $runtimeDir 'backend.process.json'
$outLog = Join-Path $runtimeDir 'backend.out.log'
$errLog = Join-Path $runtimeDir 'backend.err.log'
$pythonExe = Join-Path $backendDir '.venv\Scripts\python.exe'

New-Item -ItemType Directory -Force -Path $runtimeDir | Out-Null

function Read-Meta {
  if (-not (Test-Path $metaFile)) { return $null }
  try {
    return Get-Content $metaFile -Raw | ConvertFrom-Json
  } catch {
    return $null
  }
}

$meta = Read-Meta
if ($meta -and $meta.pid) {
  $existing = Get-Process -Id ([int]$meta.pid) -ErrorAction SilentlyContinue
  if ($existing -and -not $Force) {
    Write-Host "[INFO] backend already running. pid=$($meta.pid) port=$($meta.port)"
    exit 0
  }
}

if (-not (Test-Path $pythonExe)) {
  throw "Python venv not found: $pythonExe`nPlease run: cd backend; python -m venv .venv; .\.venv\Scripts\Activate.ps1; pip install -r requirements.txt"
}

if (-not (Test-Path (Join-Path $backendDir '.env'))) {
  Write-Host "[WARN] backend/.env not found, creating from .env.example"
  Copy-Item (Join-Path $backendDir '.env.example') (Join-Path $backendDir '.env') -Force
}

if (-not $SkipInitDb) {
  Write-Host "[STEP] init db"
  Push-Location $backendDir
  try {
    & $pythonExe -m scripts.init_db
    if ($LASTEXITCODE -ne 0) { throw "init_db failed with exit code $LASTEXITCODE" }
  } finally {
    Pop-Location
  }
}

Write-Host "[STEP] start backend: 127.0.0.1:$Port"
$proc = Start-Process -FilePath $pythonExe `
  -ArgumentList @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', "$Port") `
  -WorkingDirectory $backendDir `
  -RedirectStandardOutput $outLog `
  -RedirectStandardError $errLog `
  -PassThru

$state = [ordered]@{
  pid = $proc.Id
  port = $Port
  started_at = (Get-Date).ToString('s')
  out_log = $outLog
  err_log = $errLog
}
$state | ConvertTo-Json | Set-Content -Path $metaFile -Encoding UTF8

Start-Sleep -Seconds 2
$alive = Get-Process -Id $proc.Id -ErrorAction SilentlyContinue
if (-not $alive) {
  Write-Host "[FAIL] backend exited unexpectedly. check logs:" -ForegroundColor Red
  if (Test-Path $errLog) { Get-Content $errLog -Tail 50 }
  exit 1
}

Write-Host "[OK] backend started. pid=$($proc.Id)"
Write-Host "[NEXT] health check: powershell -File scripts/devops/health-check.ps1"
