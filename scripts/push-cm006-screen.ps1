# push-cm006-screen.ps1
# CM-006 print-screen custody for W11-EV-CAPITAL-MARKETS-CM006-SCREEN-INTAKE.
# Pure ASCII (Windows PowerShell 5.1 safe). Run from repo root.
#
# PHASE 1 (default): download candidate ARs to cm006screen-downloads\ and screen their
#   text for entity market-share prints (python/PyMuPDF if available, else manual checklist).
# PHASE 2 (-Commit): copy PASS slots only into the intake bundle raw\ folder, print SHA-256
#   pins, commit and push branch evidence/capital-markets-cm006screen-raw.
#
# BEFORE PHASE 1: fill every $null URL below from the issuer annual-reports listing page
#   (see cm006-screen-worksheet.md). BEFORE PHASE 2: edit $PassSlots to the PASS verdicts.
#
# Usage:
#   powershell -File scripts\push-cm006-screen.ps1
#   powershell -File scripts\push-cm006-screen.ps1 -Commit

param([switch]$Commit)
$ErrorActionPreference = 'Stop'

$Root     = Split-Path $PSScriptRoot -Parent
$DlDir    = Join-Path $Root 'cm006screen-downloads'
$Bundle   = Join-Path $Root 'evidence\real-issuer\W11-EV-CAPITAL-MARKETS-CM006-SCREEN-INTAKE'
$RawDir   = Join-Path $Bundle 'raw'
New-Item -ItemType Directory -Force -Path $DlDir | Out-Null

# --- Candidate AR URLs (operator: confirm/fill $null entries from listing pages) ---
$Urls = [ordered]@{
  'NIPPONINDIA_FY25' = 'https://mf.nipponindiaim.com/AboutUs/FinancialReports/FinancialReports/Nippon-Life-India-Asset-Management-Limited-Annual-Report-2024-2025.pdf'
  'NIPPONINDIA_FY24' = $null   # OPERATOR_CONFIRM: mf.nipponindiaim.com FinancialReports listing
  'NIPPONINDIA_FY26' = $null   # OPERATOR_CONFIRM: same listing
  'ABSLAMC_FY24'     = $null   # OPERATOR_CONFIRM: mutualfund.adityabirlacapital.com/shareholders/annual-reports
  'ABSLAMC_FY25'     = $null   # OPERATOR_CONFIRM: same listing
  'ABSLAMC_FY26'     = $null   # OPERATOR_CONFIRM: same listing
  'ICICIPRUAMC_FY24' = $null   # OPERATOR_CONFIRM: icicipruamc.com/investor-relations/annual-reports
  'ICICIPRUAMC_FY25' = $null   # OPERATOR_CONFIRM: same listing
  'ICICIPRUAMC_FY26' = $null   # OPERATOR_CONFIRM: same listing
  'UTIAMC_FY24'      = $null   # OPERATOR_CONFIRM: UTI AMC investor relations / BSE AR filing
  'UTIAMC_FY25'      = $null   # OPERATOR_CONFIRM: same source
  'UTIAMC_FY26'      = $null   # OPERATOR_CONFIRM: same source
}

# --- Phase 2 PASS list: OPERATOR EDIT after Phase-1 screening (slot IDs as keys above) ---
$PassSlots = @(
  # e.g. 'NIPPONINDIA_FY25', 'ABSLAMC_FY25'
)

