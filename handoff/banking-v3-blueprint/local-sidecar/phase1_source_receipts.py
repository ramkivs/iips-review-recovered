#!/usr/bin/env python3
"""Acquire candidate NSE attachment bytes for review, never admission.

Run on a network-enabled machine against a fresh output directory. The manifest
contains candidate URLs, not proven filing links. Local clock timestamps and HTTP
headers are claims, not trusted historical capture or publication evidence.
"""
import argparse
import csv
import hashlib
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

MANIFEST = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw/intake-manifest.csv')
RAW = Path('evidence/real-issuer/W11-EV-BANKING-INTAKE/raw')
HOST = 'nsearchives.nseindia.com'
MAX_BYTES = 50 * 1024 * 1024


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def approved_url(url):
    p = urllib.parse.urlsplit(url)
    return (p.scheme == 'https' and p.hostname == HOST and p.port in (None, 443)
            and not p.username and not p.password
            and bool(re.fullmatch(r'/corporate/[A-Za-z0-9_.-]+\.pdf', p.path, re.IGNORECASE))
            and not p.query and not p.fragment)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def candidates(root):
    with (root / MANIFEST).open(encoding='utf-8-sig', newline='') as f:
        rows = list(csv.DictReader(f))
    out = []
    seen = set()
    for r in rows:
        for url in (u.strip() for u in r['CandidateUrls'].split('|')):
            if not url or urllib.parse.urlsplit(url).hostname != HOST:
                continue
            if not approved_url(url):
                raise ValueError('unsafe NSE candidate URL')
            issuer, quarter, end, kind = (r[x] for x in ('Issuer','Period','QuarterEnd','DocType'))
            if not all(re.fullmatch(r'[A-Za-z0-9_-]+', v) for v in (issuer, quarter, end, kind)):
                raise ValueError('unsafe manifest identity')
            file_name = r['File'].replace('\\', '/').split('/')[-1]
            if not re.fullmatch(r'[A-Za-z0-9_.-]+\.pdf', file_name, re.IGNORECASE):
                raise ValueError('unsafe manifest filename')
            path = root / RAW / issuer / f'{quarter}_{end}' / file_name
            if not path.resolve().is_relative_to((root / RAW).resolve()):
                raise ValueError('unsafe local path')
            expected = r['SHA256'].lower()
            if not re.fullmatch(r'[0-9a-f]{64}', expected):
                raise ValueError('invalid manifest digest')
            key = (str(path), url)
            if key in seen:
                raise ValueError('duplicate candidate')
            seen.add(key)
            out.append({'issuer':issuer, 'quarter':quarter, 'document_type':kind,
                        'local_path':str(path.relative_to(root)), 'manifest_sha256_claim':expected,
                        'candidate_url':url})
    return out


def download(url):
    if not approved_url(url):
        raise ValueError('unsafe URL')
    request = urllib.request.Request(url, headers={'User-Agent':'Phase1EvidenceReview/1.0', 'Accept':'application/pdf'})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=30) as response:
        data = response.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError('response exceeds size limit')
        if not data.startswith(b'%PDF-'):
            raise ValueError('response is not a PDF')
        return data, {'http_status': response.status, 'content_type_claim':response.headers.get('Content-Type'),
                      'last_modified_claim':response.headers.get('Last-Modified')}


def acquire(root, output, fetch=download, clock=lambda: datetime.now(timezone.utc)):
    root = root.resolve()
    items = candidates(root)
    output.mkdir(parents=True, exist_ok=False)
    records = []
    for i, item in enumerate(items, 1):
        local = root / item['local_path']
        local_hash = sha256(local.read_bytes()) if local.is_file() else None
        record = {**item, 'local_sha256_actual':local_hash,
                  'local_matches_manifest':local_hash == item['manifest_sha256_claim'],
                  'clock_utc_claim':clock().isoformat(), 'capture_time_trusted':False,
                  'filing_attachment_link_verified':False, 'candidate_eligible':False}
        try:
            data, headers = fetch(item['candidate_url'])
            name = f'{i:03d}-{item["issuer"]}-{item["quarter"]}-{item["document_type"]}.pdf'
            (output / name).write_bytes(data)
            digest = sha256(data)
            record.update(status='FETCHED_PDF', captured_file=name, captured_sha256=digest,
                          captured_size=len(data), captured_matches_local=(digest == local_hash if local_hash else None),
                          http_claims=headers)
        except (OSError, ValueError, urllib.error.URLError) as exc:
            record.update(status='FETCH_FAILED', error_type=type(exc).__name__)
        records.append(record)
    result = {'purpose':'Review-only candidate URL byte comparison; not a filing join or admission.',
              'limits':'Clock and HTTP dates are untrusted claims; prior capture, filing linkage and publication are not proven.',
              'rows':records}
    (output / 'receipts.json').write_text(json.dumps(result, indent=2)+'\n', encoding='utf-8')
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo', type=Path, required=True)
    p.add_argument('--output', type=Path, required=True)
    args = p.parse_args()
    result = acquire(args.repo, args.output)
    print(json.dumps({'candidates':len(result['rows']), 'fetched':sum(r['status']=='FETCHED_PDF' for r in result['rows'])}))


if __name__ == '__main__':
    main()
