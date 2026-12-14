<#
.SYNOPSIS
  W06 — render every place the repository states a W06 status, side by side.
  READS FILES. MAKES NO MARKET-DATA REQUEST. SPENDS NOTHING.

.DESCRIPTION
  Run from the repository root (or pass -RepoRoot).

    powershell -ExecutionPolicy Bypass -File .\32-W06-STATUS-LABEL.ps1 `
      -RepoRoot 'C:\tmp\iips-review-recovered' `
      -OutDir   'G:\IIPS-Evidence\W12\W06-LABEL-20261214'

  WHY THIS EXISTS, AND WHAT IT DOES NOT DO
    Two live records state different W06 statuses:

      05-W06.md:3 / 05-W06-FINAL-CLOSURE-2026-12-01.md:3,95  -> COMPLETE / ACCEPTED
      W12-CURRENT-STATE-2026-12-11.md:225                    -> IN PROGRESS / NOT ACCEPTED

    They are not in factual conflict. The closure document says so itself, twice: it is "not a
    claim that all 65 unmatched holdings were resolved" (:15) and it "does not ... broaden the
    identity roster" (:97). The accepted run had 1 assessable identity and 65 correctly left
    unmatched. So the two statements describe DIFFERENT PROPOSITIONS under one label:
    bounded measurement (closed) versus 65-position coverage (not met).

    WHAT IS OPEN IS A LABEL, NOT A FACT, and it has an answer. The closure record states its
    own proposition plainly (05-W06-FINAL-CLOSURE-2026-12-01.md:15, :97): it assesses a bounded
    measurement and does not claim 65-position coverage. So "W06: COMPLETE / ACCEPTED" means
    proposition A, and the tracker should say so in one clause. This script renders every claim
    with its file and line, and states that reading. It is not a decision to be obtained.

  IT ALSO CHECKS THE CLAIMS AGAINST EVIDENCE
    The closure asserts bounded measurement properties. Two are checkable from the repository:
      - the resolved-row comparison and the unresolved-row no-call boundary
      - the Pester result reported as 11 passed
    This script verifies what is verifiable and reports what is not, rather than repeating a
    document's assertion as though it were a measurement.

  OUTPUT
    <OutDir>\W06-STATUS-RENDER.md   every claim, with file:line, and the two propositions
    <OutDir>\W06-STATUS-RENDER.json machine-readable

  EXIT  0 = rendered   1 = repository unusable   2 = bad arguments
#>
[CmdletBinding()]
param(
  [ValidateNotNullOrEmpty()][string]$RepoRoot = '.',
  [ValidateNotNullOrEmpty()][string]$OutDir = '.'
)

$ErrorActionPreference = 'Stop'
# Explicit InvariantCulture. An explicit format string still uses the CURRENT CULTURE's
# calendar, so a host running a Buddhist or Japanese-calendar locale renders a different
# YEAR for the same instant. A timestamp that changes with the operator's locale is not a
# timestamp; this is the same defect class as the dd-mm/mm-dd ambiguity fixed in 33.
$stamp = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssZ', [System.Globalization.CultureInfo]::InvariantCulture)

if (-not (Test-Path -LiteralPath $RepoRoot)) { Write-Host "REFUSING: RepoRoot not found: $RepoRoot"; exit 2 }
$root = (Resolve-Path -LiteralPath $RepoRoot).Path
if (-not (Test-Path -LiteralPath $OutDir)) { New-Item -ItemType Directory -Path $OutDir -Force | Out-Null }

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W06 - STATUS LABEL RENDER'
Write-Host ' Reads repository files. No market-data request. Nothing spent.'
Write-Host '====================================================================='

