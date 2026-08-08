$port = $env:PORT
if (-not $port) {
  $port = "5000"
}

$connections = netstat -ano | Select-String ":$port" | ForEach-Object {
  $parts = ($_ -replace "^\s+", "") -split "\s+"
  if ($parts[0] -eq "TCP" -and $parts[3] -eq "LISTENING") {
    $parts[4]
  }
}

$pids = $connections | Where-Object { $_ } | Sort-Object -Unique

if (-not $pids) {
  Write-Host "Port $port is free"
  exit 0
}

foreach ($processId in $pids) {
  Write-Host "Stopping process $processId on port $port"
  Stop-Process -Id $processId -Force
}
