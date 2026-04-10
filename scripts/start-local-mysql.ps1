$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$mysqlHome = "C:\Program Files\MySQL\MySQL Server 8.0"
$mysqlBin = Join-Path $mysqlHome "bin"
$mysqld = Join-Path $mysqlBin "mysqld.exe"
$mysql = Join-Path $mysqlBin "mysql.exe"
$dataDir = Join-Path $projectRoot "mysql-local\data"
$logsDir = Join-Path $projectRoot "logs"
$errorLog = Join-Path $logsDir "mysql-local.err"
$port = 3307
$mysqlxPort = 33070
$appUser = "campus"
$appPassword = "campus123"
$databaseName = "campus_complaints"

if (!(Test-Path $mysqld) -or !(Test-Path $mysql)) {
  throw "MySQL 8.0 was not found at '$mysqlHome'."
}

New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
New-Item -ItemType Directory -Force -Path $logsDir | Out-Null

$hasDataFiles = Test-Path (Join-Path $dataDir "ibdata1")
if (!$hasDataFiles) {
  & $mysqld --initialize-insecure --basedir="$mysqlHome" --datadir="$dataDir"
}

$alreadyRunning = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (!$alreadyRunning) {
  $mysqlProcess = Start-Process -FilePath $mysqld -ArgumentList @(
    "--datadir=""$dataDir""",
    "--port=$port",
    "--bind-address=127.0.0.1",
    "--mysqlx-port=$mysqlxPort",
    "--log-error=""$errorLog"""
  ) -PassThru
}

$deadline = (Get-Date).AddSeconds(25)
while ((Get-Date) -lt $deadline) {
  $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  if ($listener) {
    break
  }
  if ($mysqlProcess -and $mysqlProcess.HasExited) {
    break
  }
  Start-Sleep -Milliseconds 500
}

$listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if (!$listener) {
  throw "Local MySQL did not start on port $port. Check '$errorLog'."
}

& $mysql -h 127.0.0.1 -P $port -u root -e @"
CREATE DATABASE IF NOT EXISTS $databaseName;
CREATE USER IF NOT EXISTS '$appUser'@'localhost' IDENTIFIED BY '$appPassword';
CREATE USER IF NOT EXISTS '$appUser'@'127.0.0.1' IDENTIFIED BY '$appPassword';
GRANT ALL PRIVILEGES ON $databaseName.* TO '$appUser'@'localhost';
GRANT ALL PRIVILEGES ON $databaseName.* TO '$appUser'@'127.0.0.1';
FLUSH PRIVILEGES;
"@

Write-Host "Local MySQL is ready on 127.0.0.1:$port"
Write-Host "Database: $databaseName"
Write-Host "User: $appUser"