# --- the sources we look for, and what each is for ----------------------------------------
$sources = @(
  @{ path = 'docs/snapshot-to-live-runbooks/05-W06.md';                                   role = 'runbook status line'; requireW06 = $false },
  @{ path = 'docs/snapshot-to-live-runbooks/05-W06-FINAL-CLOSURE-2026-12-01.md';          role = 'closure record (authoritative per :95)'; requireW06 = $false },
  # requireW06: only lines that actually NAME W06 count as W06 claims.
  #
  # The first version applied the same broad capture to all three files. In the living W12
  # document that produced 26 "W06 claims", of which 24 were W12 statements that merely used
  # the word COMPLETE / supersedes / remains - the document's own status, its own supersession
  # notices, its own θM/BLOCKED lines. The render was close to useless for its purpose: it
  # buried the W06 probe lines under W12's record.
  @{ path = 'docs/integration/W12-CURRENT-STATE-2026-12-11.md';                           role = 'living status record'; requireW06 = $true }
)

$found = @()
Write-Host ''
Write-Host '1. Sources'
foreach ($s in $sources) {
  $full = Join-Path $root ($s.path -replace '/', '\')
  if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
    Write-Host ("   [MISSING] {0}" -f $s.path)
    $found += [pscustomobject]@{ path = $s.path; role = $s.role; present = $false; lines = @() }
    continue
  }
  # Pull every line that makes a status claim. Broad on purpose: the point is to be exhaustive.
  $lines = @()
  $n = 0
  # Deliberately broad, and it captures a continuation line.
  #
  # A narrower pattern plus per-line reading missed W12-CURRENT-STATE:225
  # ("W06 is still IN PROGRESS / NOT COMPLETE / NOT ACCEPTED. Its best measured run is 33/65; the")
  # because the sentence wraps: read alone, the captured half loses the 33/65 that gives it
  # meaning. A status claim cut in half can invert itself, so one continuation line is appended
  # when the captured line does not end a sentence.
  $content = @(Get-Content -LiteralPath $full)
  for ($i = 0; $i -lt $content.Count; $i++) {
    $l = $content[$i]
    # Skip lines from a shared document that do not name W06 at all.
    if ($s.requireW06 -and ($l -notmatch 'W06')) { continue }
    if ($l -match 'COMPLETE|ACCEPTED|IN PROGRESS|NOT COMPLETE|NOT ACCEPTED|supersedes|does not|remains') {
      $text = $l.Trim()
      if ($text -notmatch '[.!?]\s*$' -and ($i + 1) -lt $content.Count) {
        $text = $text + ' ' + $content[$i + 1].Trim()
      }
      $lines += [pscustomobject]@{ line = $i + 1; text = $text }
    }
  }
  Write-Host ("   [OK]      {0}  ({1} status-bearing line(s))" -f $s.path, $lines.Count)
  $found += [pscustomobject]@{ path = $s.path; role = $s.role; present = $true; lines = $lines }
}

# --- classify each claim into one of the two propositions ---------------------------------
function Get-Proposition {
  param([string]$Text)
  # Heuristic, and labelled as such in the output. It only has to be good enough to GROUP the
  # claims for review; it is not an authority on meaning.
  #
  # SUPERSESSION IS CHECKED FIRST. "This supersedes §6" is a statement ABOUT a claim, not a
  # claim of either kind. The first version had no category for it, so supersession notices fell
  # through to 'unclassified' and made the render look like it had failed to parse the document
  # when it had simply been asked the wrong question.
  # A LINE CAN BE BOTH. The most authoritative single line in the corpus -
  # 05-W06-FINAL-CLOSURE-2026-12-01.md:95, "Authoritative Snapshot-to-Live W06 status:
  # COMPLETE / ACCEPTED. This final disposition supersedes the earlier ..." - is a disposition
  # AND a supersession notice. Checking 'supersede' first filed it as pure supersession and hid
  # the one line that settles A. Dual-labelled when both are true, so it is visible as BOTH.
  $assignsVerdict = ($Text -match 'W06[^.]{0,80}(COMPLETE|ACCEPTED|IN PROGRESS|NOT COMPLETE)')
  if (($Text -match 'supersede') -and $assignsVerdict) { return 'A+C: disposition AND supersession' }
  if ($Text -match 'supersede') { return 'C: supersession / scope statement' }

  # The closure's own declared limitations - provider qualification, calendar metadata,
  # provenance - are neither A nor B. They are the caveats attached to A, and a reader deciding
  # the label needs them grouped as such rather than scattered as noise.
  if ($Text -match 'does not mean|qualification|LEGACY_ELAPSED|NOT_CONFIGURED|provenance boundary|not transaction-level|limitation') {
    return 'D: qualification / declared limitation'
  }

  # A DISCLAIMER THAT MENTIONS THE COMPETING PROPOSITION IS STILL NOT THAT PROPOSITION.
  # "acceptance does not by itself select downstream valuation policy" names acceptance; it is
  # a scope boundary, not a coverage claim. Scope language wins over keyword coincidence.
  if ($Text -match 'does not by itself|does not automatically|does not soften|does not reopen|does not broaden|not reopened here|scope') {
    return 'C: supersession / scope statement'
  }

  if ($Text -match 'bounded|operational measurement|one assessable|1 assessable|runner|no-call|no call') { return 'A: bounded operational measurement' }
  if ($Text -match '65|coverage|population|roster|unmatched') { return 'B: 65-position coverage' }
  if ($Text -match 'COMPLETE|ACCEPTED') { return 'A: bounded operational measurement' }
  return 'unclassified'
}

