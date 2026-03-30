param(
  [switch]$Force
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$runtimeDir = Join-Path $root '.runtime'
$metaFile = Join-Path $runtimeDir 'backend.process.json'

if (-not (Test-Path $metaFile)) {
  Write-Host '[INFO] no runtime metadata, backend not tracked.'
  exit 0
}

$meta = Get-Content $metaFile -Raw | ConvertFrom-Json
$procId = [int]$meta.pid
$proc = Get-Process -Id $procId -ErrorAction SilentlyContinue

if (-not $proc) {
  Write-Host "[INFO] process pid=$procId not found, cleanup metadata only."
  Remove-Item $metaFile -Force -ErrorAction SilentlyContinue
  exit 0
}

Write-Host "[STEP] stopping backend pid=$procId"
if ($Force) {
  Stop-Process -Id $procId -Force
} else {
  Stop-Process -Id $procId
}

Start-Sleep -Seconds 1
$stillAlive = Get-Process -Id $procId -ErrorAction SilentlyContinue
if ($stillAlive) {
  Write-Host '[WARN] process still alive, try with -Force' -ForegroundColor Yellow
  exit 1
}

Remove-Item $metaFile -Force -ErrorAction SilentlyContinue
Write-Host '[OK] backend stopped.'
