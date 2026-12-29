#!/usr/bin/env python3
"""Build a row-by-row evidence assessment, never a score or qualification decision.

Requires pypdf for checking physical PDF page bounds. Run against the repository
and write to a new output directory; immutable historical inventories are inputs.
"""
import argparse
import collections
import csv
import hashlib
import json
import re
from decimal import Decimal, InvalidOperation
from datetime import date
from pathlib import Path

from pypdf import PdfReader
from phase1_bse_close_review import build as build_bse_review
from phase1_bse_snapshot_review import build as build_bse_snapshot
from phase1_receipt_claim_review import build as build_receipt_claims, RECEIPTS, ATTACHMENTS, PROVIDED
from phase1_mismatch_claim_review import build as build_mismatch_claims, COMPARISON
from phase1_windows_close_review import build as build_windows_closes, CLAIMS as WINDOWS_CLOSES
from phase1_hdfc_q4_artifacts import build as build_hdfc_q4, MANIFEST as HDFC_Q4_MANIFEST
from phase1_banking_annual_review import build as build_annual_review, EXCERPTS as ANNUAL_EXCERPTS, MANIFEST as ANNUAL_MANIFEST
from phase1_bvps_quarterly_audit import build as build_bvps_quarterly
from phase1_field_definition_review import describe as describe_field, FIELDS as DEFINITION_FIELDS

REVIEW = Path('handoff/banking-v3-blueprint/PHASE-1-REVIEWED-INPUT-SET.json')
BACKFILL = Path('handoff/banking-v3-blueprint/PHASE-2-ORIGINAL-25-PROVENANCE-BACKFILL.csv')
MARKET = Path('handoff/banking-v3-blueprint/PHASE-1-THIRD-PARTY-MARKET-LEADS.json')
INTAKE = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv')
MULTIBANK = Path('handoff/banking-v3-blueprint/PHASE-1-MULTIBANK-SOURCE-CORROBORATION.json')
CORROBORATION = Path('handoff/banking-v3-blueprint/PHASE-1-ICICI-EXCHANGE-TEXT-CORROBORATION.json')
RELEASE = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228/release-manifest.json')
SHARE_LEADS = Path('handoff/banking-v3-blueprint/PHASE-1-ISSUER-SHARE-COUNT-LEADS.json')
AS_OF_CEILING = '2026-12-24'
PILOT_DATE = '2026-12-13'
REVIEW_DATE = '2026-12-13'  # date of this assessment, not the study ceiling
BANKS = {'AU_SFB', 'HDFC_Bank', 'ICICI_Bank', 'SBI'}
QUARTERS = {'Q3FY26', 'Q4FY26', 'Q1FY27', 'Q2FY27'}
FIELDS = {'roa', 'roe', 'nim', 'casa', 'gnpa', 'nnpa', 'cet1', 'car', 'growth', 'efficiency', 'bookValuePerShare', 'marketClose'}


def hash_file(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(1048576), b''):
            h.update(chunk)
    return h.hexdigest()


def local_path(root, value):
    p = Path(value)
    if p.is_absolute() or '..' in p.parts:
        raise ValueError('unsafe input path')
    out = (root / p).resolve()
    if not out.is_relative_to(root.resolve()):
        raise ValueError('source escapes root')
    return out


def finite_number(value):
    if value is None or isinstance(value, bool):
        return False
    try:
        return Decimal(str(value)).is_finite()
    except (InvalidOperation, ValueError):
        return False


def numeric_check(field, value):
    if not finite_number(value):
        return 'NOT_NUMERIC'
    v = Decimal(str(value))
    if field in ('bookValuePerShare', 'marketClose'):
        return 'POSITIVE' if v > 0 else 'NOT_POSITIVE'
    if field in ('casa', 'gnpa', 'nnpa', 'cet1', 'car'):
        return 'WITHIN_ZERO_TO_100' if Decimal(0) <= v <= Decimal(100) else 'OUTSIDE_ZERO_TO_100_REVIEW'
    return 'FINITE_NO_RANGE_ASSUMED'


def page_value_evidence(text, value):
    """Check token presence only; this does not establish row/column or basis."""
    if value is None or not finite_number(value):
        return {'status': 'NOT_CHECKED_NON_NUMERIC', 'matching_token_count': 0, 'contexts': []}
    if not text or len(text.strip()) < 40:
        return {'status': 'TEXT_UNAVAILABLE_OR_TOO_SHORT', 'matching_token_count': 0, 'contexts': []}
    target = Decimal(str(value))
    contexts = []
    count = 0
    for match in re.finditer(r'(?<![\w.])-?\d+(?:\.\d+)?(?![\w.])', text):
        if Decimal(match.group()) == target:
            count += 1
            if len(contexts) < 2:
                contexts.append(' '.join(text[max(0, match.start()-90):min(len(text), match.end()+90)].split()))
    return {'status': 'NUMERIC_TOKEN_PRESENT_NOT_A_COLUMN_CHECK' if count else 'NUMERIC_TOKEN_NOT_EXTRACTED_REVIEW_PAGE',
            'matching_token_count': count, 'contexts': contexts}


