# Banking V3 Q2 FY27 local delta publication

> **Current local-test path:** The older status notes below are historical and references to an
> unconditional execute gate are superseded. The delegated exact-input decision is registered.
> The current publisher performs a dry run, verifies a dataset/identity backup immediately before
> a dataset-only write, and evaluates persisted issuer-only V3. It does not change identity,
> promote securities, update external pins, or establish corporate-action coverage. The local
> owner route in the reviewed source does not use an externally configured execution pin.
> Other consumers, if any, are outside this path. Stop readers and writers before execution.
> Use the delivered local-test package and its verified run/restore scripts; no manual hash edits.

This is an owner-asserted, local-personal-use path. It is not independent financial validation.

## Owner's instruction and its scope

The owner has instructed the agent to move forward for a **single-user application, with no
production deployment or distribution**. Treat this as permission to continue preparing and,
when the other prerequisites have actually been satisfied, carry out the requested local
workflow. This statement does not claim redistribution rights, authenticate third-party data,
verify issuer identity or action coverage, or supply missing financial facts. It is not itself a
registered, exact-byte input decision and does not identify a security proposal or Q2 delta by
content. Do not use it as an authorization registry entry or manufacture such a decision before
the actual proposal and source-backed delta exist. The owner-locked result remains a previously
unverified engineering calibration, not financial validation or certification.

The owner has also specified a dry run, a backup immediately before any real write, the governed
writer and compatible identity/pin handling, no manual hashes, no A13 or scoring changes and no
V1 fallback. Single-user scope does not make the separate on-disk publications atomic or prove
which consumer pins are installed. The execution-disabled gate remains in place until the actual
identity, authorization, coordinated update and recovery prerequisites below are established.
The old dataset and its authorization references remain intact. The delta must name the exact
base dataset identity and bind four standalone discrete Q2 periods to four evidence rows.
The delta may not contain statement observations or a market close. NPA and NIM definitions,
and PCR/coverage percentage and basis, must cite source captures in the delta. Missing core
inputs or attestations are reported before publication; an issuer's customer-assets NPA ratio
must not be represented as advances-based. Q3-only caveats do not apply to Q2.

**Not ready to run on the real dataset:** this change does not supply a completed delta or a
registered admission record for one. A new exact-byte operator decision must be recorded and
registered in `authorizationRecords.ts` for the actual delta. The record must admit the digest
computed by `bankingV3DeltaInput`; neither a hand-edited manifest nor an unrelated prior decision
admits new inputs. Include real capture dates and `retrievedLater` flags, not guessed dates.
The present SBI Q2 source review has not established both NPA denominators.

`iips-platform/src/investment/cli/prepare-banking-v3-q2-draft.ts` can assemble an
**unauthorized draft** once reviewed claims exist. Its review JSON has exactly `schema`
(`IIPS_BANKING_V3_Q2_SOURCE_REVIEW_V1`), `periods`, `evidence` and `definitions`; it derives
the base identity from the verified dataset rather than accepting a hand-entered hash. It
checks four issuer bindings, period and evidence structure, required core fields and captured
basis references. By default it writes nothing; optional `--output` exclusively creates a new
`banking-v3-q2fy27-delta.json` outside the dataset. This does not verify the actual source
claims, create a decision, change staged security statuses or authorize publication. A real
review file does not yet exist. Prepare the delta against the *resulting* governed dataset after
security admission, not the earlier dataset: no silent rebasing is allowed. For advance review,
`iips-platform/src/investment/cli/inspect-banking-v3-combined-candidate.ts` accepts a verified
base dataset, explicit operator-supplied identity source, four reasons, date and Q2 source-review
JSON. It computes the proposed security candidate in memory and binds the Q2 draft to that
intermediate content identity. It only prints a preview: it creates no artifact, decision, backup,
identity installation, pin change or dataset write. The preview cannot establish source truth,
authorization, a compatible pin update, or operational safety. No complete real source-review
JSON or admissible identity source set is currently available. A later real operation must prove
the installed intermediate content exactly matches the preview and must pass all existing gates.
For an explicitly incomplete review, the same read-only CLI accepts `--allow-incomplete`
as its final argument. It preserves null values and their mask reasons, reports the unresolved
publication gaps, and labels the entire output `COMBINED_PARTIAL_REVIEW_NOT_AUTHORIZED_OR_PUBLISHED`.
Blank unresolved basis references are reported as gaps; they are not invented. This mode is
not publication dry-run, does not score or write, and does not alter publication policy. All four issuer rows and the normal structural bindings are still required; reviewed
source claims and an eligible identity source are not supplied by the tool.

From the repository root on Windows, once those prerequisites exist and platform dependencies
are installed:

```powershell
.\scripts\publish-banking-v3-q2.ps1 -DryRun -Delta <path-to-banking-v3-q2fy27-delta.json> -AuthorizationRecord <path-to-registered-record> -AsOf <YYYY-MM-DD>
```

Dry-run is the default and writes nothing. It prints the candidate payload and both identities.
**`-Execute` is currently disabled in the implementation**, even if preflight passes. The identity/pin
update and rollback must first be established and tested; do not run a real publication. After a
future reviewed change enables it, stop other writers: this tool has no cross-process lock.
The existing execution implementation is designed to verify a timestamped sibling backup, uses the existing atomic writer, recomputes
coverage when the original report has no separate population, reloads the dataset, and evaluates
the persisted owner-locked V3 route once per bank. Evaluation refusals remain refusals: V1 is
never substituted. Valuation remains masked without an eligible post-publication close.

The current disabled publisher describes a **dataset-only** backup. Its rollback text is not a
complete identity, dataset and consumer-pin recovery procedure. Do not use it as a production
runbook or restart consumers based on dataset verification alone. A coordinated backup, trusted
receipt, restore and verification process for every affected component remains to be established.
Do not copy files piecemeal or hand-edit digests.

