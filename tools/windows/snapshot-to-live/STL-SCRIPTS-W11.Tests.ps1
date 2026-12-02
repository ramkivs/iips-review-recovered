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

  # Match the production safeguard: a same-named module from another checkout can shadow the
  # sibling module in a long-lived PowerShell 5.1 session. Remove loaded copies, then import the
  # exact package module globally so child function scopes can resolve its exported commands.
  foreach ($loadedModule in @(Get-Module -Name 'STL-HELPERS' | Where-Object { $null -ne $_ })) {
    $loadedModule | Remove-Module -Force -ErrorAction SilentlyContinue
  }
  $script:HelpersModule = Import-Module -Name $script:HelpersPath -Force -Global -PassThru -DisableNameChecking
}

Describe 'STL W11 package-evidence runtime regression (PowerShell 5.1)' {
  It 'normalizes empty, singleton, and multiple JSON arrays without nesting their members' {
    $emptyInput = [System.Array]::CreateInstance([object], 0)
    $emptyEntries = @(ConvertTo-StlJsonArray -Value $emptyInput)
    $emptyEntries.Count | Should -Be 0

    $singleEntry = [pscustomobject]@{ path = 'single.txt' }
    $singleEntries = @(ConvertTo-StlJsonArray -Value ([object[]]@($singleEntry)))
    $singleEntries.Count | Should -Be 1
    ($singleEntries[0] -is [System.Array]) | Should -Be $false
    (Get-StlProp -Object $singleEntries[0] -Name 'path') | Should -Be 'single.txt'

    $secondEntry = [pscustomobject]@{ path = 'second.txt' }
    $multipleEntries = @(ConvertTo-StlJsonArray -Value ([object[]]@($singleEntry, $secondEntry)))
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
    $manifestFilesFromDisk = @(ConvertTo-StlJsonArray -Value (Get-StlProp -Object $manifestFromDisk -Name 'files'))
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
}
