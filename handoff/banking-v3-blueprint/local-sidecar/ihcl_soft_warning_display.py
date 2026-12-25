#!/usr/bin/env python3
"""Build an offline IHCL personal-use card. No scoring or readiness changes."""
import argparse
import csv
import hashlib
import html
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_ROOT = HERE.parents[2]


def safe_path(root, value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError('missing path')
    relative = value.replace('\\', '/')
    parts = [p for p in relative.split('/') if p]
    if relative.startswith('/') or ':' in relative or any(p in ('.', '..') for p in parts):
        raise ValueError('unsafe path')
    result = root.joinpath(*parts).resolve()
    result.relative_to(root)
    return result


def hash_file(path):
    sha = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            sha.update(chunk)
    return sha.hexdigest()


def filename(value):
    return str(value or '').replace('\\', '/').rstrip('/').split('/')[-1] or 'Unknown file'


def checks(card, root):
    """Recheck file bytes against the local manifest; preserve uncertainty."""
    root = Path(root).resolve()
    try:
        path = safe_path(root, card.get('manifest_path'))
        with path.open(encoding='utf-8-sig', newline='') as stream:
            rows = list(csv.DictReader(stream))
    except (OSError, ValueError, csv.Error):
        rows = []
    by_path = {}
    for row in rows:
        key = '/'.join(p for p in (row.get('File') or '').replace('\\', '/').split('/') if p)
        by_path.setdefault(key, []).append(row)
    out = []
    for entry in card.get('artifacts', []):
        if not isinstance(entry, dict):
            continue
        rel = entry.get('relative_path', '')
        key = '/'.join(p for p in str(rel).replace('\\', '/').split('/') if p)
        matched = by_path.get(key, [])
        state = 'Unavailable'
        if len(matched) == 1:
            row = matched[0]
            try:
                expected = row.get('sha256', '')
                size = int(row.get('size_bytes', ''))
                path = safe_path(root, rel)
                if len(expected) != 64 or any(c not in '0123456789abcdef' for c in expected) or size <= 0:
                    raise ValueError('invalid hash or size')
                state = 'Matches manifest' if path.is_file() and path.stat().st_size == size and hash_file(path) == expected else 'Mismatch or missing'
            except (OSError, TypeError, ValueError):
                state = 'Mismatch or missing'
        out.append((entry, state))
    return out


def render_boundary(boundary):
    """Render saved claims without turning comparisons into identity proof."""
    def obj(value):
        return value if isinstance(value, dict) else {}

    def esc(value):
        return html.escape(str(value if value not in (None, '') else 'Not recorded'))

    if not isinstance(boundary, dict) or not isinstance(boundary.get('identity_and_document_join'), dict):
        return ('<section class="panel notice"><h2>Boundary snapshot unavailable</h2>'
                '<p class="muted">Identity and wrapper evidence could not be displayed. '
                'Readiness is unchanged; no verification is implied.</p></section>')
    join = boundary['identity_and_document_join']
    adapter = obj(join.get('adapter_report'))
    wrapper = obj(adapter.get('shared_wrapper_report'))
    source = obj(wrapper.get('source_manifest'))
    wrapped_docs = source.get('documents') if isinstance(source.get('documents'), list) else []
    docs = adapter.get('documents') if isinstance(adapter.get('documents'), list) else []
    rows = []
    for doc in docs:
        if not isinstance(doc, dict):
            continue
        matches = [x for x in wrapped_docs if isinstance(x, dict) and x.get('document_id') == doc.get('intake_id')]
        byte_check = ('Matched declared bytes at snapshot' if len(matches) == 1 and matches[0].get('verified') is True
                      else 'Not confirmed in snapshot')
        rows.append('<tr><td>' + esc(doc.get('intake_id')) + '<span class="small">' +
                    esc(doc.get('archive_path')) + '</span></td><td>' + esc(doc.get('period_start')) + ' – ' +
                    esc(doc.get('period_end')) + '</td><td>' + esc(doc.get('published_at')) + '</td><td>' +
                    esc(doc.get('retrieved_at')) + '</td><td>' + esc(byte_check) + '</td></tr>')
    artifacts = boundary.get('personal_card_artifacts_as_supplied')
    artifacts = artifacts if isinstance(artifacts, list) else []
    artifact_rows = []
    for item in artifacts:
        if not isinstance(item, dict):
            continue
        artifact_rows.append('<tr><td>' + esc(filename(item.get('relative_path'))) + '<span class="small">Item ' +
                             esc(item.get('artifact_id')) + '</span></td><td>' + esc(item.get('declared_date')) +
                             '</td><td>' + esc(item.get('capture_date')) + '</td><td><span class="pill soft">' +
                             esc(item.get('status')) + '</span></td></tr>')
    comparisons = obj(join.get('identity_claim_comparisons'))
    identity_rows = []
    for field, comparison in comparisons.items():
        if not isinstance(comparison, dict):
            continue
        identity_rows.append('<tr><td>' + esc(field) + '</td><td>' + esc(comparison.get('intake_claim')) +
                             '</td><td>' + esc(comparison.get('identity_claim')) + '</td><td>' +
                             esc(comparison.get('result')) + '</td><td>' +
                             esc(comparison.get('verification_evidence')) + '</td></tr>')
    governed = obj(join.get('governed_issuer_comparisons'))
    differences = [str(k) + ': ' + str(v.get('result')) for k, v in governed.items()
                   if isinstance(v, dict) and v.get('result') != 'MATCH']
    difference_text = ', '.join(differences) if differences else ('None recorded' if governed else 'Not recorded')
    exception_values = join.get('exceptions')
    exception_text = (', '.join(str(x) for x in exception_values) or 'None recorded') if isinstance(exception_values, list) else 'Not recorded'
    return ('''<section class="panel"><h2>Shared wrapper · document provenance</h2>
<p class="hint">Saved boundary snapshot, not a live check. The document adapter passed these archived documents through the shared wrapper. Dates are recorded claims; byte matches do not authenticate sources.</p>
<p class="muted">Wrapper status: <strong>''' + esc(wrapper.get('status')) + '''</strong> · Formal identity join: <strong>''' + esc(join.get('status')) + '''</strong> · Overall snapshot: <strong>''' + esc(boundary.get('status')) + '''</strong></p>
<div class="tablewrap"><table><thead><tr><th>Document / original path</th><th>Period</th><th>Published</th><th>Retrieved</th><th>Wrapper byte check</th></tr></thead><tbody>''' + (''.join(rows) or '<tr><td colspan="5">No document records in snapshot</td></tr>') + '''</tbody></table></div>
<h2>Personal artifacts · alongside the wrapper</h2><p class="hint">These supplied artifact claims were retained alongside the wrapper report, not passed through its document checks. Dates and retrieved_later labels are as supplied.</p>
<div class="tablewrap"><table><thead><tr><th>File</th><th>Manifest date label</th><th>Recorded capture</th><th>Supplied status</th></tr></thead><tbody>''' + (''.join(artifact_rows) or '<tr><td colspan="4">No artifact records in snapshot</td></tr>') + '''</tbody></table></div></section>
<section class="panel notice"><h2>Alongside (Unverified)</h2><p class="hint">Intake and identity-record claims compared exactly; MATCH is not verification. These comparisons are not a verified listing map and do not change readiness.</p>
<div class="tablewrap"><table><thead><tr><th>Field</th><th>Intake claim</th><th>Identity claim</th><th>Comparison</th><th>Evidence</th></tr></thead><tbody>''' + (''.join(identity_rows) or '<tr><td colspan="5">No identity comparisons in snapshot</td></tr>') + '''</tbody></table></div>
<p class="muted">Governed-issuer differences: ''' + esc(difference_text) + '''.</p><p class="muted">Join exceptions: ''' + esc(exception_text) + '''.</p><span class="pill soft">Readiness unchanged · WITHHELD</span></section>''')


def render(card, markdown, root, boundary=None):
    if not isinstance(card, dict) or not isinstance(card.get('artifacts'), list):
        raise ValueError('card must contain an artifacts array')
    records = checks(card, root)
    escape = lambda x: html.escape(str(x if x not in (None, '') else 'Not recorded'))
    ids = {str(x.get('artifact_id', '')) for x, _ in records}
    try:
        with safe_path(Path(root).resolve(), card.get('manifest_path')).open(encoding='utf-8-sig', newline='') as stream:
            reader = csv.DictReader(stream)
            manifest_ids = {str(row.get('Item', '')) for row in reader} if reader.fieldnames and 'Item' in reader.fieldnames else None
    except (OSError, ValueError, csv.Error):
        manifest_ids = None
    ok = sum(state == 'Matches manifest' for _, state in records)
    instrument = card.get('instrument') if isinstance(card.get('instrument'), dict) else {}
    caveats = card.get('caveats') if isinstance(card.get('caveats'), list) else []
    table = []
    for entry, state in records:
        state_class = 'good' if state == 'Matches manifest' else 'warn'
        table.append('<tr><td><strong>' + escape(filename(entry.get('relative_path'))) + '</strong><span class="small">Item ' +
                     escape(entry.get('artifact_id')) + '</span></td><td>' + escape(entry.get('declared_date')) +
                     '</td><td>' + escape(entry.get('capture_date')) + '</td><td><span class="pill soft">' +
                     escape(str(entry.get('status', '')).replace('_', ' ')) + '</span></td><td><span class="pill ' +
                     state_class + '">' + escape(state) + '</span></td></tr>')
    notes = ''.join('<li>' + escape(x) + '</li>' for x in caveats)
    if '4' in ids or (manifest_ids is not None and '4' in manifest_ids):
        item4 = 'Listed in card or manifest; review source'
    elif manifest_ids is None:
        item4 = 'Not in supplied card; manifest item list unavailable'
    else:
        item4 = 'Not in supplied card or manifest'
    return '''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>IHCL · Personal evidence card</title><style>
:root{font-family:Inter,ui-sans-serif,system-ui,-apple-system,sans-serif;color:#142d2a;background:#f3f6f3;font-synthesis:none}*{box-sizing:border-box}body{margin:0}.page{max-width:1120px;margin:auto;padding:44px 28px 72px}.top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:44px}.brand{font-weight:750;letter-spacing:.12em;font-size:12px}.dot{color:#3b927a}.quiet{color:#617770;font-size:13px}.hero{display:flex;justify-content:space-between;gap:22px;align-items:end;margin-bottom:28px}.eyebrow{text-transform:uppercase;letter-spacing:.15em;font-size:11px;font-weight:750;color:#568174}h1{font-size:clamp(32px,5vw,48px);letter-spacing:-.05em;margin:8px 0 6px}p{line-height:1.55}.intro{margin:0;color:#617770}.pill{border-radius:999px;padding:5px 10px;display:inline-block;font-size:11px;font-weight:700;white-space:nowrap}.soft{background:#f9efd6;color:#825c10}.good{background:#e1f3eb;color:#1c7655}.warn{background:#fff0dc;color:#8a5415}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:24px}.metric,.panel{background:white;border:1px solid #e1eae4;border-radius:15px}.metric{padding:21px}.label{font-size:12px;color:#6b7f78;font-weight:600}.value{font-size:22px;font-weight:740;letter-spacing:-.035em;margin-top:8px}.sub{font-size:12px;color:#758880;margin-top:6px}.panel{padding:26px;margin-bottom:18px}.heading{display:flex;justify-content:space-between;align-items:start;gap:12px}h2{font-size:18px;letter-spacing:-.02em;margin:0 0 5px}.hint{font-size:13px;color:#738780;margin:0 0 20px}.tablewrap{overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px;text-align:left;min-width:740px}th{color:#7d9188;font-size:10px;text-transform:uppercase;letter-spacing:.09em;padding:10px 12px;border-bottom:1px solid #e7eee9}td{padding:15px 12px;border-bottom:1px solid #eff3f0;vertical-align:top}tr:last-child td{border:0}td strong{overflow-wrap:anywhere}.small{display:block;margin-top:4px;color:#83948d;font-size:11px}.notes{display:grid;grid-template-columns:1fr 1fr;gap:18px}.notice{background:#fff9ec;border:1px solid #f4e6c4;color:#735926}.notice h2{color:#644c22}ul{padding-left:19px;font-size:13px;line-height:1.7;margin:12px 0 0}.muted{color:#647b72;font-size:13px;line-height:1.55}.foot{color:#889b92;font-size:12px;margin-top:28px}details summary{cursor:pointer;color:#3c7866;font-weight:650;font-size:13px}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f6f9f7;padding:16px;border-radius:10px;font-size:11px;line-height:1.5;color:#53685f}@media(max-width:700px){.page{padding:28px 16px}.top{margin-bottom:32px}.grid,.notes{grid-template-columns:1fr}.hero{align-items:start;flex-direction:column}.panel{padding:20px}}
</style></head><body><main class="page"><header class="top"><div class="brand"><span class="dot">●</span> PERSONAL RESEARCH</div><div class="quiet">Offline · Source review</div></header>
<section class="hero"><div><div class="eyebrow">Hospitality / Evidence overview</div><h1>Indian Hotels</h1><p class="intro">A simple view of the files you supplied, with their original caveats.</p></div><span class="pill soft">Personal use · Soft warnings</span></section>
<section class="grid"><div class="metric"><div class="label">Identifiers · as supplied</div><div class="value">''' + escape(instrument.get('symbol_nse')) + '''</div><div class="sub">BSE ''' + escape(instrument.get('code_bse')) + ' · ' + escape(instrument.get('isin')) + '''</div></div><div class="metric"><div class="label">Local byte check</div><div class="value">''' + str(ok) + ' / ' + str(len(records)) + ''' match</div><div class="sub">Against manifest when this card was generated</div></div><div class="metric"><div class="label">BVPS / period row</div><div class="value">N/A</div><div class="sub">Not extracted; no value inferred</div></div></section>
<section class="panel"><h2>Hospitality-specific fields</h2><p class="hint">Not extracted from the supplied evidence; N/A does not mean absent from the filings. No values or scores inferred.</p><div class="grid"><div class="metric"><div class="label">Occupancy</div><div class="value">N/A</div></div><div class="metric"><div class="label">Average daily rate (ADR)</div><div class="value">N/A</div></div><div class="metric"><div class="label">Revenue per available room (RevPAR)</div><div class="value">N/A</div></div><div class="metric"><div class="label">BVPS / period row</div><div class="value">N/A</div></div><div class="metric"><div class="label">Item 4</div><div class="value">N/A</div><div class="sub">''' + escape(item4) + '''</div></div></div></section>
''' + render_boundary(boundary) + '''
<section class="panel"><div class="heading"><div><h2>Source files</h2><p class="hint">Each row is labeled by filename; repeated item numbers are retained.</p></div></div><div class="tablewrap"><table><thead><tr><th>File</th><th>Manifest market date</th><th>Recorded capture</th><th>Supplied label</th><th>Local hash + size</th></tr></thead><tbody>''' + ''.join(table) + '''</tbody></table></div><p class="muted">A byte match checks integrity against the manifest, not source authenticity, exchange coverage or point-in-time eligibility. The date column is a manifest label—not necessarily the date inside each file.</p></section>
<div class="notes"><section class="panel notice"><h2>Keep in mind</h2><ul>''' + notes + '''</ul><p class="muted">The supplied calendar is an NSE holiday circular; it does not by itself verify a BSE open session. A prior-day row is reference only, not an automatic substitution.</p></section><section class="panel"><h2>What’s missing</h2><p class="muted"><strong>Item 4:</strong> ''' + item4 + '''. Corporate-action coverage has not been established.</p><p class="muted"><strong>BVPS:</strong> N/A. This card does not calculate a value or a score.</p><p class="muted"><strong>Operator-recorded clock:</strong> ''' + escape(card.get('operator_clock_date')) + '''. Capture times are displayed as recorded, not independently verified.</p><span class="pill soft">Readiness unchanged · WITHHELD</span></section></div>
<section class="panel"><details><summary>View the supplied Markdown card</summary><pre>''' + escape(markdown) + '''</pre></details></section><p class="foot">Personal research display · No engine, registry or routing changes · Regenerate to refresh local file checks</p></main></body></html>'''


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo-root', type=Path, default=DEFAULT_ROOT)
    p.add_argument('--card', type=Path, default=HERE / 'ihcl_sidecar_card.json')
    p.add_argument('--markdown', type=Path, default=HERE / 'ihcl_sidecar_card.md')
    p.add_argument('--boundary', type=Path, default=HERE / 'ihcl-personal-boundary-result.json', help='saved boundary snapshot')
    p.add_argument('--output', type=Path, required=True, help='HTML output path')
    args = p.parse_args()
    card = json.loads(args.card.read_text(encoding='utf-8-sig'))
    try:
        boundary = json.loads(args.boundary.read_text(encoding='utf-8-sig'))
    except (OSError, UnicodeError, ValueError):
        boundary = None
    result = render(card, args.markdown.read_text(encoding='utf-8-sig'), args.repo_root, boundary)
    args.output.write_text(result, encoding='utf-8')
    print('Wrote', args.output)


if __name__ == '__main__':
    main()