The test suite exercises the actual writer, reader, backup, reload and V3 evaluations with synthetic
fixtures while replacing both the admission boundary and the execution-disabled identity gate in that orchestration test. Separate authorization
tests check the real closed registry and rejection of unadmitted bytes. This is not an end-to-end
admission test of the real four-bank delta.

## Remaining end-to-end blockers

The earlier safety tooling and synthetic tests are preparation, not evidence that deployment is
near completion. The work remaining includes:

1. **Q2 source and admission:** assemble real four-bank evidence with verified period, scope,
   definitions, publication and capture chronology. Establish SBI's standalone NPA denominator
   basis or retain both cells masked under the explicit policy above. Construct and register a decision for the actual exact delta bytes; no such delta or
   decision currently exists. The 48 review rows are withheld or otherwise not admitted, not a
   finding that every lead is factually wrong.
2. **Two distinct identity states:** establish admissible four-bank identity records and listing/
   corporate-action evidence for the requested as-of. Separately establish whether and how the
   installed dataset's four `STAGED_NOT_ADMITTED` securities can be governed into an assessable
   state. The current evidence-only Q2 delta **cannot change security records**; it preserves
   them and rejects a `securities` field. Successful identity-roster provisioning alone would
   not change dataset security statuses. No status promotion is authorized by this document.
   A new read-only candidate builder and exact-byte authorization preflight now provide a
   possible *future* path for this specific status transition. The builder requires the four
   exact staged securities, a base-version match, matching identity-source versions, eligible
   identity declarations, active listings and declared action coverage; it changes no other
   dataset records. These checks do not authenticate the declarations, prove action coverage or
   install anything. The authorization preflight retains the old inputs and rights references
   and asks the existing closed registry to admit the proposal's actual bytes; it creates no
   decision and does not override constraints from earlier records. No qualifying real proposal,
   registered security decision or identity source is supplied. Neither module is connected to a
   real writer, so this is not an instruction to use the candidate. The security candidate changes
   the dataset version: the later Q2 delta must bind to that resulting version and have its own
   proper admission. It must never be silently rebased.

   `iips-platform/src/investment/cli/prepare-banking-v3-security-proposal.ts` can derive
   proposal versions from a verified dataset and an explicitly supplied identity source, with
   four separately supplied operator reasons. It refuses missing or ineligible declarations,
   unread records and stale base identities. By default it writes nothing; optional `--output`
   creates a new `banking-v3-security-admission.json` outside both input trees without
   overwriting an existing file. That artifact is **not an admission or a decision**. This
   command cannot turn the excluded review-only sources into eligible records or prove their
   action coverage. The required real identity sources and separate registered decision still
   do not exist, so the output option is not yet an instruction for the installed dataset.
   `iips-platform/src/investment/cli/inspect-banking-v3-security-authorization.ts` can
   later check a supplied proposal and decision against the existing registry and verified base
   without writing either input. The required exact record and admissible identity sources do
   not currently exist; this CLI does not create them or install the candidate.
3. **Schema mismatch to review:** the supplied dataset contains `STAGED_NOT_ADMITTED`, while the
   current `InstrumentStatus` TypeScript union lists only `ASSESSABLE`, `OUT_OF_SCOPE` and
   `INELIGIBLE`. The verified reader returns the supplied value; do not silently coerce it or
   treat a type annotation as an admission decision. Regression tests model the observed value;
   a separately reviewed compatible lifecycle path is still required.
4. **Consumer compatibility and recovery:** identify actual deployed consumers and any external
   pins, and implement and test coordinated identity/dataset/pin update and restoration with
   protected backup receipt custody. The current paired receipt verifier and rollback exercises
   are read-only or synthetic; no production cross-resource transaction is established.
5. **Real preflight and execution:** only after those prerequisites exist, run the governed dry
   run against the installed dataset, verify an immediate backup, then use the approved writer
   and report persisted V3 outcomes. A dry run currently requires the actual admitted delta and
   decision; there is no ready-to-run package today.

Missing post-publication closes remain masked, so valuation is not expected to be populated from
this Q2 delta. A non-assessable dataset security also masks price-bound V3 valuation, even if a
matching price were later present. An issuer-only V3 execution can still have non-valuation
pillars; this is not a promise of a score or permission to bypass identity for portfolio execution.

## Source-review findings (not admitted)

Physical PDF page numbers below are for the supplied intake under
`evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/<issuer>/Q2FY27_2026-09-30/`.
They do not establish capture time, source rights, or admission.

| Issuer | Advances-based NPA review | Coverage review |
| --- | --- | --- |
| HDFC Bank | `HDFC_Bank_Q2FY27_Results.pdf` p.1: 1.11% gross NPAs/gross advances and 0.37% net NPAs/net advances. | `HDFC_Bank_Q2FY27_Presentation.pdf` p.20: specific PCR 67%; ex-agriculture 70%. |
| ICICI Bank | `ICICI_Bank_Q2FY27_Results.pdf` p.2, footnote 1: 1.23% gross non-performing advances (net of write-off)/gross advances and 0.31% net non-performing advances/net advances. These are not the presentation's customer-assets ratios. | `ICICI_Bank_Q2FY27_PressRelease.pdf` p.3: 75.0% on non-performing loans. |
| SBI | `SBI_Q2FY27_Results.pdf` p.2 reports 1.39% gross and 0.36% net ratios but the displayed labels do not establish their denominators. Keep both advances-basis attestations unresolved. | `SBI_Q2FY27_Results.pdf` p.6: 74.43%; 91.83% including AUCA. |
| AU SFB | `AU_SFB_Q2FY27_Results.pdf` p.2: 1.99% gross NPAs/gross advances and 0.81% net NPAs/net advances. | `AU_SFB_Q2FY27_Presentation.pdf` p.9: 60% excluding technical write-offs; 83% including them. |

