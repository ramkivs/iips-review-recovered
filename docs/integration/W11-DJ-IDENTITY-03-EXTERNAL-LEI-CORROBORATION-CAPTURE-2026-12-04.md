# W11-DJ-IDENTITY-03 — Local Capture Route for IHCL LEI Evidence

**The capture route is prepared and nothing was captured. 0 documents obtained · 0 bytes archived · the LEI remains externally uncorroborated. `W-R4` remains open and the gate stays `NOT PASSED — GATE NOT ENTERED`.**

| Field | Value |
| :--- | :--- |
| Work item | `W11-DJ-IDENTITY-03` |
| Date | `2026-12-04` |
| Staging bundle | `evidence/real-issuer/W11-DJ-IDENTITY-03/` — manifest present, `documents/` empty by design |
| Capture helper | `iips-platform/scripts/w11-dj-identity-03-capture.ts` (`hash` · `entry` · `check`) |
| Enforced by | `iips-platform/scripts/w11-dj-identity-03-check.ts` — 41 checks |
| Existing schema | `HOSP-DOC-INTAKE-V1` — **unchanged**; no field, code or rule added |
| Target sources | Bloomberg LEI · IHCL application form · IHCL BRSR FY2025-26 · SEC EDGAR |

---

## 1. The question asked, and the answer

The instruction was to establish whether an existing script, manifest format and validation command already support operator-supplied external evidence capture, and to build the smallest compatible thing if not.

**The answer is split, and the split is the useful part.**

| Layer | Existing before this work item? | Verdict |
| :--- | :--- | :--- |
| Manifest format `HOSP-DOC-INTAKE-V1` | **Yes** — `intake.ts` | **Reusable unchanged.** Already carries `kind`, `provenance`, `sourceUrl`, `publishedAt`, `retrievedAt`, `declaration`, `attestation` |
| Validation command | **Yes** — `validateIntake`, `scripts/w11-dh-check.ts`, `scripts/w11-dj-intake.ts` | **Reusable unchanged.** Proven to accept four documents across three provenance classes |
| Schema for a mirror | **Yes** — `THIRD_PARTY_MIRROR` + Gate Owner attestation | **Reusable unchanged.** Covers Bloomberg and SEC |
| **Capture step** — file on disk → correct manifest entry | **No** | **Built here.** This was the gap |
| **Windows operator procedure** | **No** | **Written here** |

So: the *validation* route existed and could not be improved on; the *capture* route did not exist at all. Before this work item, an operator had to hand-compute a SHA-256, hand-count bytes, and hand-write a manifest entry — with a mistyped digest discovered only when the intake refused it.

## 2. Files inspected

| File | What it establishes |
| :--- | :--- |
| `src/qualification/observations/intake.ts` | The whole `HOSP-DOC-INTAKE-V1` contract: 5 document kinds, 3 provenance classes, 2 identity kinds, 40 refusal codes, `MIN_PRIMARY_BYTES = 2048` |
| `src/qualification/observations/index.ts` | Which of those are exported for script use |
| `scripts/w11-dh-intake.ts` | The reference validation command |
| `scripts/w11-dh-check.ts` | How refusals are re-run as assertions |
| `scripts/w11-dh-verify.ts` | The independent-recomputation pattern |
| `scripts/w11-dj-intake.ts` | The IHCL-specific invocation already in use |
| `evidence/real-issuer/W11-DH-HOSPITALITY-INTAKE-2026-12-04/README.md` | The only operator documentation that existed: 4 bullet points, `sha256sum`, Linux-oriented |
| `evidence/real-issuer/W11-DJ-IDENTITY-02/` | The empty `sources/` bundle awaiting exactly these files |
| `docs/integration/W11-DJ-IDENTITY-02-IHCL-ISSUER-IDENTITY-2026-12-04.md` | The `BLOCKER-IDENTITY-01` this route is meant to clear |

The documentation gap was concrete: the only operator instructions were **four bullets** in a bundle README, written for Linux (`sha256sum`), with no Windows equivalent and no worked example of a multi-document manifest.

## 3. What was reusable, and what had to change

### Reusable, unchanged, and verified as such

I tested a realistic four-document manifest against the real `validateIntake` before writing anything:

```
STATUS ACCEPTED  {"received":4,"accepted":4,"rejected":0}
  IHCL-IAR-FY2026    accepted=true   ANNUAL_REPORT       ISSUER_PRIMARY
  IHCL-AF-2026       accepted=true   REGULATORY_FILING   ISSUER_PRIMARY
  IHCL-BRSR-FY2026   accepted=true   REGULATORY_FILING   ISSUER_PRIMARY
  IHCL-SEC-2026      accepted=true   REGULATORY_FILING   THIRD_PARTY_MIRROR + attestation
issuer findings: 0
```

