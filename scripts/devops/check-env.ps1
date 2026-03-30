param(
  [switch]$AutoCreateEnv
)

$ErrorActionPreference = 'Stop'

$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$backendDir = Join-Path $root 'backend'
$venvPython = Join-Path $backendDir '.venv\Scripts\python.exe'
$envFile = Join-Path $backendDir '.env'
$envExample = Join-Path $backendDir '.env.example'

$pass = 0
$fail = 0

function Check {
  param([string]$Name, [scriptblock]$Action)
  try {
    & $Action
    Write-Host "[PASS] $Name" -ForegroundColor Green
    $script:pass++
  } catch {
    Write-Host "[FAIL] $Name -> $($_.Exception.Message)" -ForegroundColor Red
    $script:fail++
  }
}

Check 'PowerShell >= 5' {
  if ($PSVersionTable.PSVersion.Major -lt 5) { throw "current=$($PSVersionTable.PSVersion)" }
}

Check 'node available' {
  $null = Get-Command node -ErrorAction Stop
  $v = node -v
  if (-not $v) { throw 'node -v empty' }
}

Check 'npm available' {
  $null = Get-Command npm -ErrorAction Stop
  $v = npm -v
  if (-not $v) { throw 'npm -v empty' }
}

Check 'backend venv python exists' {
  if (-not (Test-Path $venvPython)) { throw $venvPython }
}

Check 'backend .env exists' {
  if (-not (Test-Path $envFile)) {
    if ($AutoCreateEnv -and (Test-Path $envExample)) {
      Copy-Item $envExample $envFile -Force
    } else {
      throw '.env missing (use -AutoCreateEnv to bootstrap from .env.example)'
    }
  }
}

Check '.env placeholders are replaced' {
  $raw = Get-Content $envFile -Raw
  if ($raw -match '__GENERATE_A_STRONG_SECRET__') { throw 'JWT_SECRET still placeholder' }
  if ($raw -match '__INJECT_ON_INITIALIZATION__') { throw 'ADMIN_PASSWORD still placeholder' }
}

Check 'python dependencies import test' {
  $code = @"
import fastapi, sqlalchemy, jose, passlib, pydantic
print('ok')
"@
  $tmp = Join-Path $env:TEMP 'phase2_dep_check.py'
  Set-Content -Path $tmp -Value $code -Encoding UTF8
  & $venvPython $tmp | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'import failed' }
}

Check 'port 8000 is free or already owned by python' {
  $lines = netstat -ano | Select-String ':8000'
  if (-not $lines) { return }
  $ownedByOther = $false
  foreach ($line in $lines) {
    $parts = ($line -replace '\s+', ' ').Trim().Split(' ')
    $procId = [int]$parts[-1]
    if ($procId -le 0) { continue }
    $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -notin @('python', 'python3')) {
      $ownedByOther = $true
    }
  }
  if ($ownedByOther) { throw 'port 8000 occupied by non-python process' }
}

Write-Host "`n========== ENV CHECK RESULT =========="
Write-Host "PASS: $pass"
Write-Host "FAIL: $fail"
if ($fail -gt 0) { exit 1 } else { exit 0 }