def admission_gates(row):
    """A conservative evidence-state calculation; UNKNOWN is not proven failure."""
    checks = {
        'reported_value': 'PASS' if row['value_evidence_state'] == 'REPORTED_VALUE' else 'NOT_ESTABLISHED',
        'unit': 'PASS' if row['unit_check'] == 'EXPECTED_UNIT_CLAIM' else 'NOT_ESTABLISHED',
        'local_source_hash': 'PASS' if row['local_hash_check'] == 'HASH_MATCH' else 'NOT_ESTABLISHED',
        'physical_locator': 'PASS' if row['page_check'] == 'PAGE_IN_BOUNDS' else 'NOT_ESTABLISHED',
        'numeric_sanity': 'REVIEW' if row['numeric_sanity_check'] in ('NOT_POSITIVE', 'OUTSIDE_ZERO_TO_100_REVIEW') else ('NOT_ESTABLISHED' if row['numeric_sanity_check'] == 'NOT_NUMERIC' else 'PASS'),
        'scope': 'PASS' if row['scope_verification'] == 'VERIFIED' or row['source_text_scope_established'] else 'NOT_ESTABLISHED',
        'basis_comparability': 'PASS' if row['source_text_target_basis_established'] or 'BASIS_COMPARABILITY_NOT_ADJUDICATED' not in row['open_requirements'] else 'NOT_ESTABLISHED',
        'filing_to_local_bytes': 'NOT_ESTABLISHED' if any(x in row['open_requirements'] for x in ('SOURCE_AUTHENTICITY_AND_FILING_JOIN_NOT_VERIFIED', 'LOCAL_BYTES_TO_EXCHANGE_FILING_JOIN_NOT_VERIFIED')) else 'PASS',
        'quarter_end': 'PASS' if row['source_text_period_established'] else 'NOT_ESTABLISHED',
        'pinned_as_of_eod': 'NOT_ESTABLISHED' if any(x in row['open_requirements'] for x in ('AS_OF_EOD_NOT_PINNED', 'PINNED_AS_OF_AFTER_REVIEW_DATE', 'PINNED_AS_OF_INVALID')) else 'PASS',
        'publication_and_observation': 'NOT_ESTABLISHED' if 'PUBLICATION_AND_OBSERVATION_NOT_AUTHENTICATED' in row['open_requirements'] else 'PASS',
        'cross_field': 'REVIEW' if row['cross_field_display_check'] == 'DISPLAY_ORDER_REQUIRES_REVIEW' else ('PASS' if row['source_text_pair_established'] and row['cross_field_display_check'] == 'DISPLAY_ORDER_OK_BASIS_UNVERIFIED' else ('NOT_ESTABLISHED' if row['field'] in ('gnpa','nnpa','cet1','car') else 'NOT_APPLICABLE')),
        'market_security_date_actions': ('NOT_ESTABLISHED' if 'STUDY_AS_OF_TRADE_DATE_SECURITY_AND_ACTIONS_NOT_JOINED' in row['open_requirements'] else 'PASS') if row['field'] == 'marketClose' else 'NOT_APPLICABLE',
    }
    return checks


def load_csv(path):
    with path.open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames or len(reader.fieldnames) != len(set(reader.fieldnames)):
            raise ValueError('invalid CSV headers')
        rows = list(reader)
        if any(None in r for r in rows):
            raise ValueError('malformed CSV row')
        return rows


def classify_pair(rows, low, high):
    a, b = rows[low], rows[high]
    if any(x['review_state'] != 'REPORTED_LEAD_WITHHELD' or not finite_number(x['reported_lead']) for x in (a, b)):
        return 'NOT_COMPARABLE_OR_INCOMPLETE'
    if a.get('scope_claim') != b.get('scope_claim') or a.get('scope_claim') != 'STANDALONE':
        return 'SCOPE_NOT_ESTABLISHED'
    # Numerical sanity only. This is not a claim that bases/rounding are comparable.
    return 'DISPLAY_ORDER_OK_BASIS_UNVERIFIED' if Decimal(str(a['reported_lead'])) <= Decimal(str(b['reported_lead'])) else 'DISPLAY_ORDER_REQUIRES_REVIEW'


