"""Validate review-only HDFC Q4 artifact dispositions; never admit inputs."""
import hashlib
import json
from pathlib import Path
from pypdf import PdfReader

MANIFEST = Path('handoff/banking-v3-blueprint/PHASE-1-HDFC-Q4-ARTIFACT-MANIFEST.json')


def build(root):
    root = Path(root).resolve()
    data = json.loads((root / MANIFEST).read_text(encoding='utf-8'))
    if (data['issuer'], data['quarter'], data['period_end'], data['presentation_gap']) != ('HDFC_Bank', 'Q4FY26', '2026-03-31', 'presentation_resolved'):
        raise ValueError('invalid artifact scope')
    if data['market_preconditions'] != {'corporate_actions_coverage': 'not_evidenced', 'calendar_open_record': 'not_evidenced'} or data['qualification_policy_changed'] is not False:
        raise ValueError('market or policy gate changed')
    artifacts = {x['id']: x for x in data['artifacts']}
    if len(data['artifacts']) != 2 or set(artifacts) != {'hdfc_q4_notice', 'hdfc_q4_presentation'}:
        raise ValueError('invalid artifact set')
    texts = {}
    for name, artifact in artifacts.items():
        rel = Path(artifact['path'])
        if rel.is_absolute() or '..' in rel.parts:
            raise ValueError('unsafe artifact path')
        path = (root / rel).resolve()
        if not path.is_relative_to(root): raise ValueError('artifact escapes root')
        raw = path.read_bytes()
        if hashlib.sha256(raw).hexdigest() != artifact['sha256'] or artifact['candidate_eligible'] is not False:
            raise ValueError('artifact hash or eligibility mismatch')
        pdf = PdfReader(str(path))
        if len(pdf.pages) != artifact['physical_pages']: raise ValueError('page count mismatch')
        texts[name] = [' '.join((p.extract_text() or '').split()) for p in pdf.pages]
        if name == 'hdfc_q4_notice':
            sigs = [a.get_object().get('/V') for a in pdf.pages[0].get('/Annots', [])]
            values = [x.get_object() for x in sigs if x]
            if not any(v.get('/M') == "D:20260418153640+05'30'" for v in values): raise ValueError('signature metadata time missing')
    notice, presentation = artifacts['hdfc_q4_notice'], artifacts['hdfc_q4_presentation']
    if data['announcement_slot']['timestamp_claim'] != '2026-04-18T15:41:25+05:30' or data['announcement_slot']['verified'] is not False or notice['announcement_association'] != 'announcement_slot':
        raise ValueError('announcement claim changed or promoted')
    if (notice['disposition'], notice['document_role'], notice['signature_validation']) != ('notice_only', 'pointer_letter', 'not_verified'):
        raise ValueError('notice disposition mismatch')
    if (presentation['disposition'], presentation['admission_status']) != ('presentation_resolved', 'unadmitted_pending_chronology_review'):
        raise ValueError('presentation disposition mismatch')
    intake = Path(presentation['intake_match_path'])
    if intake.is_absolute() or '..' in intake.parts or not (root / intake).resolve().is_relative_to(root): raise ValueError('unsafe intake path')
    if hashlib.sha256((root / intake).read_bytes()).hexdigest() != presentation['sha256']: raise ValueError('presentation intake mismatch')
    n = texts['hdfc_q4_notice'][0]; t = texts['hdfc_q4_presentation']
    for token in ('SE/2026-27/14', 'April 18, 2026', 'made available on the website', 'investor-relations'):
        if token not in n: raise ValueError('notice content mismatch')
    for page, tokens in {1:('Q4FY26 Earnings', 'April 18, 2026'), 4:('STANDALONE', 'Profit after tax', '192.2'), 5:('STANDALONE', 'Equity & reserves', '5,629'), 20:('Average number of shares', '15.39'), 27:('CONSOLIDATED', 'Consolidated profit', '203.5'), 30:('Standalone book value per share', 'Consolidated book value per share', '366', '381', 'Q4 Mar\'26')}.items():
        if any(token not in t[page-1] for token in tokens): raise ValueError('presentation content mismatch')
    expected = [('book_value_per_share','standalone',366,'INR/share',30),('book_value_per_share','consolidated',381,'INR/share',30),('equity_and_reserves','standalone',5629,'INR bn',5),('average_number_of_shares','standalone',15.39,'bn shares',20),('profit_after_tax','standalone',192.2,'INR bn',4),('consolidated_profit','consolidated',203.5,'INR bn',27)]
    review = data['bvps_review']
    if [(r['metric'],r['scope'],r['value'],r['unit'],r['physical_page']) for r in review['q4_reported']] != expected:
        raise ValueError('reported figures differ from review')
    if review['q2fy27_draft']['value_claim'] != 395 or review['q2fy27_draft']['actual_draft_file_available'] is not False or review['display_differences_only'] != {'q2_draft_minus_q4_standalone_inr_per_share':29, 'q2_draft_minus_q4_consolidated_inr_per_share':14}:
        raise ValueError('draft comparison mismatch')
    q2 = review['separate_q2_presentation_context']
    q2path = Path(q2['path'])
    if q2path.is_absolute() or '..' in q2path.parts or not (root / q2path).resolve().is_relative_to(root): raise ValueError('unsafe Q2 path')
    if hashlib.sha256((root / q2path).read_bytes()).hexdigest() != q2['sha256']: raise ValueError('Q2 file hash mismatch')
    q2text = ' '.join((PdfReader(str(root / q2path)).pages[30].extract_text() or '').split())
    if q2['physical_page'] != 31 or (q2['q2fy27_standalone_inr_per_share'], q2['q2fy27_consolidated_inr_per_share']) != (379,395) or any(x not in q2text for x in ("Q2 Sep'26", '379', '395', 'Standalone book value per share', 'Consolidated book value per share')):
        raise ValueError('Q2 chart mismatch')
    if review['reconciliation'] != 'basis_and_denominator_reconciliation_needed_before_phase2': raise ValueError('reconciliation gate changed')
    return data
