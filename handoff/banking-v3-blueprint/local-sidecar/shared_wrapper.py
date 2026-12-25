#!/usr/bin/env python3
"""Normalize local intake claims into a held provenance envelope, not a scoring input.

See SHARED-WRAPPER.md for input keys, scope, and limitations. This tool neither
modifies source files nor emits compiler-ready evidence. All sources are local.
"""
import argparse
import csv
import hashlib
import io
import json
import re
from pathlib import Path

from adapters import CAL_COLUMNS, FEED_COLUMNS, rows_from
from compiler import date, dec, text

VERSION = 'shared-intake-wrapper/0.1.0'
HEX = re.compile(r'^[0-9a-f]{64}$')
PERIOD_COLUMNS = {'issuer_id', 'period_type', 'fiscal_year', 'period_start', 'period_end', 'statement_scope',
                  'taxonomy', 'basis', 'filing_ref', 'filed_at', 'source_scale'}
ACTION_TYPES = {'SPLIT', 'BONUS', 'RIGHTS', 'DIVIDEND'}


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def read_path(root, relative):
    if not text(relative) or Path(relative).is_absolute():
        raise ValueError('relative path required')
    path = (root / relative).resolve()
    path.relative_to(root)
    if not path.is_file():
        raise FileNotFoundError(relative)
    return path.read_bytes()


def json_bytes(blob):
    return json.loads(blob.decode('utf-8-sig'))


def verified_resource(root, desc):
    """Verify a caller-supplied local file/hash/locator; no authenticity is implied."""
    if not isinstance(desc, dict) or not text(desc.get('path')) or not text(desc.get('locator')):
        return None
    expected = desc.get('sha256')
    if not isinstance(expected, str) or not HEX.fullmatch(expected):
        return None
    try:
        blob = read_path(root, desc['path'])
        return blob if sha(blob) == expected else None
    except (OSError, ValueError):
        return None


