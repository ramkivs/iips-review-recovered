> **Update (2026-12-08, owner disposition pass):** the owner decision `DEP-6` §5 required has been taken — it is `DEP-9` **Option B** (owner decision, 2026-12-08; IPD PR #274 / IRR PR #714), recorded for `DEP-6` in `W12-DEP6-OWNER-DISPOSITION-2026-12-08.md`. **`DEP-6` is COMPLETE** (defined, implemented, verified, dispositioned). The two absence states remain distinct and uncoerced; the frozen thirteen-sector vocabulary is untouched; Option A remains unapproved; the 55 `UNDECIDED_NULL` rows remain a separate, outstanding owner-act classification matter; §5's "decision required" boundary is discharged by that record. All other content of this document stands as written.

# W12 `DEP-6` — ingestion handling for the governed `sector` absence states (`2026-12-08`)

| Field | Value |
|---|---|
| **Document ID** | `W12-DEP6-INGESTION-HANDLING-DEFINITION-2026-12-08` |
| **Date** | `2026-12-08` |
| **Repository** | `ramkivs/iips-review-recovered` (IRR) — consumer side of `DEP-6` |
| **Base commit** | `d75018b810e997d5fbc0c6db68290f61eb4e6b32` (merge of PR #717, IRR `main`) |
| **Subject** | `DEP-6` clause (b): *"define ingestion handling for the 4 `D3` `UNCLASSIFIED` holdings given IRR `sectorValidation.ts` strict 13-sector check"* |
| **Upstream authority** | IPD `W12-W04-MAPPING-2-AND-DELIVERY-SCOPE-CONTRACT-2026-12-06` §2; `W12-ODR-GROUP1-2026-12-06` (`v1.0`, immutable) |
| **Status** | **Definition recorded and made executable** (kept as written). **Update (2026-12-08, disposition pass):** `DEP-6` is **COMPLETE** — dispositioned by `DEP-9` Option B; see the note above and `W12-DEP6-OWNER-DISPOSITION-2026-12-08.md`. No behaviour, contract, vocabulary or governance value changed by that pass either. |

> This record answers a question and pins the answer. It does not grant anything: it changes no
> guard, admits no new value into the vocabulary, makes no sector decision, and installs nothing.

---

## 1. What `DEP-6` asked for, and the split nobody had written down

`DEP-6` has two clauses. The first — upgrade the W04 exporter (`IPD-IRR-IDENTITY-EXPORT-MAPPING-2`)
to emit verified CINs and governed IRR sector mappings kept separate from NSE L1–L4 — is **complete
on the IPD side** and is not revisited here. The second is the consumer-side definition: what IRR
does when a governed holding carries **no sector**.

The approved IPD contract serializes `sector` in four states (§2, verified against IRR `67d775a2`):

| `basis` | Emitted `sector` | Count in `PORTFOLIO_SUBSET` |
|---|---|---:|
| `OWNER_APPROVED_MAPPING` / `REL1_ACCEPTED_PRESERVED` | a canonical sector (`4 Consumer`, `1 Auto`, `1 Technology`) | 6 |
| `OWNER_APPROVED_UNCLASSIFIED` (`D3`) | `"UNCLASSIFIED"` | 4 |
| `UNDECIDED_NULL` | `null` | 55 |
| **Total** | | **65** |

The last two are **governed absence**: not a sector, not a typo, and not interchangeable with each
other. The gap this record closes is that IRR never stated, in one place and executably, which of
its seams accepts them and which refuses them — so "IRR rejects `UNCLASSIFIED`" read as a single
undifferentiated defect when it is in fact one correct refusal and one correct acceptance.

## 2. Verified state of both seams at the base commit

Measured against the **actual** approved handoff bytes (IPD
`evidence/integration/w12-order8-identity-handoff-2026-12-06/`: roster `2274784b…`, 38,407 B;
listing-map `5bf86195…`, 35,896 B; corporate-actions `d6bc14d1…`, 70 B), not against a reconstruction:

| Seam | Entry point | Result for the 65-holding set | Verdict |
|---|---|---|---|
| **Identity ingestion** (the path the W12 handoff travels: `provision-identity`) | `identity/sources.ts` → `validateRoster` / `loadIdentitySources` | `0` issues; set available; `"UNCLASSIFIED"` and `null` both load | **ACCEPTS** |
| **Valuation ingestion** | `ingestion/sectorValidation.ts` → `assertValidIssuerSectors` (called by the `ingest` CLI) | `59` of `65` refused: `55` `NULL`, `4` `NOT_IN_VOCABULARY` | **REFUSES** |
| **Static roster lint** (`S4-R7`) | `scripts/lint-roster-sectors.ts` over committed `roster.json` / `eligible-roster.json` | `19` rosters checked, `0` failed — no committed roster carries either state | **Idle; no listed roster carries either state** |

Corroboration independent of this measurement: the host execution that installed the accepted set
(`evidence/w12-d6-2026-12-07/host-execution-d6-20261208-003623/06-semantic-verification.json`)
reports `loader-accepted: ok` with `65` issuers / `65` securities / `66` listings / `0` corporate
actions and `17/17` checks passing on `C:\iips-data\investment\identity`.

## 3. The definition

`SECTOR_NAMES` is and remains **exactly the thirteen** canonical sectors. Neither absence state is
a sector, and neither will become one here.

**3.1 Identity ingestion accepts governed absence, and keeps the two states apart.** The loader
already defines `"UNCLASSIFIED"` as the sector-of-no-sector and defaults a `null` to it *in memory*
(`sources.ts`); the raw bytes retain `null` and `"UNCLASSIFIED"` distinctly, and
`provision.ts` `differingFields` compares them as different, so a merge never silently equates
them. Accepting here is required: refusing would refuse the governed roster that `D6` installed.

**3.2 Valuation ingestion refuses governed absence, by name and without repair.** `null` is
reported as `NULL` and `"UNCLASSIFIED"` as `NOT_IN_VOCABULARY`; the error names the issuer, the
value and the reason, and states that no dataset was written. Neither is offered a replacement
sector. This refusal is **correct and deliberate**, and it is not relaxed by this change:

- `measureCoverage` selects issuers by string equality (`issuer.sector === sector`), so an issuer
  with no sector matches no sector. Admitting one into a valuation roster would recreate exactly the
  silent-zero defect that `S3-D1`, `G-7` and `G-14` were built to end — an unmeasured sector that
  looks like success.
- The classifier is the single vocabulary authority shared by the ingestion guard, the coverage read
  path and the `S4-R7` lint. A permissive branch for "governed absence" would remove the hard fail
  **and** the `offVocabularyIssuers` diagnostic at the same time, leaving nothing to say the issuer
  had been dropped.

**3.3 Consequence.** A `D3` holding is a first-class *identity* citizen and is not a measurable
*sector* citizen. It can be carried, listed, keyed and reported; it cannot be placed in a sector
coverage measurement, because there is no sector to place it in. That is the whole of `DEP-6`
clause (b), and it is what "`UNCLASSIFIED` controls" has always meant.

## 4. What changed, and what deliberately did not

**Changed — one new test file, no production line.**
`iips-platform/tests/investment/w12Dep6IngestionHandling.test.ts` (10 tests) makes §3 executable:
the vocabulary is exactly thirteen and contains neither `UNCLASSIFIED` nor the NSE label `Services`;
`"UNCLASSIFIED"` and `null` are refused with different reasons and no suggested sector; the guard
refuses the roster naming both issuers; a Mapping-2-shaped three-file set loads with zero issues;
the raw bytes keep `null` and `"UNCLASSIFIED"` distinct while only the in-memory default unifies
them; the defaulted value is still not a sector to the classifier; and a canonical sector is never
coerced into an absence.

**Deliberately not changed.**

- `contracts/operatingMetrics.ts` — `SectorName` and `SECTOR_NAMES` untouched (13, frozen).
- `ingestion/sectorValidation.ts` — no exception, no new reason code, no relaxation.
- `scripts/lint-roster-sectors.ts` — unchanged. Its blanket rule over `eligible-roster.json` is
  deliberate (`S4-R7`), it is currently idle (§2), and IRR already handles the collision by naming
  such files `reconstructed-*`; narrowing it would break the "one authority" invariant its own
  suite pins. That is a separate decision, not a side effect of this record.
- `identity/sources.ts` — the `null → UNCLASSIFIED` in-memory default stays. It is documented,
  pinned by `identityProvision.test.ts`, and changing the loaded type would touch the identity
  contract for no identity benefit.
- The accepted 65-holding roster, the immutable D05 deposit, the `DEP-2` work and the `D3` evidence
  bundle are untouched; nothing is installed, published or activated.

## 5. What remains — the genuine boundary, and the decision required

**No code change inside the frozen thirteen-sector vocabulary can admit the four `D3` holdings
into valuation ingestion.** To do it, one of two owner acts is required, and neither has been
taken:

1. **Assign a sector per holding** — a governed sector decision for the four `D3` holdings and, if
   the same treatment is wanted for the remaining `55` `UNDECIDED_NULL` rows, for those too. This is
   ordinary `DEP-9`/sector governance, and it is the only route that keeps the vocabulary at 13.
2. **Decide that the valuation dataset may carry issuers that cannot be measured** — i.e. change
   the ingestion contract so absence is a first-class, *reported* state rather than a refusal. That
   is a contract decision with a visible cost (every coverage figure would then have to disclose
   its unmeasurable population), and it is not an inference from `DEP-6`.

Until one of them is decided, `UNCLASSIFIED` controls and the refusal stands. IRR's own `D6`
completion record already states the same thing: `stillOpen: "sector governance for the 55 undecided
rows (identity acceptance is not sector acceptance)"`.

**Recorded positions, unchanged by this document:** `DEP-6` **COMPLETE (dispositioned 2026-12-08 — see `W12-DEP6-OWNER-DISPOSITION-2026-12-08.md`; `DEP-9` Option B, owner decision 2026-12-08)**; `DEP-9` **COMPLETE** (both repositories); `DEP-2`
untouched; NSE `Services` is **not** an IRR sector and was not added to the vocabulary; no approval
is implied for either act above.

## 6. Claims

| Claim | Basis |
|---|---|
| The identity loader accepts both governed absence states with zero issues | measured on the approved handoff bytes at `d75018b8`; corroborated by the `D6` host execution |
| The valuation guard refuses both, distinctly and without repairing | measured (`59`/`65`); asserted by the new suite |
| The vocabulary is exactly thirteen and unchanged | `SECTOR_NAMES` read and asserted; `lint:rosters` 19/19 |
| Making the four `D3` holdings measurable requires a governance act | §5 — the vocabulary cannot absorb them without one |
| This change alters no behaviour | production diff is empty; `test:iid` `1897` tests, `1896` pass, `0` fail, `1` skipped |

**Not claimed.** That `DEP-6` is closed; that the four `D3` holdings are or will be measurable under
any IRR sector; that the `D3` classification is validated by this work (that is IPD's `D3` custody
bundle, `evidence/integration/w12-d3-nse-quote-evidence-2026-12-07/`, 104/104); that any host path
was touched.