## Identity distinction discovered during review

There are two different dataset digests in this repository, and they are **not interchangeable**:

- `computeContentDigest` is the governed, order-insensitive manifest dataset identity.
- `datasetContentDigest` hashes the exact execution content using another canonicalization;
  `expectedDatasetDigest` in the W11 execution API expects this second digest, not the manifest identity.

The verified supplied base copy has manifest identity
`sha256:4ec0741e2a1683c9ed4b2b062071f6a03ae779aed5dc37f82c517b785bd30b9f`
and execution identity
`sha256:1cb08f3bfae90739135e954c2f512ceeca3c9d6bcb54a79bf53522e9b0864cfb`.
The user's confirmation that H: has not changed is an operator statement, not an independent
verification of the installed files. Do not paste either digest into runtime files. The three
issuer/listing/corporate-action roster files under `investment/identity` are a third, separate
identity concern: their pinning and sources cannot be inferred from either dataset digest.

The simulated publisher now computes the execution digest from the verified readback and passes
it into execution qualification. This is an in-process consistency check, **not** an update of
any installed consumer pin. A consumer may hold its expected digest elsewhere, and the correct
installed pin target, compatibility and transactional rollback remain unknown. The real
execution gate therefore refuses all writes until that is resolved; there is no override flag.
All four bank securities in the supplied base copy are `STAGED_NOT_ADMITTED`. Their status has
not been changed and portfolio qualification may refuse them; no score is promised.

A separate synthetic Q2 orchestration regression now exercises the **issuer-only** persisted V3
route with all four dataset securities still `STAGED_NOT_ADMITTED`. It substitutes both the
registered-decision check and the unconditional real-write gate in the test; the actual governed
writer/reloader then leaves all four statuses unchanged. Three complete synthetic issuers return
V3 results with valuation masked, while the synthetic SBI row with masked core NPAs is withheld.
This proves that status promotion is not intrinsically required for that particular issuer-only
synthetic evaluation. It is **not** proof that a staged holding can be resolved or assessed in a
portfolio, does not establish identity/action coverage or an installed consumer pin, and does
not authorize a write. The real source rows and exact decision remain unadmitted and no real
score is implied.

SBI's FY26 annual report is available on the separate `evidence/banking-ar-intake-raw` branch
at `evidence/real-issuer/W11-EV-BANKING-AR-INTAKE/raw/SBIN_FY26_Annual_Report.pdf`.
Physical p.243 explicitly labels FY26 “Gross NPA to Gross Advances” 1.49% and “Net NPA to Net
Advances” 0.39%. The supplied Q2 FY27 results p.2 repeats those same 31 March 2026 comparatives
next to the September 2026 1.39%/0.36% ratios. This is meaningful prior-period corroboration,
but the Q2 table does not itself label either denominator or confirm the basis stayed unchanged.
No Q2 SBI denominator has been admitted by inference. The retrieved annual report matches the
existing annual-intake manifest hash; that match alone is not independent authentication of origin.

#### Recheck of the banking raw evidence branch

At `evidence/banking-ar-intake-raw` commit `df7e2bc5f76cb6b696af4f7d92cbb7a16b55d252`,
the SBI-named raw PDFs comprise FY24–FY26 annual reports and Q3FY26–Q2FY27 quarterly
results/presentations. The Q2 folder contains `SBI_Q2FY27_Results.pdf` and
`SBI_Q2FY27_Presentation.pdf`, and their Git blobs are identical to the copies in this checkout.
Their local SHA-256 hashes are respectively
`1e8201a5ebb4ad3fbbb84aa7e4f4018f2ac0d1e3333092214aef7cec063c637e` and
`4826c3bb8364d46a06398fe45f8c7609f35288fd337737b5bd56e5e9b0a946a2`. A hash or Git blob
match identifies bytes, not the issuer origin or capture date. The supplied presentation has 47
physical pages. An extraction search found the relevant NPA material on pp.6, 9, 13, 29, 30,
and 45; the five textless pages were visually checked and are section/closing slides. The
results have 32 physical pages; p.2 was visually checked because its extracted text is garbled.
That page labels the Q2 values simply as “% of gross NPAs” and “% of net NPAs,” without
explicitly identifying the denominators. The presentation labels them gross/net NPA ratios,
also without explicit Q2 denominator definitions in the located passages. This is a bounded
review of the available files and located text, not a claim that no other source exists. The
FY26 annual report's definition and matching prior-period comparative remain corroboration,
not direct confirmation of the Q2 definition. No Q2 admission follows from this recheck.

