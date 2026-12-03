<#
.SYNOPSIS
  Focused Pester 5 regression for W11's shared-helper scope and package evidence lookup.

.DESCRIPTION
  Run on Windows PowerShell 5.1 + Pester 5.x from this directory:

    Invoke-Pester .\STL-SCRIPTS-W11.Tests.ps1

  The test imports the exact sibling STL-HELPERS.psm1 into global scope, extracts the production
  Get-StlW11PackageEvidence definition from 09-w11-execution.ps1, then invokes it from a child
  scope against a temporary W09 package with representative pointer/result/manifest metadata.
  No owner evidence, network service, or host runner is used.
#>

BeforeAll {
  $script:W11Path = Join-Path $PSScriptRoot '09-w11-execution.ps1'
  $script:HelpersPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'STL-HELPERS.psm1'))
  $script:W11Source = Get-Content -LiteralPath $script:W11Path -Raw

  $tokens = $null
  $parseErrors = $null
  $w11Ast = [System.Management.Automation.Language.Parser]::ParseFile($script:W11Path, [ref]$tokens, [ref]$parseErrors)
  if (@($parseErrors | Where-Object { $null -ne $_ }).Count -gt 0) {
    throw ('09-w11-execution.ps1 does not parse: ' + (@($parseErrors | Where-Object { $null -ne $_ } | ForEach-Object { $_.Message }) -join ' | '))
  }
  $packageEvidenceAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Get-StlW11PackageEvidence' }, $true)
  if ($null -eq $packageEvidenceAst) { throw 'Get-StlW11PackageEvidence was not found in 09-w11-execution.ps1.' }
  $script:PackageEvidenceDefinition = $packageEvidenceAst.Extent.Text
  $captureValidationAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Test-StlW11Capture' }, $true)
  if ($null -eq $captureValidationAst) { throw 'Test-StlW11Capture was not found in 09-w11-execution.ps1.' }
  $script:CaptureValidationDefinition = $captureValidationAst.Extent.Text
  $executionReportAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Test-StlW11ExecutionReport' }, $true)
  if ($null -eq $executionReportAst) { throw 'Test-StlW11ExecutionReport was not found in 09-w11-execution.ps1.' }
  $script:ExecutionReportDefinition = $executionReportAst.Extent.Text
  $w10IdentityAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Test-StlW11W10IdentityBinding' }, $true)
  if ($null -eq $w10IdentityAst) { throw 'Test-StlW11W10IdentityBinding was not found in 09-w11-execution.ps1.' }
  $script:W10IdentityBindingDefinition = $w10IdentityAst.Extent.Text
  $w10QualificationAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Test-StlW11W10Qualification' }, $true)
  if ($null -eq $w10QualificationAst) { throw 'Test-StlW11W10Qualification was not found in 09-w11-execution.ps1.' }
  $script:W10QualificationDefinition = $w10QualificationAst.Extent.Text

  # Match the production safeguard: a same-named module from another checkout can shadow the
  # sibling module in a long-lived PowerShell 5.1 session. Remove loaded copies, then import the
  # exact package module globally so child function scopes can resolve its exported commands.
  foreach ($loadedModule in @(Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ })) {
    $loadedModule | Remove-Module -Force -ErrorAction SilentlyContinue
  }
  $script:HelpersModule = Import-Module -Name $script:HelpersPath -Force -Global -PassThru -DisableNameChecking
}

