$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$localConfig = Join-Path $PSScriptRoot "start-backend.local.ps1"

if (Test-Path $localConfig) {
  . $localConfig
}

Push-Location (Join-Path $projectRoot "backend")
try {
  mvn spring-boot:run
} finally {
  Pop-Location
}
