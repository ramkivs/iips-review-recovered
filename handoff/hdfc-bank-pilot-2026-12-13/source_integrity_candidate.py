"""Offline evidence-integrity design only; never fetches or admits data.

Caller attestations and a matching SHA do not prove provenance, dissemination or rights.
"""
from dataclasses import dataclass
from datetime import datetime
from hashlib import sha256
from pathlib import Path

@dataclass(frozen=True)
class SourceManifest:
    source_id: str
    relative_path: str
    sha256_hex: str
    disclosed_at: datetime
    evidence_ref: str
    permission_ref: str

@dataclass(frozen=True)
class Check:
    state: str
    issues: tuple[str, ...]


def inspect_local(root: Path, m: SourceManifest, as_of: datetime) -> Check:
    if not isinstance(as_of, datetime) or as_of.tzinfo is None or as_of.utcoffset() is None:
        raise ValueError('aware as_of required')
    issues: set[str] = set()
    if not isinstance(m.source_id, str) or not m.source_id.strip(): issues.add('MISSING_SOURCE_ID')
    if not isinstance(m.evidence_ref, str) or not m.evidence_ref.strip(): issues.add('MISSING_DISSEMINATION_EVIDENCE_REF')
    if not isinstance(m.permission_ref, str) or not m.permission_ref.strip(): issues.add('MISSING_PERMISSION_REF')
    valid_hash = isinstance(m.sha256_hex, str) and len(m.sha256_hex) == 64 and all(c in '0123456789abcdef' for c in m.sha256_hex)
    if not valid_hash: issues.add('INVALID_SHA256')
    if not isinstance(m.disclosed_at, datetime) or m.disclosed_at.tzinfo is None or m.disclosed_at.utcoffset() is None:
        issues.add('INVALID_DISCLOSURE_TIME')
    elif m.disclosed_at > as_of:
        issues.add('NOT_YET_PUBLIC')
    try:
        root = root.resolve(strict=True)
        rel = Path(m.relative_path)
        if rel.is_absolute():
            raise ValueError('absolute paths are not allowed')
        source = (root / rel).resolve(strict=True)
        if not source.is_relative_to(root) or not source.is_file():
            raise ValueError('source outside root or not a regular file')
        # Demo reads an already-provided local file only; a production design must address
        # immutable snapshots, symlink/TOCTOU protections and resource limits.
        with source.open('rb') as f:
            digest = sha256()
            for block in iter(lambda: f.read(65536), b''):
                digest.update(block)
        if valid_hash and digest.hexdigest() != m.sha256_hex: issues.add('SHA256_MISMATCH')
    except (OSError, ValueError, TypeError, RuntimeError):
        issues.add('SOURCE_FILE_UNAVAILABLE_OR_UNSAFE')
    return Check('WITHHELD' if issues else 'INTEGRITY_SHAPE_ONLY', tuple(sorted(issues)))