**Remediation:** obtain an issuer or exchange filing explicitly defining both September 2026
standalone denominators, retain its real retrieval date and exact source reference, and review it
against the same standalone quarter before filling either field. A November 3 [ETV Bharat
report](https://www.etvbharat.com/en/business/sbi-second-quarter-profit-jumps-14-per-cent-to-rs-23038-crore-enn26110303859)
independently describes GNPA as 1.39% of gross advances, but describes the NNPA denominator only
as “advances”. A separate November 3 [Hindu BusinessLine report](https://www.thehindubusinessline.com/money-and-banking/sbi-reports-14-increase-in-q2fy27-standalone-net-profit-at-23038-cr/article71660139.ece)
explicitly describes 1.39% of gross advances and 0.36% of net advances alongside standalone
results. This is a stronger secondary corroboration, but its basis is not attributed to an
identifiable primary filing page; it must not be represented as primary issuer evidence or
admitted without the source and chronology review. If the basis cannot be established,
leave the relevant cells explicitly masked: the locked scorer withholds the composite when GNPA
or NNPA is absent, rather than fabricating a score. A synthetic regression tests that outcome.
This does not itself authorize a partial Q2 publication. The publication preflight remains strict
by default. An explicit `--allow-masked-sbi-npa` CLI option (`-AllowMaskedSbiNpa` in the
PowerShell wrapper) permits **only** SBI GNPA and/or NNPA to remain null with nonblank mask
reasons; blank source references for those masked fields are reported as unavailable rather
than synthesized. A nonblank reference that does not match a capture remains a refusal. All
other required fields and issuer/source bindings remain subject to the normal checks. The exact
partial delta still requires its own registered admission decision; an unrelated decision cannot
be reused. The dry-run and any future published result explicitly report the chosen policy. When
such persisted SBI inputs reach the locked scorer, its composite is withheld and no V1 fallback
is used. The real execute gate remains unconditionally closed; no real decision, eligible identity,
source-complete delta, compatible pin update or coordinated restore is created by this option.
Synthetic tests substitute authorization and the live gate solely to exercise the real writer,
reload, and four V3 evaluations, with SBI unavailable and no synthetic score exposed.

### Additional Q2 source leads (review only)

SBI's [September 2026 Pillar 3 disclosure](https://sbi.bank.in/documents/17826/34672/03112026_FINAL+P3D-DFs+SEPT+2026+DTD+03112026.pdf/9b5820ae-4ee2-ae35-71b3-38c7274a8ec4?download=true&t=1793704099625&version=1.0), printed p.22, explicitly labels 1.39% gross NPAs to gross advances and 0.36% net NPAs to net advances. However, it is **consolidated** regulatory scope, excluding insurance entities, joint ventures and non-financial entities, and reports gross NPAs of ₹74,049.42 crore and net NPAs of ₹18,790.11 crore. These differ from the supplied standalone results. Matching rounded ratios do not establish standalone denominators. This web-extracted lead is not a locally captured, authenticated filing attachment, and the standalone Q2 basis remains unresolved.

The supplied AU Q2 Pillar 3 PDF in the Phase 1 sidecar snapshot has physical p.2 listing CET I 16.81% and total capital adequacy 18.54%. The adjacent receipt **claims** a 2026-12-29 capture; it is later than the 2026-12-13 review date and the 2026-12-24 study ceiling. Treat it as a review lead, not proof of historical availability, an admissible capture, or authorization. The earlier row-assessment export's statement that no local bytes were available describes that export, not this subsequently supplied sidecar. No assessment rows or eligibility gates have been changed.

### Repository consumer and rollback review

The checked-in owner research handler reads the verified dataset afresh per request and calls
`prepareEngineExecution` without an `expectedDatasetDigest`; it does not load the identity
triple in that handler. This describes that specific repository route, not every deployed
consumer. The execution APIs permit callers to supply an expected digest, and external processes,
configuration, cached snapshots and deployed versions have not been inspected. Therefore it
would be unsafe to conclude there is no external pin or no need for a coordinated update.

#### Operator observations from the installed Windows environment (not an attestation)

The operator reported a bounded literal search under `H:\IIPS\runtime` with no matches
(1,055 files examined, 42 exclusions, no read errors, not truncated). The same search of
the launcher-specified application checkout found only the execution API files and an execution
test (3,562 examined, 4,744 exclusions), while the market-data checkout found no matches
(2,628 examined, 1,734 exclusions); neither search had read errors or truncation. These are
operator-reported observations, not a complete consumer inventory. They exclude dependencies,
other naming, process arguments and environment values, and do not establish an active pin or
its absence. The reported application commit was `1c8c13cfef5970f6a2b19522b6bdd0713eb46e23`.
The operator also compared the on-disk banking research route and execution `execute.ts`,
`inputs.ts` and `types.ts` against the PR review checkout: all four matched when ignoring line
endings. This does not establish the code loaded by running processes or rule out another caller.
The launcher is reported to use the managed `-StartServices` path; **do not rerun it as an
inspection**: it stops and starts services. No live pin-update or coordinated restore has been
established by these observations, so the real-publication gate remains closed.

For a bounded local investigation, `scripts/inspect-banking-v3-pin-mentions.ps1 -SearchRoot
<directory>` looks for the literal `expectedDatasetDigest` in selected configuration and code
file extensions. It reports relative paths only, not matching lines or pin values. It is read-only
and skips dataset, identity, backup, `.git` and dependency directories, links, oversized files,
and other extensions, with limits on entries, files and depth. Review `excludedEntries`,
`readErrors` and `truncated`. This is a lead finder, not proof that a found configuration is used;
absence of matches cannot prove absence of a pin. It does not inspect running processes,
environment variables, code outside the selected tree or other pin names. A narrowly scoped
Windows CI fixture is configured for the PowerShell wrapper and synthetic backup/recovery CLI;
it is not a test of the installed Windows runtime or of coordinated publication.

The governed identity provisioner and dataset writer are separate publication operations, not
one transaction. Identity publication swaps individual files; a live reader can observe an
intermediate state. A safe eventual plan must quiesce all affected readers, verify backed-up
identity and dataset bytes, perform both governed updates plus any proven consumer pin update,
verify the complete readback, and restore the full prior set on failure before restarting readers.
These are requirements, not an implemented or tested cross-resource transaction. No bank statuses
or corporate-action coverage are inferred from the provisioner's schema validation.

A repository review exposed identity-provisioner rollback gaps for an interruption while moving
old files and for an interrupted first publication. The provisioner now tracks files actually
moved or installed, with regression tests for both cases, and refuses to overwrite existing
recovery markers. This improves in-process failure handling only: it is not crash-safe atomic
coordination, a concurrency lock, an installed backup, or proof that all rollback paths work.
The real Q2 publication gate remains closed.

`bankingV3BackupVerification.ts` is a **read-only building block**, tested on synthetic
fixtures, for comparing an existing dataset/identity pair with separately supplied copies.
It checks both governed readers and complete file trees including auxiliary files, refuses
links and overlapping directories, and repeats scans to detect some concurrent changes. It
creates no copies, restores nothing, does not discover consumer pins, and cannot prove that
consumers are stopped or that a backup will remain unchanged. It is not connected to the Q2
publisher and is not permission to make or install a real backup. A matching comparison now
returns a machine-generated receipt of the two complete trees. A second read-only function can
compare the saved trees with that receipt after the live trees have changed; tests include valid
but substituted governed files and changed auxiliary files. No digest needs manual entry. **The
receipt is not signed or self-authenticating:** a substituted receipt and backup can match.
A separate read-only explicit-file verifier can compare one operator-specified configuration file
with its independent backup alongside the dataset/identity pair, and later compare all three
against a retained receipt. It rejects symlinks, hard links, overlapping trees, file mismatch and
configuration files larger than 1 MiB. Synthetic tests exercise pin substitution before the
mock restore touches live test files. It neither finds consumers nor establishes that the chosen
file is their active pin; it does not parse or update configuration, lock readers, create a backup,
restore files, or establish receipt custody. Its receipt contains a file digest and must be treated
as sensitive. Multiple pin files or non-file pin stores are not covered. This is not yet wired to
publication and is not a Windows-tested transaction or a replacement for a complete recovery plan.
The read-only `iips-platform/src/investment/cli/inspect-banking-v3-pin-backup.ts` exposes
`compare` (explicit `--dataset`, `--identity`, `--backup-dataset`, `--backup-identity`,
`--pin-file`, `--backup-pin-file`) and `saved` (`--backup-dataset`, `--backup-identity`,
`--backup-pin-file`, `--receipt`) modes. The first prints a result containing a `receipt` object; it never writes it. The
second reads that object (not the enclosing result) from an independently retained JSON file. Choose and protect the receipt path yourself;
its custody and origin are not verified. This CLI is useful only after identifying an actual
file-backed consumer pin and making the backups; it cannot establish either prerequisite.

An explicit backup creator now exists at
`iips-platform/src/investment/cli/create-banking-v3-backup.ts`. It requires `--execute`,
`--dataset`, `--identity`, `--pin-file` and `--backup-dir`; the last path must be a new folder
under an existing parent. It copies the dataset, identity and one identified file-backed pin,
then verifies them together and prints a sensitive receipt for independent safekeeping. The
backup itself may contain private data or credentials; ensure the destination and receipt have
appropriate access controls. Requested POSIX permissions do not establish Windows ACLs. It never
replaces an existing backup. A failed copy leaves the new folder for inspection rather than
removing it. Synthetic tests exercise it with a test-only stopped-consumer restore. This is a
**component, not an end-to-end production procedure**: it does not find pins, stop consumers,
ensure exclusive access, protect the receipt, update anything, or restore files. The exact
installed configuration, multiple or non-file pins and Windows behavior remain unverified.
Do not run it for a real write until the missing publication and recovery prerequisites are
satisfied and reviewed. The creator is not connected to the disabled Q2 publisher.

`iips-platform/src/investment/cli/prepare-banking-v3-recovery-copy.ts` can materialize a
receipt-verified dataset/identity/pin backup into a **new, separate** recovery directory. It
checks that the backup, recovery and supplied live paths are disjoint and does not alter live
files. It checks the recovery copy against the retained receipt before returning. It takes
`--execute`, `--dataset`, `--identity`, `--pin-file`, `--backup-dataset`, `--backup-identity`,
`--backup-pin-file`, `--recovery-dir` and `--receipt`. This is not a restore operation: replacing
live files still needs a separately reviewed, tested coordinator. A valid copy plus a substituted
receipt can pass; the receipt must be independently protected. Synthetic tests use disposable
folders and do not establish Windows behavior or active consumer pins.

Independent receipt custody and verification, pin discovery, stopped consumers, Windows
operation and restore orchestration remain unimplemented. None of these helpers is connected
to real Q2 publication.

A separate **synthetic-only** test rehearses identity publication, dataset publication and a
made-up consumer pin in a disposable temporary directory, followed by restoration after a
simulated failure at each step. It checks that invalid dataset or identity backups are refused
before its test-only restore touches the simulated runtime. It also demonstrates that a valid
but substituted identity backup can pass the governed loader: byte integrity against an
independently protected prior receipt remains necessary. The synthetic rehearsal now tests the
receipt comparison, but keeps the receipt only in test memory. The mock pin is not evidence about the
installed consumer. The test assumes stopped consumers and uses destructive test scaffolding;
it is neither a production coordinator nor a safe restore procedure. Real coordination,
crash recovery, pin discovery, independent receipt custody and Windows behavior remain open.

### Four-bank identity observations during a future dry run

Once a delta and its authorization exist, the dry-run preview reads the sibling governed identity
triple and reports the four banks' dataset and roster status declarations, instrument types,
foreign-issuer flags, alternate-key matches, date-active listing counts, and declared action
coverage counts for the requested as-of date. Coverage checked on a later UTC calendar date is
counted separately. If the triple is unavailable, the preview says so with issue codes. These
are observations, not a resolution, admission or publication gate. In particular, a listing
whose date is a staging anchor does not become proven by being counted, and a coverage
attestation is a declaration rather than independently verified completeness. The report does
not discover consumer pins, check every conflict, or change the unconditional write refusal.
No real four-bank authorization or delta currently exists, so this is not an instruction to run
it now.

## Read-only installed runtime inspection

Once the PR review clone contains `scripts/inspect-banking-v3-runtime.ps1` and the platform
has dependencies installed, run from the repository root:

```powershell
.\scripts\inspect-banking-v3-runtime.ps1
```

The script reads the dataset through its manifest verifier and the three governed identity
files through their loader. It reports both dataset digest types, identity source versions and
counts, and only the four banks' issuer/security/period/evidence statuses. It does not load or
print holdings, scan consumer configuration or processes, execute scoring, authorize inputs,
write a report, or change any files. A zero process exit only means the inspection ran: the JSON
`dataset.state` and `identity.state` must be read explicitly. `externalConsumerPin` is always
`NOT_INSPECTED`; a valid identity source set and its versions do not prove the pin a running
consumer uses or establish corporate-action coverage. Inspection does not enable publication.

### Owner-reported inspection and next review-only check

The operator's Windows JSON reports verified dataset readback matching the supplied base, and
an available identity set with 65 issuers, 65 securities, 66 listings and zero recorded actions.
It reports zero **exact** bank issuer/security matches. The reported canonical listing-map
version matches `outputs/iid-s6-3-broad-preserving-composite/source-inputs/arena-coding-uploads`;
the matching source map has no listing entries for the four bank security IDs. Its roster
version differs, so that source roster is **not** a copy of the installed roster. Neither this
comparison nor zero exact matches excludes an alternate-key security with no listing.

The diagnostic now additionally counts same-ISIN/same-security records under any issuer key
and reports possible alternate-key matches. It also simulates the governed identity merger in
memory against the **actual installed identity files**, using the mechanical four-bank subset
at `handoff/banking-v3-blueprint/q2-identity-review-only`. This subset retains the original
`EXCLUDED` / `OUT_OF_SCOPE` statuses and 2026-12-24 staging anchors. A successful simulation
is labelled `SIMULATED_NOT_INSTALLABLE`: it is neither authority to publish nor an admission,
coverage, pin-update or historical-listing proof. No files are written. The installed source
might change while it is being read; any eventual publication must independently revalidate
and enforce a current-source match with its own rollback protections.

### Explicit singleton pin candidate (not installation)

`iips-platform/src/investment/cli/prepare-banking-v3-single-pin-candidate.ts` is a
limited preview for an explicitly identified, independent regular configuration file whose
entire content is the singleton JSON object `expectedDatasetDigest`. It reads and verifies
two datasets with the governed reader, requires the old execution digest to match, computes
the new **execution** digest, and optionally writes a new, exclusively-created candidate named
`banking-v3-proposed-pin.json` outside both dataset parent trees. It never alters the supplied
pin. It rejects extra or duplicate keys and all other formats. No existing consumer has been
shown to use this format; the user's active pin remains unknown. A matching value does not
prove a file is used, and this utility cannot discover environment variables, other processes,
or other pins. It does not authorize or install anything or make multi-resource updates atomic.
The paired recovery test uses disposable synthetic trees, not a live restore.

Usage requires three **existing** paths supplied by the operator after verification: from
`iips-platform`, invoke `npx tsx src/investment/cli/prepare-banking-v3-single-pin-candidate.ts`
with `--dataset`, `--candidate-dataset`, and `--pin-file`; optionally add `--output` with the
exact filename above in an existing, separate output directory. No real paths for an admitted
candidate dataset or active singleton pin are currently known, so this is not a runnable live
update or a reason to enable publication.

The Windows-covered synthetic Q2 test now joins the pieces in one disposable rehearsal: it
creates a verified dataset/identity/pin backup, prepares a computed execution pin from the
verified base and Q2 candidate, exercises the governed Q2 write with **test-only substituted**
authorization and publication gate, checks the pin against persisted bytes, and restores the
backup in test scaffolding. Additional fault-point tests restore the old pin and dataset after
identity, dataset and pin stages. This is not atomic, does not test process interruption or
live services, and provides no operator restore command. Notably, candidate digest calculation
must start from the verified reader's content (including its dataset schema): a hand-assembled
object can have a different execution digest even where the governed content identity agrees.

The Q2 draft-preparation CLI also accepts the explicit `--allow-masked-sbi-npa` switch. It
uses the same narrow publication-gap policy: both masked cells remain null with reasons,
uncaptured nonblank basis claims still fail, and other issuers' missing core fields still fail.
Without the switch, preparation remains strict. The resulting JSON is an **unauthorized
draft**; the switch must also be separately supplied to the later publication preflight and
does not register a decision or open the real-write gate. No complete real review is supplied.

The combined security/Q2 **read-only** preview also accepts `--allow-masked-sbi-npa` as an
alternative to `--allow-incomplete`. The two flags are mutually exclusive: the former applies
the narrow SBI exception while requiring all other strict source checks; the latter reports
ordinary strict gaps for partial review. Neither flag changes the bytes, authorizes a proposal,
proves identity/action coverage, or publishes a dataset.

### Executive-transport observation and issuer endpoint boundary

The operator reported a Node process listening on port 8787 whose command line matched both
`executive-transport` and the expected repository name. This identifies a likely consumer; it
does not establish its loaded code, current data root, environment, or other consumers and
pins. A read-only GET to its Banking V3 issuer-list endpoint can compare its reported governed
`datasetVersion` to the previously verified installed dataset; a match is useful evidence of
which snapshot that request read, not proof of exclusive access or of no other pins.

In the reviewed repository source, `frontend/server/investment/bankingV3Research.ts` reads the
verified dataset on each request and does not pass an `expectedDatasetDigest` to its issuer-only
execution preparation. A disposable synthetic HTTP test now verifies reload after a governed
replacement and refusal after corruption. This is a narrow source/test observation; the running
process, portfolio consumers, external configuration and their pinning remain unproven. It does
not remove the unconditional publication gate or authorize writing.

A subsequent operator request to `http://127.0.0.1:8787/api/investment/banking-v3`
reported HTTP 404, so it did **not** establish the live dataset version. In the reviewed
`1c8c13cfef5970f6a2b19522b6bdd0713eb46e23` source the route is explicitly registered;
a recognized route can return an owner/dataset/import error, but does not intentionally return
404. The listener, local proxy behavior and loaded process generation therefore require further
inspection. Do not infer from this single result that the installed source is wrong, restart a
service, or bypass the publication gate.

The operator subsequently reported a service restart and HTTP 200 from the Banking V3
issuer-list endpoint. The response reported four banking issuers and the same governed dataset
version as the earlier Windows dataset inspection. This supports that the restarted endpoint
read the inspected snapshot for that request; it does not prove other consumer pins, action
coverage, admission, or a coordinated live update. No Q2 write or score was performed.

A new review-only, reproducible 48-row staging ledger is at
`handoff/banking-v3-blueprint/q2-review-stage/review-leads.json`. It preserves source leads,
locators and open requirements but leaves every admitted value, unestablished capture date and
`retrievedLater` flag null. It is intentionally not a delta or publisher input.

### Dataset/identity pair backup when the pin is unknown

`iips-platform/src/investment/cli/create-banking-v3-pair-backup.ts` can create a **partial**
dataset/identity backup in a new, explicitly named directory and verify both complete trees
against a point-in-time receipt. It requires `--execute`, `--dataset`, `--identity` and
`--backup-dir`. It copies **no pins**, does not discover or stop consumers, and is not a
restore or authorization. Receipt custody and reader/writer quiescence must be established
separately. A matching pair is not a complete backup or permission to open the real-write gate.
It is not a substitute for the immediate pre-write complete backup once the actual consumer
configuration and recovery procedure have been established. It is not necessary to run it now.

The owner subsequently stated that the `RunAt` values in the supplied Q2 intake manifest
are the times the PDFs were downloaded. The review ledger preserves these as **operator-attested
download times**, separately from verified capture metadata. The manifest also says
`ALREADY_PRESENT`, its source-URL fields are blank and no timezone was specified. Its attested
December 24 timestamps are after the December 13 historical pilot date; they cannot establish
possession by that earlier date, and the manifest alone does not independently authenticate the
origin. These limitations do not erase the owner's attestation or imply the reported time is false.

### Read-only PDF custody inspection

The source-custody inspector checks candidate capture references against the exact local PDF
bytes and reports capture dates after the requested as-of. It checks the issuer's filing
reference is captured and rejects traversal, symlinks, malformed references and digest changes.
Its `SOURCE_BYTES_INSPECTED_NOT_ADMITTED` result is **not** a decision, financial review or
publisher dry run. It does not inspect the content or verify the page exists, authenticate the
publisher, prove publication time, or prove possession on an earlier date. Date-only captures
have no timezone. In particular, `retrievedLater` remains an operator claim; it is not proof.
It does not discover active consumers, update identity or pins, or create a recovery backup.
The command requires an already verified dataset, draft delta, local source root, and as-of date;
it produces JSON on standard output and writes none of those inputs.

### Exact-input decision composition (tested, not a Q2 admission)

A read-only test now exercises the closed registry with two **existing** decisions. It demonstrates
that adding a separately admitted input can preserve an old decision's exact-input dataset pin:
the old decision does not cover the enlarged union. Omitting a decision for the added input still
fails. Conversely, citing a second decision cannot bypass a decision that admits the **entire**
resulting input set and states its dataset identity. The fixture's union is not the Q2 candidate;
it does not register or authorize the Q2 delta. A real Q2 decision must name the exact bytes and
comply with all existing citation, ordering and stated-dataset rules. No hash should be entered by
hand or changed to evade a decision.

Publication dry-run output also reports each issuer's filing-date claim and the relation of each
capture-date claim to `asOf`, preserving the supplied `retrievedLater` flag. This is a timing
**disclosure**, not a new publication, authenticity, timezone, or possession check; an
as-of date is not an intraday timestamp. The existing qualification path checks the filing date
against the evaluation date, but does not independently authenticate capture dates or prove that
sources captured later were possessed earlier. This report does not open the real-write gate.

The Q2 citation preflight now includes, in manifest order, **all** previous inputs admitted by a
new registered decision as well as the delta itself. This allows an exact new decision to state the
whole resulting candidate identity without silently omitting overlapping inputs. It still refuses an
unknown decision, an unadmitted delta, or a prior input whose required stand-alone dataset was not
independently rebuilt; the manifest continues to enforce every applicable stated dataset identity.
The test uses historical records as fixtures, not a new Q2 decision.

### Exact-input decision design aid

`iips-platform/src/investment/cli/inspect-banking-v3-decision-proposal.ts` reads a verified base
and an existing exact-byte delta, applies the four-issuer source-basis checks and computes the
base/target manifest identities, distinct base/target execution digests, delta input digest and
ordered whole-input scope. It reports source date claims and existing provenance status. It does
not create or register a decision, admit values, discover a pin, validate a source, authorize a
write or run a score. A change in JSON whitespace changes the input digest, even when candidate
content is unchanged. These outputs must not be copied into configuration manually: any eventual
admission and compatible pin update must use their governed paths and the actual current bytes.

`iips-platform/src/banking-v3-review/inspect-banking-v3-source-pages.ts` adds a separate physical
page-existence check using the existing `pdf-lib` dependency after the source-byte checks. It
rechecks the bytes before parsing each distinct PDF. Page existence is not field, row, column,
scope, unit, publication, capture-time or publisher verification; neither this inspector nor
its output constitutes a decision or an authorization. No dataset or source file is written.

### Explicit identity review copy (not backup or admission)

`iips-platform/src/investment/cli/export-banking-v3-identity-review.ts` can copy only the three
validated `investment/identity` JSON files into a new, explicitly selected directory outside the
runtime. It verifies them through the governed identity reader, compares source and output bytes,
and writes a review receipt. It refuses invalid sources, linked files, an existing target and an
output inside the runtime. It does not read holdings, prices, credentials, process command lines or
consumer configuration; does not stop services; and never writes into the runtime. The output may
still contain personal or confidential information, so inspect it before sharing and share only
with the intended reviewer. It is a point-in-time copy, not a lock, complete backup, active-pin
proof, identity admission or authorization to write.

For the existing Windows review checkout, the following command fetches the session branch but
does **not** change the checked-out branch, switch branches, clone a repository, overwrite files,
restart services or change the `H:` runtime. It extracts a tested, standalone Node exporter from
the verified Git commit, verifies that extracted file against its Git blob, and creates a new
review archive. It works whether the review checkout is on a branch or detached. The archive
contains the complete installed identity roster, listing map and corporate-action file, which
may be sensitive. Inspect it before sharing. It does not include holdings, credentials, dataset
files or process configuration.

```powershell
$ErrorActionPreference = 'Stop'
Set-Location 'C:\Users\USER\iips-pr988-review'
$exporter = 'C:\Users\USER\Downloads\iips-banking-v3-identity-export.cjs'
$out = 'C:\Users\USER\Downloads\iips-banking-v3-identity-review'
$zip = 'C:\Users\USER\Downloads\iips-banking-v3-identity-review.zip'
if ((Test-Path $exporter) -or (Test-Path $out) -or (Test-Path $zip)) {
  throw 'An output already exists; no files were overwritten.'
}
$old = $ErrorActionPreference
try {
  $ErrorActionPreference = 'Continue'
  & git fetch origin arena/d1a83251-iips-review-recovered
  if ($LASTEXITCODE -ne 0) { throw 'Git fetch failed.' }
  $ref = (& git rev-parse FETCH_HEAD).Trim()
  if ($LASTEXITCODE -ne 0) { throw 'Could not resolve the fetched commit.' }
  & git merge-base --is-ancestor b41f4d8e53454cc9504ca2c0c65542f01115e47d $ref
  if ($LASTEXITCODE -ne 0) { throw 'Fetched commit does not contain the tested exporter.' }
  $js = "const {execFileSync}=require('node:child_process');const fs=require('node:fs');const r=process.argv[2]+':iips-platform/operator-tools/export-banking-v3-identity-review.cjs';fs.writeFileSync(process.argv[1],execFileSync('git',['cat-file','blob',r]),{flag:'wx'});"
  & node -e $js $exporter $ref
  if ($LASTEXITCODE -ne 0) { throw 'Exporter extraction failed.' }
  $expected = (& git rev-parse "$($ref):iips-platform/operator-tools/export-banking-v3-identity-review.cjs").Trim()
  if ($LASTEXITCODE -ne 0) { throw 'Could not resolve the exporter blob.' }
  $actual = (& git hash-object --no-filters -- $exporter).Trim()
  if ($LASTEXITCODE -ne 0 -or $actual -ne $expected) { throw 'Exporter bytes did not match the fetched blob.' }
  & node $exporter --data-root 'H:\IIPS\runtime\iips-data' --output $out
  if ($LASTEXITCODE -ne 0) { throw 'Identity review export failed.' }
} finally { $ErrorActionPreference = $old }
Compress-Archive -LiteralPath @(
  (Join-Path $out 'eligible-roster.json'),
  (Join-Path $out 'listing-map.json'),
  (Join-Path $out 'corporate-actions.json'),
  (Join-Path $out 'review-receipt.json')
) -DestinationPath $zip
Write-Host "Created $zip"
```

The archive is a review input, not a backup or authorization. Its receipt proves only the
bytes reported during that copy; it does not prove consumer inventory, trusted custody or
corporate-action completeness. If an archive is shared, the next engineering step is to
validate it and simulate the existing identity merge without publishing anything.

An extracted review folder can be checked without installation using
`iips-platform/src/investment/cli/inspect-banking-v3-identity-review-copy.ts`. It checks the
four-file envelope, the accompanying receipt, source bytes and governed identity schema. A
receipt travelling with a copy can itself be replaced: a match does not authenticate origin,
prove current installation, establish corporate-action completeness, discover active pins or
permit publication.

The separate `inspect-banking-v3-identity-merge-review.ts` command consumes a verified dataset,
an explicitly provided identity-review copy and the excluded-only four-bank review subset.
It checks the copy against its supplied receipt, simulates the governed merge in memory and
checks semantic preservation of all previous identity rows and the existing action and coverage
arrays. It refuses any promoted bank in the review subset. The output is not installable, does
not return the merged files, and does not establish source origin, active pins, the current
Windows state or complete corporate-action coverage. No identity or dataset is written.

`bankingV3SingleKeyPinUpdate.ts` is a tested building block for one **explicitly identified**
singleton JSON execution pin. With consumers stopped, it verifies a saved dataset/identity/pin
backup receipt, derives the replacement from the verified persisted dataset, rechecks the old
pin and dataset, then replaces the pin with a same-directory rename and verifies readback. It
does not discover active consumers, verify receipt custody, lock other processes, restore on
post-replacement failure, or coordinate a dataset and identity transaction. It is not exposed
as a Windows runbook or connected to the disabled Q2 publisher. No live configuration format
or active pin has been established; do not assume this helper applies to the installation.
