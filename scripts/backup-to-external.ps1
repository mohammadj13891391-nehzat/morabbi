param(
  [string]$Dest = 'E:\morabbi-backup',
  [int]$KeepDbBackups = 10,
  [int]$KeepSnapshots = 5
)
$ErrorActionPreference = 'Stop'
$ts = Get-Date -Format 'yyyyMMdd_HHmmss'
New-Item -ItemType Directory -Force -Path $Dest | Out-Null
$logDir = Join-Path $Dest 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir ("backup-" + (Get-Date -Format 'yyyyMMdd') + ".log")
function Log([string]$m) { $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $m"; $line | Tee-Object -FilePath $log -Append }

try {
  # 1) SQL Server backup
  $dbDir = Join-Path $Dest 'db'
  New-Item -ItemType Directory -Force -Path $dbDir | Out-Null
  $bak = Join-Path $dbDir "Morabbi_Dev_$ts.bak"
  $cs = "Server=.;Database=master;Trusted_Connection=True;TrustServerCertificate=True"
  $conn = New-Object System.Data.SqlClient.SqlConnection($cs)
  $conn.Open()
  $cmd = $conn.CreateCommand()
  $cmd.CommandTimeout = 900
  $cmd.CommandText = "BACKUP DATABASE [Morabbi_Dev] TO DISK = N'$bak' WITH INIT, COMPRESSION, STATS = 10"
  $cmd.ExecuteNonQuery() | Out-Null
  $conn.Close()
  $mb = [math]::Round((Get-Item $bak).Length/1MB,2)
  Log "DB backup OK: $bak ($mb MB)"

  # 2) copy latest guardian snapshot (source snapshot)
  $repo = Split-Path -Parent $PSScriptRoot
  $snapSrc = Join-Path $repo 'backups'
  if (Test-Path $snapSrc) {
    $latest = Get-ChildItem $snapSrc -Directory -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($latest) {
      $snapDestRoot = Join-Path $Dest 'snapshots'
      New-Item -ItemType Directory -Force -Path $snapDestRoot | Out-Null
      $target = Join-Path $snapDestRoot $latest.Name
      if (-not (Test-Path $target)) {
        Copy-Item $latest.FullName $target -Recurse -Force
        Log "Snapshot copied: $($latest.Name)"
      } else {
        Log "Snapshot already present: $($latest.Name)"
      }
    }
  }

  # 3) retention
  Get-ChildItem $dbDir -Filter 'Morabbi_Dev_*.bak' | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepDbBackups | ForEach-Object {
    Remove-Item $_.FullName -Force; Log "Pruned old db backup: $($_.Name)" }
  $snapDestRoot = Join-Path $Dest 'snapshots'
  if (Test-Path $snapDestRoot) {
    Get-ChildItem $snapDestRoot -Directory | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepSnapshots | ForEach-Object {
      Remove-Item $_.FullName -Recurse -Force; Log "Pruned old snapshot: $($_.Name)" }
  }

  Log "DONE"
} catch {
  Log "ERROR: $($_.Exception.Message)"
  throw
}