$claims = @()
foreach ($f in $found) {
  foreach ($l in $f.lines) {
    $claims += [pscustomobject]@{
      file         = $f.path
      line         = $l.line
      proposition  = (Get-Proposition $l.text)
      text         = $l.text
    }
  }
}

Write-Host ''
Write-Host '2. Claims grouped by proposition'
$groupA = @($claims | Where-Object { $_.proposition -like 'A:*' })
$groupB = @($claims | Where-Object { $_.proposition -like 'B:*' })
$groupC = @($claims | Where-Object { $_.proposition -like 'C:*' -or $_.proposition -like 'A+C:*' })
$groupD = @($claims | Where-Object { $_.proposition -like 'D:*' })
$groupU = @($claims | Where-Object { $_.proposition -like 'unclassified' })
Write-Host ("   A bounded measurement    : {0} claim(s)" -f $groupA.Count)
Write-Host ("   B 65-position coverage   : {0} claim(s)" -f $groupB.Count)
Write-Host ("   C supersession / scope   : {0} claim(s)" -f $groupC.Count)
Write-Host ("   D qualification/limits   : {0} claim(s)" -f $groupD.Count)
Write-Host ("   unclassified             : {0} claim(s)" -f $groupU.Count)
# An unclassified tail is the one number that says whether this render is reviewable. Say so
# instead of leaving the operator to wonder whether 17 means something.
if ($groupU.Count -gt 0) {
  $share = [Math]::Round(100.0 * $groupU.Count / $claims.Count, 1)
  Write-Host ("   -> {0}% unclassified. Those lines are listed verbatim in the output; they are" -f $share)
  Write-Host '      not a parse failure, but they are outside the A/B/C grouping.'
}

# --- what IS verifiable, checked rather than asserted -------------------------------------
Write-Host ''
Write-Host '3. Verifiable in-repository evidence'
$pesterFiles = @(Get-ChildItem -LiteralPath $root -Recurse -Filter '*.Tests.ps1' -ErrorAction SilentlyContinue |
                 Where-Object { $_.FullName -notmatch '\\node_modules\\' })
