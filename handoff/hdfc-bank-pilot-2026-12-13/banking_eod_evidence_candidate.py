"""EOD-only synthetic linkage experiment. Not an ingestion or authentication system.

Local bytes, caller-supplied digests, dates and references may all be self-consistent and
still be false, unauthorized, incomplete, or unrelated to the extracted values.
"""
from dataclasses import dataclass
from datetime import date, datetime
from hashlib import sha256
from pathlib import Path
from banking_eod_selection_candidate import Filing, select_and_check

@dataclass(frozen=True)
class Manifest:
    source_id: str
    relative_path: str
    sha256_hex: str
    published_date: date | None
    disclosure_ref: str
    permission_ref: str

@dataclass(frozen=True)
class Result:
    state: str
    issues: tuple[str, ...]
    version_id: str | None = None


def inspect(root: Path, m: Manifest, claimed: date | None, as_of: date) -> set[str]:
    issues: set[str] = set()
    if not isinstance(m.disclosure_ref, str) or not m.disclosure_ref.strip(): issues.add('DISCLOSURE_REF_MISSING')
    if not isinstance(m.permission_ref, str) or not m.permission_ref.strip(): issues.add('PERMISSION_REF_MISSING')
    if not isinstance(m.published_date, date) or isinstance(m.published_date, datetime): issues.add('PUBLICATION_DATE_INVALID')
    elif m.published_date > as_of: issues.add('NOT_YET_PUBLIC')
    if m.published_date != claimed: issues.add('PUBLICATION_DATE_MISMATCH')
    valid_sha = isinstance(m.sha256_hex, str) and len(m.sha256_hex) == 64 and all(c in '0123456789abcdef' for c in m.sha256_hex)
    if not valid_sha: issues.add('SHA256_INVALID')
    try:
        base = root.resolve(strict=True)
        rel = Path(m.relative_path)
        if rel.is_absolute(): raise ValueError('absolute paths not permitted')
        path = (base / rel).resolve(strict=True)
        if not path.is_relative_to(base) or not path.is_file(): raise ValueError('unsafe path')
        h = sha256()
        with path.open('rb') as f:
            for chunk in iter(lambda: f.read(65536), b''): h.update(chunk)
        if valid_sha and h.hexdigest() != m.sha256_hex: issues.add('SHA256_MISMATCH')
    except (OSError, ValueError, TypeError, RuntimeError): issues.add('FILE_UNAVAILABLE_OR_UNSAFE')
    return issues


def evaluate(root: Path, filings: list[Filing], manifests: list[Manifest], issuer: str, as_of: date, pinned_end: date | None = None) -> Result:
    selection = select_and_check(filings, issuer, as_of, pinned_end)
    if selection.state != 'SYNTHETIC_STRUCTURE_ONLY': return Result('WITHHELD', selection.reasons)
    matches = [f for f in filings if f.issuer == issuer and f.scope == 'STANDALONE' and f.version_id == selection.selected_version]
    if len(matches) != 1: return Result('WITHHELD', ('VERSION_ID_AMBIGUOUS',))
    selected = matches[0]
    by_id: dict[str, list[Manifest]] = {}
    for manifest in manifests: by_id.setdefault(manifest.source_id, []).append(manifest)
    refs = [('BUNDLE', selected.version_id, selected.published_date)] + [(m.field, m.source_id, m.publication_date) for m in selected.items]
    issues: set[str] = set()
    for label, source_id, claimed in refs:
        candidates = by_id.get(source_id, [])
        if not candidates: issues.add(f'{label}:MANIFEST_MISSING'); continue
        if len(candidates) != 1: issues.add(f'{label}:MANIFEST_AMBIGUOUS'); continue
        for issue in inspect(root, candidates[0], claimed, as_of): issues.add(f'{label}:{issue}')
    return Result('WITHHELD' if issues else 'SYNTHETIC_EOD_LINKAGE_ONLY', tuple(sorted(issues)), selected.version_id)
