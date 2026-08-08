param(
  [string]$Subdomain = "indiamart-crm-pramo",
  [int]$Port = 5050,
  [int]$CheckSeconds = 30
)

$ErrorActionPreference = "Continue"

$Root = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $Root ".local\logs"
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Start-Tunnel {
  $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $out = Join-Path $LogDir "indiamart-tunnel-$stamp.out.log"
  $err = Join-Path $LogDir "indiamart-tunnel-$stamp.err.log"

  Write-Host "Starting IndiaMART tunnel..."
  $process = Start-Process `
    -FilePath "cmd.exe" `
    -ArgumentList "/c npx --yes localtunnel --port $Port --subdomain $Subdomain" `
    -WorkingDirectory $Root `
    -RedirectStandardOutput $out `
    -RedirectStandardError $err `
    -WindowStyle Hidden `
    -PassThru

  Start-Sleep -Seconds 8
  Get-Content $out -ErrorAction SilentlyContinue | Write-Host

  return @{
    Process = $process
    Out = $out
    Err = $err
    Url = "https://$Subdomain.loca.lt"
  }
}

$tunnel = Start-Tunnel
Write-Host "IndiaMART webhook URL: $($tunnel.Url)/api/webhooks/indiamart"

while ($true) {
  Start-Sleep -Seconds $CheckSeconds

  $healthy = $false
  try {
    $response = Invoke-WebRequest -Uri "$($tunnel.Url)/health" -UseBasicParsing -TimeoutSec 15
    $healthy = $response.StatusCode -eq 200
  } catch {
    Write-Host "Tunnel health failed: $($_.Exception.Message)"
  }

  if ($healthy) {
    Write-Host "$(Get-Date -Format s) tunnel healthy"
    continue
  }

  try {
    if ($tunnel.Process -and -not $tunnel.Process.HasExited) {
      Stop-Process -Id $tunnel.Process.Id -Force
    }
  } catch {
    Write-Host "Could not stop old tunnel process: $($_.Exception.Message)"
  }

  $tunnel = Start-Tunnel
  Write-Host "IndiaMART webhook URL: $($tunnel.Url)/api/webhooks/indiamart"
}