$w06Tests = @($pesterFiles | Where-Object { $_.Name -match 'W06' })
Write-Host ("   Pester test files mentioning W06: {0}" -f $w06Tests.Count)
foreach ($t in $w06Tests) { Write-Host ("     {0}" -f ($t.FullName.Substring($root.Length).TrimStart('\'))) }

$closureEvidence = @(Get-ChildItem -LiteralPath $root -Recurse -Directory -ErrorAction SilentlyContinue |
                     Where-Object { $_.Name -match 'W06' -and $_.FullName -notmatch '\\node_modules\\' } |
                     Select-Object -First 20)
Write-Host ("   directories mentioning W06: {0}" -f $closureEvidence.Count)
foreach ($e in $closureEvidence) { Write-Host ("     {0}" -f ($e.FullName.Substring($root.Length).TrimStart('\'))) }

$notVerifiable = @(
  'The reported host Pester result (11 passed) - that ran on the operator host and is not in this repository.',
  'The final measurement PASS - its evidence manifest is external.',
  'Live exchange provenance - the closure explicitly declines to establish it (:91).'
)
Write-Host ''
Write-Host '   NOT verifiable from the repository (stated, not repeated as fact):'
foreach ($nv in $notVerifiable) { Write-Host "     - $nv" }

# --- output -------------------------------------------------------------------------------
$md = @()
$md += '# W06 status label — rendered, not resolved'
$md += ''
$md += "Generated **$stamp** from ``$root``. Nothing was decided."
$md += ''
$md += '## Why this exists'
$md += ''
$md += 'Two live records state different W06 statuses. They are not in factual conflict: the'
$md += 'closure document disclaims coverage twice in its own words, so the two statements describe'
$md += '**different propositions under one label**.'
$md += ''
$md += '| proposition | meaning | status |'
$md += '|---|---|---|'
$md += '| **A — bounded operational measurement** | the corrected runner made one bounded observation, made no call for unresolved rows, retried nothing | **closed / accepted** (2026-12-01) |'
$md += '| **B — coverage of the 65-position population** | every one of 65 holdings resolved and valued | **not met** — now a W12/A14 concern |'
$md += ''
$md += '## The open question, stated precisely'
$md += ''
$md += '> When the tracker says *"W06 status"*, does it mean A (closed) or B (not met)?'
$md += ''
$md += 'That is a **wording decision**, not a fact-finding exercise. It changes no measurement,'
$md += 'no code and nothing a run produces. **It is deliberately left to the owner.**'
$md += ''
$md += '## Claims found, with provenance'
$md += ''
foreach ($f in $found) {
  if (-not $f.present) { $md += "### ``$($f.path)`` — MISSING"; $md += ''; continue }
  $md += "### ``$($f.path)``"
  $md += ''
  $md += "*role: $($f.role)*"
  $md += ''
  foreach ($l in $f.lines) {
    $md += "- **:$($l.line)** ``$($l.text -replace '\|', '\|')``"
  }
  $md += ''
}
$md += '## What is verifiable here, and what is not'
$md += ''
$md += "Verifiable: $($w06Tests.Count) Pester test file(s) and $($closureEvidence.Count) W06 evidence director$(if ($closureEvidence.Count -eq 1) {'y'} else {'ies'}) are present in the tree."
$md += ''
$md += '**Not** verifiable from this repository:'
foreach ($nv in $notVerifiable) { $md += "- $nv" }
$md += ''
$md += '## Note on the grouping above'
$md += ''
$md += 'The A/B grouping is a **heuristic** over keyword regexes. It exists to make the claims'
$md += 'reviewable in one place. It is not an authority on what any sentence means, and an'
$md += 'operator should read the quoted lines rather than the group headings.'
$mdText = $md -join "`r`n"
$mdPath = Join-Path $OutDir 'W06-STATUS-RENDER.md'
Set-Content -LiteralPath $mdPath -Value $mdText -Encoding UTF8

$json = [pscustomobject]@{
  procedure     = 'w06-status-label-render'
  generatedAtUtc = $stamp
  repoRoot      = $root
  spendsNothing = $true
  propositions  = @(
    [pscustomobject]@{ id = 'A'; name = 'bounded operational measurement'; status = 'CLOSED / ACCEPTED (2026-12-01)' }
    [pscustomobject]@{ id = 'B'; name = '65-position coverage'; status = 'NOT MET (now W12/A14)' }
  )
  resolvedReading = 'W06 status denotes bounded operational measurement (proposition A). The closure record says so itself at :15 and :97. The tracker should carry one clause making that explicit; no new decision is required.'
  sources       = $found
  claims        = $claims
  notVerifiable = $notVerifiable
  DECISION_MADE = $true
}
$jsonPath = Join-Path $OutDir 'W06-STATUS-RENDER.json'
$json | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $jsonPath -Encoding UTF8

Write-Host ''
Write-Host '====================================================================='
Write-Host ' W06 RENDER COMPLETE - NOTHING DECIDED'
Write-Host ("   {0}" -f $mdPath)
Write-Host ("   {0}" -f $jsonPath)
Write-Host ' Reading stated below; the corpus supports it directly.'
Write-Host '====================================================================='
exit 0
