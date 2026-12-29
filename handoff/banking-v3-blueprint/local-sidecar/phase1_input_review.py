#!/usr/bin/env python3
"""Unscored Phase 1 view of the existing Banking filing inventory.

Displays reported leads, original caveats and explicit missing/ambiguous states.
It checks local source-byte hashes against the intake manifest, but does not
re-extract PDFs, authenticate disclosures, admit observations or score them.
"""
import argparse
from collections import Counter, defaultdict
import csv
from datetime import date
import hashlib
import json
import ntpath
from pathlib import Path
import sys

FIELDS = {
    'roa': 'Reported discrete-quarter ROA; average-asset and annualisation conventions must be established.',
    'roe': 'Reported discrete-quarter ROE; equity denominator, scope and annualisation conventions must be established.',
    'nim': 'Reported quarterly net interest margin on average interest-earning assets; verify denominator and annualisation.',
    'casa': 'Reported period-end CASA deposits / total deposits; verify denominator, scope and average-versus-end basis.',
    'gnpa': 'Reported gross NPA / gross advances; verify advances scope and denominator.',
    'nnpa': 'Reported net NPA / net advances; verify advances scope and denominator.',
    'cet1': 'Reported CET1 ratio; verify risk-weighted assets and capital/profit treatment.',
    'car': 'Reported total capital adequacy ratio; verify risk-weighted assets and capital/profit treatment.',
    'growth': 'Reported year-on-year period-end gross advances growth; verify comparable definition and scope.',
    'efficiency': 'Reported quarterly operating expense-to-income ratio; verify core and adjustment basis.',
    'bookValuePerShare': 'Reported common book equity per ordinary share; independently establish equity components and share denominator.',
    'marketClose': 'Unique sourced, positive, same-share, raw unadjusted close at selected EOD as-of; verify identity, calendar and actions.',
}
INVENTORY = 'handoff/banking-v3-blueprint/PHASE-2-FIELD-COVERAGE.csv'
BACKFILL = 'handoff/banking-v3-blueprint/PHASE-2-ORIGINAL-25-PROVENANCE-BACKFILL.csv'
INTAKE = 'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv'
REQUIRED_COVERAGE = {'bank', 'quarter', 'field', 'state', 'value', 'unit', 'scope', 'pdf_path', 'pdf_page', 'section', 'basis', 'reason'}


def csv_rows(path, columns):
    with path.open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        if reader.fieldnames is None or len(set(reader.fieldnames)) != len(reader.fieldnames) or not columns.issubset(reader.fieldnames):
            raise ValueError('missing or duplicate CSV columns: ' + str(path))
        rows = list(reader)
        if any(None in row for row in rows):
            raise ValueError('malformed CSV row: ' + str(path))
        return rows


def iso(value):
    try:
        if not isinstance(value, str) or date.fromisoformat(value).isoformat() != value:
            return None
        return value
    except ValueError:
        return None