def normalize(config, bundle_root):
    if not isinstance(config, dict):
        raise ValueError('envelope must be an object')
    root = Path(bundle_root).resolve()
    if not root.is_dir():
        raise ValueError('bundle root must be a directory')
    errors = set()
    out = {'wrapper_version': VERSION, 'issuer': config.get('issuer'), 'period': config.get('period'),
           'source_manifest': {}, 'identity_candidate': None, 'market_data': {}, 'bvps_candidate': None,
           'statement_row': None, 'unsupported_non_bvps_metrics': {}, 'exceptions': [],
           'interpretation': 'Caller claims and local byte checks only; not source authentication or compiler admission.'}
    issuer, period = config.get('issuer'), config.get('period')
    if not text(issuer):
        errors.add('ISSUER_MISSING_OR_INVALID')
    if not isinstance(period, dict):
        period = {}; errors.add('PERIOD_MISSING_OR_INVALID')
    period_end, market_date, asof = period.get('period_end'), period.get('market_date'), period.get('as_of')
    if not date(period_end) or not text(period.get('period_type')) or not text(period.get('fiscal_year')) or period.get('scope') not in ('STANDALONE', 'CONSOLIDATED'):
        errors.add('PERIOD_MISSING_OR_INVALID')
    if not date(market_date): errors.add('MARKET_DATE_MISSING_OR_INVALID')
    if not date(asof): errors.add('AS_OF_MISSING_OR_INVALID')
    if date(market_date) and date(asof) and market_date != asof: errors.add('MARKET_DATE_AS_OF_MISMATCH')
    if date(asof) and date(period_end) and asof < period_end: errors.add('AS_OF_BEFORE_PERIOD_END')

    manifest = config.get('source_manifest') if isinstance(config.get('source_manifest'), dict) else {}
    records = {}
    try:
        raw = read_path(root, manifest.get('digests_path'))
        obj = json_bytes(raw)
        records = obj['files']
        if not isinstance(records, dict): raise ValueError('files must be an object')
        out['source_manifest']['digests_path'] = manifest['digests_path']
        out['source_manifest']['digests_sha256'] = sha(raw)
    except (OSError, ValueError, KeyError, TypeError, UnicodeError):
        errors.add('INTAKE_DIGEST_MANIFEST_UNAVAILABLE'); records = {}

    # A PDF mentioned directly in a digest manifest is also a source-byte claim.
    out['source_manifest']['manifest_pdf_checks'] = []
    for name, claim in sorted(records.items(), key=lambda item: str(item[0])):
        if not isinstance(name, str) or not name.lower().endswith('.pdf'):
            continue
        check = {'path': name, 'verified': False}
        out['source_manifest']['manifest_pdf_checks'].append(check)
        try:
            blob = read_path(root, name)
            if (not isinstance(claim, dict) or not isinstance(claim.get('sha256'), str) or
                    not HEX.fullmatch(claim['sha256']) or type(claim.get('bytes')) is not int or
                    not blob.startswith(b'%PDF-') or len(blob) != claim['bytes'] or sha(blob) != claim['sha256']):
                errors.add('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH')
            else:
                check['verified'] = True
        except (OSError, ValueError):
            errors.add('SOURCE_BYTES_MISSING_FOR_REHASH')

    def manifest_file(name, unavailable):
        try:
            raw = read_path(root, name)
            claim = records.get(name)
            if (not isinstance(claim, dict) or not isinstance(claim.get('sha256'), str) or
                    not HEX.fullmatch(claim['sha256']) or claim['sha256'] != sha(raw) or
                    type(claim.get('bytes')) is not int or claim['bytes'] != len(raw)):
                errors.add('INTAKE_DIGEST_MISSING_OR_MISMATCH')
            return raw
        except (OSError, ValueError):
            errors.add(unavailable); return None

    source_path = manifest.get('source_bytes_path')
    raw = manifest_file(source_path, 'SOURCE_MANIFEST_UNAVAILABLE') if text(source_path) else None
    if raw is None:
        errors.add('SOURCE_MANIFEST_UNAVAILABLE')
    else:
        try:
            docs = json_bytes(raw)['documents']
            selected = manifest.get('document_ids')
            if not isinstance(docs, dict) or not isinstance(selected, list) or not selected or any(not text(x) for x in selected) or len(set(selected)) != len(selected):
                raise ValueError('document ids required')
            out['source_manifest']['source_bytes_path'] = source_path
            out['source_manifest']['source_bytes_sha256'] = sha(raw)
            out['source_manifest']['documents'] = []
            pdf_dir = manifest.get('pdf_directory')
            if not text(pdf_dir) or Path(pdf_dir).is_absolute(): raise ValueError('relative pdf directory required')
            for docid in selected:
                doc = docs.get(docid)
                if not isinstance(doc, dict) or not text(doc.get('file')) or Path(doc['file']).name != doc['file']:
                    errors.add('SOURCE_DOCUMENT_REFERENCE_INVALID'); continue
                expected = doc.get('sha256')
                rec = {'document_id': docid, 'path': str(Path(pdf_dir) / doc['file']),
                       'declared_sha256': expected, 'declared_bytes': doc.get('bytes'), 'verified': False}
                out['source_manifest']['documents'].append(rec)
                if not isinstance(expected, str) or not HEX.fullmatch(expected) or type(doc.get('bytes')) is not int or doc['bytes'] <= 0:
                    errors.add('SOURCE_HASH_OR_SIZE_INVALID'); continue
                try:
                    blob = read_path(root, rec['path'])
                    if not blob.startswith(b'%PDF-') or sha(blob) != expected or len(blob) != doc['bytes']:
                        errors.add('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH')
                    else:
                        rec['verified'] = True
                except (OSError, ValueError):
                    errors.add('SOURCE_BYTES_MISSING_FOR_REHASH')
        except (ValueError, KeyError, TypeError, UnicodeError):
            errors.add('SOURCE_MANIFEST_INVALID')

    periods_path = period.get('periods_path')
    raw = manifest_file(periods_path, 'PERIODS_UNAVAILABLE') if text(periods_path) else None
    if raw is None:
        errors.add('PERIODS_UNAVAILABLE')
    else:
        try:
            reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig'), newline=''))
            if not reader.fieldnames or len(set(reader.fieldnames)) != len(reader.fieldnames) or not PERIOD_COLUMNS <= set(reader.fieldnames):
                raise ValueError('period columns missing')
            rows = list(reader)
            if any(None in r for r in rows): raise ValueError('malformed CSV')
            matches = [r for r in rows if r['issuer_id'] == issuer and r['period_end'] == period_end and
                       r['period_type'] == period.get('period_type') and r['fiscal_year'] == period.get('fiscal_year') and
                       r['statement_scope'] == period.get('scope')]
            if len(matches) != 1: raise ValueError('period row not unique')
            row = matches[0]
            out['statement_row'] = row
            if (not date(row['period_start']) or not date(row['period_end']) or row['period_start'] > row['period_end'] or
                    not date(row['filed_at']) or not all(text(row[k]) for k in ('taxonomy', 'basis', 'filing_ref', 'source_scale'))):
                errors.add('PERIOD_PROVENANCE_INCOMPLETE')
            if date(row['filed_at']) and date(asof) and row['filed_at'] > asof:
                errors.add('FILING_DATE_AFTER_AS_OF')
            # No arithmetic, share-count substitution, inferred BVPS, or dropped original fields.
            metrics = {k: v for k, v in row.items() if k not in PERIOD_COLUMNS and text(v)}
            out['unsupported_non_bvps_metrics'] = {k: v for k, v in metrics.items() if k.upper() not in ('BVPS', 'BOOK_VALUE_PER_SHARE')}
            if out['unsupported_non_bvps_metrics']:
                errors.add('NON_BVPS_METRIC_UNSUPPORTED_BY_BVPS_COMPILER')
            if len(metrics) != len(out['unsupported_non_bvps_metrics']):
                errors.add('STATEMENT_BVPS_REQUIRES_BASIS_REVIEW')
        except (UnicodeError, ValueError, csv.Error):
            errors.add('PERIOD_ROW_MISSING_OR_AMBIGUOUS')

    identity = config.get('identity') if isinstance(config.get('identity'), dict) else {}
    listing_path = identity.get('listing_map_path')
    raw = manifest_file(listing_path, 'IDENTITY_LISTING_MAP_UNAVAILABLE') if text(listing_path) else None
    if raw is None:
        errors.add('IDENTITY_LISTING_MAP_UNAVAILABLE')
    else:
        try:
            entries = json_bytes(raw)['entries']
            if not isinstance(entries, list) or any(not isinstance(x, dict) for x in entries): raise ValueError('invalid listing entries')
            selected = [x for x in entries if x.get('listingId') == identity.get('listing_id') and x.get('issuerId') == issuer]
            if len(selected) != 1 or not text(identity.get('listing_id')): raise ValueError('listing not unique')
            entry = selected[0]; sec = entry.get('securityId')
            if not isinstance(sec, str) or not sec.startswith('IN:ISIN:') or not text(sec[len('IN:ISIN:'):]):
                errors.add('IDENTITY_SECURITY_ID_UNRESOLVED'); security = None
            else: security = sec[len('IN:ISIN:'):]
            candidate = {'issuer': issuer, 'security_id': security, 'listing_id': entry.get('listingId'),
                         'exchange': entry.get('exchange'), 'ticker': entry.get('symbol'),
                         'instrument_id': entry.get('instrumentId'), 'share_class': entry.get('shareClass'),
                         'reported_effective_from': entry.get('effectiveFrom'), 'reported_effective_through': entry.get('effectiveTo'),
                         'source_ref_claim': entry.get('sourceRef')}
            out['identity_candidate'] = candidate
            if not all(text(candidate[k]) for k in ('exchange', 'ticker')): errors.add('IDENTITY_LISTING_FIELDS_MISSING')
            if not text(candidate['instrument_id']): errors.add('IDENTITY_INSTRUMENT_ID_MISSING')
            if candidate['share_class'] != 'ORDINARY': errors.add('IDENTITY_SHARE_CLASS_UNPROVEN')
            # A listing's effectiveFrom (especially an operator record) is not filing proof.
            proof = identity.get('effective_window_proof')
            proof_ok = (isinstance(proof, dict) and proof.get('kind') in ('ISSUER_FILING', 'EXCHANGE_DISCLOSURE') and
                        text(proof.get('provider')) and date(proof.get('publication_date')) and
                        date(proof.get('capture_date')) and date(asof) and
                        proof['publication_date'] <= proof['capture_date'] <= asof and
                        verified_resource(root, proof) is not None)
            if proof_ok:
                start, end = proof.get('covered_from'), proof.get('covered_through')
                proof_ok = bool(date(start) and date(end) and date(period_end) and date(market_date) and start <= period_end <= market_date <= end)
            if not proof_ok:
                errors.add('IDENTITY_EFFECTIVE_DATE_UNPROVEN')
            else:
                candidate['effective_window_proof'] = proof
        except (UnicodeError, ValueError, KeyError, TypeError):
            errors.add('IDENTITY_LISTING_JOIN_UNRESOLVED')

    market = config.get('market_data') if isinstance(config.get('market_data'), dict) else {}
    actions_path = market.get('corporate_actions_path')
    raw = manifest_file(actions_path, 'CORPORATE_ACTIONS_COVERAGE_UNVERIFIED') if text(actions_path) else None
    if raw is None:
        errors.add('CORPORATE_ACTIONS_COVERAGE_UNVERIFIED')
    else:
        try:
            obj = json_bytes(raw); entries = obj['entries']; coverage = obj.get('coverage')
            if not isinstance(entries, list) or not entries or any(not isinstance(x, dict) for x in entries) or not isinstance(coverage, list):
                raise ValueError('empty entries or missing explicit coverage')
            sec_ns = (out['identity_candidate'] or {}).get('security_id')
            if not text(sec_ns): raise ValueError('security id unavailable')
            match = [c for c in coverage if isinstance(c, dict) and c.get('security_id') == sec_ns and c.get('status') == 'VERIFIED' and
                     isinstance(c.get('checked_types'), list) and set(c['checked_types']) == ACTION_TYPES and text(c.get('check_reference')) and
                     date(c.get('covered_from')) and date(c.get('covered_through')) and date(period_end) and date(market_date) and
                     c['covered_from'] <= period_end <= market_date <= c['covered_through']]
            if len(match) != 1: raise ValueError('verified coverage unavailable')
            # Normalized event records are explicit. An empty list alone never proves coverage.
            if any(not text(e.get('security_id')) or e.get('event_type') not in ACTION_TYPES or not date(e.get('event_date')) for e in entries):
                raise ValueError('invalid action event')
            if any(e['security_id'] == sec_ns and period_end <= e['event_date'] <= market_date for e in entries):
                errors.add('CORPORATE_ACTION_BASIS_CONFLICT')
            out['market_data']['corporate_actions'] = {'path': actions_path, 'sha256': sha(raw), 'coverage_claim': match[0],
                                                      'note': 'Caller coverage claim; validate completeness independently and via adapter.'}
        except (UnicodeError, ValueError, KeyError, TypeError):
            errors.add('CORPORATE_ACTIONS_COVERAGE_UNVERIFIED')

    # References below are preserved for the adapter; this wrapper does not establish price or session eligibility.
    for key, code in (('feed', 'MARKET_DATA_UNAVAILABLE'), ('calendar', 'CALENDAR_UNAVAILABLE')):
        desc = market.get(key)
        blob = verified_resource(root, desc)
        if (blob is None or not isinstance(desc, dict) or not text(desc.get('provider')) or
                not date(desc.get('capture_date')) or (key == 'calendar' and not text(desc.get('version')))):
            errors.add(code)
        else:
            out['market_data'][key] = {**desc, 'computed_sha256': sha(blob), 'validation': 'REQUIRES_ADAPTER_AND_SOURCE_REVIEW'}
            if date(asof) and desc['capture_date'] > asof:
                errors.add('CAPTURE_AFTER_AS_OF' if key == 'feed' else 'CALENDAR_CAPTURE_AFTER_AS_OF')
            if key == 'feed':
                if (not all(text(desc.get(k)) for k in ('feed_id', 'exchange', 'segment')) or
                        desc.get('currency') != 'INR' or desc.get('basis') != 'RAW_UNADJUSTED' or
                        desc.get('record_kind') != 'SOURCED_MARKET_CLOSE' or not date(desc.get('publication_date'))):
                    errors.add('FEED_METADATA_INCOMPLETE_OR_UNSUPPORTED')
                elif date(market_date) and desc['publication_date'] != market_date:
                    errors.add('PUBLICATION_DATE_MARKET_DATE_MISMATCH')
                if date(desc.get('publication_date')) and desc['capture_date'] < desc['publication_date']:
                    errors.add('CAPTURE_BEFORE_PUBLICATION')
                try:
                    feed_rows, _ = rows_from(Path(desc['path']), blob, FEED_COLUMNS)
                    ident = out['identity_candidate'] or {}
                    matches = [r for r in feed_rows if r['TradDt'] == market_date and r['ISIN'] == ident.get('security_id') and
                               r['TckrSymb'] == ident.get('ticker') and r['FinInstrmId'] == ident.get('instrument_id') and
                               r['Src'] == desc.get('exchange') == ident.get('exchange') and r['Sgmt'] == desc.get('segment')]
                    if len(matches) != 1: errors.add('EOD_CLOSE_MISSING_OR_NOT_UNIQUE')
                    elif dec(matches[0]['ClsPric']) is None: errors.add('EOD_CLOSE_INVALID')
                except (UnicodeError, ValueError, TypeError, KeyError, csv.Error):
                    errors.add('MARKET_DATA_UNAVAILABLE')
            else:
                try:
                    cal_rows, _ = rows_from(Path(desc['path']), blob, CAL_COLUMNS)
                    exchange = (out['identity_candidate'] or {}).get('exchange')
                    matches = [r for r in cal_rows if r['exchange'] == exchange and r['date'] == market_date]
                    if (len(matches) != 1 or matches[0]['status'] != 'OPEN' or not date(matches[0]['covered_from']) or
                            not date(matches[0]['covered_through']) or not date(market_date) or
                            not matches[0]['covered_from'] <= market_date <= matches[0]['covered_through']):
                        errors.add('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED')
                except (UnicodeError, ValueError, TypeError, KeyError, csv.Error):
                    errors.add('CALENDAR_UNAVAILABLE')

    bvps = config.get('bvps')
    blob = verified_resource(root, bvps)
    if blob is None or not all(text(bvps.get(k)) for k in ('version', 'provider', 'join_key')) or not date(bvps.get('capture_date')):
        errors.add('BVPS_DATASET_UNAVAILABLE')
    else:
        out['bvps_candidate'] = {**bvps, 'validation': 'REQUIRES_COMPILER_AND_EVIDENCE_REVIEW'}
        if date(asof) and bvps['capture_date'] > asof: errors.add('BVPS_CAPTURE_AFTER_AS_OF')
        try:
            records_bvps = json_bytes(blob)
            if not isinstance(records_bvps, list) or any(not isinstance(x, dict) for x in records_bvps): raise ValueError('invalid BVPS dataset')
            matches = [x for x in records_bvps if x.get('join_key') == bvps['join_key']]
            sec = (out['identity_candidate'] or {}).get('security_id')
            if len(matches) != 1: raise ValueError('BVPS join not unique')
            b = matches[0]
            if (b.get('issuer') != issuer or b.get('security_id') != sec or b.get('share_class') != 'ORDINARY' or
                    b.get('period_end') != period_end or b.get('scope') != period.get('scope') or not dec(b.get('value')) or
                    b.get('currency') != 'INR' or b.get('basis') != 'COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE' or
                    not text(b.get('source_ref')) or not text(b.get('locator')) or not isinstance(b.get('sha256'), str) or
                    not HEX.fullmatch(b['sha256']) or not date(b.get('publication_date')) or not date(b.get('observation_date')) or
                    not date(period_end) or not date(asof) or not (period_end <= b['publication_date'] <= b['observation_date'] <= asof)):
                raise ValueError('BVPS fields or dates incomplete')
            try:
                original = read_path(root, b['source_ref'])
                if not original.startswith(b'%PDF-') or sha(original) != b['sha256']:
                    errors.add('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH')
            except (OSError, ValueError):
                errors.add('SOURCE_BYTES_MISSING_FOR_REHASH')
        except (UnicodeError, ValueError, KeyError, TypeError):
            errors.add('BVPS_JOIN_OR_PROVENANCE_UNRESOLVED')
    out['exceptions'] = sorted(errors)
    out['status'] = 'WITHHELD' if errors else 'NORMALIZED_REQUIRES_SIDECAR_VALIDATION'
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, help='common intake-envelope JSON')
    parser.add_argument('--bundle-root', required=True, help='root for all local source paths')
    args = parser.parse_args()
    try:
        with open(args.input, encoding='utf-8') as stream: config = json.load(stream)
        print(json.dumps(normalize(config, args.bundle_root), indent=2, ensure_ascii=False, sort_keys=True))
        return 0
    except (OSError, UnicodeError, ValueError, TypeError, json.JSONDecodeError) as exc:
        print(json.dumps({'status': 'INPUT_ERROR', 'error': str(exc)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