def build(root):
    root = root.resolve()
    reviewed = json.loads((root / REVIEW).read_text(encoding='utf-8'))
    backfill = load_csv(root / BACKFILL)
    intake = load_csv(root / INTAKE)
    market = json.loads((root / MARKET).read_text(encoding='utf-8'))
    share_leads = json.loads((root / SHARE_LEADS).read_text(encoding='utf-8'))['rows']
    share_index = {}
    for lead in share_leads:
        key = (lead['issuer'], lead['quarter'])
        if key in share_index or lead.get('candidate_eligible') is not False or lead.get('bvps_denominator_established') is not False:
            raise ValueError('duplicate or improperly admitted share-count lead')
        action = lead.get('hdfc_bonus_action')
        if action:
            action_path = local_path(root, action['local_results_pdf'])
            if hash_file(action_path) != action['local_results_sha256']:
                raise ValueError('bonus action local PDF hash mismatch')
            if any(not isinstance(page, int) or not 1 <= page <= len(PdfReader(str(action_path)).pages) for page in action['local_results_physical_pages']):
                raise ValueError('bonus action page out of bounds')
        share_index[key] = lead
    receipt_index = build_receipt_claims(root)
    mismatch_index = build_mismatch_claims(root)
    windows_close_index = build_windows_closes(root)
    hdfc_q4_artifacts = build_hdfc_q4(root)
    annual_review = build_annual_review(root)
    bvps_quarterly = build_bvps_quarterly(root)
    bse_index = {(r['issuer'], r['quarter_reference']): r for r in build_bse_review(root)['rows']}
    snapshot_index = {r['issuer']: r for r in build_bse_snapshot(root)['rows']}
    for (issuer, quarter), lead in share_index.items():
        if issuer not in snapshot_index or lead['isin'] != snapshot_index[issuer]['source_row']['ISIN']:
            raise ValueError('share-count lead does not match snapshot ISIN')
    release_files = json.loads((root / RELEASE).read_text(encoding='utf-8'))['files']
    release_index = {}
    for item in release_files:
        if item['asset'] in release_index:
            raise ValueError('duplicate release asset name')
        release_index[item['asset']] = item
    corroboration = json.loads((root / CORROBORATION).read_text(encoding='utf-8'))
    corroboration_index = {}
    for item in corroboration['rows']:
        k = (item['issuer'], item['quarter'], item['field'])
        if k in corroboration_index:
            raise ValueError('duplicate corroboration key')
        corroboration_index[k] = item
    multibank = json.loads((root / MULTIBANK).read_text(encoding='utf-8'))
    multi_index = {}
    for item in multibank['rows']:
        k = (item['issuer'], item['quarter'], item['field'])
        if k in multi_index:
            raise ValueError('duplicate multibank corroboration key')
        multi_index[k] = item
    records = reviewed['rows']
    wanted = {(b, q, f) for b in BANKS for q in QUARTERS for f in FIELDS}
    by_key = {(r['issuer'], r['quarter'], r['field']): r for r in records}
    if len(records) != 192 or set(by_key) != wanted:
        raise ValueError('review keys are incomplete or duplicated')
    backfill_index = collections.defaultdict(list)
    for r in backfill:
        backfill_index[(r['bank'], r['quarter'], r['field'], r['pdf_path'], r['physical_page'])].append(r)
    manifest_index = collections.defaultdict(list)
    for r in intake:
        name = r['File'].replace('\\', '/').split('/')[-1].lower()
        manifest_index[(r['Issuer'], r['Period'], name)].append(r)
    market_index = {}
    for r in market['rows']:
        key = (r['issuer_hint'], r['quarter_end_reference'])
        if key in market_index:
            raise ValueError('duplicate market reference')
        market_index[key] = r['third_party_row']
    source_cache = {}
    text_cache = {}
    result = []
    for key in sorted(wanted):
        r = by_key[key]
        source_path, expected_hash = r.get('source_path'), r.get('source_sha256')
        source_status, page_status, manifest_status, capture_claim = 'NOT_AVAILABLE', 'NOT_AVAILABLE', 'NOT_AVAILABLE', None
        if source_path:
            if source_path not in source_cache:
                path = local_path(root, source_path)
                if path.is_file():
                    try:
                        source_cache[source_path] = (hash_file(path), len(PdfReader(str(path)).pages), None)
                    except Exception as exc:
                        source_cache[source_path] = (hash_file(path), None, type(exc).__name__)
                else:
                    source_cache[source_path] = (None, None, 'FILE_MISSING')
            actual, pages, error = source_cache[source_path]
            source_status = 'HASH_MATCH' if actual and actual == expected_hash else 'FILE_MISSING' if actual is None else 'HASH_MISMATCH_OR_UNCLAIMED'
            page = r.get('physical_page')
            page_status = 'PAGE_IN_BOUNDS' if isinstance(page, int) and not isinstance(page, bool) and pages is not None and 1 <= page <= pages else 'PAGE_UNVERIFIED_OR_OUT_OF_BOUNDS'
            matches = manifest_index[(r['issuer'], r['quarter'], Path(source_path).name.lower())]
            if len(matches) == 1:
                manifest_status = 'MANIFEST_HASH_MATCH' if actual and matches[0]['SHA256'].lower() == actual else 'MANIFEST_HASH_MISMATCH'
                capture_claim = matches[0]['RunAt'] or None
            else:
                manifest_status = 'MANIFEST_MATCH_MISSING_OR_DUPLICATE'
        else:
            actual, pages, error = None, None, None
        release_match = None
        if source_path:
            release_name = Path(source_path).stem + '_NSE.pdf'
            if release_name in release_index:
                asset = release_index[release_name]
                release_match = {'asset_name': release_name, 'release_sha256_claim': asset['sha256'],
                                 'comparison_to_local': 'SAME_HASH_CLAIM' if actual and actual == asset['sha256'] else 'DIFFERENT_HASH_CLAIM',
                                 'caveat': 'Filename correlation and claimed digest only; not proof of attachment URL or independent access to release bytes.'}
        pkey = (r['issuer'], r['quarter'], r['field'], source_path or '', str(r.get('physical_page') or ''))
        provenance = backfill_index[pkey]
        if len(provenance) > 1:
            raise ValueError('duplicate provenance claim')
        pub_claim = provenance[0]['publication_date_claim'] or None if provenance else None
        observation_claim = provenance[0]['observation_date_claim'] or None if provenance else None
        pinned_as_of_claim = provenance[0]['pinned_as_of_eod'] or None if provenance else None
        expected_unit = 'INR_PER_SHARE' if r['field'] in ('bookValuePerShare', 'marketClose') else 'PERCENT'
        value = r.get('reported_lead')
        numeric = finite_number(value)
        value_state = ('MISSING' if value is None else 'NON_NUMERIC_OR_APPROXIMATE' if not numeric else
                       'REPORTED_VALUE' if r['review_state'] == 'REPORTED_LEAD_WITHHELD' else 'AMBIGUOUS_VALUE')
        numeric_status = numeric_check(r['field'], value)
        unit_status = 'EXPECTED_UNIT_CLAIM' if r.get('unit') == expected_unit else 'UNIT_NOT_ESTABLISHED'
        corroborated = corroboration_index.get(key)
        if corroborated and (corroborated['value'] != value or corroborated['local_path'] != source_path or corroborated['local_page'] != r.get('physical_page') or corroborated['local_sha256'] != expected_hash):
            raise ValueError('corroboration no longer matches review row')
        multi = multi_index.get(key)
        if multi and (multi['value_claim'] != value or multi['local_path'] != source_path or multi['local_page'] != r.get('physical_page') or multi['local_sha256'] != expected_hash):
            raise ValueError('multibank corroboration no longer matches review row')
        flags = []
        if value_state != 'REPORTED_VALUE': flags.append('VALUE_OR_PERIOD_AMBIGUOUS_OR_MISSING')
        if source_status != 'HASH_MATCH': flags.append('LOCAL_SOURCE_BYTES_NOT_MATCHED')
        if page_status != 'PAGE_IN_BOUNDS': flags.append('PHYSICAL_PAGE_NOT_CHECKABLE')
        if manifest_status != 'MANIFEST_HASH_MATCH': flags.append('INTAKE_MANIFEST_MATCH_NOT_ESTABLISHED')
        if unit_status != 'EXPECTED_UNIT_CLAIM': flags.append('EXPECTED_UNIT_NOT_ESTABLISHED')
        # Scope and methodology were recorded as unverified in the reviewed corpus.
        source_scope = bool((corroborated and corroborated.get('explicit_bank_scope')) or (multi and multi.get('explicit_bank_scope')))
        source_basis = bool((corroborated and corroborated.get('target_basis_explicit')) or (multi and multi.get('target_basis_explicit')))
        source_pair = bool(multi and multi.get('paired_ratios_same_table_and_scope'))
        if r.get('scope_verification') != 'VERIFIED' and not source_scope: flags.append('SCOPE_NOT_VERIFIED')
        if not source_basis: flags.append('BASIS_COMPARABILITY_NOT_ADJUDICATED')
        flags.append('LOCAL_BYTES_TO_EXCHANGE_FILING_JOIN_NOT_VERIFIED' if (corroborated or multi) else 'SOURCE_AUTHENTICITY_AND_FILING_JOIN_NOT_VERIFIED')
        flags.append('PUBLICATION_AND_OBSERVATION_NOT_AUTHENTICATED')
        if not pinned_as_of_claim:
            flags.append('AS_OF_EOD_NOT_PINNED')
        else:
            try:
                if date.fromisoformat(pinned_as_of_claim[:10]) > date.fromisoformat(REVIEW_DATE):
                    flags.append('PINNED_AS_OF_AFTER_REVIEW_DATE')
            except ValueError:
                flags.append('PINNED_AS_OF_INVALID')
        if capture_claim:
            try:
                if date.fromisoformat(capture_claim[:10]) > date.fromisoformat(REVIEW_DATE):
                    flags.append('INTAKE_RUN_CLAIM_AFTER_REVIEW_DATE_UNVERIFIED')
            except ValueError:
                flags.append('INTAKE_RUN_DATE_INVALID')
        if r['field'] == 'marketClose':
            flags.append('STUDY_AS_OF_TRADE_DATE_SECURITY_AND_ACTIONS_NOT_JOINED')
        counterpart = None
        if r['field'] in ('nnpa', 'gnpa', 'cet1', 'car'):
            pair = ('nnpa', 'gnpa') if r['field'] in ('nnpa', 'gnpa') else ('cet1', 'car')
            counterpart = classify_pair({f: by_key[(key[0], key[1], f)] for f in pair}, *pair)
        reference = market_index.get((r['issuer'], r['quarter_end_claim'])) if r['field'] == 'marketClose' else None
        windows_date = '2026-03-30' if r['quarter_end_claim']=='2026-03-31' else r['quarter_end_claim']
        windows_reference = windows_close_index.get((r['issuer'], windows_date)) if r['field']=='marketClose' else None
        share_lead = share_index.get((r['issuer'], r['quarter'])) if r['field'] == 'bookValuePerShare' else None
        if share_lead and share_lead['period_end'] != r['quarter_end_claim']:
            raise ValueError('share-count period differs from reviewed quarter')
        result.append({
            'issuer': r['issuer'], 'quarter': r['quarter'], 'quarter_end_claim': r['quarter_end_claim'], 'field': r['field'],
            'value_claim': value, 'value_evidence_state': value_state, 'numeric_sanity_check': numeric_status, 'unit_claim': r.get('unit'), 'unit_check': unit_status,
            'scope_claim': r.get('scope_claim'), 'scope_verification': r.get('scope_verification'),
            'source_text_scope_established': source_scope, 'source_text_target_basis_established': source_basis,
            'source_text_pair_established': source_pair, 'source_text_period_established': bool(corroborated or multi),
            'review_state': r['review_state'], 'source_path': source_path, 'source_sha256_claim': expected_hash,
            'source_sha256_actual': actual, 'local_hash_check': source_status, 'manifest_hash_check': manifest_status,
            'physical_page': r.get('physical_page'), 'physical_page_count': pages, 'page_check': page_status,
            'release_asset_name_and_hash_claim': release_match,
            'operator_nse_receipt_claim': receipt_index.get(source_path),
            'operator_mismatch_comparison_claim': mismatch_index.get(source_path),
            'exchange_text_corroboration': ({**corroborated, 'source_url': corroboration['source_url'], 'observation_date': corroboration['observation_date'], 'limitations': corroboration['limitations']} if corroborated else None),
            'multibank_source_corroboration': multi,
            'pdf_error': error, 'source_basis_and_limitations': r.get('basis_and_limitations'),
            'review_source': r.get('review_source'), 'supplemental_review_source': r.get('supplemental_review_source'),
            'publication_date_claim': pub_claim, 'publication_date_evidence_claim': provenance[0]['publication_date_evidence'] if provenance else None,
            'observation_date_claim': observation_claim, 'pinned_as_of_eod_claim': pinned_as_of_claim, 'intake_run_at_claim': capture_claim,
            'chronology_status': 'CLAIMS_ONLY_NOT_AUTHENTICATED' if provenance else 'NOT_ESTABLISHED',
            'as_of_ceiling': AS_OF_CEILING, 'historical_pilot_date': PILOT_DATE,
            'cross_field_display_check': counterpart, 'market_reference_not_admitted': reference,
            'windows_quarter_date_reference_not_admitted': ({**windows_reference, 'date_note': '2026-03-30 is a separate prior-session lead, not automatically the March 31 as-of.' if r['quarter_end_claim']=='2026-03-31' else 'Reported quarter-end session reference, not the common snapshot.'} if windows_reference else None),
            'windows_ceiling_date_reference_not_admitted': windows_close_index.get((r['issuer'],'2026-12-24')) if r['field']=='marketClose' else None,
            'bse_reference_not_admitted': bse_index.get((r['issuer'], r['quarter'])) if r['field'] == 'marketClose' else None,
            'bse_common_snapshot_reference': snapshot_index.get(r['issuer']) if r['field'] == 'marketClose' else None,
            'issuer_share_count_lead': share_lead,
            'field_methodology_review': describe_field(r['issuer'],r['quarter'],r['field']) if r['field'] in DEFINITION_FIELDS else None,
            'bvps_quarterly_source_review': bvps_quarterly.get((r['issuer'],r['quarter'])) if r['field']=='bookValuePerShare' else None,
            'annual_fy26_bvps_context_not_admitted': annual_review.get(r['issuer']) if r['quarter']=='Q4FY26' and r['field']=='bookValuePerShare' else None,
            'hdfc_q4_artifact_dispositions': hdfc_q4_artifacts['artifacts'] if (r['issuer'], r['quarter']) == ('HDFC_Bank', 'Q4FY26') else None,
            'hdfc_q4_q2_bvps_review': hdfc_q4_artifacts['bvps_review'] if r['issuer'] == 'HDFC_Bank' and r['quarter'] in ('Q4FY26','Q2FY27') and r['field'] == 'bookValuePerShare' else None,
            'hdfc_market_preconditions_review': hdfc_q4_artifacts['market_preconditions'] if r['issuer'] == 'HDFC_Bank' and r['field'] == 'marketClose' else None,
            'open_requirements': flags,
        })
        entry = result[-1]
        page_number = entry['physical_page']
        text_key = (source_path, page_number)
        if source_path and page_status == 'PAGE_IN_BOUNDS':
            if text_key not in text_cache:
                try:
                    text_cache[text_key] = PdfReader(str(local_path(root, source_path))).pages[page_number-1].extract_text() or ''
                except Exception:
                    text_cache[text_key] = ''
            text = text_cache[text_key]
        else:
            text = ''
        entry['page_numeric_token_check'] = page_value_evidence(text, value)
        entry['admission_gates'] = admission_gates(entry)
        entry['candidate_eligible'] = all(v in ('PASS', 'NOT_APPLICABLE') for v in entry['admission_gates'].values())
        if entry['candidate_eligible']:
            entry['decision'] = 'CANDIDATE_REQUIREMENTS_ESTABLISHED'
        elif r['review_state'] == 'MISSING' and r['field'] == 'marketClose' and windows_reference:
            entry['decision'] = 'UNADMITTED_CLOSE_REFERENCE_ONLY'
        elif r['review_state'] == 'MISSING':
            entry['decision'] = 'MISSING_IN_JOINED_REVIEW'
        elif r['review_state'] == 'AMBIGUOUS_WITHHELD':
            entry['decision'] = 'AMBIGUOUS_NOT_ADMITTED'
        else:
            entry['decision'] = 'EVIDENCE_INCOMPLETE_NOT_ADMITTED'

    return {'title': 'Banking Phase 1 — 192 row evidence assessment',
            'interpretation': 'Each check is independent. HASH_MATCH proves local bytes match a recorded claim, not issuer authenticity. A NOT_ADMITTED result is not proof the disclosure is false. No qualification, score, routing or engine was run.',
            'inputs': {str(p): hash_file(root / p) for p in (REVIEW, BACKFILL, INTAKE, MARKET, RELEASE, CORROBORATION, MULTIBANK, RECEIPTS, COMPARISON, WINDOWS_CLOSES, HDFC_Q4_MANIFEST, ANNUAL_EXCERPTS, ANNUAL_MANIFEST, Path(hdfc_q4_artifacts['bvps_review']['separate_q2_presentation_context']['path']), *(Path(a['path']) for a in hdfc_q4_artifacts['artifacts']), *(ATTACHMENTS / x for x in sorted(PROVIDED)))},
            'as_of_ceiling': AS_OF_CEILING, 'historical_pilot_date': PILOT_DATE,
            'hdfc_q4_artifact_manifest': hdfc_q4_artifacts,
            'windows_store': 'Selected operator-exported rows are linked as unadmitted claims. Full store and capture blobs were not supplied; values are not promoted into candidate inputs.',
            'counts': {'rows': len(result), 'local_hash_match': sum(r['local_hash_check']=='HASH_MATCH' for r in result),
                       'page_in_bounds': sum(r['page_check']=='PAGE_IN_BOUNDS' for r in result),
                       'reported_numeric_lead': sum(r['value_evidence_state']=='REPORTED_VALUE' for r in result),
                       'date_claims_present': sum(r['chronology_status']=='CLAIMS_ONLY_NOT_AUTHENTICATED' for r in result),
                       'source_text_scope_established': sum(r['source_text_scope_established'] for r in result),
                       'source_text_target_basis_established': sum(r['source_text_target_basis_established'] for r in result),
                       'numeric_token_present': sum(r['page_numeric_token_check']['status']=='NUMERIC_TOKEN_PRESENT_NOT_A_COLUMN_CHECK' for r in result),
                       'numeric_token_not_extracted': sum(r['page_numeric_token_check']['status']=='NUMERIC_TOKEN_NOT_EXTRACTED_REVIEW_PAGE' for r in result),
                       'multibank_text_corroborated_leads': sum(r['multibank_source_corroboration'] is not None for r in result),
                       'exchange_text_corroborated_leads': sum(r['exchange_text_corroboration'] is not None for r in result),
                       'future_intake_run_claims': sum('INTAKE_RUN_CLAIM_AFTER_REVIEW_DATE_UNVERIFIED' in r['open_requirements'] for r in result),
                       'market_references_not_admitted': sum(r['market_reference_not_admitted'] is not None for r in result),
                       'bse_references_not_admitted': sum(r['bse_reference_not_admitted'] is not None for r in result),
                       'bse_common_snapshot_row_links': sum(r['bse_common_snapshot_reference'] is not None for r in result),
                       'issuer_share_count_leads': sum(r['issuer_share_count_lead'] is not None for r in result),
                       'operator_receipt_row_links': sum(r['operator_nse_receipt_claim'] is not None for r in result),
                       'operator_mismatch_comparison_row_links': sum(r['operator_mismatch_comparison_claim'] is not None for r in result),
                       'windows_quarter_reference_row_links': sum(r['windows_quarter_date_reference_not_admitted'] is not None for r in result),
                       'annual_fy26_bvps_context_row_links': sum(r['annual_fy26_bvps_context_not_admitted'] is not None for r in result),
                       'bvps_quarterly_review_row_links': sum(r['bvps_quarterly_source_review'] is not None for r in result),
                       'field_methodology_review_row_links': sum(r['field_methodology_review'] is not None for r in result),
                       'release_named_asset_same_hash_claim': sum(bool(r['release_asset_name_and_hash_claim'] and r['release_asset_name_and_hash_claim']['comparison_to_local']=='SAME_HASH_CLAIM') for r in result),
                       'release_named_asset_different_hash_claim': sum(bool(r['release_asset_name_and_hash_claim'] and r['release_asset_name_and_hash_claim']['comparison_to_local']=='DIFFERENT_HASH_CLAIM') for r in result),
                       'not_admitted': sum(not r['candidate_eligible'] for r in result)},
            'rows': result}