**No schema field was needed.** The four `lei` fields, `cin`, `registeredOffice`, `attestation`, `provenance`, `sourceUrl`, `publishedAt` and `retrievedAt` were all already there. The manifest format needed nothing added, and nothing was added.

### Changed

Two new scripts and one new bundle. **No existing file was modified except the tracker and this document.**

- `scripts/w11-dj-identity-03-capture.ts` — `hash`, `entry`, `check` subcommands, calling the existing exports.
- `scripts/w11-dj-identity-03-check.ts` — 41 assertions covering both "the route works" and "the route captured nothing".

The helper refuses four things before the intake ever sees them: a file below 2,048 bytes, a plaintext URL, an ungoverned document kind, and an unknown provenance class. All four refusals are re-run by the checker.

## 4. What this work item did not do, and why

**No PowerShell script was committed.** There is no `pwsh` in this environment, so a `.ps1` file would be shipped untested — and an untested download script is worse than a documented command, because it looks authoritative. The commands below are literal, short enough to verify by eye, and rely only on `Invoke-WebRequest` and `Get-FileHash`, which ship with Windows.

**Nothing was captured.** Every one of the four sources is on an unreachable host from here (`ECONNRESET` at TLS connect, measured in `W11-DJ-IDENTITY-02` and unchanged). Obtaining them requires a machine with egress.

## 5. The exact local Windows steps

Run these from the repository root in PowerShell. **There is no network access from this environment — this is the part only you can do.**

### Step 1 — create the directories

```powershell
cd <path>\to\iips-review-recovered
New-Item -ItemType Directory -Force evidence\real-issuer\W11-DJ-IDENTITY-03\documents | Out-Null
```

### Step 2 — download the four sources

Each line is independent; run the ones that succeed and note which failed.

```powershell
$B = "evidence\real-issuer\W11-DJ-IDENTITY-03\documents"

# 2.1 Bloomberg LEI Registry — save the page as PDF from the browser, NOT with Invoke-WebRequest.
#      A registrar page is rendered by JavaScript; Invoke-WebRequest returns the empty shell.
#      Open in a browser, print to PDF, save as:
#        $B\Bloomberg-LEI-33580076CH5SBY5HWA22.pdf
#      Then confirm it is not blank (it must be over 2048 bytes and show the LEI and legal name).

# 2.2 IHCL application form
Invoke-WebRequest -Uri "https://investor.ihcltata.com/files/Application_Form.pdf" `
  -OutFile "$B\IHCL-Application-Form.pdf" -UseBasicParsing

# 2.3 IHCL BRSR FY2025-26  — the most valuable of the four, see §6
Invoke-WebRequest -Uri "https://ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf" `
  -OutFile "$B\IHCL-BRSR-FY2025-26.pdf" -UseBasicParsing

# 2.4 SEC EDGAR — SEC requires a descriptive User-Agent or it returns 403
$UA = @{ "User-Agent" = "IIPS research <your-email@example.com>" }
Invoke-WebRequest -Uri "https://www.sec.gov/Archives/edgar/data/1100663/000100472626010064/primary_doc.xml" `
  -OutFile "$B\SEC-primary_doc-1100663.xml" -Headers $UA -UseBasicParsing