def sha_file(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()


def under(root, rel):
    path = Path(rel)
    if path.is_absolute() or path.drive or '..' in path.parts:
        raise ValueError('unsafe source path: ' + rel)
    full = (root / path).resolve()
    try:
        full.relative_to(root.resolve())
    except ValueError:
        raise ValueError('source escapes repository: ' + rel)
    return full


def build(root, as_of):
    if not iso(as_of):
        raise ValueError('as-of must be a valid YYYY-MM-DD date')
    root = root.resolve()
    paths = {name: under(root, name) for name in (INVENTORY, BACKFILL, INTAKE)}
    source_hashes = {name: sha_file(path) for name, path in paths.items()}
    coverage = csv_rows(paths[INVENTORY], REQUIRED_COVERAGE)
    intake = csv_rows(paths[INTAKE], {'Issuer', 'Period', 'QuarterEnd', 'File', 'SHA256', 'RunAt'})
    backfill = csv_rows(paths[BACKFILL], {'bank', 'quarter', 'field', 'pdf_path', 'physical_page',
        'publication_date_claim', 'publication_date_evidence', 'observation_date_claim', 'pinned_as_of_eod', 'additional_caveat', 'manifest_run_at_note'})
    keys = [(r['bank'], r['quarter'], r['field']) for r in coverage]
    if any(not all(k) for k in keys) or len(set(keys)) != len(keys):
        raise ValueError('coverage contains missing or duplicate bank/quarter/field keys')
    if any(r['state'] not in ('AVAILABLE', 'AMBIGUOUS', 'MISSING') or r['field'] not in FIELDS for r in coverage):
        raise ValueError('unknown coverage state or field')
    pairs = sorted({(r['bank'], r['quarter']) for r in coverage})
    if any({r['field'] for r in coverage if (r['bank'], r['quarter']) == pair} != set(FIELDS) for pair in pairs):
        raise ValueError('each bank-quarter must explicitly contain all 12 fields')
    ends = defaultdict(set); manifest_files = defaultdict(list)
    for row in intake:
        if iso(row['QuarterEnd']):
            ends[(row['Issuer'], row['Period'])].add(row['QuarterEnd'])
        manifest_files[(row['Issuer'], ntpath.basename(row['File']).lower())].append(row)
    backfill_by_key = defaultdict(list)
    for row in backfill:
        backfill_by_key[(row['bank'], row['quarter'], row['field'], row['pdf_path'], row['physical_page'])].append(row)
    cache = {}; observations = []
    for row in sorted(coverage, key=lambda r: (r['bank'], r['quarter'], r['field'])):
        bank, quarter, field, state = row['bank'], row['quarter'], row['field'], row['state']
        if state == 'AVAILABLE' and not row['value'].strip():
            raise ValueError('available inventory row has no value: ' + str((bank, quarter, field)))
        if state == 'MISSING' and row['value'].strip():
            raise ValueError('missing inventory row has a value: ' + str((bank, quarter, field)))
        reasons = {'NOT_ADMITTED_NO_SCORING', 'BASIS_AND_SOURCE_REVIEW_REQUIRED', 'AS_OF_PROVENANCE_NOT_AUTHENTICATED'}
        if state == 'AMBIGUOUS': reasons.add('INVENTORY_AMBIGUOUS')
        if state == 'MISSING': reasons.add('INVENTORY_MISSING')
        if field in ('roa', 'roe', 'nim'):
            reasons.add('RETURN_DENOMINATOR_AND_ANNUALISATION_REQUIRE_REVIEW')
        if field == 'nim' and bank == 'HDFC_Bank':
            reasons.add('TOTAL_ASSETS_NIM_NOT_CANDIDATE_IEA_BASIS')
        if field == 'nim' and bank == 'ICICI_Bank':
            reasons.add('NIM_DENOMINATOR_NOT_ESTABLISHED')
        if field == 'nim' and bank == 'AU_SFB':
            reasons.add('NIM_OFF_BOOK_ASSETS_INCLUDED_COMPARABILITY_REVIEW')
        if field == 'nim' and bank == 'SBI':
            reasons.add('NIM_WHOLE_BANK_VERSUS_DOMESTIC_REVIEW')
        if field in ('gnpa', 'nnpa'):
            reasons.add('ADVANCES_VERSUS_CUSTOMER_ASSETS_BASIS_REVIEW')
        if field in ('cet1', 'car'):
            reasons.add('RWA_AND_CAPITAL_TREATMENT_REVIEW')
        if field == 'efficiency':
            reasons.add('CORE_AND_ADJUSTMENT_BASIS_REVIEW')
        if field == 'growth':
            reasons.add('GROSS_ADVANCES_VERSUS_OTHER_GROWTH_BASIS_REVIEW')
        if field == 'bookValuePerShare': reasons.add('ORDINARY_SHARE_AND_EQUITY_DENOMINATOR_UNPROVEN')
        if field == 'marketClose': reasons.add('SAME_SHARE_CLOSE_CALENDAR_AND_ACTIONS_NOT_ESTABLISHED')
        if state != 'MISSING': reasons.add('REPORTED_VALUE_NOT_REEXTRACTED_IN_THIS_VIEW')
        end_values = ends[(bank, quarter)]
        period_end = next(iter(end_values)) if len(end_values) == 1 else None
        if period_end is None: reasons.add('PERIOD_END_MISSING_OR_AMBIGUOUS')
        elif period_end > as_of: reasons.add('PERIOD_AFTER_AS_OF')
        source = {'path': row['pdf_path'] or None, 'physical_page_claim': row['pdf_page'] or None,
                  'section_claim': row['section'] or None, 'sha256_actual': None,
                  'intake_sha256_claim': None, 'hash_matches_intake_claim': None,
                  'source_period_claim': None, 'intake_run_at_claim': None}
        if row['pdf_path']:
            rel = row['pdf_path']; file_path = under(root, rel)
            if rel not in cache:
                cache[rel] = sha_file(file_path) if file_path.is_file() else None
            source['sha256_actual'] = cache[rel]
            if cache[rel] is None: reasons.add('SOURCE_FILE_MISSING')
            matches = manifest_files[(bank, Path(rel).name.lower())]
            if len(matches) != 1:
                reasons.add('SOURCE_MANIFEST_MATCH_MISSING_OR_AMBIGUOUS')
            else:
                rec = matches[0]
                source['intake_sha256_claim'] = rec['SHA256'].lower() or None
                source['hash_matches_intake_claim'] = bool(cache[rel] and source['intake_sha256_claim'] == cache[rel])
                source['source_period_claim'] = rec['Period'] or None
                source['intake_run_at_claim'] = rec['RunAt'] or None
                if not source['hash_matches_intake_claim']: reasons.add('SOURCE_HASH_MISMATCH_OR_MISSING')
                if rec['Period'] != quarter: reasons.add('SOURCE_PERIOD_DIFFERS_FROM_TARGET')
                if iso(rec['RunAt'][:10]) and rec['RunAt'][:10] > as_of: reasons.add('MANIFEST_RUN_CLAIM_AFTER_AS_OF')
            if not row['pdf_page'].isdigit() or int(row['pdf_page']) < 1:
                reasons.add('PHYSICAL_PAGE_MISSING_OR_INVALID')
        elif state != 'MISSING':
            reasons.add('SOURCE_FILE_MISSING')
        prior = backfill_by_key[(bank, quarter, field, row['pdf_path'], row['pdf_page'])]
        dates = {'publication_date_claim': None, 'publication_date_evidence_claim': None,
                 'observation_date_claim': None, 'historical_pinned_as_of_claim': None,
                 'caveat': 'Dates are not established by this view; no date is inferred from the manifest run time.'}
        if len(prior) == 1:
            b = prior[0]
            dates.update({'publication_date_claim': b['publication_date_claim'] or None,
                          'publication_date_evidence_claim': b['publication_date_evidence'] or None,
                          'observation_date_claim': b['observation_date_claim'] or None,
                          'historical_pinned_as_of_claim': b['pinned_as_of_eod'] or None,
                          'caveat': b['manifest_run_at_note'] or b['additional_caveat'] or dates['caveat']})
            for label in ('publication_date_claim', 'observation_date_claim'):
                value = dates[label]
                if value and not iso(value): reasons.add(label.upper() + '_INVALID')
                elif value and value > as_of: reasons.add(label.upper() + '_AFTER_AS_OF')
        elif len(prior) > 1:
            reasons.add('DATE_CLAIM_DUPLICATED')
        else:
            reasons.add('PUBLICATION_AND_OBSERVATION_DATES_UNESTABLISHED')
        observation = {'issuer': bank, 'quarter': quarter, 'quarter_end_from_intake_claim': period_end,
                       'field': field, 'candidate_definition': FIELDS[field],
                       'inventory_state': state,
                       'phase1_state': 'MISSING' if state == 'MISSING' else 'AMBIGUOUS_WITHHELD' if state == 'AMBIGUOUS' else 'REPORTED_LEAD_WITHHELD',
                       'reported_value_claim': row['value'] or None, 'unit_claim': row['unit'] or None,
                       'scope_claim': row['scope'] or None, 'reported_basis_claim': row['basis'] or None,
                       'source': source, 'date_claims': dates, 'inventory_caveat': row['reason'],
                       'exceptions': sorted(reasons), 'candidate_eligible': False}
        if bank == 'SBI' and field == 'bookValuePerShare':
            observation['operator_context'] = 'UNRESOLVED_GAP; no SBI BVPS value or denominator proof is inferred.'
        observations.append(observation)
    return {'scope': 'Phase 1 personal input review; not candidate admission, scoring, routing or a research-gate decision.',
            'as_of_eod': as_of, 'as_of_origin': 'explicit caller input; date is not authenticated',
            'limitations': ['Existing inventory values and locators are leads, not re-extracted or authenticated here.',
                'A matching source hash establishes byte identity with a manifest claim, not source authenticity.',
                'All inputs remain withheld from candidate execution; no score, defaults or financial ratio arithmetic are produced.',
                'MISSING means absent from this filing inventory, not proof that no evidence exists elsewhere; the Phase 0 Windows store was not read or joined.',
                'Nominal quarters and file counts do not demonstrate comparable quarters or distinct archetypes.',
                'Historical date and intake run-time claims must not be backdated or mistaken for authenticated publication.',
                'Personal evidence display and formal qualification are distinct; no gate is changed.'],
            'source_file_sha256': source_hashes, 'inventory_counts': dict(Counter(r['state'] for r in coverage)),
            'phase1_states': dict(Counter(r['phase1_state'] for r in observations)),
            'bank_quarter_count': len(pairs), 'observation_count': len(observations),
            'research_gate': 'NOT_ASSESSED_COMPARABILITY_AND_ARCHETYPES_UNPROVEN',
            'observations': observations}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', type=Path, default=Path(__file__).resolve().parents[3])
    p.add_argument('--as-of', required=True, help='explicit EOD date YYYY-MM-DD; no date is inferred')
    p.add_argument('--output', type=Path, required=True, help='new JSON output; never overwrites')
    a = p.parse_args()
    try:
        result = build(a.repo, a.as_of)
        with a.output.open('x', encoding='utf-8', newline='\n') as f:
            json.dump(result, f, indent=2, ensure_ascii=False); f.write('\n')
        print('Review:', a.output, '| rows:', result['observation_count'], '| states:', result['phase1_states'])
        print('WITHHELD: this is not candidate admission, scoring or research-gate passage.')
        return 0
    except (OSError, ValueError, KeyError, TypeError, csv.Error) as exc:
        print('STOP:', exc, file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
