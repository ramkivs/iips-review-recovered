#!/usr/bin/env python3
"""Produce a non-admissible Q2-only review ledger from the existing 192-row assessment.

This deliberately does not produce the publisher's source-review schema, a delta,
an admission record, or a score. Values are leads; every admitted value remains null.
"""
import csv
import hashlib
import json
from pathlib import Path, PureWindowsPath

ROOT = Path(__file__).resolve().parents[3]
ASSESSMENT = ROOT / 'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json'
INTAKE = ROOT / 'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv'
BANKS = ('AU_SFB', 'HDFC_Bank', 'ICICI_Bank', 'SBI')
FIELDS = ('bookValuePerShare','car','casa','cet1','efficiency','gnpa','growth','marketClose','nim','nnpa','roa','roe')
NOTES = {
 ('HDFC_Bank','nim'): '3.32% interest-earning assets; distinct from 3.16% total assets. Presentation p.3.',
 ('ICICI_Bank','gnpa'): 'Use results p.2 footnote 1 advances basis, not presentation customer-assets ratio.',
 ('ICICI_Bank','nnpa'): 'Use results p.2 footnote 1 advances basis, not presentation customer-assets ratio.',
 ('SBI','nim'): '2.94% whole-bank; distinct from 3.11% domestic. Presentation p.9.',
 ('SBI','gnpa'): 'Reported 1.39% lead; standalone gross-advances denominator unresolved: keep masked.',
 ('SBI','nnpa'): 'Reported 0.36% lead; standalone net-advances denominator unresolved: keep masked.',
 ('AU_SFB','cet1'): '16.81% CET1 lead must not be represented as CAR or admitted from an unauthenticated capture.',
 ('AU_SFB','car'): '18.54% total CAR lead must not be represented as CET1.',
}

