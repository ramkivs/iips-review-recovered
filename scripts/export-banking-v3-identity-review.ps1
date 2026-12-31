[CmdletBinding()]
param(
    [string] $DataRoot = 'H:\IIPS\runtime\iips-data',
    [Parameter(Mandatory=$true)] [string] $OutputDir
)
# Explicit local review copy only: never stops services, exports process settings,
# backs up the full runtime, promotes identities or changes installed files.
$ErrorActionPreference = 'Stop'
$previous = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $repo = & git rev-parse --show-toplevel 2>&1
    $repoStatus = $LASTEXITCODE
    & git merge-base --is-ancestor 9edcc0a4f6dca89c92db3d0214e2fa555399ef33 HEAD 2>&1 | Out-Null
    $commitStatus = $LASTEXITCODE
} finally { $ErrorActionPreference = $previous }
if ($repoStatus -ne 0 -or $commitStatus -ne 0) { throw 'Run from a repository whose HEAD includes commit 9edcc0a4f6dca89c92db3d0214e2fa555399ef33.' }
if ((Resolve-Path -LiteralPath $repo).Path -ne (Resolve-Path -LiteralPath (Get-Location).Path).Path) { throw 'Run from the repository root.' }
$platform = Join-Path $repo 'iips-platform'
$tsx = Join-Path $platform 'node_modules\tsx\dist\cli.mjs'
$cli = Join-Path $platform 'src\investment\cli\export-banking-v3-identity-review.ts'
if (-not (Test-Path -LiteralPath $tsx -PathType Leaf)) { throw 'Install iips-platform dependencies first using npm ci.' }
if (-not (Test-Path -LiteralPath $cli -PathType Leaf)) { throw 'The identity review export CLI is missing.' }
Push-Location $platform
try {
    $previous = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & node $tsx $cli --data-root $DataRoot --output $OutputDir
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previous }
    if ($code -ne 0) { throw "Identity review export failed (exit $code)." }
} finally { Pop-Location }