def write_outputs(output, data):
    output.mkdir(parents=True, exist_ok=False)
    (output / 'assessment.json').write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    cols = ['issuer','quarter','quarter_end_claim','field','value_claim','value_evidence_state','numeric_sanity_check','unit_claim','unit_check','scope_claim','scope_verification','local_hash_check','manifest_hash_check','page_check','source_path','physical_page','source_sha256_actual','publication_date_claim','observation_date_claim','pinned_as_of_eod_claim','intake_run_at_claim','chronology_status','cross_field_display_check','page_numeric_token_check','admission_gates','open_requirements','source_basis_and_limitations','decision']
    with (output / 'assessment.csv').open('w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=cols, extrasaction='ignore', lineterminator='\n'); writer.writeheader()
        for r in data['rows']:
            row = dict(r); row['open_requirements'] = ' | '.join(r['open_requirements']); writer.writerow(row)
    # Browser reads only this generated, self-contained file; no server or network.
    encoded = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    (output / 'index.html').write_text(PAGE.replace('__DATA__', encoded), encoding='utf-8')


PAGE = '''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Banking evidence assessment</title><style>body{font:15px system-ui;max-width:1400px;margin:auto;padding:24px;color:#1b293b}h1{margin-bottom:4px}p{line-height:1.45}select,input{padding:8px;margin:4px;border:1px solid #aab9c9;border-radius:5px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #d8e0e8;text-align:left;padding:8px;vertical-align:top}th{background:#edf2f6}details{min-width:15em}code{overflow-wrap:anywhere}.banner{padding:12px;background:#fff2d6;border-left:4px solid #cb8c05}.wrap{overflow-x:auto}</style><h1>Banking input evidence</h1><p class="banner">Row-level evidence checks, not qualification or scoring. A local hash match is not proof of issuer origin. Selected Windows close-store exports are shown as unadmitted claims; source blobs were not exported. Price references are not admitted. One common 2026-12-11 BSE snapshot is linked to four quarter labels per bank, not 16 distinct prices or a historical backtest. BSE and NSE prices are distinct; the BSE exchange-text comparison does not establish full-file byte identity or study as-of eligibility.</p><details><summary>HDFC Q4 FY26 artifact dispositions and BVPS review</summary><p id="hdfc-artifacts"></p></details><p id="counts"></p><label>Bank <select id="bank"><option value="">All</option></select></label><label>Quarter <select id="quarter"><option value="">All</option></select></label><label>Field <select id="field"><option value="">All</option></select></label><label>Search <input id="search" placeholder="Value, file or issue"></label><p id="shown"></p><div class="wrap"><table><thead><tr><th>Bank / quarter</th><th>Field / lead</th><th>Local source checks</th><th>Open requirements and evidence</th></tr></thead><tbody id="rows"></tbody></table></div><script>const data=__DATA__;const esc=s=>String(s??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));document.getElementById('hdfc-artifacts').textContent=JSON.stringify(data.hdfc_q4_artifact_manifest, null, 2);const rs=data.rows;const bank=document.getElementById('bank'),quarter=document.getElementById('quarter'),field=document.getElementById('field'),search=document.getElementById('search'),shown=document.getElementById('shown'),rows=document.getElementById('rows');for(const [id,key] of [['bank','issuer'],['quarter','quarter'],['field','field']]){const el=document.getElementById(id);[...new Set(rs.map(r=>r[key]))].sort().forEach(v=>{const x=document.createElement('option');x.value=x.textContent=v;el.append(x)});el.onchange=render}document.getElementById('search').oninput=render;document.getElementById('counts').textContent=`${data.counts.rows} rows · ${data.counts.local_hash_match} matching local hash claims · ${data.counts.page_in_bounds} page locators in bounds · ${data.counts.reported_numeric_lead} numeric reported leads · ${data.counts.market_references_not_admitted} third-party market references`;function render(){let list=rs.filter(r=>(!bank.value||r.issuer===bank.value)&&(!quarter.value||r.quarter===quarter.value)&&(!field.value||r.field===field.value)&&JSON.stringify(r).toLowerCase().includes(search.value.toLowerCase()));shown.textContent=`${list.length} rows shown`;rows.innerHTML=list.map(r=>`<tr><td><b>${esc(r.issuer)}</b><br>${esc(r.quarter)}<br>${esc(r.quarter_end_claim)}</td><td><b>${esc(r.field)}</b><br>${esc(r.value_claim)} ${esc(r.unit_claim)}<br>${esc(r.value_evidence_state)}<br>${esc(r.numeric_sanity_check)}</td><td>${esc(r.local_hash_check)}<br>${esc(r.manifest_hash_check)}<br>${esc(r.page_check)}<br><code>${esc(r.source_path)}</code> p${esc(r.physical_page)}</td><td><details><summary>${r.open_requirements.length} open checks</summary><p>${r.open_requirements.map(esc).join('<br>')}</p><p>${esc(r.source_basis_and_limitations)}</p><p>Admission evidence states: ${esc(JSON.stringify(r.admission_gates))}</p><p>Page token check (not a row or column check): ${esc(JSON.stringify(r.page_numeric_token_check))}</p><p>Additional source parsed-text corroboration: ${esc(r.multibank_source_corroboration?JSON.stringify(r.multibank_source_corroboration):null)}</p><p>Exchange parsed-text corroboration: ${esc(r.exchange_text_corroboration?JSON.stringify(r.exchange_text_corroboration):null)}</p><p>Release asset metadata: ${esc(r.release_asset_name_and_hash_claim?JSON.stringify(r.release_asset_name_and_hash_claim):null)}</p><p>Operator-supplied NSE receipt claim (historical capture and filing link not verified): ${esc(r.operator_nse_receipt_claim?JSON.stringify(r.operator_nse_receipt_claim):null)}</p><p>Mismatch comparison (direct text comparison where PDF bytes provided): ${esc(r.operator_mismatch_comparison_claim?JSON.stringify(r.operator_mismatch_comparison_claim):null)}</p><p>Publication claim: ${esc(r.publication_date_claim)}; observation claim: ${esc(r.observation_date_claim)}; pinned as-of claim: ${esc(r.pinned_as_of_eod_claim)}; intake run claim: ${esc(r.intake_run_at_claim)}</p><p>NSE mirror reference (not admitted): ${esc(r.market_reference_not_admitted?JSON.stringify(r.market_reference_not_admitted):null)}</p><p>Windows exported quarter-date reference (not admitted): ${esc(r.windows_quarter_date_reference_not_admitted?JSON.stringify(r.windows_quarter_date_reference_not_admitted):null)}</p><p>Windows exported 2026-12-24 reference (future to review; not admitted): ${esc(r.windows_ceiling_date_reference_not_admitted?JSON.stringify(r.windows_ceiling_date_reference_not_admitted):null)}</p><p>BSE quarter-end reference and exchange-text checks (not admitted): ${esc(r.bse_reference_not_admitted?JSON.stringify(r.bse_reference_not_admitted):null)}</p><p>Common 2026-12-11 BSE snapshot reference (retrieved later, not admitted): ${esc(r.bse_common_snapshot_reference?JSON.stringify(r.bse_common_snapshot_reference):null)}</p><p>HDFC Q4 artifact dispositions: ${esc(r.hdfc_q4_artifact_dispositions?JSON.stringify(r.hdfc_q4_artifact_dispositions):null)}</p><p>HDFC Q4 vs Q2 BVPS review (not admitted): ${esc(r.hdfc_q4_q2_bvps_review?JSON.stringify(r.hdfc_q4_q2_bvps_review):null)}</p><p>HDFC market coverage evidence: ${esc(r.hdfc_market_preconditions_review?JSON.stringify(r.hdfc_market_preconditions_review):null)}</p><p>Field definition and issuer-specific caveats (review only): ${esc(r.field_methodology_review?JSON.stringify(r.field_methodology_review):null)}</p><p>Quarter-specific BVPS source review (not admitted): ${esc(r.bvps_quarterly_source_review?JSON.stringify(r.bvps_quarterly_source_review):null)}</p><p>FY26 annual-report BVPS context (not admitted): ${esc(r.annual_fy26_bvps_context_not_admitted?JSON.stringify(r.annual_fy26_bvps_context_not_admitted):null)}</p><p>Issuer share-count component lead (not proven BVPS denominator): ${esc(r.issuer_share_count_lead?JSON.stringify(r.issuer_share_count_lead):null)}</p></details></td></tr>`).join('')}render();</script></html>'''


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    data = build(args.repo)
    write_outputs(args.output, data)
    print(json.dumps(data['counts'], sort_keys=True))


if __name__ == '__main__':
    main()
