# Run locally in Windows PowerShell 5.1 or PowerShell 7.
# Example: .\push-consumer-evidence.ps1 -RepositoryUrl 'https://github.com/OWNER/REPO.git'
# The repository must be one you are authorised to update. This script creates and pushes a NEW branch.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$RepositoryUrl,
  [string]$ArchiveRoot = 'G:\W05_Filings\consumer_e04',
  [string]$Branch = 'evidence/consumer-e06-2026-12-13',
  [string]$BaseBranch = 'main',
  [string]$CloneDirectory = (Join-Path $env:TEMP ('consumer-e06-evidence-' + [guid]::NewGuid().ToString('N')))
)
$ErrorActionPreference = 'Stop'
$files = @'
[
  {
    "path": "corrections/MARICO/FY2023-24/ANNUAL_REPORT/Marico_Annual_Report_FY24.pdf",
    "sha256": "03cb0db78289cdda4ffcd4b4e9f14f3b444a52a4fd64d6265578180fa9857595"
  },
  {
    "path": "corrections/MARICO/FY2024-25/ANNUAL_REPORT/AR_27099_MARICO_2024_2025_U_24072025194510.pdf",
    "sha256": "c2ef1ec3e5e3bdcd165e064bdb31cc7210d35efc310b0f651a19ced87d26a4fb"
  },
  {
    "path": "corrections/MARICO/FY2025-26/ANNUAL_REPORT/Marico_Annual_Report_FY26.pdf",
    "sha256": "7ea5e097b415f4fa226d32cad95cdc6435a88c58e43c2db10d4de7b31103ec4f"
  },
  {
    "path": "docs/ASIAN_PAINTS/FY2022-23/ANNUAL_REPORT/Asian-Paints-rev-ar-22-23.pdf",
    "sha256": "cebefec81e52cdf70faf42af3e3b95ab1bbaed0e6e175569e82d8002c89b0c11"
  },
  {
    "path": "docs/ASIAN_PAINTS/FY2023-24/ANNUAL_REPORT/AR_24066_ASIANPAINT_2023_2024_3105202418521.pdf",
    "sha256": "9a1375324a65d21104e91597c2a8c974f29da03c6e275c47456eb9ee3f317858"
  },
  {
    "path": "docs/ASIAN_PAINTS/FY2024-25/ANNUAL_REPORT/Asian_Paints_IR_2024-25.pdf",
    "sha256": "471b651edb68fdb43fc052a871cac50a05482249ddbc701d4393e637e14c458b"
  },
  {
    "path": "docs/ASIAN_PAINTS/FY2025-26/ANNUAL_REPORT/Asian-Paints-rev-ar-25-26.pdf",
    "sha256": "7942f47f19840fb48002729b245fc8477a022717fbddc4cd863e5a8eb2586359"
  },
  {
    "path": "docs/AVENUE_SUPERMARTS/FY2024-25/ANNUAL_REPORT/dmart-annual-report-2024-25.pdf",
    "sha256": "f5badec3455877b19c1638a043dae08936bc5f479c5537ab3e296f3d64317019"
  },
  {
    "path": "docs/BRITANNIA/FY2022-23/ANNUAL_REPORT/Annual_Report_2022_23_988ac4516b.pdf",
    "sha256": "f8a1ed521b658b24eecdcc897ceef7127508b525a73c5875eb673c38c40f2ddc"
  },
  {
    "path": "docs/BRITANNIA/FY2022-23/RESULTS_RELEASE/b5ffaa45-8800-4261-9d4d-d09c55154283.pdf",
    "sha256": "50e6e16cd6d649a216af90a5e52f3a9fd5f532fa04a08b97fe04abdbca382db3"
  },
  {
    "path": "docs/BRITANNIA/FY2023-24/ANNUAL_REPORT/BRITANNIA_Annual_Report_2023_24_18_07_2024_Final_01_High_1_8d1bc38e58.pdf",
    "sha256": "2d57301f8f927f01f1ba29b3b91107c9ca21a5e4c518447e660dab2f993b56c8"
  },
  {
    "path": "docs/BRITANNIA/FY2023-24/RESULTS_RELEASE/Outcome_Signed_03052024202342.pdf",
    "sha256": "d6da274f3b52cd51766055b86bd0fd069112f36ea273b866df846f08865839fe"
  },
  {
    "path": "docs/BRITANNIA/FY2024-25/ANNUAL_REPORT/B_Il_Annual_Report_for_FY_2024_25_b6d95d1717.pdf",
    "sha256": "7beb4f068f51ee4e4efca4b6146355faa8ad66eef49973a920f2649e387a5f80"
  },
  {
    "path": "docs/BRITANNIA/FY2024-25/RESULTS_RELEASE/Intimation_of_Final_Dividend_pdf_43b8412ff2.pdf",
    "sha256": "9219805bcdda850fc308d74051b311144f4ade3f05100e08f51bf7377066a9c3"
  },
  {
    "path": "docs/BRITANNIA/FY2025-26/ANNUAL_REPORT/AR_32044_BRITANNIA_2025_2026_A_8821120_16092026190351.pdf",
    "sha256": "5af1b6c1b6519339fc64720a7d7747d2e773263265ba67118270d1d4ada4a461"
  },
  {
    "path": "docs/BRITANNIA/FY2025-26/RESULTS_RELEASE/BRITANNIA1_07052026204613_Outcome.pdf",
    "sha256": "09fac77f22888c966d3b92a6e19d3b51e07082d69b7c536b54dac91084cde8bb"
  },
  {
    "path": "docs/DABUR/FY2022-23/ANNUAL_REPORT/dabur-report-complete.pdf",
    "sha256": "714d03444081f534146cbfd8b55e1173a4554f405f1127b0526275c4ed85b4b4"
  },
  {
    "path": "docs/DABUR/FY2023-24/ANNUAL_REPORT/Annual_20Report_202023-24.pdf",
    "sha256": "2bf69a09dcad74cb68412234e0bf333a4dbd10da8d10939544c8c0b83db48a62"
  },
  {
    "path": "docs/DABUR/FY2024-25/ANNUAL_REPORT/dabur-india-annual-report-2024-25.pdf",
    "sha256": "3767d5d09cc94e453543a4f4333187fd317ab03ac40e2122ee937436e4e85ae3"
  },
  {
    "path": "docs/DABUR/FY2025-26/ANNUAL_REPORT/dabur-annual-report-2025-26.pdf",
    "sha256": "e2677edfd9cc5a5035df98140ab2b8b54ab6c463d3456dca12d9c1980c9391b3"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2022-23/ANNUAL_REPORT/dbf3868a-97f3-43ed-b5ce-47e83261fdc4.pdf",
    "sha256": "f437de00ba2c7d2fa16ab86db347e8d941048ede1922cbf30f0651eb08792311"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2023-24/ANNUAL_REPORT/02d8d87d-90ce-4191-8b3f-4167267aee8a.pdf",
    "sha256": "ffb3d9f6bde2d6fa5882011ad4d394f1d6ddbdfcd3d6080617d652a90fa10595"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2024-25/ANNUAL_REPORT/hul-integrated-annual-report-2024-25.pdf",
    "sha256": "2f8288b1afc9dcd8771e7d0b7f3a4418992ccf2ac2a38898f3a3d44ce56b82a8"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2025-26/ANNUAL_REPORT/annual-report-2025-26.pdf",
    "sha256": "98219f80b28472d4d11c893274e0537b5098c98f34dcc30c7f905db3cb7a929b"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2025-26/INVESTOR_PRESENTATION/hul-mq-26-and-fy-26-results-presentation.pdf",
    "sha256": "1aaa879c7c41d3da690f1010c5f7e650cadadaf4d4ea0332cc5dd381442590c0"
  },
  {
    "path": "docs/HINDUSTAN_UNILEVER/FY2025-26/RESULTS_RELEASE/HINDUNILVR_30042026102743_OutcomeofBoardMeeting30042026signed.pdf",
    "sha256": "6dfddecd098fad0cdc5f992c255141601deb5db2b7a5a6053641fbb150e9decd"
  },
  {
    "path": "docs/JUBILANT_FOODWORKS/FY2024-25/ANNUAL_REPORT/jubilant-foodworks-annual-report-2024-25.pdf",
    "sha256": "35a92f90cd4c241df7b293dd851ff2d4f83026536533e57dccefab6be79aa82e"
  },
  {
    "path": "docs/MARICO/FY2022-23/ANNUAL_REPORT/Marico_Annual_Report_2024_Final.pdf",
    "sha256": "27899772b157b52082a23d43c11e559867115b5e26487147321839943a284c95"
  },
  {
    "path": "docs/NESTLE_INDIA/FY2024-25/ANNUAL_REPORT/Nestlé-India-AR-2024-25.pdf",
    "sha256": "b49092b9f95b3814fad4fc25c90615c80cca4827649ab3e994da22db1373afd4"
  },
  {
    "path": "docs/NESTLE_INDIA/FY2025-26/ANNUAL_REPORT/65cd4ca1-41a5-4526-b920-66b4133a4e5a.pdf",
    "sha256": "07b4c191fe120dde26d0561f7d82fc47382871a1163dea4bc4d0bb1e14bc6b1e"
  }
]
'@ | ConvertFrom-Json
function Invoke-Git {
  param([Parameter(ValueFromRemainingArguments=$true)][string[]]$GitArgs)
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) { throw "git failed (exit $LASTEXITCODE): git $($GitArgs -join ' ')" }
}
try {
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Git is not installed or not in PATH.' }
  if (Test-Path -LiteralPath $CloneDirectory) { throw "Clone directory already exists; choose an unused -CloneDirectory: $CloneDirectory" }
  & git check-ref-format --branch $Branch | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Invalid branch name: $Branch" }
  if ($Branch -eq $BaseBranch) { throw 'Evidence branch must differ from the base branch.' }
  $total = [long]0
  foreach ($item in $files) {
    $source = Join-Path $ArchiveRoot ($item.path -replace '/', '\')
    if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Missing file: $source" }
    $file = Get-Item -LiteralPath $source
    if ($file.Length -ge 100000000) { throw "File meets or exceeds GitHub's 100 MB file limit: $source ($($file.Length) bytes). Do not use this script for it; choose an approved external-storage or Git LFS approach." }
    $hash = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($hash -ne $item.sha256) { throw "SHA-256 mismatch: $source`nExpected: $($item.sha256)`nActual:   $hash" }
    $total += $file.Length
    Write-Host "Verified: $($item.path)"
  }
  Write-Host ("Verified {0} PDFs; total {1:N1} MiB." -f $files.Count, ($total / 1MB))
  Write-Host 'Reminder: repository readers can access every branch. Confirm repository visibility before proceeding.'
  $answer = Read-Host "Type PUSH to create '$Branch' and push these files to '$RepositoryUrl'"
  if ($answer -cne 'PUSH') { Write-Host 'Cancelled. No clone or push was made.'; return }
  # ls-remote exit 2 means no such remote ref; authentication/network errors must not be mistaken for that.
  & git ls-remote --exit-code --heads $RepositoryUrl "refs/heads/$Branch"
  $remoteStatus = $LASTEXITCODE
  if ($remoteStatus -eq 0) { throw "Remote branch already exists: $Branch. No force-push or overwrite was attempted." }
  if ($remoteStatus -ne 2) { throw "Unable to check the remote branch (git exit $remoteStatus). Check repository access and authentication." }
  Invoke-Git clone --branch $BaseBranch --single-branch -- $RepositoryUrl $CloneDirectory
  Invoke-Git -C $CloneDirectory switch -c $Branch
  $destinationRoot = Join-Path $CloneDirectory 'evidence\consumer-e06-source-archive'
  if (Test-Path -LiteralPath $destinationRoot) { throw "Destination already exists in base branch: $destinationRoot" }
  foreach ($item in $files) {
    $source = Join-Path $ArchiveRoot ($item.path -replace '/', '\')
    $destination = Join-Path $destinationRoot ($item.path -replace '/', '\')
    $parent = Split-Path -Parent $destination
    New-Item -ItemType Directory -Path $parent -Force | Out-Null
    Copy-Item -LiteralPath $source -Destination $destination
    $copiedHash = (Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($copiedHash -ne $item.sha256) { throw "Copied file hash mismatch: $destination" }
  }
  Invoke-Git -C $CloneDirectory add -- 'evidence/consumer-e06-source-archive/'
  Invoke-Git -C $CloneDirectory diff --cached --check
  Invoke-Git -C $CloneDirectory commit -m 'Archive Consumer E-06 source documents'
  # Normal push only: if the remote branch appears in the meantime, a non-fast-forward push fails.
  Invoke-Git -C $CloneDirectory push --set-upstream origin "refs/heads/${Branch}:refs/heads/${Branch}"
  Write-Host "Done. Branch: $Branch"
  Write-Host "Files: evidence/consumer-e06-source-archive/ (docs and corrections retained)"
  Write-Host "Separate local clone retained at: $CloneDirectory"
} catch {
  Write-Error ("Stopped: " + $_.Exception.Message)
  Write-Host "If a clone was created, it was retained for inspection: $CloneDirectory"
  exit 1
}
