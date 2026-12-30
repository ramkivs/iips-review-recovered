[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)] [string] $Delta,
    [Parameter(Mandatory = $true)] [string] $AuthorizationRecord,
    [Parameter(Mandatory = $true)] [string] $AsOf,
    [string] $Dataset = 'H:\IIPS\runtime\iips-data\investment\dataset',
    [switch] $DryRun,
    [switch] $AllowMaskedSbiNpa,
    [switch] $Execute
)
$ErrorActionPreference = 'Stop'
if ($DryRun -and $Execute) { throw 'Choose -DryRun or -Execute, not both.' }
if (-not (Test-Path -LiteralPath $Dataset -PathType Container)) { throw "Dataset not found: $Dataset" }
$deltaPath = (Resolve-Path -LiteralPath $Delta).Path
$recordPath = (Resolve-Path -LiteralPath $AuthorizationRecord).Path
$datasetPath = (Resolve-Path -LiteralPath $Dataset).Path

$previous = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $repo = & git rev-parse --show-toplevel 2>&1
    $repoStatus = $LASTEXITCODE
    & git rev-parse --verify --quiet 843bf6bd 2>&1 | Out-Null
    $commitStatus = $LASTEXITCODE
    if ($repoStatus -eq 0 -and $commitStatus -eq 0) {
        & git merge-base --is-ancestor 843bf6bd HEAD 2>&1 | Out-Null
        $ancestorStatus = $LASTEXITCODE
    } else { $ancestorStatus = 1 }
} finally { $ErrorActionPreference = $previous }
if ($repoStatus -ne 0 -or $commitStatus -ne 0 -or $ancestorStatus -ne 0) {
    throw 'Run from a repository containing commit 843bf6bd in HEAD.'
}
if ((Resolve-Path -LiteralPath $repo).Path -ne (Resolve-Path -LiteralPath (Get-Location).Path).Path) {
    throw 'Run from the repository root.'
}
$platform = Join-Path $repo 'iips-platform'
$tsx = Join-Path $platform 'node_modules\tsx\dist\cli.mjs'
if (-not (Test-Path -LiteralPath $tsx -PathType Leaf)) { throw 'Install iips-platform dependencies before running.' }
$argsList = @($tsx, 'src/investment/cli/publish-banking-v3-q2.ts', '--dataset-dir', $datasetPath,
    '--delta', $deltaPath, '--authorization-record', $recordPath, '--as-of', $AsOf)
if ($AllowMaskedSbiNpa) { $argsList += '--allow-masked-sbi-npa' }
if ($Execute) { $argsList += '--execute' } else { $argsList += '--dry-run' }
Push-Location $platform
try {
    $previous = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & node @argsList
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previous }
    if ($code -ne 0) { throw "Banking V3 publication command failed (exit $code)." }
} finally { Pop-Location }
