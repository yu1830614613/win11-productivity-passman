$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$runtimeDir = Join-Path $root '.runtime'
$metaFile = Join-Path $runtimeDir 'backend.process.json'

if (-not (Test-Path $metaFile)) {
  Write-Host '[STATUS] backend not running (no metadata).'
  exit 1
}

$meta = Get-Content $metaFile -Raw | ConvertFrom-Json
$procId = [int]$meta.pid
$port = [int]$meta.port

$proc = Get-Process -Id $procId -ErrorAction SilentlyContinue
if (-not $proc) {
  Write-Host "[STATUS] backend down (pid=$procId missing)."
  exit 1
}

Write-Host "[STATUS] backend running"
Write-Host "  pid      : $procId"
Write-Host "  port     : $port"
Write-Host "  started  : $($meta.started_at)"
Write-Host "  out_log  : $($meta.out_log)"
Write-Host "  err_log  : $($meta.err_log)"

try {
  $health = Invoke-RestMethod -Method GET -Uri "http://127.0.0.1:$port/health" -TimeoutSec 5
  if ($health.ok) {
    Write-Host "  health   : OK" -ForegroundColor Green
  } else {
    Write-Host "  health   : FAIL (response missing ok=true)" -ForegroundColor Yellow
  }
} catch {
  Write-Host "  health   : FAIL ($($_.Exception.Message))" -ForegroundColor Yellow
}

if (Test-Path $meta.err_log) {
  $lastErr = Get-Content $meta.err_log -Tail 10
  if ($lastErr) {
    Write-Host "`n[TAIL] stderr(last 10 lines):"
    $lastErr | ForEach-Object { Write-Host "  $_" }
  }
}