```

### Step 3 — confirm what you actually got

```powershell
Get-ChildItem $B -File | Where-Object Name -ne "README.md" |
  Select-Object Name, Length, @{n='SHA256';e={(Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower()}} |
  Format-Table -AutoSize
```

**Check every `Length`.** Under 2,048 bytes means an error page or a redirect body, not a document. The intake will refuse it, correctly, but better to know now.

If you prefer the repository's own tooling:

```powershell
cd iips-platform
npx tsx scripts/w11-dj-identity-03-capture.ts hash ..\evidence\real-issuer\W11-DJ-IDENTITY-03\documents\IHCL-BRSR-FY2025-26.pdf
```

### Step 4 — generate each manifest entry

For each file, one command. Substitute the real dates — **`--published` is the document's own date**, and retrieval must be on or after it.

```powershell
cd iips-platform

npx tsx scripts/w11-dj-identity-03-capture.ts entry `
  --bundle evidence/real-issuer/W11-DJ-IDENTITY-03 `
  --file documents/IHCL-BRSR-FY2025-26.pdf `
  --id IHCL-BRSR-FY2026 --kind REGULATORY_FILING `
  --fiscal-year FY2026 --period-start 2025-04-01 --period-end 2026-03-31 `
  --title "IHCL Business Responsibility and Sustainability Report FY2025-26" `
  --url https://ir.ihcltata.com/ihcl-brsr-fy-2025-26.pdf `
  --published 2026-05-11 --retrieved 2026-12-04 `
  --provenance ISSUER_PRIMARY `
  --by "Your Name" --role "Research operator"
```

That prints a ready-to-paste entry with the digest and byte count filled from the actual file. Repeat for:

| `--id` | `--file` | `--kind` | `--provenance` |
| :--- | :--- | :--- | :--- |
| `IHCL-AF-2026` | `documents/IHCL-Application-Form.pdf` | `REGULATORY_FILING` | `ISSUER_PRIMARY` |
| `IHCL-BRSR-FY2026` | `documents/IHCL-BRSR-FY2025-26.pdf` | `REGULATORY_FILING` | `ISSUER_PRIMARY` |
| `IHCL-SEC-2026` | `documents/SEC-primary_doc-1100663.xml` | `REGULATORY_FILING` | `THIRD_PARTY_MIRROR` |
| `IHCL-BBG-LEI` | `documents/Bloomberg-LEI-33580076CH5SBY5HWA22.pdf` | `REGULATORY_FILING` | `THIRD_PARTY_MIRROR` |

**The two `THIRD_PARTY_MIRROR` entries need you as Gate Owner.** Add, to each of those two entries:

```powershell
  --attestation-reference "W11-DJ-IDENTITY-03 chain of custody: downloaded <date> by <name>"
```

A mirror without a Gate Owner attestation is refused with `MIRROR_NOT_ATTESTED` — a hash proves the file did not change, not that the issuer published it.

### Step 5 — validate before committing

```powershell
npx tsx scripts/w11-dj-identity-03-capture.ts check --bundle evidence/real-issuer/W11-DJ-IDENTITY-03
```

Exit `0` means every document was accepted and the issuer block resolved. Exit `1` prints each finding with its code. **Do not work around a finding by editing the manifest until it passes** — each code names a real defect.

### Step 6 — commit

```powershell
cd ..
git add evidence/real-issuer/W11-DJ-IDENTITY-03
git commit -m "W11-DJ-IDENTITY-03: operator-supplied external corroboration for IHCL"
git push origin arena/04f25b84-iips-review-recovered
```

## 6. Which of the four matters most

**The BRSR.** The 348-page annual report already in the repository was searched exhaustively for `33580076CH5SBY5HWA22` and **the LEI appears nowhere in it**. The BRSR is the IHCL document most likely to print its LEI next to its CIN.

If it does, the LEI moves from *"operator-supplied and well-formed"* to *"printed by the issuer"* — which is precisely the gap `W11-DJ-IDENTITY-02` could not close. That single document is worth more than the other three combined.

**Bloomberg is the weakest link.** A JavaScript-rendered registry page captured with `Invoke-WebRequest` yields an empty shell that passes the 2,048-byte floor on length alone but contains none of the content. Print it from a browser and *look at the result* before submitting it.

## 7. What clearing this blocker would and would not change

Even if all four arrive and validate tomorrow:

| Question | Changes? |
| :--- | :--- |
| Is the LEI corroborated by an external record? | **YES** — `BLOCKER-IDENTITY-01` would clear |
| Is the issuer observation-qualified? | **NO** — still 3 of 9 inputs, still one fiscal year |
| Is there an observation record? | **NO** |
| Is the issuer certified or registered? | **NO** — no registry entry, no certification constant |
| Is the gate entered? | **NO** — `E-06` unsatisfied |
| Is `W-R4` open? | **YES, still open** |

Identity corroboration is one blocker out of four. It is worth clearing because it is the cheapest, not because it is the last.

## 8. Test results

| Suite | Result |
| :--- | :--- |
| `w11-dj-identity-03-check` | **PASS (41)** |
| `w11-dj-identity-02-verify` | **PASS (39)** |
| `npm test` | see tracker |
| `npm run test:iid` | see tracker |

The checker proves both halves: that the helper hashes correctly (reproducing the known digest of the real filing, `6c6e745b…4428d`), that it refuses four bad inputs, that its output is accepted by the unmodified intake — **and** that the committed bundle is still empty, that `identity-02` still records `NOT_PERFORMED` and `identityVerifiedExternal: false`, and that no status was upgraded because a tool now exists.

## 9. Current status

**Route: PREPARED.** **Evidence: NOT CAPTURED (0 documents, 0 bytes).** **LEI: well-formed, externally uncorroborated.** **Observation-qualified: NO.** **Certified: NO.**

Nothing in this work item is evidence. What exists is a governed way to turn four downloads into evidence without a mistyped digest, and a clear statement of which download matters most.
