#!/usr/bin/env python3
"""Validate the fixed v1 CASA lead inventory; never change admission state."""
import argparse
import csv
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MAP = Path(__file__).with_name('issuer-disclosure-map.v1.json')
TRIAGE = Path(__file__).with_name('PHASE-2-UNSCORED-STUDY-TRIAGE.csv')
# Values are reported issuer leads, not independently authenticated inputs or scores.
EXPECTED = {
    ('SBI', 'Q3FY26'): ('2025-12-31', '39.13', 'domestic_deposits', 13, []),
    ('SBI', 'Q4FY26'): ('2026-03-31', '39.46', 'domestic_deposits', 14, []),
    ('SBI', 'Q1FY27'): ('2026-06-30', '39.24', 'domestic_deposits', 14, []),
    ('SBI', 'Q2FY27'): ('2026-09-30', '38.32', 'domestic_deposits', 14, []),
    ('HDFC_Bank', 'Q1FY27'): ('2026-06-30', '32', 'unconfirmed', 9, [14]),
    ('AU_SFB', 'Q3FY26'): ('2025-12-31', '28.9', 'total_deposits_candidate', 34, [5, 12]),
}
ENTRY_KEYS = {'issuer', 'field', 'quarter', 'period_end', 'reported_value', 'unit', 'denominator_basis',
              'scope', 'inventory_status', 'promotion_eligible', 'source', 'provenance_status', 'basis_note'}
SOURCE_KEYS = {'path', 'sha256', 'physical_page', 'supporting_physical_pages'}


def validate(doc, root=ROOT, triage=TRIAGE):
    """Raise ValueError on invalid schema, altered v1 leads, hashes or unsafe promotions."""
    if not isinstance(doc, dict) or set(doc) != {'schema_version', 'purpose', 'entries'}:
        raise ValueError('invalid document schema')
    if doc['schema_version'] != 'issuer-disclosure-map.v1' or not isinstance(doc['purpose'], str) or not doc['purpose'].strip():
        raise ValueError('invalid schema version or purpose')
    if not isinstance(doc['entries'], list) or len(doc['entries']) != len(EXPECTED):
        raise ValueError('v1 requires exactly six entries')
    seen = set()
    root = Path(root).resolve()
    for row in doc['entries']:
        if not isinstance(row, dict) or set(row) != ENTRY_KEYS:
            raise ValueError('invalid entry schema')
        key = (row['issuer'], row['quarter'])
        if key not in EXPECTED or key in seen:
            raise ValueError('unknown or duplicate issuer/quarter')
        seen.add(key)
        period, value, basis, page, supporting = EXPECTED[key]
        if (row['field'] != 'casa' or row['period_end'] != period or row['reported_value'] != value or
                row['unit'] != 'PERCENT' or row['denominator_basis'] != basis):
            raise ValueError('incorrect v1 field, period, value, unit or denominator basis')
        if (row['scope'] != 'unconfirmed' or row['inventory_status'] != 'AMBIGUOUS' or
                row['promotion_eligible'] is not False or
                row['provenance_status'] != 'UNVERIFIED_SOURCE_AUTHENTICITY_AND_PUBLICATION'):
            raise ValueError('v1 entries must remain non-promotable ambiguous research leads')
        if not isinstance(row['basis_note'], str) or not row['basis_note'].strip():
            raise ValueError('basis note required')
        source = row['source']
        if not isinstance(source, dict) or set(source) != SOURCE_KEYS:
            raise ValueError('invalid source schema')
        expected_path = f'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/{key[0]}/{key[1]}_{period}/{key[0]}_{key[1]}_Presentation.pdf'
        if (source['path'] != expected_path or type(source['physical_page']) is not int or source['physical_page'] != page or
                not isinstance(source['supporting_physical_pages'], list) or
                any(type(p) is not int for p in source['supporting_physical_pages']) or source['supporting_physical_pages'] != supporting):
            raise ValueError('incorrect source path or physical page')
        if not isinstance(source['sha256'], str) or not re.fullmatch(r'[0-9a-f]{64}', source['sha256']):
            raise ValueError('invalid source SHA-256')
        path = (root / source['path']).resolve()
        if not path.is_relative_to(root) or not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest() != source['sha256']:
            raise ValueError('source missing, outside repository, or SHA-256 mismatch')
    if seen != set(EXPECTED):
        raise ValueError('missing expected key')
    with Path(triage).open(newline='', encoding='utf-8-sig') as stream:
        triage_rows = list(csv.DictReader(stream))
    for issuer, quarter in EXPECTED:
        hits = [r for r in triage_rows if r.get('bank') == issuer and r.get('quarter') == quarter and r.get('field') == 'casa']
        if len(hits) != 1 or hits[0].get('inventory_state') != 'AMBIGUOUS':
            raise ValueError('triage row missing, duplicated or not AMBIGUOUS')
    return len(seen)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--map', type=Path, default=MAP)
    args = parser.parse_args()
    try:
        with args.map.open(encoding='utf-8') as stream:
            doc = json.load(stream)
        print(f'PASS: {validate(doc)} non-promotable CASA leads; source bytes and triage checked')
        return 0
    except (OSError, ValueError, TypeError, KeyError) as exc:
        print(f'FAIL: {exc}')
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