function Invoke-Phase1 {
  foreach ($slot in $Urls.Keys) {
    $url = $Urls[$slot]
    $dest = Join-Path $DlDir ($slot + '.pdf')
    if (-not $url) {
      Write-Host "[SKIP] $slot : URL not set (fill from listing page, see worksheet)"
      continue
    }
    if (Test-Path $dest) { Write-Host "[OK]   $slot : already downloaded"; continue }
    Write-Host "[GET]  $slot : $url"
    Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing
  }

  Write-Host ''
  Write-Host '--- Screening downloaded PDFs ---'
  $py = Get-Command python -ErrorAction SilentlyContinue
  if (-not $py) {
    Write-Host 'python not found: screen manually - open each PDF, Ctrl-F for: market share ; closing ; end of period'
    Write-Host 'Record per slot: share % + basis words + page | closing pair Y/N | standalone P&L Y/N'
    return
  }
  $screenPy = Join-Path $DlDir 'screen.py'
  $code = @'
import pathlib, re, sys
try:
    import fitz
    opener = lambda p: [pg.get_text() or "" for pg in fitz.open(p)]
except Exception:
    from pypdf import PdfReader
    opener = lambda p: [(pg.extract_text() or "") for pg in PdfReader(str(p)).pages]
def ctx(t, m, w=150):
    s = max(0, m.start()-w); e = min(len(t), m.end()+w)
    return " ".join(t[s:e].split())
d = pathlib.Path(__file__).parent
pats = {"SHARE": re.compile(r"market share", re.I), "CLOSE": re.compile(r"closing|end of period", re.I)}
for pdf in sorted(d.glob("*.pdf")):
    try:
        pages = opener(pdf)
    except Exception as ex:
        print(pdf.name, "OPEN-ERROR", ex); continue
    nonempty = sum(1 for t in pages if t.strip())
    print("\n###", pdf.name, len(pages), "pp, text", nonempty)
    if nonempty == 0:
        print("  SCAN/TEXTLESS -> verdict FAIL_TEXT_LAYER"); continue
    for label, pat in pats.items():
        shown = 0
        for i, t in enumerate(pages):
            if shown >= 5: break
            m = pat.search(t)
            if m:
                print(" [" + label + "] pdfp" + str(i+1) + ": ..." + ctx(t, m)[:320])
                shown += 1
        if shown == 0: print(" [" + label + "] NO HITS")
'@
  Set-Content -Path $screenPy -Value $code -Encoding Ascii
  python $screenPy | Tee-Object -FilePath (Join-Path $DlDir 'screen-output.txt')
  Write-Host ''
  Write-Host 'Screen output saved to cm006screen-downloads\screen-output.txt'
  Write-Host 'Now record verdicts in cm006-screen-verdicts.json (see worksheet), then Phase 2.'
}

function Invoke-Phase2 {
  if ($PassSlots.Count -eq 0) {
    throw 'Phase 2 aborted: $PassSlots is empty. Edit the PASS list in this script after screening.'
  }
  New-Item -ItemType Directory -Force -Path $RawDir | Out-Null
  $pins = @()
  foreach ($slot in $PassSlots) {
    $src = Join-Path $DlDir ($slot + '.pdf')
    if (-not (Test-Path $src)) { throw "PASS slot file missing: $src" }
    $dst = Join-Path $RawDir ($slot + '.pdf')
    Copy-Item $src $dst -Force
    $h = (Get-FileHash $dst -Algorithm SHA256).Hash.ToLower()
    $pins += "$slot  $h  $((Get-Item $dst).Length) bytes"
  }
  Write-Host '--- SHA-256 pins (paste into your reply) ---'
  $pins | ForEach-Object { Write-Host $_ }
  Push-Location $Root
  try {
    git checkout arena/47606b7c-iips-review-recovered 2>$null | Out-Null
    git checkout -B evidence/capital-markets-cm006screen-raw | Out-Null
    git add 'evidence/real-issuer/W11-EV-CAPITAL-MARKETS-CM006-SCREEN-INTAKE/raw'
    git commit -m 'CM006 screen custody: PASS-slot AMC annual reports (screen-first leg)'
    git push origin evidence/capital-markets-cm006screen-raw
    git checkout arena/47606b7c-iips-review-recovered | Out-Null
    Write-Host 'Phase 2 done: branch evidence/capital-markets-cm006screen-raw pushed.'
  } finally {
    Pop-Location
  }
}

if ($Commit) { Invoke-Phase2 } else { Invoke-Phase1 }
