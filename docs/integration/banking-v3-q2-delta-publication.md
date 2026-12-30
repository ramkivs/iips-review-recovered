# Banking V3 Q2 FY27 local delta publication

This is an owner-asserted, local-personal-use path. It is not independent financial validation.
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

From the repository root on Windows, once those prerequisites exist and platform dependencies
are installed:

```powershell
.\scripts\publish-banking-v3-q2.ps1 -DryRun -Delta <path-to-banking-v3-q2fy27-delta.json> -AuthorizationRecord <path-to-registered-record> -AsOf <YYYY-MM-DD>
```

Dry-run is the default and writes nothing. It prints the candidate payload and both identities.
After reviewing the output, use `-Execute` instead of `-DryRun` with the same paths and as-of
date. Stop other writers for the operation: this tool does not provide a cross-process lock.
A real run verifies a timestamped sibling backup, uses the existing atomic writer, recomputes
coverage when the original report has no separate population, reloads the dataset, and evaluates
the persisted owner-locked V3 route once per bank. Evaluation refusals remain refusals: V1 is
never substituted. Valuation remains masked without an eligible post-publication close.

The output identifies the backup. To roll back, stop dataset consumers and writers, preserve the
current dataset directory under a different name, and restore the verified backup to the original
`dataset` path. Verify the restored dataset with the existing dataset-verification tooling before
restarting consumers. Do not copy files piecemeal or hand-edit digests.

The test suite exercises the actual writer, reader, backup, reload and V3 evaluations with synthetic
fixtures while replacing the admission boundary in that orchestration test. Separate authorization
tests check the real closed registry and rejection of unadmitted bytes. This is not an end-to-end
admission test of the real four-bank delta.