def build():
    assessment = json.loads(ASSESSMENT.read_text(encoding='utf-8'))
    # The operator subsequently stated that RunAt is the download time. Preserve that
    # attestation separately; the manifest itself says ALREADY_PRESENT and no timezone
    # or confirmed download URL is provided. Byte matches do not independently authenticate it.
    with INTAKE.open(encoding='utf-8-sig', newline='') as f:
        intake = [r for r in csv.DictReader(f) if r['Period'] == 'Q2FY27']
    if len(intake) != 11:
        raise ValueError('Expected 11 Q2 intake PDF entries')
    manifest_by_key = {}
    for item in intake:
        issuer = item['Issuer']
        name = PureWindowsPath(item['File']).name
        if issuer not in BANKS or not name or name in ('.','..'):
            raise ValueError('Invalid Q2 intake path')
        key = (issuer,name)
        path = (ROOT / 'evidence/real-issuer/W11-EV-BANKING-INTAKE/raw' / issuer / 'Q2FY27_2026-09-30' / name).resolve()
        if key in manifest_by_key or not path.is_relative_to(ROOT) or not path.is_file():
            raise ValueError('Duplicate or unavailable Q2 intake PDF')
        if hashlib.sha256(path.read_bytes()).hexdigest().lower() != item['SHA256'].lower():
            raise ValueError('Q2 intake PDF bytes differ from manifest claim')
        manifest_by_key[key] = item
    selected = [r for r in assessment['rows'] if r['quarter'] == 'Q2FY27']
    by_key = {(r['issuer'], r['field']): r for r in selected}
    expected = {(bank, field) for bank in BANKS for field in FIELDS}
    if len(selected) != 48 or set(by_key) != expected:
        raise ValueError('Assessment must contain exactly 48 distinct Q2 bank/field rows')
    rows = []
    for bank in BANKS:
        for field in FIELDS:
            row = by_key[(bank, field)]
            if row['decision'] not in ('EVIDENCE_INCOMPLETE_NOT_ADMITTED', 'UNADMITTED_CLOSE_REFERENCE_ONLY', 'AMBIGUOUS_NOT_ADMITTED'):
                raise ValueError('Source assessment contains an unexpected admission state')
            path = row['source_path']
            if path:
                file = (ROOT / path).resolve()
                if not file.is_relative_to(ROOT) or not file.is_file():
                    raise ValueError(f'Unavailable or out-of-root source for {bank}/{field}')
                digest = hashlib.sha256(file.read_bytes()).hexdigest()
                if digest != row['source_sha256_actual']:
                    raise ValueError(f'Source bytes differ from assessment for {bank}/{field}')
            else:
                digest = None
            manifest_item = manifest_by_key.get((bank,Path(path).name)) if path else None
            if path and manifest_item is None:
                raise ValueError(f'Q2 source is absent from intake manifest for {bank}/{field}')
            intake_claim = ({'statusClaim':manifest_item['Status'],'runAtClaim':manifest_item['RunAt'],
                             'sourceUrlClaimPresent':bool(manifest_item['SourceUrl']),
                             'candidateUrlsClaimPresent':bool(manifest_item['CandidateUrls']),
                             'operatorAttestedDownloadTime':manifest_item['RunAt'],
                             'downloadTimeTimezone':'NOT_SPECIFIED',
                             'downloadTimeEvidence':'OPERATOR_ATTESTED_NOT_INDEPENDENTLY_VERIFIED',
                             'relativeToHistoricalPilot':('RETRIEVED_LATER_IF_ATTESTATION_AND_CLOCK_ARE_CORRECT'
                                                          if manifest_item['RunAt'][:10] > assessment['historical_pilot_date']
                                                          else 'NOT_ESTABLISHED'),
                             'historicalPilotDate':assessment['historical_pilot_date'],
                             'attestationScope':'Operator states manifest run time is when these PDFs were downloaded',
                             'notADownloadReceipt':True} if manifest_item else None)
            reason = ('No verified post-publication close; leave valuation masked.' if field == 'marketClose'
                      else 'Reported source lead only; admission, capture chronology and applicable basis remain unestablished.')
            if bank == 'SBI' and field in ('gnpa','nnpa'):
                reason = 'Standalone advances-based denominator unestablished; retain null with source reference.'
            # Preserve the exported retrieval-tier assertions as claims only, without copying
            # either an unverified close value or a purported historical possession fact.
            retrieval_claims = []
            for key in ('windows_quarter_date_reference_not_admitted','windows_ceiling_date_reference_not_admitted'):
                claim = row.get(key)
                if claim:
                    metadata = claim.get('capture_metadata_claim') or {}
                    retrieval_claims.append({'reference':key,'eventDateClaim':claim.get('event_date'),
                                             'tierClaim':claim.get('tier_claim'),
                                             'retrievedLaterClaim':claim.get('retrieved_later_claim'),
                                             'retrievalDateClaim':claim.get('retrieval_date_claim'),
                                             'captureTimestampClaim':metadata.get('captured_at_claim'),
                                             'sourceFileClaim':metadata.get('original_name'),
                                             'notAdmitted':True})
            rows.append({'issuer':bank,'quarter':'Q2FY27','periodEnd':'2026-09-30','field':field,
                         'reportedValueClaim':row['value_claim'],'admittedValue':None,'maskReason':reason,
                         'unitClaim':row['unit_claim'],'scopeClaim':row['scope_claim'],
                         'sourceRef':{'path':path,'physicalPage':row['physical_page'],'sha256':digest},'intakeManifestClaim':intake_claim,
                         'retrievedLater':None,'captureDate':None,'retrievalClaimsNotAdmitted':retrieval_claims,
                         'assessmentDecision':row['decision'],'openRequirements':row['open_requirements'],
                         'basisNote':NOTES.get((bank,field),row['source_basis_and_limitations'])})
    return {'schema':'IIPS_BANKING_Q2_REVIEW_LEADS_NOT_A_DELTA_V1',
            'state':'REVIEW_ONLY_ALL_VALUES_UNADMITTED',
            'caveat':'Claims and locally matching bytes do not prove origin, capture, scope, authorization or financial validity. Unknown dates and retrievedLater remain null. Not publisher input.',
            'assessment':'handoff/banking-v3-blueprint/phase1-row-assessment/assessment.json',
            'intakeSummary':{'q2PdfEntries':len(intake),'locallyMatchingPdfBytes':len(manifest_by_key),
                             'scope':'File consistency and operator-attested download times; capture chronology and origin are not independently verified.'},
            'rows':rows}

if __name__ == '__main__':
    print(json.dumps(build(), indent=2, ensure_ascii=False))
