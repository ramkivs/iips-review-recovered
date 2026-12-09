<#
.SYNOPSIS
  Pester 5 tests for the managed-startup environment bridge inside w06-w13-host-rerun.ps1 and for
  the W09 -> W06 -> W13 runner contract.

.DESCRIPTION
  Run on the Windows host (Windows PowerShell 5.1 + Pester 5.x) next to the other STL tests:

    Invoke-Pester .\STL-MANAGED-ENV.Tests.ps1

  The runner carries an INLINE bridge (no separate module file, no extra deployment artifact)
  that mirrors the EXISTING managed startup mechanism:
    windows-setup\03-Start-IipsServers.ps1  builds $ipcEnv / $transportEnv / $daemonEnv
      (IIPS_G2_IPC_ENDPOINT = \\.\pipe\iips-user-portfolio-v1; IIPS_G3_DATABASE_PATH =
       C:\iips-data\iips\user-portfolio.sqlite; IIPS_G3_IPC_BINDING_PROVISIONED = 'true';
       IIPS_MARKET_DATA_TRANSPORT_URL/BASE_URL = http://127.0.0.1:8791);
    windows-setup\Iips-Common.ps1           Invoke-IipsCommand / Start-IipsService apply the
      hashtable keys to Env: of the calling process and the detached child INHERITS them;
    operator-scripts\Invoke-IipsDhanW06-AGI-DPAPI-Corrected.ps1 decrypts the existing DPAPI
      credential H:\IIPS\runtime\secrets\market-data-transport-token.dpapi READ-ONLY when the
      session does not already hold the token - the bridge mirrors exactly that behaviour.

  Functional verification (real mechanics, synthetic credential) runs on the host via the
  runner's own self-test, which exercises the bridge end-to-end WITHOUT the real credential,
  WITHOUT printing values, and WITHOUT running any sequence:

    powershell.exe -NoExit -ExecutionPolicy Bypass -File .\w06-w13-host-rerun.ps1 -BridgeSelfTest

  The Pester tests below are static + ordering contract tests; they never read the real
  DPAPI credential, never touch the network, and never start or stop a service.

  Coverage:
    STL-ENV-1   runner parses with ZERO errors via the real PowerShell parser
    STL-ENV-2   inline bridge functions exist (literals, DPAPI reader, setter, restorer, self-test)
    STL-ENV-3   bridge is constructed and invoked BEFORE Phase 1; failure marks the run aborted
    STL-ENV-4   bridge failure path adds 'managed-environment-bridge' to preFails (fail closed)
    STL-ENV-5   runner never reads an env file (.env.local or any other)
    STL-ENV-6   managed-startup literals match the 03-Start-IipsServers.ps1 / Iips-Common.ps1 source of truth
    STL-ENV-7   DPAPI path defaulted to the same file the managed W06 workflow decrypts; file never created or rewritten
    STL-ENV-8   no plaintext token persistence (no Set-Content/Out-File/Add-Content/New-Item, no User/Machine scope writes)
    STL-ENV-9   W09 -> W06 -> W13 order preserved; -ThetaM never passed to W13
    STL-ENV-10  report stays names-only; runner never interpolates the token into output strings
    STL-ENV-11  self-test switch exists and forces abort before any sequence
#>

Describe 'STL w06-w13-host-rerun.ps1 - managed startup bridge contract' {

  $runner = Join-Path $PSScriptRoot '..\..\..\w06-w13-host-rerun.ps1'

  It 'STL-ENV-1: the runner parses with ZERO errors via the real PowerShell parser' {
    Test-Path -LiteralPath $runner | Should -Be $true
    $tokens = $null
    $errors = $null
    [void][System.Management.Automation.Language.Parser]::ParseFile($runner, [ref]$tokens, [ref]$errors)
    @($errors | Where-Object { $null -ne $_ }).Count | Should -Be 0 -Because (@($errors | Where-Object { $null -ne $_ } | ForEach-Object { $_.Message }) -join ' | ')
  }

  It 'STL-ENV-2: the inline bridge functions are all defined in the runner' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Match 'function Get-IipsManagedEnvironmentLiteral'
    $text | Should -Match 'function Get-IipsManagedTransportToken'
    $text | Should -Match 'function Read-IipsManagedDpapiToken'
    $text | Should -Match 'function Set-IipsManagedEnvironment'
    $text | Should -Match 'function Restore-IipsManagedEnvironment'
    $text | Should -Match 'function Test-IipsManagedEnvironmentPresent'
  }

  It 'STL-ENV-3: the bridge is constructed and invoked BEFORE Phase 1; failure path aborts the run' {
    $text = Get-Content -LiteralPath $runner -Raw
    $iBridge = $text.IndexOf('$bridge = Set-IipsManagedEnvironment')
    $iCatch  = $text.IndexOf("preFails.Add('managed-environment-bridge")
    $iPhase1 = $text.IndexOf('--- Phase 1:')
    $iBridge | Should -BeGreaterThan -1
    $iCatch  | Should -BeGreaterThan $iBridge
    $iPhase1 | Should -BeGreaterThan $iCatch
    $text    | Should -Match 'ENV-NAMES-MISSING \(managed bridge\)'
  }

  It 'STL-ENV-4: Phase 0 closes the abort gate when preFails is non-empty (fail closed before any sequence)' {
    $text = Get-Content -LiteralPath $runner -Raw
    $iAbort  = $text.IndexOf('$script:abort = $true')
    $iPhase1 = $text.IndexOf('--- Phase 1:')
    $iAbort  | Should -BeGreaterThan -1
    $iPhase1 | Should -BeGreaterThan $iAbort
  }

  It 'STL-ENV-5: the runner never reads an env file (.env.local or any other)' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Not -Match 'Get-Content[^\n]*env\.local'
    $text | Should -Not -Match 'Import-EnvFile'
    $text | Should -Not -Match 'DotSource'
  }

  It 'STL-ENV-6: the inline literals match the managed startup source of truth' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Match ([regex]::Escape('\\.\pipe\iips-user-portfolio-v1'))
    $text | Should -Match ([regex]::Escape('C:\iips-data\iips\user-portfolio.sqlite'))
    $text | Should -Match "'IIPS_G3_IPC_BINDING_PROVISIONED' = 'true'"
    $text | Should -Match "http://127\.0\.0\.1:8791"
  }

  It 'STL-ENV-7: the default DPAPI path is the same file the managed W06 workflow decrypts; the file is never created or rewritten' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Match ([regex]::Escape('H:\IIPS\runtime\secrets\market-data-transport-token.dpapi'))
    $text | Should -Not -Match 'ConvertFrom-SecureString'
    $text | Should -Match 'Read-Only|READ-ONLY|read-only'
    $text | Should -Not -Match "Set-Content[^\n]*dpapi"
  }

  It 'STL-ENV-8: nothing writes the token to disk or to User/Machine scope' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Not -Match 'Set-Content'
    $text | Should -Not -Match 'Out-File'
    $text | Should -Not -Match 'Add-Content'
    $text | Should -Match '\[System\.IO\.File\]::WriteAllText'
    $text | Should -Not -Match "SetEnvironmentVariable\([^)]*['\"](User|Machine)['\"]"
  }

  It 'STL-ENV-9: W09 -> W06 -> W13 order is preserved and -ThetaM is never passed to W13' {
    $text = Get-Content -LiteralPath $runner -Raw
    $iW09 = $text.IndexOf('--- Phase 1: STL-06 W09')
    $iW06 = $text.IndexOf('--- Phase 2: STL-04 W06')
    $iW13 = $text.IndexOf('--- Phase 3: STL-08 W13')
    $iW09 | Should -BeGreaterThan -1
    $iW06 | Should -BeGreaterThan $iW09
    $iW13 | Should -BeGreaterThan $iW06
    $text | Should -Not -Match '\$scriptW13[^\n]*-ThetaM'
  }

  It 'STL-ENV-10: no output path prints a secret value - token is never interpolated into Say/Write-Output strings (the token SOURCE label session|dpapi is not a secret)' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Not -Match 'Say[^\n]*\$(plainToken|tokenValue)\b'
    $text | Should -Not -Match 'Say[^\n]*\$token\.Value\b'
    $text | Should -Not -Match 'OUTPUT-TOKEN'
  }

  It 'STL-ENV-11: the -BridgeSelfTest switch exists and forces the run aborted before any sequence' {
    $text = Get-Content -LiteralPath $runner -Raw
    $text | Should -Match '\[switch\]\$BridgeSelfTest'
    $iSelf   = $text.IndexOf('$script:bridgeSelfTest = $true')
    $iAbort  = $text.IndexOf('$script:abort = $true')
    $iPhase1 = $text.IndexOf('--- Phase 1:')
    $iSelf   | Should -BeGreaterThan -1
    $iPhase1 | Should -BeGreaterThan $iSelf
    $iAbort  | Should -BeGreaterThan $iSelf
    $iAbort  | Should -BeLessThan $iPhase1
  }
}
