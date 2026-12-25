# Read-only HOSP identity-claim join

`hosp_identity_join.py` runs the existing HOSP document adapter and compares its issuer claims with an identity-verification JSON record. It does not modify evidence, generate a listing map, verify the meaning of a filing, or promote any identity or readiness state.

```sh
python3 handoff/banking-v3-blueprint/local-sidecar/hosp_identity_join.py \
  --repo-root . \
  --manifest evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json \
  --identity-record evidence/real-issuer/W11-DJ-IDENTITY-02/identity-verification.json \
  --document-id IHCL-IAR-FY2026
```

The JSON report contains:

- The complete existing adapter report, with the original intake claims, document paths, declared and recomputed PDF hashes, and shared-wrapper exceptions. The adapter's temporary files are removed after use.
- Exact, case-sensitive comparisons (`MATCH`, `MISMATCH`, or `UNVERIFIED` when either value is absent) of legal name, CIN, ISIN and LEI against `claimedIdentity`, and separately all supported issuer fields against `governedIdentity.issuer`. No trimming, aliases, inference or field substitution is used. A match is equality of two claims, not proof.
- Raw internal-verification claims and their JSON locators, including reported pages and statuses; comparisons of any reported verification values; external-verification, cross-reference and question-status claims as recorded. LEI shape or absence in a filing is not entity-ownership verification. `RECORD_CLAIM_ONLY` means required record details were present, not independently checked; missing details and LEI remain `UNVERIFIED` in the join's evidence field.
- A document anchor compares the selected entry's path, declared SHA-256 and size with `documentUnderTest`, compares selected ID to `issuer.identitySourceIntakeId`, and reports whether the adapter's actual byte rehash matched the intake claim. The record's page reference and intake's locator are retained. A separate SHA-256 records the exact identity JSON bytes read; the record's own `digest` remains an unverified claim. External registry paths and hashes are preserved but not fetched or independently checked.

Differences among the intake issuer block, historical governed block and verification statements are reported, not silently resolved. Absence of an ISIN in the intake cannot be filled from the identity record. The result is always `WITHHELD`, and carries the wrapper's original missing-proof exceptions alongside join-specific mismatches or unverified fields. No corporate-action, market, period or share-class claims are inferred.

Exit 0 means the comparison ran, not that any claim is verified or ready. Malformed top-level input returns exit 2 with `INPUT_ERROR`. Use the explicitly selected document corresponding to the identity record's document-under-test; an unrelated selected document generates anchor differences.

Focused tests use synthetic temporary files only:

```sh
python3 -m unittest discover -s handoff/banking-v3-blueprint/local-sidecar -p 'test_hosp_identity_join.py' -v
```
