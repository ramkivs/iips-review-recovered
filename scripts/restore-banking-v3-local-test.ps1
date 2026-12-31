[CmdletBinding()]
param([string]$Dataset = 'H:\IIPS\runtime\iips-data\investment\dataset')
$ErrorActionPreference = 'Stop'
# Stop all application readers and writers before running. This preserves the changed dataset.
$package = $PSScriptRoot
$bundle = Join-Path $package 'publish-banking-v3-q2.cjs'
$result = Get-Content -LiteralPath (Join-Path $package 'banking-v3-q2-result.json') -Raw | ConvertFrom-Json
if ($result.state -ne 'PUBLISHED' -or $result.identityChanged -ne $false) { throw 'Unexpected result; restore not attempted.' }
$datasetPath = [IO.Path]::GetFullPath($Dataset).TrimEnd('\')
$backup = [IO.Path]::GetFullPath([string]$result.backupRoot).TrimEnd('\')
if ([IO.Path]::GetDirectoryName($backup) -ine [IO.Path]::GetDirectoryName($datasetPath) -or [IO.Path]::GetFileName($backup) -notlike 'dataset-backup-*') { throw 'Unexpected backup location; restore not attempted.' }
& node $bundle --verify-backup $backup
if ($LASTEXITCODE -ne 0) { throw 'Backup verification failed; restore not attempted.' }
$preserved = $datasetPath + '-before-rollback-' + [guid]::NewGuid().ToString('N')
Move-Item -LiteralPath $datasetPath -Destination $preserved
try {
  Copy-Item -LiteralPath (Join-Path $backup 'dataset') -Destination $datasetPath -Recurse
  & node $bundle --verify-restored $backup --dataset-dir $datasetPath
  if ($LASTEXITCODE -ne 0) { throw 'Restored copy verification failed.' }
  Write-Host "Restored and verified. The previous dataset remains at: $preserved"
} catch {
  Write-Error "Restore failed. Keep services stopped. The previous dataset remains at $preserved; backup is $backup. $($_.Exception.Message)"
  throw
}
