"""Read-only validation of historical draft readback and review-only BVPS contract."""
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

BASE = Path('handoff/banking-v3-blueprint')
READBACK = BASE / 'PHASE-1-BVPS-HISTORICAL-DRAFT-READBACK.json'
CONTRACT = BASE / 'PHASE-1-BVPS-FIELD-CONTRACT-REVIEW.json'
Q2 = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q2FY27_2026-09-30/HDFC_Bank_Q2FY27_Presentation.pdf')
AU = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/AU_SFB/Q2FY27_2026-09-30/AU_SFB_Q2FY27_Presentation.pdf')
Q4 = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/HDFC_Bank/Q4FY26_2026-03-31/HDFC_Bank_Q4FY26_Presentation.pdf')
BANKS = {'HDFC_Bank', 'ICICI_Bank', 'AU_SFB', 'SBI'}


def validate(root):
    root = Path(root).resolve()
    evidence = json.loads((root / READBACK).read_text(encoding='utf-8'))
    contract = json.loads((root / CONTRACT).read_text(encoding='utf-8'))
    if evidence['current_store_read'] is not False or evidence['source_original_bytes_supplied'] is not False:
        raise ValueError('historical source cannot be represented as current direct read')
    if evidence['source_store_claim'] != r'G:\iips-research' or evidence['source_relative_path'] != 'claims-drafts/bvps-q2fy27-drafts.json' or evidence['source_status_claim'] != 'READ' or evidence['source_bytes_claim'] != 4482 or evidence['source_sha256_claim'] != '8547fb911077ef63d096fa56caa73f0aab2d27781743f55bfcada3553cb8ae48':
        raise ValueError('historical readback metadata changed')
    rows = evidence['records_exact_as_reported']
    canonical = json.dumps(rows, ensure_ascii=False, sort_keys=True, separators=(',', ':')).encode('utf-8')
    if hashlib.sha256(canonical).hexdigest() != '079c655a204f47e84762cca361a688b07b083dfa215c1edafc396c752fb843de': raise ValueError('historical parsed draft keys or values changed')
    if not isinstance(rows, list) or len(rows) != 3 or any(not isinstance(r,dict) for r in rows): raise ValueError('unexpected draft structure')
    records = {r.get('subject'):r for r in rows}
    if len(records)!=3 or set(records)!={'HDFC_Bank','AU_SFB','JSWENERGY'}: raise ValueError('duplicate, missing or unexpected draft subject')
    for key, value in [('HDFC_Bank',395),('AU_SFB',290),('JSWENERGY',138.02)]:
        row=records[key]
        if row.get('value') != value or isinstance(row.get('value'),bool) or row.get('area') != 'bvps_reported_value' or row.get('tier') != 'operator_supplied_claim' or 'keep_open' not in row.get('denominator_gap_action',''):
            raise ValueError('draft claim or denominator state changed')
    if records['HDFC_Bank']['basis']!='standalone_presentation_reported' or records['HDFC_Bank']['status']!='provisional_visual_verify_columns': raise ValueError('draft basis changed')
    if contract['status'] != 'REVIEW_ONLY_CONTRACT_LOCK_NOT_ENGINE_POLICY' or contract['basis'] != 'standalone primary; consolidated is a separately labelled comparative and cannot substitute' or 'never annualise' not in contract['quarter_and_annualisation_rule'] or 'No inferred' not in contract['corporate_action_rule'] or 'Do not assume specific inclusions' not in contract['capital_and_reserve_rule']:
        raise ValueError('review-only field contract changed')
    if set(contract['review_status_by_bank'])!=BANKS or any(x['status']!='WITHHELD' for x in contract['review_status_by_bank'].values()): raise ValueError('bank not withheld')
    if contract['market_preconditions'] != {'corporate_actions_coverage':'not_evidenced','calendar_open_record':'not_evidenced'} or contract['out_of_scope_treatment'] != {'JSWENERGY':'quarantine_from_banking_review_only_no_source_mutation'} or contract['policy_or_engine_change'] is not False: raise ValueError('review gate changed')
    pdfs = {Q2:'bf5034a3346e06aef0cdd9cbc944437b04247cf0d4b4ed105d3a88a93ef48b21', Q4:'d5d998e80f1210a082f717f0a7b3e128c60089cb94fe106d32d98300054905a6', AU:'db2152a53a5221df7576c2924a40878ce58a48de7856cbd96dd4e4a9c298a188'}
    for path,digest in pdfs.items():
        if hashlib.sha256((root/path).read_bytes()).hexdigest()!=digest:raise ValueError('HDFC source changed')
    q2=' '.join((PdfReader(str(root/Q2)).pages[30].extract_text() or '').split())
    q4=' '.join((PdfReader(str(root/Q4)).pages[29].extract_text() or '').split())
    au=' '.join((PdfReader(str(root/AU)).pages[9].extract_text() or '').split())
    if any(x not in q2 for x in ("Q2 Sep'26",'379','395','Standalone book value per share','Consolidated book value per share')) or any(x not in q4 for x in ("Q4 Mar'26",'366','381','Standalone book value per share','Consolidated book value per share')) or 'BVPS / EPS ₹290' not in au:
        raise ValueError('source text no longer supports review')
    return {'readback':evidence,'contract':contract}
