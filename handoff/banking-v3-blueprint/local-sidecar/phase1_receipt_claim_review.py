"""Validate operator-supplied NSE receipt claims against the intake, without admitting them."""
import json
import re
from datetime import datetime, date, timezone
from pathlib import Path
from phase1_source_receipts import candidates, sha256, MAX_BYTES

RECEIPTS = Path('handoff/banking-v3-blueprint/PHASE-1-NSE-SOURCE-RECEIPTS-CLAIMS.json')
PILOT = date(2026, 12, 13)
CEILING = date(2026, 12, 24)
REVIEW = date(2026, 12, 13)
ATTACHMENTS = Path('evidence/real-issuer/W11-EV-BANKING-PHASE1-20261228/review-attachments')
PROVIDED = {
    '002-HDFC_Bank-Q4FY26-Presentation.pdf',
    '003-HDFC_Bank-Q2FY27-Results.pdf',
    '004-ICICI_Bank-Q1FY27-Presentation.pdf',
}


def build(root):
    root = root.resolve()
    expected = {(r['local_path'], r['candidate_url']): r for r in candidates(root)}
    payload = json.loads((root / RECEIPTS).read_text(encoding='utf-8-sig'))
    if not isinstance(payload.get('rows'), list):
        raise ValueError('invalid receipt rows')
    result = {}
    for row in payload['rows']:
        path = row['local_path'].replace('\\', '/')
        key = (path, row['candidate_url'])
        if key not in expected or path in result:
            raise ValueError('unknown or duplicate receipt')
        ex = expected[key]
        if any(row[k] != ex[k] for k in ('issuer','quarter','document_type','manifest_sha256_claim')):
            raise ValueError('receipt identity mismatch')
        if any(row.get(k) is not False for k in ('capture_time_trusted','filing_attachment_link_verified','candidate_eligible')):
            raise ValueError('receipt asserts unsupported provenance or admission')
        local_hash = sha256((root / path).read_bytes())
        if local_hash != ex['manifest_sha256_claim'] or row['local_sha256_actual'] != local_hash or row['local_matches_manifest'] is not True:
            raise ValueError('local digest mismatch')
        if row['status'] != 'FETCHED_PDF':
            raise ValueError('receipt is not a fetched PDF claim')
        digest = row['captured_sha256']
        if not isinstance(digest, str) or not re.fullmatch(r'[0-9a-f]{64}', digest):
            raise ValueError('invalid remote digest claim')
        if not isinstance(row['captured_size'], int) or isinstance(row['captured_size'], bool) or not 0 < row['captured_size'] <= MAX_BYTES:
            raise ValueError('invalid size claim')
        if row['captured_matches_local'] is not (digest == local_hash):
            raise ValueError('inconsistent match claim')
        timestamp = datetime.fromisoformat(row['clock_utc_claim'])
        if timestamp.utcoffset() is None:
            raise ValueError('clock claim lacks timezone')
        # The UTC date is used only to flag the day; no trusted capture time is inferred.
        claimed_day = timestamp.astimezone(timezone.utc).date()
        provided = row.get('captured_file') in PROVIDED
        if provided:
            attachment = root / ATTACHMENTS / row['captured_file']
            if not attachment.is_file() or attachment.stat().st_size != row['captured_size'] or sha256(attachment.read_bytes()) != digest:
                raise ValueError('provided PDF differs from receipt claim')
        result[path] = {'candidate_url':row['candidate_url'], 'operator_claimed_remote_sha256':digest,
                        'operator_claimed_remote_size':row['captured_size'],
                        'remote_hash_claim_matches_verified_local':digest == local_hash,
                        'operator_clock_utc_claim':row['clock_utc_claim'],
                        'clock_claim_after_review_date':claimed_day > REVIEW,
                        'clock_claim_after_pilot_date':claimed_day > PILOT,
                        'clock_claim_after_study_ceiling':claimed_day > CEILING,
                        'remote_bytes_provided':provided, 'provided_pdf_path':str(ATTACHMENTS / row['captured_file']) if provided else None, 'capture_time_trusted':False,
                        'filing_attachment_link_verified':False,
                        'limitations':'Receipt and source URL are operator claims. Provided PDFs are hash checked where noted; receipt, clock and URL-to-filing relationship remain unverified.'}
    if len(result) != len(expected):
        raise ValueError('receipt set incomplete')
    return result
