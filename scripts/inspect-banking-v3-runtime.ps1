[CmdletBinding()]
param([string] $DataRoot = 'H:\IIPS\runtime\iips-data')
$ErrorActionPreference = 'Stop'
$previous = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $repo = & git rev-parse --show-toplevel 2>&1
    $repoStatus = $LASTEXITCODE
    & git merge-base --is-ancestor eede300 HEAD 2>&1 | Out-Null
    $commitStatus = $LASTEXITCODE
} finally { $ErrorActionPreference = $previous }
if ($repoStatus -ne 0 -or $commitStatus -ne 0) { throw 'Run from a repository containing PR #988 commit eede300.' }
if ((Resolve-Path -LiteralPath $repo).Path -ne (Resolve-Path -LiteralPath (Get-Location).Path).Path) {
    throw 'Run from the repository root.'
}
$platform = Join-Path $repo 'iips-platform'
$tsx = Join-Path $platform 'node_modules\tsx\dist\cli.mjs'
$cli = Join-Path $platform 'src\investment\cli\inspect-banking-v3-runtime.ts'
$reviewSource = Join-Path $repo 'handoff\banking-v3-blueprint\q2-identity-review-only'
if (-not (Test-Path -LiteralPath $tsx -PathType Leaf)) { throw 'Install iips-platform dependencies first.' }
if (-not (Test-Path -LiteralPath $cli -PathType Leaf) -or -not (Test-Path -LiteralPath $reviewSource -PathType Container)) { throw 'Diagnostic or review source not present; update your PR #988 review clone.' }
Push-Location $platform
try {
    $previous = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        & node $tsx $cli --data-root $DataRoot --review-source $reviewSource
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previous }
    if ($code -ne 0) { throw "Inspection command failed (exit $code)." }
} finally { Pop-Location }
