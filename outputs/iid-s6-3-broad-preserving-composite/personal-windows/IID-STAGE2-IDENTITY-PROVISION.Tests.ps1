<#
  IID Stage 2 — regression tests for the portfolio-store lexical path boundary.

  The wrapper is read-only in preflight/verify-only mode. This test extracts only its pure path-comparison
  function from the PowerShell AST; it does not execute the wrapper, inspect any target, or access the portfolio
  store. The paths below are synthetic strings, including the reported H: shape.

  Run on Windows PowerShell 5.1 or PowerShell 7 with Pester 5:
    Invoke-Pester -Path .\tools\windows\IID-STAGE2-IDENTITY-PROVISION.Tests.ps1 -Output Detailed
#>

Describe 'IID Stage 2 portfolio-store target guard' {
  BeforeAll {
    $script:Stage2ProvisionScript = Join-Path $PSScriptRoot 'IID-STAGE2-IDENTITY-PROVISION.ps1'
    if (-not (Test-Path -LiteralPath $script:Stage2ProvisionScript -PathType Leaf)) {
      throw ('Stage 2 script not found: ' + $script:Stage2ProvisionScript)
    }

    $tokens = $null
    $parseErrors = $null
    $scriptAst = [System.Management.Automation.Language.Parser]::ParseFile(
      $script:Stage2ProvisionScript,
      [ref]$tokens,
      [ref]$parseErrors
    )
    if ($null -ne $parseErrors -and $parseErrors.Count -gt 0) {
      throw ('Stage 2 script has PowerShell parse errors: ' + (($parseErrors | ForEach-Object { $_.Message }) -join '; '))
    }

    $functionAst = $scriptAst.Find({
      param($node)
      $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Test-PathWithinLexicalBoundary'
    }, $true)
    if ($null -eq $functionAst) { throw 'Test-PathWithinLexicalBoundary was not found in the Stage 2 script.' }
    $script:PathGuardDefinition = $functionAst.Extent.Text
  }

  It 'allows the intended H: identity target even though an ancestor contains the word IIPS' {
    . ([scriptblock]::Create($script:PathGuardDefinition))
    $inside = Test-PathWithinLexicalBoundary `
      -Path 'H:\IIPS\runtime\iips-data\investment\identity' `
      -Boundary 'H:\IIPS\runtime\iips-data\iips'
    $inside | Should -BeFalse
  }

  It 'refuses a target equal to or below the exact protected portfolio-store domain' {
    . ([scriptblock]::Create($script:PathGuardDefinition))
    $domain = 'C:\iips-data\iips'
    (Test-PathWithinLexicalBoundary -Path $domain -Boundary $domain) | Should -BeTrue
    (Test-PathWithinLexicalBoundary `
      -Path 'C:\iips-data\iips\nested\user-portfolio.sqlite' `
      -Boundary $domain) | Should -BeTrue
  }

  It 'uses a segment boundary, so a similarly prefixed sibling is not treated as protected' {
    . ([scriptblock]::Create($script:PathGuardDefinition))
    (Test-PathWithinLexicalBoundary `
      -Path 'C:\iips-data\iips-backup\investment\identity' `
      -Boundary 'C:\iips-data\iips') | Should -BeFalse
  }

  It 'normalizes path case, separator style, trailing separators and dot segments lexically' {
    . ([scriptblock]::Create($script:PathGuardDefinition))
    (Test-PathWithinLexicalBoundary `
      -Path 'c:/IIPS-DATA/Investment/../iips/user-portfolio.sqlite' `
      -Boundary 'C:\iips-data\IIPS\') | Should -BeTrue
    (Test-PathWithinLexicalBoundary `
      -Path 'C:\iips-data\iips\..\investment\identity' `
      -Boundary 'C:\iips-data\iips') | Should -BeFalse
  }
}