Describe 'STL W11 package-evidence runtime regression (PowerShell 5.1)' {
  It 'preserves empty, singleton, and multiple JSON arrays as flat arrays in Windows PowerShell 5.1' {
    $emptyInput = [System.Array]::CreateInstance([object], 0)
    $emptyEntries = ConvertTo-StlJsonArray -Value $emptyInput
    $emptyEntries.Count | Should -Be 0

    $singleEntry = [pscustomobject]@{ path = 'single.txt' }
    $singleEntries = ConvertTo-StlJsonArray -Value ([object[]]@($singleEntry))
    $singleEntries.Count | Should -Be 1
    ($singleEntries[0] -is [System.Array]) | Should -Be $false
    (Get-StlProp -Object $singleEntries[0] -Name 'path') | Should -Be 'single.txt'

    $secondEntry = [pscustomobject]@{ path = 'second.txt' }
    $multipleEntries = ConvertTo-StlJsonArray -Value ([object[]]@($singleEntry, $secondEntry))
    $multipleEntries.Count | Should -Be 2
    ($multipleEntries[0] -is [System.Array]) | Should -Be $false
    ($multipleEntries[1] -is [System.Array]) | Should -Be $false
    (Get-StlProp -Object $multipleEntries[1] -Name 'path') | Should -Be 'second.txt'
  }

  It 'verifies an empty manifest files collection with cardinality zero' {
    $packageDir = Join-Path $TestDrive 'manifest-zero-entry'
    [void](New-Item -ItemType Directory -Path $packageDir -Force)
    $manifestPath = Join-Path $packageDir 'manifest.json'
    Write-StlUtf8NoBom -Path $manifestPath -Text '{"fileCount":0,"files":[]}'

    $verification = Test-StlManifestFile -ManifestPath $manifestPath
    $verification.Ok | Should -Be $true
    $verification.FileCount | Should -Be 0
    $verification.Verified | Should -Be 0
    $verification.Missing.Count | Should -Be 0
    $verification.Mismatches.Count | Should -Be 0
  }

  It 'unwraps a singleton nested entry and one-element path array before hash verification' {
    $packageDir = Join-Path $TestDrive 'manifest-one-entry'
    $outputDir = Join-Path $packageDir 'output'
    [void](New-Item -ItemType Directory -Path $outputDir -Force)
    $relativePath = 'output\single.txt'
    $payloadPath = Join-Path $packageDir $relativePath
    Write-StlUtf8NoBom -Path $payloadPath -Text 'single nested manifest payload'
    $pathJson = ConvertTo-Json -InputObject $relativePath -Compress
    $hashJson = ConvertTo-Json -InputObject (Get-StlSha256 -Path $payloadPath) -Compress
    $entryJson = '{"path":[' + $pathJson + '],"sha256":' + $hashJson + '}'
    $manifestPath = Join-Path $packageDir 'manifest.json'
    Write-StlUtf8NoBom -Path $manifestPath -Text ('{"fileCount":1,"files":[[' + $entryJson + ']]}')

    $manifest = Read-StlJson -Path $manifestPath
    $rawEntries = Get-StlProp -Object $manifest -Name 'files'
    ($rawEntries[0] -is [System.Array]) | Should -Be $true -Because 'the fixture must retain a nested entry group after ConvertFrom-Json'
    $nestedEntry = $rawEntries[0][0]
    ((Get-StlProp -Object $nestedEntry -Name 'path') -is [System.Array]) | Should -Be $true -Because 'the fixture reproduces a path that would otherwise reach Join-Path as System.Object[]'

    $verification = Test-StlManifestFile -ManifestPath $manifestPath
    $verification.Ok | Should -Be $true
    $verification.FileCount | Should -Be 1
    $verification.Verified | Should -Be 1
    $verification.Missing.Count | Should -Be 0
    $verification.Mismatches.Count | Should -Be 0
  }

  It 'flattens multiple nested entry groups and verifies every manifest hash' {
    $packageDir = Join-Path $TestDrive 'manifest-many-entries'
    $outputDir = Join-Path $packageDir 'output'
    [void](New-Item -ItemType Directory -Path $outputDir -Force)
    $relativePaths = @('output\first.txt', 'output\second.txt')
    $entryJson = New-Object System.Collections.Generic.List[string]
    foreach ($relativePath in $relativePaths) {
      $payloadPath = Join-Path $packageDir $relativePath
      $payloadText = 'payload for ' + $relativePath
      Write-StlUtf8NoBom -Path $payloadPath -Text $payloadText
      $pathJson = ConvertTo-Json -InputObject $relativePath -Compress
      $hashJson = ConvertTo-Json -InputObject (Get-StlSha256 -Path $payloadPath) -Compress
      if ($entryJson.Count -eq 0) { $entryJson.Add('{"path":' + $pathJson + ',"sha256":' + $hashJson + '}') }
      else { $entryJson.Add('{"path":[' + $pathJson + '],"sha256":' + $hashJson + '}') }
    }
    $manifestPath = Join-Path $packageDir 'manifest.json'
    $nestedEntries = '[[' + $entryJson[0] + '],[' + $entryJson[1] + ']]'
    Write-StlUtf8NoBom -Path $manifestPath -Text ('{"fileCount":2,"files":' + $nestedEntries + '}')

    $verification = Test-StlManifestFile -ManifestPath $manifestPath
    $verification.Ok | Should -Be $true
    $verification.FileCount | Should -Be 2
    $verification.Verified | Should -Be 2
    $verification.Missing.Count | Should -Be 0
    $verification.Mismatches.Count | Should -Be 0
  }

  It 'imports the sibling helper globally and confirms Get-StlProp is exported from that module' {
    $script:HelpersModule.Path | Should -Be $script:HelpersPath
    $script:HelpersModule.ExportedCommands.Keys | Should -Contain 'Get-StlProp'
    $helperCommand = Get-Command -Name 'Get-StlProp' -CommandType Function -ErrorAction SilentlyContinue
    $helperCommand | Should -Not -BeNullOrEmpty
    $helperCommand.Module.Path | Should -Be $script:HelpersPath

    $script:W11Source | Should -Match 'Get-Module -Name ''STL-HELPERS'''
    $script:W11Source | Should -Match 'Remove-Module -Force'
    $script:W11Source | Should -Match 'Import-Module -Name \$stlHelpersPath -Force -Global -PassThru'
    $script:W11Source | Should -Match 'ExportedCommands\[''Get-StlProp''\]'
    $script:W11Source | Should -Match 'Get-Command -Name ''Get-StlProp'' -CommandType Function'
  }

  It 'looks up a PASS W09 package and verifies its manifest from a nested function scope' {
    $evidenceRoot = Join-Path $TestDrive 'w11-package-evidence'
    $stlRoot = Join-Path $evidenceRoot 'snapshot-to-live'
    $executionId = 'STL-06-W09-20261202T103000Z'
    $slash = [string][char]92
    $packageDir = Join-Path (Join-Path $stlRoot '06-W09') $executionId
    $outputDir = Join-Path $packageDir 'output'
    $consolidatedDir = Join-Path $stlRoot 'consolidated'
    [void](New-Item -ItemType Directory -Path $outputDir -Force)
    [void](New-Item -ItemType Directory -Path $consolidatedDir -Force)

    $payloadPath = Join-Path $outputDir 'package-proof.txt'
    Set-Content -LiteralPath $payloadPath -Value 'representative W09 package payload' -Encoding UTF8
    $payloadHash = (Get-FileHash -LiteralPath $payloadPath -Algorithm SHA256).Hash.ToLowerInvariant()
    $payloadBytes = (Get-Item -LiteralPath $payloadPath).Length

    $pointer = [pscustomobject]@{
      executionId = $executionId
      seq = '06'
      workstream = 'W09'
      result = 'PASS'
      manifestVerifyOk = $true
    }
    $resultDoc = [pscustomobject]@{
      executionId = $executionId
      seq = '06'
      workstream = 'W09'
      result = 'PASS'
    }
    $manifest = [pscustomobject]@{
      executionId = $executionId
      workstream = 'W09'
      fileCount = 1
      files = @([pscustomobject]@{ path = 'output\package-proof.txt'; bytes = $payloadBytes; sha256 = $payloadHash })
    }
    $manifestVerify = [pscustomobject]@{ Ok = $true; FileCount = 1; Verified = 1; Mismatches = @(); Missing = @() }
    $jsonFiles = @(
      [pscustomobject]@{ Path = (Join-Path $consolidatedDir 'latest-06-W09.json'); Value = $pointer },
      [pscustomobject]@{ Path = (Join-Path $packageDir 'result.json'); Value = $resultDoc },
      [pscustomobject]@{ Path = (Join-Path $packageDir 'manifest.json'); Value = $manifest },
      [pscustomobject]@{ Path = (Join-Path $packageDir 'manifest-verify.json'); Value = $manifestVerify }
    )
    foreach ($jsonFile in $jsonFiles) {
      $jsonText = $jsonFile.Value | ConvertTo-Json -Depth 8
      Set-Content -LiteralPath $jsonFile.Path -Value $jsonText -Encoding UTF8
    }

    $executionIdPattern = '^STL-06-W09-' + $slash + 'd{8}T' + $slash + 'd{6}Z$'
    $executionId -match $executionIdPattern | Should -Be $true -Because ('test fixture id must satisfy the unchanged W11 pattern: ' + $executionIdPattern)
    $roundTripPointer = Read-StlJson -Path (Join-Path $consolidatedDir 'latest-06-W09.json')
    $roundTripExecutionId = '' + (Get-StlProp -Object $roundTripPointer -Name 'executionId')
    $roundTripExecutionId | Should -Be $executionId -Because 'ConvertTo-Json/ConvertFrom-Json must preserve the pointer execution id'
    $roundTripExecutionId -match $executionIdPattern | Should -Be $true -Because 'the JSON round-trip id must still satisfy the unchanged W11 pattern'

    $manifestFromDisk = Read-StlJson -Path (Join-Path $packageDir 'manifest.json')
    $manifestFilesFromDisk = ConvertTo-StlJsonArray -Value (Get-StlProp -Object $manifestFromDisk -Name 'files')
    $manifestCountRaw = Get-StlProp -Object $manifestFromDisk -Name 'fileCount'
    $manifestCountFromDisk = 0
    $manifestCountParsed = [int]::TryParse(('' + $manifestCountRaw), [ref]$manifestCountFromDisk)
    $verifyFromDisk = Read-StlJson -Path (Join-Path $packageDir 'manifest-verify.json')
    $manifestRecheck = Test-StlManifestFile -ManifestPath (Join-Path $packageDir 'manifest.json')
    $manifestEntryPath = ''
    $manifestEntryHash = ''
    $manifestFilesFromDisk.Count | Should -Be 1 -Because 'a one-file manifest must retain one flat entry through ConvertTo-StlJsonArray'
    if ($manifestFilesFromDisk.Count -gt 0) {
      $manifestEntryPath = '' + (Get-StlProp -Object $manifestFilesFromDisk[0] -Name 'path')
      $manifestEntryHash = '' + (Get-StlProp -Object $manifestFilesFromDisk[0] -Name 'sha256')
    }
    $manifestEntryPath | Should -Be 'output\package-proof.txt' -Because 'the manifest entry must remain an object, not a nested array'
    $manifestPayloadPath = Join-Path $packageDir $manifestEntryPath
    $manifestPayloadExists = Test-Path -LiteralPath $manifestPayloadPath -PathType Leaf
    $manifestPayloadHash = ''
    if ($manifestPayloadExists) { $manifestPayloadHash = Get-StlSha256 -Path $manifestPayloadPath }
    $manifestDetail = ('ManifestId=' + (Get-StlProp -Object $manifestFromDisk -Name 'executionId') + '; ManifestWs=' + (Get-StlProp -Object $manifestFromDisk -Name 'workstream') + '; FileCountRaw=' + $manifestCountRaw + '; FileCountParsed=' + $manifestCountParsed + '; Files=' + $manifestFilesFromDisk.Count + '; EntryPath=' + $manifestEntryPath + '; EntryHash=' + $manifestEntryHash + '; PayloadExists=' + $manifestPayloadExists + '; PayloadHash=' + $manifestPayloadHash + '; VerifyOk=' + (Get-StlProp -Object $verifyFromDisk -Name 'Ok') + '; RecheckOk=' + $manifestRecheck.Ok + '; RecheckFiles=' + $manifestRecheck.FileCount + '; RecheckVerified=' + $manifestRecheck.Verified + '; Missing=' + (@($manifestRecheck.Missing) -join ',') + '; Mismatches=' + (@($manifestRecheck.Mismatches) -join ','))
    $manifestRecheck.Ok | Should -Be $true -Because $manifestDetail
    $manifestRecheck.FileCount | Should -Be 1 -Because 'single-file manifests retain collection cardinality in Windows PowerShell 5.1'
    $manifestRecheck.Verified | Should -Be 1

    $evidence = & {
      param($Definition, $Root)
      . ([scriptblock]::Create($Definition))
      Get-StlW11PackageEvidence -EvidenceRoot $Root -Seq '06' -Workstream 'W09'
    } $script:PackageEvidenceDefinition $evidenceRoot

    $evidenceDetail = ('Ok=' + $evidence.Ok + '; PointerOk=' + $evidence.PointerOk + '; ResultOk=' + $evidence.ResultOk + '; ManifestOk=' + $evidence.ManifestOk + '; ExecutionId=' + $evidence.ExecutionId + '; Problem=' + $evidence.Problem + '; ' + $manifestDetail)
    $evidence.Ok | Should -Be $true -Because $evidenceDetail
    $evidence.PointerOk | Should -Be $true -Because $evidenceDetail
    $evidence.ResultOk | Should -Be $true -Because $evidenceDetail
    $evidence.ManifestOk | Should -Be $true -Because $evidenceDetail
    $evidence.ExecutionId | Should -Be $executionId
    $evidence.PackageDir | Should -Be $packageDir
  }

  It 'targeted: Test-StlW11Capture exposes the exact failing predicate - valid capture passes all diagnostics' {
    # BeforeAll already parsed the file and threw on parse errors; re-resolve the AST and find the production function
    $tok = $null
    $parseErrors = $null
    $w11Ast = [System.Management.Automation.Language.Parser]::ParseFile($script:W11Path, [ref]$tok, [ref]$parseErrors)
    $captureAst = $w11Ast.Find({ param($node) $node -is [System.Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -ceq 'Test-StlW11Capture' }, $true)
    $captureAst | Should -Not -BeNullOrEmpty -Because 'the production Test-StlW11Capture definition must exist in 09-w11-execution.ps1'
    $definition = $captureAst.Extent.Text

    $altRoot = Join-Path $TestDrive 'w11-capture-diagnostics'
    [void](New-Item -ItemType Directory -Path $altRoot -Force)
    $exactPath = Join-Path $altRoot 'exact-owner-bound-portfolio-capture.json'
    $isin = 'INE009A01021'

    $captureDoc = [pscustomobject]@{
      schema = 'iips.w11-dep1.owner-bound-portfolio-capture.exact/v1'
      captureId = 'STL-09-W11-TESTCAPTURE1'
      outcome = 'CONSISTENT_CAPTURE'
      evidenceEligibility = 'HOST_CAPTURE_SUBJECT_TO_REVIEW'
      classification = 'LOCAL-ONLY - DO NOT PUBLISH'
      selection = [pscustomobject]@{ portfolioId = 'DHAN_PORTFOLIO' }
      irrMirror = [pscustomobject]@{
        firstView = [pscustomobject]@{
          portfolioId = 'DHAN_PORTFOLIO'
          revision = 4
          provenanceDigest = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789'
          holdings = @(
            [pscustomobject]@{ symbol = 'RELIANCE'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE002A01018:EQ'; isin = 'INE002A01018'; series = 'EQ' } },
            [pscustomobject]@{ symbol = 'INFY'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE009A01021:EQ'; isin = $isin; series = 'EQ' } }
          )
        }
      }
      consumerObservation = [pscustomobject]@{ finalReadCompletedAtUtc = '2026-12-02T18:00:00Z' }
    }
    $captureJson = $captureDoc | ConvertTo-Json -Depth 12
    Set-Content -LiteralPath $exactPath -Value $captureJson -Encoding UTF8
    $fileSha = (Get-StlSha256 -Path $exactPath)
    $fileBytes = [long](Get-Item -LiteralPath $exactPath).Length
    $summaryDoc = [pscustomobject]@{
      schema = 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1'
      artifactClass = 'SANITIZED_SUMMARY'
      evidenceEligibility = 'HOST_CAPTURE_SUBJECT_TO_REVIEW'
      captureId = 'STL-09-W11-TESTCAPTURE1'
      outcome = 'CONSISTENT_CAPTURE'
      portfolio = [pscustomobject]@{ revision = 4; holdingsCountReported = 2; holdingsArrayLength = 2; provenanceDigestPresent = $true }
      consistency = [pscustomobject]@{ consistent = $true }
      exactCapture = [pscustomobject]@{ written = $true; fileName = 'exact-owner-bound-portfolio-capture.json'; sha256 = $fileSha; bytes = $fileBytes; location = 'LOCAL_ONLY_NOT_PUBLISHED' }
    }

    $captureFromDisk = Read-StlJson -Path $exactPath
    $validation = & {
      param($Definition, $Cap, $Sum, $Exact)
      . ([scriptblock]::Create($Definition))
      Test-StlW11Capture -Capture $Cap -Summary $Sum -ExactPath $Exact
    } $definition $captureFromDisk $summaryDoc $exactPath

    $validation.Ok | Should -Be $true -Because ('valid fixture must pass; fields: InfyCount=' + $validation.InfyCount + ' InfySymbol=' + $validation.InfySymbol + ' InfyIsin=' + $validation.InfyIsin + ' InfySeries=' + $validation.InfySeries)
    $validation.InfyCount | Should -Be 1
    $validation.InfySymbol | Should -Be 'INFY'
    $validation.InfySecurityId | Should -Be 'ISIN:INE009A01021:EQ'
    $validation.InfyIsin | Should -Be 'INE009A01021'
    $validation.InfySeries | Should -Be 'EQ'
    $validation.InfyIdentityOk | Should -Be $true
    $validation.InfyHoldingIndex | Should -Be 1
    $validation.RevisionOk | Should -Be $true
    $validation.SummaryOk | Should -Be $true
    $validation.SummaryRevisionOk | Should -Be $true
    $validation.SummaryHashOk | Should -Be $true
    $validation.SummaryBytesOk | Should -Be $true

    # tamper ONLY the INFY isin -> only the identity predicate flips; diagnostics reveal it
    $captureDoc.irrMirror.firstView.holdings[1].securityIdentity.isin = 'INE00000000'
    $tamperedJson = $captureDoc | ConvertTo-Json -Depth 12
    Set-Content -LiteralPath $exactPath -Value $tamperedJson -Encoding UTF8
    $tamperedSha = (Get-StlSha256 -Path $exactPath)
    $tamperedBytes = [long](Get-Item -LiteralPath $exactPath).Length
    $summaryDoc.exactCapture.sha256 = $tamperedSha
    $summaryDoc.exactCapture.bytes = $tamperedBytes
    $tamperedFromDisk = Read-StlJson -Path $exactPath
    $tampered = & {
      param($Definition, $Cap, $Sum, $Exact)
      . ([scriptblock]::Create($Definition))
      Test-StlW11Capture -Capture $Cap -Summary $Sum -ExactPath $Exact
    } $definition $tamperedFromDisk $summaryDoc $exactPath

    $tampered.Ok | Should -Be $false
    $tampered.InfyIdentityOk | Should -Be $false -Because 'a wrong INFY isin must fail the identity predicate'
    $tampered.InfyIsin | Should -Be 'INE00000000' -Because 'the diagnostic must surface the parsed isin value verbatim'
    $tampered.InfyCount | Should -Be 1 -Because 'the holdings census predicate still passes'
    $tampered.InfySymbol | Should -Be 'INFY'
    $tampered.InfySeries | Should -Be 'EQ'
    $tampered.RevisionOk | Should -Be $true
    $tampered.SummaryOk | Should -Be $true -Because 'sha/bytes were recomputed, so the summary binding stays green and isolates the identity predicate'
    $tampered.SummaryRevisionOk | Should -Be $true
    $tampered.SummaryHashOk | Should -Be $true
    $tampered.SummaryBytesOk | Should -Be $true
  }

  It '09-w11-execution.ps1 Step-06 capture checks carry the full diagnostic fields and helper module identity in Add-StlCheck details' {
    $src = $script:W11Source
    foreach ($field in @('InfyCount=', 'InfySymbol=', 'InfySecurityId=', 'InfyIsin=', 'InfySeries=', 'InfyIdentityOk=', 'InfyHoldingIndex=', 'RevisionOk=', 'SummaryOk=', 'SummaryRevisionOk=', 'SummaryHashOk=', 'SummaryBytesOk=')) {
      $src | Should -Match ([regex]::Escape($field)) -Because ('the Step-06 diagnostic detail must expose ' + $field)
    }
    $src | Should -Match 'helpersModuleSha256=' -Because 'the next refusal-only run must identify which STL-HELPERS.psm1 served the capture validation'
    $src | Should -Match 'Get-StlPropModule=' -Because 'the next refusal-only run must identify which Get-StlProp module path was active'
    # validation logic must remain exactly as shipped: Ok assignments unchanged (literal-escaped to avoid variable interpolation)
    $src | Should -Match ([regex]::Escape("step06-capture-host-infy-identity' -Ok (`$captureValidation.SchemaOk -and `$captureValidation.HostCaptureOk -and `$captureValidation.InfyIdentityOk)")) -Because 'the InfyIdentity check must keep its original Ok expression'
    $src | Should -Match ([regex]::Escape("step06-capture-revision-summary-binding' -Ok (`$captureValidation.RevisionOk -and `$captureValidation.SummaryOk -and `$captureValidation.SummaryRevisionOk -and `$captureValidation.SummaryHashOk -and `$captureValidation.SummaryBytesOk)")) -Because 'the revision/summary binding check must keep its original Ok expression'
    $src | Should -Match ([regex]::Escape("step06-capture-valid' -Ok `$captureValidation.Ok")) -Because 'the capture-valid check must keep its original Ok expression'
  }

  It 'targeted: holdings collection cardinality - empty holdings count as zero without error, singleton INFY matches at index 0, multiple holdings locate the INFY index' {
    $buildCase = {
      param([array]$Holdings, [string]$Tag)
      $caseDir = Join-Path $TestDrive ('w11hydr-' + $Tag)
      [void](New-Item -ItemType Directory -Path $caseDir -Force)
      $exactPath = Join-Path $caseDir 'exact-owner-bound-portfolio-capture.json'
      $captureId = 'STL-09-W11-' + $Tag
      $captureDoc = [pscustomobject]@{
        schema = 'iips.w11-dep1.owner-bound-portfolio-capture.exact/v1'
        captureId = $captureId
        outcome = 'CONSISTENT_CAPTURE'
        evidenceEligibility = 'HOST_CAPTURE_SUBJECT_TO_REVIEW'
        classification = 'LOCAL-ONLY - DO NOT PUBLISH'
        selection = [pscustomobject]@{ portfolioId = 'DHAN_PORTFOLIO' }
        irrMirror = [pscustomobject]@{
          firstView = [pscustomobject]@{
            portfolioId = 'DHAN_PORTFOLIO'
            revision = 4
            provenanceDigest = ('a' * 64)
            holdings = $Holdings
          }
        }
        consumerObservation = [pscustomobject]@{ finalReadCompletedAtUtc = '2026-12-02T18:00:00Z' }
      }
      Set-Content -LiteralPath $exactPath -Value ($captureDoc | ConvertTo-Json -Depth 12) -Encoding UTF8
      $sha = Get-StlSha256 -Path $exactPath
      $bytes = [long](Get-Item -LiteralPath $exactPath).Length
      $summaryDoc = [pscustomobject]@{
        schema = 'iips.w11-dep1.owner-bound-portfolio-capture.summary/v1'
        artifactClass = 'SANITIZED_SUMMARY'
        evidenceEligibility = 'HOST_CAPTURE_SUBJECT_TO_REVIEW'
        captureId = $captureId
        outcome = 'CONSISTENT_CAPTURE'
        portfolio = [pscustomobject]@{ revision = 4; holdingsCountReported = @($Holdings).Count; holdingsArrayLength = @($Holdings).Count; provenanceDigestPresent = $true }
        consistency = [pscustomobject]@{ consistent = $true }
        exactCapture = [pscustomobject]@{ written = $true; fileName = 'exact-owner-bound-portfolio-capture.json'; sha256 = $sha; bytes = $bytes; location = 'LOCAL_ONLY_NOT_PUBLISHED' }
      }
      [pscustomobject]@{ ExactPath = $exactPath; Summary = $summaryDoc }
    }
    $invokeCapture = {
      param($Definition, $ExactPath, $Sum)
      . ([scriptblock]::Create($Definition))
      $cap = Read-StlJson -Path $ExactPath
      Test-StlW11Capture -Capture $cap -Summary $Sum -ExactPath $ExactPath
    }

    # empty holdings: zero census, no throw, validation refuses honestly
    $emptyCase = & $buildCase @() 'EMPTY'
    $empty = & $invokeCapture $script:CaptureValidationDefinition $emptyCase.ExactPath $emptyCase.Summary
    $empty.InfyCount | Should -Be 0
    $empty.InfyHoldingIndex | Should -Be (-1)
    $empty.Ok | Should -Be $false

    # singleton INFY: exactly one holding still classifies and passes every predicate
    $singletonHoldings = @([pscustomobject]@{ symbol = 'INFY'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE009A01021:EQ'; isin = 'INE009A01021'; series = 'EQ' } })
    $singletonCase = & $buildCase $singletonHoldings 'SINGLE'
    $singleton = & $invokeCapture $script:CaptureValidationDefinition $singletonCase.ExactPath $singletonCase.Summary
    $singleton.InfyCount | Should -Be 1
    $singleton.InfyHoldingIndex | Should -Be 0
    $singleton.InfySymbol | Should -Be 'INFY'
    $singleton.InfyIdentityOk | Should -Be $true
    $singleton.Ok | Should -Be $true

    # multiple holdings: INFY located at its own index
    $multiHoldings = @(
      [pscustomobject]@{ symbol = 'RELIANCE'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE002A01018:EQ'; isin = 'INE002A01018'; series = 'EQ' } },
      [pscustomobject]@{ symbol = 'INFY'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE009A01021:EQ'; isin = 'INE009A01021'; series = 'EQ' } },
      [pscustomobject]@{ symbol = 'TCS'; securityIdentity = [pscustomobject]@{ securityId = 'ISIN:INE467B01029:EQ'; isin = 'INE467B01029'; series = 'EQ' } }
    )
    $multiCase = & $buildCase $multiHoldings 'MULTI'
    $multi = & $invokeCapture $script:CaptureValidationDefinition $multiCase.ExactPath $multiCase.Summary
    $multi.InfyCount | Should -Be 1
    $multi.InfyHoldingIndex | Should -Be 1
    $multi.Ok | Should -Be $true
  }

  It 'targeted: refusal report collection validation - valid refusal passes; a field refusal with an empty codes array is refused' {
    $capture = [pscustomobject]@{
      CaptureId = 'STL-09-W11-REFTEST1'
      PortfolioId = 'DHAN_PORTFOLIO'
      Revision = 4
      CapturedAt = '2026-12-02T18:00:00Z'
      InfyHoldingIndex = 1
      InfySecurityId = 'ISIN:INE009A01021:EQ'
    }
    $buildEnvelope = {
      param([array]$FieldCodes)
      $holding = [pscustomobject]@{
        holdingIndex = 1
        issuerId = 'IN:CIN:L85110KA1981PLC013115'
        securityId = 'IN:ISIN:INE009A01021'
        isin = 'INE009A01021'
        series = 'EQ'
        identityState = 'RESOLVED'
        resolutionBasis = 'ISIN'
        outcome = 'REFUSED'
        engineId = 'sector.technology'
        codes = @('QUALIFICATION_NOT_QUALIFIED')
      }
      $refusal = [pscustomobject]@{
        code = 'QUALIFICATION_NOT_QUALIFIED'
        issuerId = 'IN:CIN:L85110KA1981PLC013115'
        engineId = 'sector.technology'
        qualificationState = 'NOT_QUALIFIED'
        detail = 'qualification inputs insufficient (fixture)'
        holdingIndex = 1
        fieldRefusals = @([pscustomobject]@{ field = 'issuerId'; outcome = 'REFUSED'; codes = $FieldCodes })
      }
      [pscustomobject]@{
        schema = 'w11-issuer-engine-execution/1.0.0'
        captureId = 'STL-09-W11-REFTEST1'
        identityResolution = [pscustomobject]@{ state = 'RESOLVED'; issuerId = 'IN:CIN:L85110KA1981PLC013115'; securityId = 'IN:ISIN:INE009A01021'; listingId = 'IN:NSE:INFY:EQ:EQUITY' }
        report = [pscustomobject]@{
          schemaVersion = 'w11-issuer-engine-execution/1.0.0'
          portfolioId = 'DHAN_PORTFOLIO'
          portfolioRevision = 4
          expectedRevision = 4
          portfolioObservedAt = '2026-12-02T18:00:00Z'
          portfolioReadSource = 'IPD_G2_IPC:v3'
          refusals = @($refusal)
          executions = @()
          holdings = @($holding)
          summary = [pscustomobject]@{ holdings = 1; executed = 0; refused = 1; enginesExecuted = @(); enginesRefused = @('sector.technology') }
        }
      }
    }
    $invokeReport = {
      param($Definition, $Envelope, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11ExecutionReport -Envelope $Envelope -Capture $Cap
    }

    $valid = & $invokeReport $script:ExecutionReportDefinition (& $buildEnvelope @('QUALIFICATION_NOT_QUALIFIED')) $capture
    $valid.Ok | Should -Be $true -Because ('valid refusal fixture must pass; ExpectedRefusal=' + $valid.ExpectedRefusal + ' Outcome=' + $valid.Outcome)
    $valid.Outcome | Should -Be 'REFUSAL_RECORDED'
    $valid.ExpectedRefusal | Should -Be $true
    $valid.RefusalCount | Should -Be 1
    $valid.ExecutionCount | Should -Be 0
    $valid.HoldingOk | Should -Be $true
    $valid.ArraysOk | Should -Be $true
    $valid.SummaryArraysOk | Should -Be $true

    # demonstrated defect pinned: an empty field-refusal codes array must FAIL fieldRefusalsOk
    $emptyCodes = & $invokeReport $script:ExecutionReportDefinition (& $buildEnvelope @()) $capture
    $emptyCodes.Ok | Should -Be $false
    $emptyCodes.ExpectedRefusal | Should -Be $false -Because 'an empty codes collection must fail fieldRefusalsOk (cardinality 0, not the wrapper-fabricated 1)'
    $emptyCodes.Outcome | Should -Be 'UNEXPECTED_OR_MALFORMED'
    $emptyCodes.HoldingOk | Should -Be $true -Because 'only the field-refusal predicate flips; holding-level validation is unchanged'
    $emptyCodes.RefusalCount | Should -Be 1
  }

  It 'targeted: execution report collection validation - valid execution passes; empty inputLineage is rejected and isolates lineageOk' {
    $capture = [pscustomobject]@{
      CaptureId = 'STL-09-W11-EXECTEST1'
      PortfolioId = 'DHAN_PORTFOLIO'
      Revision = 4
      CapturedAt = '2026-12-02T18:00:00Z'
      InfyHoldingIndex = 1
      InfySecurityId = 'ISIN:INE009A01021:EQ'
    }
    $buildEnvelope = {
      param([array]$Lineage)
      $holding = [pscustomobject]@{
        holdingIndex = 1
        issuerId = 'IN:CIN:L85110KA1981PLC013115'
        securityId = 'IN:ISIN:INE009A01021'
        isin = 'INE009A01021'
        series = 'EQ'
        identityState = 'RESOLVED'
        resolutionBasis = 'ISIN'
        outcome = 'EXECUTED'
        engineId = 'sector.technology'
        codes = @()
      }
      $execution = [pscustomobject]@{
        schemaVersion = 'w11-issuer-engine-execution/1.0.0'
        issuerId = 'IN:CIN:L85110KA1981PLC013115'
        engineId = 'sector.technology'
        portfolioId = 'DHAN_PORTFOLIO'
        portfolioReadSource = 'IPD_G2_IPC:v3'
        portfolioObservedAt = '2026-12-02T18:00:00Z'
        securityId = 'IN:ISIN:INE009A01021'
        listingId = 'IN:NSE:INFY:EQ:EQUITY'
        resolutionBasis = 'ISIN'
        holdingIndex = 1
        portfolioRevision = 4
        output = [pscustomobject]@{
          state = 'COMPLETED'
          verdict = 'MEDIUM'
          composite = 1
          outputDigest = ('sha256:' + ('c' * 64))
          provenance = [pscustomobject]@{ deterministic = $true }
        }
        deterministic = $true
        inputDigest = ('sha256:' + ('a' * 64))
        qualificationDigest = ('sha256:' + ('d' * 64))
        contentDigest = ('sha256:' + ('e' * 64))
        mappingDigest = ('b' * 64)
        requestId = 'fixture-req-1'
        inputs = [pscustomobject]@{ w09 = 'fixture' }
        inputLineage = $Lineage
      }
      [pscustomobject]@{
        schema = 'w11-issuer-engine-execution/1.0.0'
        captureId = 'STL-09-W11-EXECTEST1'
        identityResolution = [pscustomobject]@{ state = 'RESOLVED'; issuerId = 'IN:CIN:L85110KA1981PLC013115'; securityId = 'IN:ISIN:INE009A01021'; listingId = 'IN:NSE:INFY:EQ:EQUITY' }
        report = [pscustomobject]@{
          schemaVersion = 'w11-issuer-engine-execution/1.0.0'
          portfolioId = 'DHAN_PORTFOLIO'
          portfolioRevision = 4
          expectedRevision = 4
          portfolioObservedAt = '2026-12-02T18:00:00Z'
          portfolioReadSource = 'IPD_G2_IPC:v3'
          refusals = @()
          executions = @($execution)
          holdings = @($holding)
          summary = [pscustomobject]@{ holdings = 1; executed = 1; refused = 0; enginesExecuted = @('sector.technology'); enginesRefused = @() }
        }
      }
    }
    $invokeReport = {
      param($Definition, $Envelope, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11ExecutionReport -Envelope $Envelope -Capture $Cap
    }
    $lineageEntry = [pscustomobject]@{ role = 'w09-package'; path = 'C:\evidence\w09.json' }

    $valid = & $invokeReport $script:ExecutionReportDefinition (& $buildEnvelope @($lineageEntry)) $capture
    $valid.Ok | Should -Be $true -Because ('valid execution fixture must pass; ActualExecution=' + $valid.ActualExecution + ' Outcome=' + $valid.Outcome)
    $valid.Outcome | Should -Be 'ACTUAL_EXECUTION_REPORT'
    $valid.ActualExecution | Should -Be $true
    $valid.ExecutionCount | Should -Be 1
    $valid.RefusalCount | Should -Be 0
    $valid.HoldingOk | Should -Be $true
    $valid.ArraysOk | Should -Be $true
    $valid.SummaryArraysOk | Should -Be $true

    # demonstrated defect pinned: an empty inputLineage must fail lineageOk
    $emptyLineage = & $invokeReport $script:ExecutionReportDefinition (& $buildEnvelope @()) $capture
    $emptyLineage.Ok | Should -Be $false
    $emptyLineage.ActualExecution | Should -Be $false
    $emptyLineage.Outcome | Should -Be 'UNEXPECTED_OR_MALFORMED'
    $emptyLineage.HoldingOk | Should -Be $true -Because 'only the lineage predicate flips; holding-level validation is unchanged'
    $emptyLineage.ExecutionCount | Should -Be 1
  }

  It 'targeted: W10 identity items hydration - multi-population items locate exactly the INFY match' {
    $capture = [pscustomobject]@{ InfySecurityId = 'ISIN:INE009A01021:EQ' }
    $buildReport = {
      [pscustomobject]@{
        items = @(
          [pscustomobject]@{
            raw = [pscustomobject]@{ 'securityIdentity.securityId' = 'ISIN:INE002A01018:EQ'; 'securityIdentity.isin' = 'INE002A01018'; 'symbol' = 'RELIANCE' }
            binding = [pscustomobject]@{ issuerId = 'IN:CIN:L00000MH1989PLC000000'; securityId = 'IN:ISIN:INE002A01018'; listingId = 'IN:NSE:RELIANCE:EQ:EQUITY' }
          },
          [pscustomobject]@{
            raw = [pscustomobject]@{ 'securityIdentity.securityId' = 'ISIN:INE009A01021:EQ'; 'securityIdentity.isin' = 'INE009A01021'; 'symbol' = 'INFY' }
            binding = [pscustomobject]@{ issuerId = 'IN:CIN:L85110KA1981PLC013115'; securityId = 'IN:ISIN:INE009A01021'; listingId = 'IN:NSE:INFY:EQ:EQUITY' }
          }
        )
      }
    }
    $invokeIdentity = {
      param($Definition, $ReportObj, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11W10IdentityBinding -IdentityReport $ReportObj -Capture $Cap
    }

    $match = & $invokeIdentity $script:W10IdentityBindingDefinition (& $buildReport) $capture
    $match.Ok | Should -Be $true -Because ('multi-population fixture must bind exactly the INFY item; MatchCount=' + $match.MatchCount + ' IssuerId=' + $match.IssuerId)
    $match.MatchCount | Should -Be 1
    $match.Symbol | Should -Be 'INFY'
    $match.Isin | Should -Be 'INE009A01021'
    $match.IssuerId | Should -Be 'IN:CIN:L85110KA1981PLC013115'
    $match.SecurityId | Should -Be 'IN:ISIN:INE009A01021'
    $match.ListingId | Should -Be 'IN:NSE:INFY:EQ:EQUITY'

    $none = & $invokeIdentity $script:W10IdentityBindingDefinition (& $buildReport) ([pscustomobject]@{ InfySecurityId = 'ISIN:INE00000000:EQ' })
    $none.Ok | Should -Be $false
    $none.MatchCount | Should -Be 0
  }

  It 'targeted: W10 issuer binding pins the governed CIN-basis Infosys identity - an EQISIN-basis runtime route does NOT bind' {
    $capture = [pscustomobject]@{ InfySecurityId = 'ISIN:INE009A01021:EQ' }
    $buildReport = {
      param([string]$IssuerId, [string]$IssuerKeyBasis)
      [pscustomobject]@{
        items = @(
          [pscustomobject]@{
            raw = [pscustomobject]@{ 'securityIdentity.securityId' = 'ISIN:INE009A01021:EQ'; 'securityIdentity.isin' = 'INE009A01021'; 'symbol' = 'INFY' }
            binding = [pscustomobject]@{ issuerId = $IssuerId; issuerKeyBasis = $IssuerKeyBasis; securityId = 'IN:ISIN:INE009A01021'; listingId = 'IN:NSE:INFY:EQ:EQUITY' }
          }
        )
      }
    }
    $invokeIdentity = {
      param($Definition, $ReportObj, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11W10IdentityBinding -IdentityReport $ReportObj -Capture $Cap
    }

    # the host runtime roster (P04, EQUITY_ISIN basis) resolves the same economic issuer - it must NOT bind
    $eqisin = & $invokeIdentity $script:W10IdentityBindingDefinition (& $buildReport 'IN:EQISIN:INE009A01021' 'EQUITY_ISIN') $capture
    $eqisin.Ok | Should -Be $false -Because 'the governed O1 identity for Infosys is CIN-keyed; an EQUITY_ISIN-basis runtime route is a different issuer identity, not a substitute'
    $eqisin.MatchCount | Should -Be 1
    $eqisin.IssuerId | Should -Be 'IN:EQISIN:INE009A01021'
    $eqisin.IssuerKeyBasis | Should -Be 'EQUITY_ISIN'
    $eqisin.SecurityId | Should -Be 'IN:ISIN:INE009A01021'
    $eqisin.ListingId | Should -Be 'IN:NSE:INFY:EQ:EQUITY'

    # the governed CIN-basis binding binds
    $cin = & $invokeIdentity $script:W10IdentityBindingDefinition (& $buildReport 'IN:CIN:L85110KA1981PLC013115' 'CIN') $capture
    $cin.Ok | Should -Be $true
    $cin.IssuerKeyBasis | Should -Be 'CIN'
  }

  It 'targeted: W10 qualification subject - refusal permitted for an insufficient-but-governed subject; revision binding gates sufficiency only' {
    $capture = [pscustomobject]@{
      CaptureId = 'STL-09-W11-SUBJECT1'
      PortfolioId = 'DHAN_PORTFOLIO'
      Revision = 4
      CapturedAt = '2026-12-02T18:00:00Z'
      InfyHoldingIndex = 1
      InfySecurityId = 'ISIN:INE009A01021:EQ'
    }
    $invokeIdentity = {
      param($Definition, $ReportObj, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11W10IdentityBinding -IdentityReport $ReportObj -Capture $Cap
    }
    $invokeQualification = {
      param($Definition, $Summary, $Binding, $Cap)
      . ([scriptblock]::Create($Definition))
      Test-StlW11W10Qualification -Summary $Summary -IdentityBinding $Binding -Capture $Cap
    }
    $buildReport = {
      param([string]$IssuerId, [string]$IssuerKeyBasis)
      [pscustomobject]@{
        items = @(
          [pscustomobject]@{
            raw = [pscustomobject]@{ 'securityIdentity.securityId' = 'ISIN:INE009A01021:EQ'; 'securityIdentity.isin' = 'INE009A01021'; 'symbol' = 'INFY' }
            binding = [pscustomobject]@{ issuerId = $IssuerId; issuerKeyBasis = $IssuerKeyBasis; securityId = 'IN:ISIN:INE009A01021'; listingId = 'IN:NSE:INFY:EQ:EQUITY' }
          }
        )
      }
    }
    $buildSummary = {
      param([object]$CaptureId, [object]$PortfolioRevision, [int]$AuthorisedInputs, [string]$QualifyExchange)
      [pscustomobject]@{
        asOf = '2026-12-02'
        portfolioId = 'DHAN_PORTFOLIO'
        resolvedSecurityId = 'ISIN:INE009A01021:EQ'
        identitiesBindingIssuerId = 'IN:CIN:L85110KA1981PLC013115'
        identitiesBindingIssuerKeyBasis = 'CIN'
        qualifyResponseStatus = 'QUALIFIED'
        qualifyResponseCompanyId = 'IN:CIN:L85110KA1981PLC013115'
        qualifyResponseSecurityId = 'ISIN:INE009A01021:EQ'
        captureId = $CaptureId
        portfolioRevision = $PortfolioRevision
        authorisedInputs = $AuthorisedInputs
        unauthorisedInputs = (115 - $AuthorisedInputs)
        requiredInputs = 115
        qualifyCallMade = $true
        qualifyRequestIsin = 'INE009A01021'
        qualifyRequestExchange = $QualifyExchange
        qualifyRequestSymbol = 'INFY'
        qualifyHttpStatus = 200
        qualifyResponseCaptured = $true
        qualifySucceeded = $true
        qualifySkipReason = ''
      }
    }
    $cinReport = & $buildReport 'IN:CIN:L85110KA1981PLC013115' 'CIN'
    $eqisinReport = & $buildReport 'IN:EQISIN:INE009A01021' 'EQUITY_ISIN'
    $cinBinding = & $invokeIdentity $script:W10IdentityBindingDefinition $cinReport $capture
    $eqisinBinding = & $invokeIdentity $script:W10IdentityBindingDefinition $eqisinReport $capture

    # unbound summary (as produced today): subject holds on the governed issuer; revision binding does not - actual execution stays impossible; refusal stays permitted
    $unbound = & $invokeQualification $script:W10QualificationDefinition (& $buildSummary '' $null 53 'NSE') $cinBinding $capture
    $unbound.SubjectOk | Should -Be $true
    $unbound.IssuerOk | Should -Be $true
    $unbound.SummarySubjectOk | Should -Be $true
    $unbound.QualificationCallOk | Should -Be $true
    $unbound.CountsOk | Should -Be $true
    $unbound.RevisionOk | Should -Be $false -Because 'the published summary carries no captureId/portfolioRevision; sufficiency is impossible until the operator binds them'
    $unbound.Sufficient | Should -Be $false
    $unbound.RefusalPermitted | Should -Be $true
    $unbound.QualifyResponseIssuerId | Should -Be 'IN:CIN:L85110KA1981PLC013115'
    $unbound.SummaryBindingIssuerId | Should -Be 'IN:CIN:L85110KA1981PLC013115'

    # bound summary (operator passes -CaptureId/-PortfolioRevision): revision gate opens; refusal still permitted at 53/115
    $bound = & $invokeQualification $script:W10QualificationDefinition (& $buildSummary 'STL-09-W11-SUBJECT1' 4 53 'NSE') $cinBinding $capture
    $bound.RevisionOk | Should -Be $true
    $bound.RefusalPermitted | Should -Be $true
    $bound.Sufficient | Should -Be $false -Because 'authorisedInputs 53 < requiredInputs 115'

    # authorised inputs at threshold: sufficiency opens; refusal is no longer permitted
    $sufficient = & $invokeQualification $script:W10QualificationDefinition (& $buildSummary 'STL-09-W11-SUBJECT1' 4 115 'NSE') $cinBinding $capture
    $sufficient.Sufficient | Should -Be $true
    $sufficient.RefusalPermitted | Should -Be $false

    # EQISIN-basis runtime binding never establishes a governed subject - refusal is not permitted and sufficiency is impossible
    $eq = & $invokeQualification $script:W10QualificationDefinition (& $buildSummary 'STL-09-W11-SUBJECT1' 4 115 'NSE') $eqisinBinding $capture
    $eq.SubjectOk | Should -Be $false
    $eq.IssuerOk | Should -Be $false
    $eq.RefusalPermitted | Should -Be $false
    $eq.Sufficient | Should -Be $false

    # a qualify request for a different exchange breaks the request binding
    $bse = & $invokeQualification $script:W10QualificationDefinition (& $buildSummary 'STL-09-W11-SUBJECT1' 4 115 'BSE') $cinBinding $capture
    $bse.QualificationCallOk | Should -Be $false
    $bse.SubjectOk | Should -Be $false
  }

  It '09-w11-execution.ps1 carries zero @(ConvertTo-StlJsonArray ...) wrappers - collections hydrate as ONE item' {
    @([regex]::Matches($script:W11Source, '@\(\s*ConvertTo-StlJsonArray', [System.Text.RegularExpressions.RegexOptions]::IgnoreCase)).Count | Should -Be 0 -Because 'the @() wrapper rewraps the single hydrated item and collapses collection cardinality in every validator'
    $script:W11Source | Should -Match 'holdings = ConvertTo-StlJsonArray -Value \$holdingsRaw' -Because 'Step-06 capture holdings hydrate directly'
    $script:W11Source | Should -Match 'inputLineage = ConvertTo-StlJsonArray -Value \$inputLineageRaw' -Because 'input lineage hydrates directly'
    $script:W11Source | Should -Match 'items = ConvertTo-StlJsonArray -Value \$itemsRaw' -Because 'W10 identity items hydrate directly'
  }
}
