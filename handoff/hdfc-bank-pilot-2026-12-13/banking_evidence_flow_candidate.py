"""Offline synthetic flow: link candidate inputs to separately supplied local source manifests.

No network, production imports, engine execution, real-source admission, or rights verification.
A digest match and caller-supplied references never prove provenance or authorization.
"""
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from banking_inputs_candidate import Input, check_inputs
from banking_quarter_selector_candidate import Filing, select_quarter
from source_integrity_candidate import SourceManifest, inspect_local

@dataclass(frozen=True)
class EvidenceResult:
    state: str
    period_end: str | None
    issues: tuple[str, ...]


def evaluate_evidence_flow(root: Path, filings: list[Filing], inputs: list[Input],
                           manifests: list[SourceManifest], issuer: str, as_of: datetime) -> EvidenceResult:
    selection = select_quarter(filings, issuer, as_of)
    if selection.selected is None:
        return EvidenceResult('WITHHELD', None, (selection.reason,))
    selected = selection.selected
    issues = set(check_inputs(inputs, issuer, selected.period_end, as_of).issues)
    # Manifest IDs are exact and unique. Inspect only referenced objects; no implicit filesystem search.
    by_id: dict[str, SourceManifest] = {}
    duplicates: set[str] = set()
    for manifest in manifests:
        if manifest.source_id in by_id: duplicates.add(manifest.source_id)
        else: by_id[manifest.source_id] = manifest
    references: list[tuple[str, str, datetime, str | None]] = [
        ('FILING', selected.ref, selected.available_at, None),
        *((item.field, item.source_ref, item.available_at, item.source_sha256) for item in inputs),
    ]
    for label, source_id, disclosed, expected_sha in references:
        if source_id in duplicates:
            issues.add(f'{label}:SOURCE_ID_AMBIGUOUS')
            continue
        manifest = by_id.get(source_id)
        if manifest is None:
            issues.add(f'{label}:MANIFEST_MISSING')
            continue
        if expected_sha is not None and expected_sha != manifest.sha256_hex:
            issues.add(f'{label}:MANIFEST_DIGEST_MISMATCH')
        if disclosed != manifest.disclosed_at:
            issues.add(f'{label}:DISCLOSURE_TIME_MISMATCH')
        for issue in inspect_local(root, manifest, as_of).issues:
            issues.add(f'{label}:SOURCE_{issue}')
    return EvidenceResult('WITHHELD' if issues else 'SYNTHETIC_LINKAGE_ONLY',
                          selected.period_end.isoformat(), tuple(sorted(issues)))
