param(
  [string]$BaseUrl = $env:BASE_URL,
  [string]$TestEmail = $env:SMOKE_EMAIL,
  [string]$TestPassword = $env:SMOKE_PASSWORD
)

$ErrorActionPreference = 'Stop'

if (-not $BaseUrl) { $BaseUrl = 'http://127.0.0.1:8000' }
if (-not $TestEmail) { $TestEmail = "smoke_$(Get-Date -Format 'yyyyMMddHHmmssfff')_$([Guid]::NewGuid().ToString('N').Substring(0,6))@example.com" }
if (-not $TestPassword) { $TestPassword = 'Passman123!' }

Write-Host "[SMOKE] BaseUrl=$BaseUrl"
Write-Host "[SMOKE] TestEmail=$TestEmail"

function Invoke-Json {
  param(
    [string]$Method,
    [string]$Url,
    [hashtable]$Headers,
    $Body
  )

  $params = @{ Method = $Method; Uri = $Url; TimeoutSec = 15 }
  if ($Headers) { $params.Headers = $Headers }
  if ($Body -ne $null) {
    $params.ContentType = 'application/json'
    $params.Body = ($Body | ConvertTo-Json -Depth 8)
  }
  return Invoke-RestMethod @params
}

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

# 1) health
Check "health endpoint" {
  $res = Invoke-Json -Method GET -Url "$BaseUrl/health" -Headers @{} -Body $null
  if (-not $res.ok) { throw 'health response missing ok=true' }
}

# 2) register
Check "register" {
  $body = @{ email = $TestEmail; password = $TestPassword }
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/auth/register" -Headers @{} -Body $body
  if (-not $res.access_token) { throw 'access_token not found in register response' }
}

# 3) login
$token = $null
Check "login" {
  $body = @{ email = $TestEmail; password = $TestPassword }
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/auth/login" -Headers @{} -Body $body
  if (-not $res.access_token) { throw 'access_token not found in login response' }
  $script:token = $res.access_token
}

# 4) forgot password trigger
Check "password-reset request" {
  $body = @{ email = $TestEmail }
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/auth/password-reset/request" -Headers @{} -Body $body
  if (-not $res.ok) { throw 'password-reset request did not return ok=true' }
}

# 5) password vault CRUD minimal (create + update + delete)
$itemId = $null
Check "password create" {
  if (-not $token) { throw 'token missing' }
  $body = @{ title='smoke-title'; username='smoke-account'; secret='smoke-pass'; notes='smoke-note' }
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/passwords" -Headers @{ Authorization = "Bearer $token" } -Body $body
  if (-not $res.id) { throw 'id not found in create response' }
  $script:itemId = $res.id
}

Check "password update" {
  if (-not $itemId) { throw 'itemId missing' }
  $body = @{ title='smoke-title-updated'; notes='smoke-note-updated' }
  $null = Invoke-Json -Method PUT -Url "$BaseUrl/api/passwords/$itemId" -Headers @{ Authorization = "Bearer $token" } -Body $body
}

Check "password delete" {
  if (-not $itemId) { throw 'itemId missing' }
  $res = Invoke-Json -Method DELETE -Url "$BaseUrl/api/passwords/$itemId" -Headers @{ Authorization = "Bearer $token" } -Body $null
  if (-not $res.ok) { throw 'delete did not return ok=true' }
}

Write-Host "`n========== RESULT =========="
Write-Host "PASS: $pass"
Write-Host "FAIL: $fail"

if ($fail -gt 0) {
  exit 1
} else {
  exit 0
}
