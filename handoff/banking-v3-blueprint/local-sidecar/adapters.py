#!/usr/bin/env python3
"""Offline source-to-sidecar adapters. Input claims remain unverified; never score."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path

from compiler import date, dec, text

VERSION = 'banking-source-adapter/0.1.0'
FEED_COLUMNS = ('TradDt', 'ISIN', 'TckrSymb', 'FinInstrmId', 'ClsPric', 'Src', 'Sgmt')
CAL_COLUMNS = ('exchange', 'date', 'status', 'covered_from', 'covered_through')
ACTION_COLUMNS = ('record_type', 'security_id', 'covered_from', 'covered_through',
                  'coverage_status', 'checked_types', 'check_reference', 'event_type', 'event_date')
ACTION_TYPES = {'SPLIT', 'BONUS', 'RIGHTS', 'DIVIDEND'}


def digest(blob):
    return hashlib.sha256(blob).hexdigest()


def read_under(root, name):
    if not text(name):
        raise ValueError('missing source path')
    path = (root / name).resolve()
    path.relative_to(root)
    if not path.is_file():
        raise ValueError('source is not a file')
    return path, path.read_bytes()


def rows_from(path, blob, required):
    """CSV headers or JSON array objects; require all keys and string-valued cells."""
    source = blob.decode('utf-8-sig')
    if path.suffix.lower() == '.csv':
        reader = csv.DictReader(io.StringIO(source, newline=''))
        if not reader.fieldnames or len(reader.fieldnames) != len(set(reader.fieldnames)) or not set(required) <= set(reader.fieldnames):
            raise ValueError('missing or duplicate CSV columns')
        rows = list(reader)
        if any(None in row for row in rows):
            raise ValueError('malformed CSV row')
        label = 'CSV data record'
    elif path.suffix.lower() == '.json':
        rows = json.loads(source)
        if not isinstance(rows, list):
            raise ValueError('JSON must be an array')
        label = 'JSON array index'
    else:
        raise ValueError('expected CSV or JSON')
    if any(not isinstance(r, dict) or not set(required) <= set(r) or
           any(not isinstance(r[k], str) for k in required) for r in rows):
        raise ValueError('missing required string-valued columns')
    return rows, label


def meta_ok(d, request):
    return (isinstance(d, dict) and all(text(d.get(k)) for k in ('version', 'provider', 'locator'))
            and date(d.get('capture_date')) is not None and date(request.get('as_of')) is not None
            and date(d['capture_date']) <= date(request['as_of']))


def adapter(config, root, out):
    request = config.get('request')
    if not isinstance(request, dict) or not text(request.get('issuer')) or not text(request.get('quarter')):
        raise ValueError('request requires issuer and quarter')
    report = {'adapter_version': VERSION, 'sources': {}, 'exceptions': [], 'feed_header': None, 'observations': []}
    errors = set()
    result = {'requests': [request], 'feeds': []}

    def source(kind, required):
        d = config.get(kind)
        if not isinstance(d, dict):
            raise ValueError('descriptor missing')
        path, blob = read_under(root, d.get('path'))
        if path == out or out in path.parents:
            raise ValueError('source within output directory')
        report['sources'][kind] = {'path': d['path'], 'sha256': digest(blob), 'provider': d.get('provider'),
                                   'locator': d.get('locator'), 'capture_date': d.get('capture_date')}
        return d, *rows_from(path, blob, required)

    # Build a feed only after all metadata and unique source-row checks pass.
    try:
        d, rows, label = source('feed', FEED_COLUMNS)
        report['feed_header'] = {'sha256': report['sources']['feed']['sha256'], **{k: d.get(k) for k in
            ('feed_id', 'provider', 'locator', 'capture_date', 'publication_date', 'currency', 'exchange', 'segment', 'basis', 'record_kind')}}
        fe = set()
        if not text(d.get('feed_id')) or d.get('feed_id') != request.get('feed_id'): fe.add('FEED_ID_MISSING')
        if not text(d.get('provider')) or not text(d.get('locator')): fe.add('FEED_PROVENANCE_MISSING')
        if not date(d.get('capture_date')): fe.add('FEED_CAPTURE_DATE_MISSING_OR_INVALID')
        if not date(d.get('publication_date')): fe.add('PUBLICATION_DATE_MISSING_OR_INVALID')
        if not date(request.get('market_date')): fe.add('MARKET_DATE_MISSING_OR_INVALID')
        if not date(request.get('as_of')): fe.add('AS_OF_MISSING_OR_INVALID')
        if date(request.get('period_end')) is None: fe.add('PERIOD_END_MISSING_OR_INVALID')
        if date(request.get('period_end')) and date(request.get('as_of')) and date(request['as_of']) < date(request['period_end']): fe.add('AS_OF_BEFORE_PERIOD_END')
        if date(request.get('as_of')) and date(request.get('market_date')) and request['as_of'] != request['market_date']: fe.add('MARKET_DATE_AS_OF_MISMATCH')
        if date(d.get('publication_date')) and date(request.get('market_date')) and d['publication_date'] != request['market_date']: fe.add('PUBLICATION_DATE_MARKET_DATE_MISMATCH')
        if date(d.get('capture_date')) and date(d.get('publication_date')) and d['capture_date'] < d['publication_date']: fe.add('CAPTURE_BEFORE_PUBLICATION')
        if date(d.get('capture_date')) and date(request.get('as_of')) and d['capture_date'] > request['as_of']: fe.add('CAPTURE_AFTER_AS_OF')
        if d.get('document_date') is not None and not date(d['document_date']): fe.add('DOCUMENT_DATE_INVALID')
        if date(d.get('document_date')) and date(d.get('publication_date')) and d['document_date'] > d['publication_date']: fe.add('DOCUMENT_AFTER_PUBLICATION')
        if d.get('currency') != 'INR': fe.add('CURRENCY_MISSING_OR_NOT_INR')
        if d.get('basis') != 'RAW_UNADJUSTED': fe.add('PRICE_BASIS_UNKNOWN_OR_NOT_RAW')
        if d.get('record_kind') != 'SOURCED_MARKET_CLOSE': fe.add('SOURCE_KIND_INVALID')
        if not text(d.get('exchange')) or not text(d.get('segment')): fe.add('EXCHANGE_OR_SEGMENT_MISSING')
        selection = config.get('listing')
        if not isinstance(selection, dict) or not all(text(selection.get(k)) for k in ('ticker', 'instrument_id')) or not text(request.get('security_id')) or not text(request.get('listing_id')):
            fe.add('SECURITY_OR_LISTING_ID_MISSING')
            selection = {}
        candidates = [(i, r) for i, r in enumerate(rows) if r['TradDt'] == request.get('market_date') and
                      r['ISIN'] == request.get('security_id') and r['TckrSymb'] == selection.get('ticker') and
                      r['FinInstrmId'] == selection.get('instrument_id') and r['Src'] == d.get('exchange') and r['Sgmt'] == d.get('segment')]
        if len(candidates) != 1: fe.add('EOD_CLOSE_MISSING_OR_NOT_UNIQUE')
        elif dec(candidates[0][1]['ClsPric']) is None: fe.add('EOD_CLOSE_INVALID')
        if fe:
            errors.update(fe)
        else:
            i, row = candidates[0]
            raw = io.StringIO(newline='')
            writer = csv.DictWriter(raw, fieldnames=FEED_COLUMNS, lineterminator='\n')
            writer.writeheader(); writer.writerow({k: row[k] for k in FEED_COLUMNS})
            (out / 'feed.csv').write_text(raw.getvalue(), encoding='utf-8', newline='')
            feed = {k: d[k] for k in ('feed_id', 'provider', 'locator', 'capture_date', 'publication_date', 'currency', 'exchange', 'segment', 'basis', 'record_kind')}
            if 'document_date' in d: feed['document_date'] = d['document_date']
            feed['path'] = 'feed.csv'; result['feeds'].append(feed)
            report['observations'].append({'market_date': row['TradDt'], 'security_id': row['ISIN'], 'listing_id': request['listing_id'],
                'raw_close': row['ClsPric'], 'source_row_locator': f'{label} {i + 1 if label.startswith("CSV") else i}'})
    except (OSError, UnicodeError, ValueError, TypeError, KeyError, csv.Error):
        errors.add('MARKET_FEED_UNAVAILABLE')

    try:
        d, rows, _ = source('calendar', CAL_COLUMNS)
        if not meta_ok(d, request): raise ValueError('calendar metadata')
        market = request.get('market_date')
        if not date(market):
            errors.add('MARKET_DATE_MISSING_OR_INVALID'); raise ValueError('market date')
        if any(not text(r['exchange']) or r['status'] not in ('OPEN', 'CLOSED') or not date(r['date']) or
               not date(r['covered_from']) or not date(r['covered_through']) or
               not (r['covered_from'] <= r['date'] <= r['covered_through']) for r in rows):
            errors.add('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED'); raise ValueError('invalid calendar record')
        matches = [r for r in rows if r['exchange'] == (config.get('feed') or {}).get('exchange') and r['date'] == market]
        if len(matches) != 1 or matches[0]['status'] != 'OPEN' or not (matches[0]['covered_from'] <= market <= matches[0]['covered_through']):
            errors.add('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED'); raise ValueError('calendar coverage')
        cal = [{k: matches[0][k] for k in ('exchange', 'date', 'status')}]
        (out / 'calendar.json').write_text(json.dumps(cal, indent=2, sort_keys=True) + '\n', encoding='utf-8')
        result['calendar'] = {k: d[k] for k in ('version', 'provider', 'locator', 'capture_date')}; result['calendar']['path'] = 'calendar.json'
    except (OSError, UnicodeError, ValueError, TypeError, KeyError, csv.Error):
        errors.add('CALENDAR_UNAVAILABLE')

    try:
        d, rows, _ = source('corporate_actions', ACTION_COLUMNS)
        if not meta_ok(d, request): raise ValueError('action metadata')
        period, market, security = request.get('period_end'), request.get('market_date'), request.get('security_id')
        if not date(period) or not date(market) or not text(security) or period > market: raise ValueError('action request')
        # Reject malformed records before filtering: an unknown security/type/date must not hide an event.
        if any(not text(r['security_id']) or r['record_type'] not in ('COVERAGE', 'EVENT') or
               (r['record_type'] == 'EVENT' and (r['event_type'] not in ACTION_TYPES or not date(r['event_date']))) or
               (r['record_type'] == 'COVERAGE' and (not date(r['covered_from']) or not date(r['covered_through']) or
                r['covered_from'] > r['covered_through'] or bool(r['event_type']) or bool(r['event_date']))) for r in rows):
            errors.add('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED'); raise ValueError('malformed action record')
        relevant = [r for r in rows if r['security_id'] == security]
        cover = [r for r in relevant if r['record_type'] == 'COVERAGE' and date(r['covered_from']) and date(r['covered_through']) and r['covered_from'] <= period and r['covered_through'] >= market]
        if len(cover) != 1 or cover[0]['coverage_status'] != 'VERIFIED' or set(cover[0]['checked_types'].split('|')) != ACTION_TYPES or not text(cover[0]['check_reference']):
            errors.add('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED'); raise ValueError('action coverage')
        events = [r for r in relevant if r['record_type'] == 'EVENT']
        if any(r['event_type'] not in ACTION_TYPES or not date(r['event_date']) for r in events):
            errors.add('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED'); raise ValueError('invalid action event')
        if any(period <= r['event_date'] <= market for r in events):
            errors.add('CORPORATE_ACTION_BASIS_CONFLICT'); raise ValueError('action in window')
        action = [{'security_id': security, 'covered_from': cover[0]['covered_from'], 'covered_through': cover[0]['covered_through'],
                   'status': 'VERIFIED_NO_ACTION', 'check_reference': cover[0]['check_reference']}]
        (out / 'corporate-actions.json').write_text(json.dumps(action, indent=2, sort_keys=True) + '\n', encoding='utf-8')
        result['corporate_actions'] = {k: d[k] for k in ('version', 'provider', 'locator', 'capture_date')}; result['corporate_actions']['path'] = 'corporate-actions.json'
    except (OSError, UnicodeError, ValueError, TypeError, KeyError, csv.Error):
        errors.add('CORPORATE_ACTIONS_UNAVAILABLE')

    # Preserve optional independently supplied compiler-contract datasets byte-for-byte.
    for kind in ('security_master', 'bvps'):
        d = config.get(kind)
        if not isinstance(d, dict): continue
        try:
            path, blob = read_under(root, d.get('path'))
            if out in path.parents: raise ValueError('source within output directory')
            target = kind + '-input.json'
            (out / target).write_bytes(blob)
            result[kind] = {**d, 'path': target}
            report['sources'][kind] = {'path': d['path'], 'sha256': digest(blob)}
        except (OSError, ValueError, TypeError):
            errors.add(kind.upper() + '_UNAVAILABLE')
    report['exceptions'] = sorted(errors)
    report['status'] = 'WITHHELD' if errors else 'ADAPTED_NOT_AUTHENTICATED'
    return result, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', required=True, help='source bundle JSON')
    parser.add_argument('--output-dir', required=True, help='new or empty directory')
    args = parser.parse_args()
    try:
        src = Path(args.input).resolve(); root = src.parent; out = Path(args.output_dir).resolve()
        if src == out or out in src.parents: raise ValueError('input inside output directory')
        if out.exists() and (not out.is_dir() or any(out.iterdir())): raise ValueError('output directory must be empty')
        conf = json.loads(src.read_text(encoding='utf-8'))
        if not isinstance(conf, dict): raise ValueError('input must be an object')
        out.mkdir(parents=True, exist_ok=True)
        result, report = adapter(conf, root, out)
        report['input_sha256'] = digest(src.read_bytes())
        for name, obj in (('compiler-input.json', result), ('adapter-report.json', report)):
            (out / name).write_text(json.dumps(obj, indent=2, sort_keys=True) + '\n', encoding='utf-8')
        print(json.dumps({'status': report['status'], 'exceptions': report['exceptions']}, sort_keys=True))
        return 0
    except (OSError, UnicodeError, ValueError, TypeError, json.JSONDecodeError) as e:
        print('Input error: ' + str(e))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
