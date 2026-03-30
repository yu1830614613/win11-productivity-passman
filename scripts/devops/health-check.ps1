param(
  [string]$BaseUrl = 'http://127.0.0.1:8000'
)

$ErrorActionPreference = 'Stop'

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
$token = $null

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

$email = "devops_health_$(Get-Date -Format 'yyyyMMddHHmmss')_$([Guid]::NewGuid().ToString('N').Substring(0,6))@example.com"
$password = 'Passman123!'

Check 'health endpoint (/health)' {
  $res = Invoke-Json -Method GET -Url "$BaseUrl/health" -Headers @{} -Body $null
  if (-not $res.ok) { throw 'response missing ok=true' }
}

Check 'register' {
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/auth/register" -Headers @{} -Body @{ email = $email; password = $password }
  if (-not $res.access_token) { throw 'access_token missing' }
}

Check 'login' {
  $res = Invoke-Json -Method POST -Url "$BaseUrl/api/auth/login" -Headers @{} -Body @{ email = $email; password = $password }
  if (-not $res.access_token) { throw 'access_token missing' }
  $script:token = $res.access_token
}

Check 'me' {
  if (-not $token) { throw 'token missing from login step' }
  $res = Invoke-Json -Method GET -Url "$BaseUrl/api/auth/me" -Headers @{ Authorization = "Bearer $token" } -Body $null
  if (-not $res.email) { throw 'email missing in /me response' }
}

Check 'password create + delete minimal flow' {
  if (-not $token) { throw 'token missing from login step' }
  $headers = @{ Authorization = "Bearer $token" }
  $created = Invoke-Json -Method POST -Url "$BaseUrl/api/passwords" -Headers $headers -Body @{ title='health-item'; username='health-user'; secret='health-secret' }
  if (-not $created.id) { throw 'create returned no id' }
  $deleted = Invoke-Json -Method DELETE -Url "$BaseUrl/api/passwords/$($created.id)" -Headers $headers -Body $null
  if (-not $deleted.ok) { throw 'delete returned no ok=true' }
}

Write-Host "`n========== HEALTH CHECK RESULT =========="
Write-Host "PASS: $pass"
Write-Host "FAIL: $fail"

if ($fail -gt 0) { exit 1 } else { exit 0 }
