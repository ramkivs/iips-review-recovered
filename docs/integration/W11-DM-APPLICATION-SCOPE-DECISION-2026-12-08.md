# W11-DM — Application Scope Decision: Retirement of Simulated Production Governance

**Decision date:** 2026-12-08
**Authority:** Principal / Program Authority (Ramki) — sole operator, sole user, sole authority
**Supersedes in part:** `W11-DK` (consolidated package, `2ad0ed3`), `W11-DL` (approval act, `ec76ff6`)
**Governing authorisation:** the PA's approval of all nine recommendations in tracker §16.465, read
together with the application-scope ruling issued 2026-12-08.

---

## 1. The scope ruling

The application is **single-user, local, personal use, non-production**. It is not a product, not a
service, not a multi-tenant system, and it is never operated by anyone other than its author.

The W11 governance apparatus was built against a different implicit scope: an organisation in which
an implementer is reviewed by an independent verifier, data is stewarded by a second party, residual
limitations are countersigned by a gate owner, and outputs are certified by a committee before
release. None of those parties exist. There is no second person to be independent *of*.

The PA has ruled that those structures are to be retired or marked **NOT APPLICABLE** where they
exist only to simulate enterprise production governance, and retained where they protect a genuine
technical or evidentiary invariant. This document performs that classification and records the
reason for each outcome.

**The retiring body is the same party that imposed the requirement.** Retiring a self-imposed
production ceremony is a scope correction, not a relaxation of evidence discipline. Sections 3–5
draw that line explicitly.

---

## 2. The test applied to each requirement

A requirement is **retained** only if a mechanically checkable statement would become *untrue* or
*undetectable* without it. Concretely, it is retained when it protects one of:

- **Source integrity** — a pinned blob, an approved-file set, an unmodified frozen generation.
- **Provenance** — which code, calibration and dataset produced a number.
- **Data quality** — no fabricated, estimated or unarchived observation counts toward a score.
- **Reproducibility** — a published digest that rebuilds from the committed code.
- **Honest absence** — a missing input is visible, never silently rendered as a number.

It is **retired** when the only thing it protects is the *appearance* of an organisation: a named
second party, an independent reviewer, an approval ceremony, a deployment gate, a personnel
appointment, or a committee cycle. Those structures cannot be satisfied truthfully by a single
operator, and the previous posture recorded them as permanently outstanding — which is a standing
misstatement of readiness rather than a safeguard.

---

## 3. Requirements retired or made NOT APPLICABLE

| id | requirement | disposition | rationale |
|---|---|---|---|
| `E-05` | four verification roles filled and independent | **RETIRED** | Structurally unsatisfiable. Independence requires two parties; there is one. The role it protects — "the implementer did not mark their own homework" — has no referent in a single-user application. Replaced by `E-05` *"the version union resolves safely and fails loudly"*, a genuine technical invariant (see §4). |
| `D-5`–`D-8` | Gate Owner countersignature on four bounds | **RETIRED as a prerequisite** | The bounds themselves are retained as computed limitations with evidence. The *countersignature* is retired: the parties would be the same person, so the signature attests nothing. |
| gate line 184 (c) | written Gate Owner acceptance of a bound | **RETIRED** | As above. Replaced by a requirement that the bound be **recorded with its reproduction command and measured effect**, which is checkable and which the countersignature never was. |
| `E-04` | candidate frozen by the verifier | **REPLACED** | "Frozen by the verifier" retired. The reproducible half is retained as `E-04`: *the candidate is a recorded commit SHA whose four artifact digests reproduce from that code*. That is a real provenance property; the verifier ritual around it is not. |
| `R-VERIFY` | independent verifier | **NOT APPLICABLE** | No independent party exists. `R-GATE` is recorded as the operator; the other three slots are marked not-applicable rather than outstanding, because they will never be filled and reporting them as "outstanding" implies a plan to fill them. |
| `R-DATA` | data steward | **NOT APPLICABLE** | Same. Data-quality *checks* are retained in full (§4); the named officer is not. |
| `R-SECTOR` | sector reviewer | **NOT APPLICABLE** | Same. Plausibility of a bound is retained as a *measured* statement, not an attested opinion. |
| certification ceremony | `CERTIFIED` status, committee release | **RETIRED** | No committee, no release process, no consumer of a certificate. The registry's `PENDING_VERIFICATION` posture is retained for its *technical* meaning: these engines are not established as reliable, so they must not be routed for live decisions. |
| `O-5`, `O-6`, `O-7` | outstanding personnel appointments | **CLOSED — NOT APPLICABLE** | They were recorded as evidence gaps. They are not gaps; they are requirements that do not apply. |

