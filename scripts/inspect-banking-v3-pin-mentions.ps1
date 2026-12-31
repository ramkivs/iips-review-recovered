[CmdletBinding()]
param([Parameter(Mandatory = $true)] [string] $SearchRoot)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Get-Location)).Path
$tsx = Join-Path $repo 'iips-platform\node_modules\tsx\dist\cli.mjs'
$cli = Join-Path $repo 'iips-platform\src\investment\cli\inspect-banking-v3-pin-mentions.ts'
if (-not (Test-Path -LiteralPath $tsx -PathType Leaf) -or -not (Test-Path -LiteralPath $cli -PathType Leaf)) {
    throw 'Run from the repository root with iips-platform dependencies installed.'
}
if (-not (Test-Path -LiteralPath $SearchRoot -PathType Container)) { throw 'SearchRoot must be an existing directory.' }
$previous = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    & node $tsx $cli --search-root $SearchRoot
    $code = $LASTEXITCODE
} finally { $ErrorActionPreference = $previous }
if ($code -ne 0) { throw "Pin mention inspection failed (exit $code)." }