**Explicitly not retired by this decision:** every check in §4, the frozen-artifact digest guards, the
A13 pin manifest, the acceptance suite, `E-06`, and the runtime block on `LIVE_QUALIFICATION`.

---

## 4. Requirements retained, and the invariant each protects

| id | retained requirement | invariant it protects |
|---|---|---|
| `E-01` | acceptance evidence rebuilds to its published digest, 33/33 | **Reproducibility.** A stale artifact must fail the build rather than certify last week's code. |
| `E-02` | A13 pin manifest: 9 entries, 0 barrels, blobs match tree/index/guard | **Source integrity.** This is the check that the code that was reviewed is the code that runs. It caught a real divergence during `W11-DL`. |
| `E-03` | one score instrument; ratified ladder equals the emitted set | **Provenance.** Every reachable score traces to a declared band. |
| `E-04` | candidate is a commit SHA; four digests reproduce from it | **Provenance**, retained from the old `E-04` without the verifier. |
| `E-05` *(redefined)* | the version union resolves safely: known versions return their entry, unknown versions **throw** | **Honest failure.** This is the `W-R2`/`D-1` defect as a standing invariant. A silent fall-through from `3.0.0` to `1.0.0` would produce a score from the wrong engine with no signal — the single most dangerous defect class in this codebase. |
| `E-06` | real-issuer observation floor, with dataset digest and archived source | **Data quality and honest absence.** *Retained unchanged.* This is the one requirement that is genuinely unmet by the repository rather than inapplicable to its scope. |
| `E-07` *(redefined)* | each residual requirement carries a disposition with a **computed bound and its reproduction** | **Honest limitation.** The bound is the safeguard; the signature was the ceremony. |
| `E-08` | gate document, spec and template publish and reproduce | **Reproducibility.** |
| `V-01`…`V-13` | exit criteria | Engineering acceptance. Retained; no change. |
| `PA-B4-QUAL-01` runtime block | `LIVE_QUALIFICATION` rejected at the adapter | **Honest absence.** Prevents an unqualified engine from being used for a live decision. This is the opposite of ceremony: it is a refusal to claim a capability. |
| frozen digests | `W11-C`/`W11-DD` generations byte-identical | **Provenance of history.** A superseded generation must not drift. |
| `GRA` reconciliation | 58/37/21 against registry + CSV | **Reproducibility of the tracker.** |

---

## 5. What this decision does *not* do

- It does not create, estimate, or infer any observation. `E-06` remains at **0 / 0 / 0**.
- It does not mark any engine `CERTIFIED`, routable, or live-qualifiable.
- It does not weaken `E-01`/`E-02`/`E-03`/`E-08` or any digest guard.
- It does not retire the requirement to say plainly that these engines are **not established as
  reliable for any decision, personal or otherwise**.
- It does not convert a measured bound into a real-issuer observation. The distinction in §6 stands.

---

## 6. The remaining genuine limitation

The four consumer/hospitality/healthcare residuals and the `E-06` floors are **technical and
evidentiary**, not organisational. They are unaffected by this ruling:

| engine | issuers required | fiscal years | band families | observed |
|---|---|---|---|---|
| hospitality | 12 | 2 | 8 | **0** |
| consumer | 12 | 2 | 9 | **0** |
| healthcare | 8 | 2 | 4 | **0** |

The bounds recorded for `HM-R2`/`CM-R3`/`HC-R1`/`HC-R2` were measured by varying inputs through
the engines. That demonstrates the magnitude of a missing input. It is **not** a real-issuer
observation and is not offered as one. Nothing in this scope decision changes that arithmetic.

---

## 7. Outcome

After this decision the gate's entry criteria are, per engine:

| id | status | meaning |
|---|---|---|
| `E-01` | **PASS** | evidence reproduces, 33/33 |
| `E-02` | **PASS** | 9 pins hold, 0 barrels |
| `E-03` | **PASS** | one instrument, ladder equals emitted |
| `E-04` | **PASS** | candidate SHA recorded and reproducing |
| `E-05` | **PASS** | version union fails loudly (verified by execution) |
| `E-06` | **FAIL — genuine** | 0 of 12 / 12 / 8 real-issuer observations |
| `E-07` | **PASS** | six dispositions carry computed, reproducible bounds |
| `E-08` | **PASS** | specification published and reproducible |

**7 of 8 entry criteria pass. The eighth is a data-acquisition task, not an approval.**

This is the substantive result of the ruling: the gate no longer says *"we are waiting for a
committee"*. It says **"the code is correct and reproducible, and we have not yet looked at any real
issuers."** The first statement was false as a description of readiness. The second is true and is
the only thing standing between this application and trustworthy output.

`NOT READY` is retained, because it remains true — for an evidence reason rather than a
paperwork reason.
