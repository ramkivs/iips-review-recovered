#!/usr/bin/env python3
"""Stage, verify, restore and evaluate proposed BVPS claims without live writes.

A selected-input bundle, NOT a full-store backup or replacement rebuild. The
original Windows store and backup are read only. Subprocesses run reviewed,
hash-pinned evaluators against a temporary DB copy; this is not an OS sandbox.
"""
import argparse
from collections import Counter
from decimal import Decimal, InvalidOperation
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile

DB_HASH = '4e8e2ecbf3d7fc5efd5f50f22fdbd4179bfe6bcfad86a5bad7c5d62aeab57be4'
DRAFT = 'claims-drafts/bvps-q2fy27-drafts.json'
SUBJECTS = {
    'AU_SFB': ('banking', 'out/au-q2fy27', 'claims-drafts/au-q2fy27-card-bvps290.md', '290'),
    'HDFC_Bank': ('banking', 'out/hdfcbank', 'claims-drafts/hdfcbank-card-bvps395.md', '395'),
    'ICICI_Bank': ('banking', 'out/icicibank', 'claims-drafts/icicibank-card-bvps502.3.md', '502.3'),
    'APOLLOHOSP': ('banking', 'out/apollohosp', 'claims-drafts/apollohosp-card-bvps692.92.md', '692.92'),
    'JSWENERGY': ('banking', 'out/jswenergy', 'claims-drafts/jswenergy-card-bvps138.02.md', '138.02'),
    'SBI': ('banking', 'out/sbi', None, None),
    'IHCL': ('hospitality', 'out/ihcl', None, None),
}
EVALUATORS = {
    'banking': ('scripts/evaluate_au.py', 'd0afdd88ed00c107606f0d1e9cff247337100fe46ba4d8df79eefe5257fbac19'),
    'hospitality': ('scripts/evaluate_ihcl.py', '4704b5832b0382aee2a24bc8bf51b73511a5c7271bc8e4fba1a724e195e179ed'),
}
ORIGINALS = {'AU_SFB', 'HDFC_Bank', 'JSWENERGY'}
MAX_FILE = 512 * 1024 * 1024
MAX_JSON = 16 * 1024 * 1024
MANIFEST = 'bundle-manifest.json'
PROPOSAL = 'proposal/bvps-q2fy27-drafts.json'


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def inside(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def disjoint(a, b):
    return not inside(a, b) and not inside(b, a)


def checked(root, relative):
    path_part = Path(relative)
    if path_part.is_absolute() or path_part.drive or '..' in path_part.parts:
        raise ValueError('unsafe relative path: ' + relative)
    path = root / path_part
    if path.is_symlink() or not inside(path, root) or not path.is_file() or path.stat().st_size > MAX_FILE:
        raise ValueError('missing, unsafe or oversized input: ' + str(path))
    return path


def read_json(path):
    if path.stat().st_size > MAX_JSON:
        raise ValueError('JSON too large: ' + str(path))
    with path.open('r', encoding='utf-8-sig') as f:
        return json.load(f)


def n(value):
    try:
        v = Decimal(str(value))
        if not v.is_finite() or v <= 0:
            raise ValueError('invalid positive value')
        return v
    except InvalidOperation:
        raise ValueError('invalid numeric value')


def reference(store, subject, rel, expected):
    path = checked(store, rel)
    data = path.read_bytes()
    text = data.decode('utf-8-sig')
    if not text.startswith('# ' + subject + ' research card - non-production'):
        raise ValueError('unexpected card identity: ' + subject)
    all_lines = re.findall(r'^\s*-\s*bvps_reported_value:', text, re.I | re.M)
    lines = re.findall(r'^\s*-\s*bvps_reported_value:\s*([^\s]+)\s+locator=(.*?)\s+tier=operator_supplied_claim(?:\s|$)', text, re.I | re.M)
    gap = re.search(r'^\s*-\s*bvps_equity_denominator_proof:\s*not evidenced', text, re.I | re.M)
    if len(lines) != 1 or len(all_lines) != 1 or not gap:
        raise ValueError('ambiguous claim or denominator gap: ' + subject)
    value, locator = lines[0]
    if n(value) != n(expected) or not locator.strip():
        raise ValueError('changed value or missing locator: ' + subject)
    return {'value': value, 'locator': locator, 'path': rel,
            'sha256': hashlib.sha256(data).hexdigest()}


def baseline_reference(backup, subject):
    out = SUBJECTS[subject][1]
    path = checked(backup, out + '/card.json')
    raw = path.read_bytes()
    if len(raw) > MAX_JSON:
        raise ValueError('baseline card too large: ' + subject)
    card = json.loads(raw.decode('utf-8-sig'))
    if not isinstance(card, dict) or card.get('subject') != subject or not isinstance(card.get('operator_claims'), list) or any(not isinstance(x, dict) for x in card['operator_claims']):
        raise ValueError('invalid baseline claims: ' + subject)
    return {'path': out + '/card.json', 'sha256': hashlib.sha256(raw).hexdigest(),
            'operator_claims_as_recorded': card['operator_claims'],
            'meaning': 'Historical baseline claims retained as recorded, not new evidence or a second current claim.'}


def proposed(store, backup=None):
    draft = read_json(checked(store, DRAFT))
    if not isinstance(draft, list) or any(not isinstance(x, dict) for x in draft):
        raise ValueError('unexpected original draft')
    names = [x.get('subject') for x in draft]
    if any(not isinstance(x, str) for x in names) or len(set(names)) != len(names) or set(names) != ORIGINALS:
        raise ValueError('original draft subjects changed or duplicated')
    refs = {s: reference(store, s, rel, value) for s, (_, _, rel, value) in SUBJECTS.items() if rel}
    result = []
    for record in draft:
        subject = record['subject']
        if (record.get('area') != 'bvps_reported_value' or record.get('tier') != 'operator_supplied_claim'
                or n(record.get('value')) != n(refs[subject]['value'])
                or 'keep_open' not in str(record.get('denominator_gap_action', ''))):
            raise ValueError('original draft conflicts with card: ' + subject)
        # Add only namespaced source-card provenance; retain all original keys.
        item = dict(record)
        if 'operator_card_reference' in item:
            raise ValueError('original already contains operator_card_reference; review required')
        item['operator_card_reference'] = {'path': refs[subject]['path'], 'sha256': refs[subject]['sha256'],
                                           'locator_as_recorded': refs[subject]['locator']}
        if backup is not None:
            item['baseline_card_provenance'] = baseline_reference(backup, subject)
        result.append(item)
    for subject in ('ICICI_Bank', 'APOLLOHOSP'):
        ref = refs[subject]
        item = {'subject': subject, 'area': 'bvps_reported_value', 'value': ref['value'],
                       'tier': 'operator_supplied_claim', 'status': 'operator_recorded_not_independently_verified',
                       'denominator_gap_action': 'keep_open (bvps_equity_denominator_proof)',
                       'operator_card_reference': {'path': ref['path'], 'sha256': ref['sha256'],
                                                   'locator_as_recorded': ref['locator']}}
        if backup is not None:
            item['baseline_card_provenance'] = baseline_reference(backup, subject)
        result.append(item)
    item = {'subject': 'SBI', 'area': 'bvps_reported_value', 'status': 'UNRESOLVED_GAP',
            'origin': 'operator-directed context; baseline marker not verified'}
    if backup is not None:
        item['baseline_card_provenance'] = baseline_reference(backup, 'SBI')
    result.append(item)
    return result, refs


def inventory(root):
    names = []
    for path in root.rglob('*'):
        if path.is_symlink():
            raise ValueError('symlink in bundle: ' + str(path))
        if path.is_file():
            rel = path.relative_to(root).as_posix()
            if rel != MANIFEST:
                names.append(rel)
        elif not path.is_dir():
            raise ValueError('unexpected bundle entry: ' + str(path))
    return sorted(names)


def expected_files():
    paths = {'backup/db/research.db', 'store/' + DRAFT, PROPOSAL}
    paths.update('backup/' + rel for rel, _ in EVALUATORS.values())
    paths.update('backup/' + out + '/card.json' for _, out, _, _ in SUBJECTS.values())
    paths.update('store/' + rel for _, _, rel, _ in SUBJECTS.values() if rel)
    return sorted(paths)


def verify(bundle, allow_legacy=False):
    if bundle.is_symlink() or not bundle.is_dir():
        raise ValueError('bundle missing or unsafe')
    manifest = read_json(checked(bundle, MANIFEST))
    if not isinstance(manifest, dict) or manifest.get('format') != 'selected-evaluation-bundle-v1':
        raise ValueError('unsupported bundle manifest')
    files = manifest.get('files')
    if not isinstance(files, dict) or sorted(files) != expected_files() or inventory(bundle) != expected_files():
        raise ValueError('bundle file inventory differs')
    for rel in expected_files():
        entry = files[rel]
        if not isinstance(entry, dict) or set(entry) != {'sha256', 'bytes'}:
            raise ValueError('bad manifest entry: ' + rel)
        path = checked(bundle, rel)
        if path.stat().st_size != entry['bytes'] or digest(path) != entry['sha256']:
            raise ValueError('bundle bytes differ: ' + rel)
    if digest(checked(bundle, 'backup/db/research.db')) != DB_HASH:
        raise ValueError('unexpected database snapshot')
    for rel, sha in EVALUATORS.values():
        if digest(checked(bundle, 'backup/' + rel)) != sha:
            raise ValueError('unexpected evaluator: ' + rel)
    proposal, refs = proposed(bundle / 'store', bundle / 'backup')
    recorded_proposal = read_json(checked(bundle, PROPOSAL))
    if recorded_proposal != proposal:
        legacy, _ = proposed(bundle / 'store')
        if not allow_legacy or recorded_proposal != legacy:
            raise ValueError('proposal differs from preserved originals and cards')
    for subject, (_, out, _, _) in SUBJECTS.items():
        if summary(read_json(checked(bundle, 'backup/' + out + '/card.json')))['subject'] != subject:
            raise ValueError('baseline subject mismatch: ' + subject)
    return manifest, proposal, refs


def new_destination(dest, protected):
    if dest.exists() or dest.is_symlink() or not dest.parent.is_dir():
        raise ValueError('destination must be new and its parent must exist')
    if any(not disjoint(dest, root) for root in protected):
        raise ValueError('destination must be separate from store, backup and bundle')


def copy_checked(src, dest):
    before = digest(src)
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
    if digest(dest) != before or digest(src) != before:
        raise ValueError('source changed while copying: ' + str(src))
    return before


def publish(tmp, dest):
    # Rename a fully verified private sibling; do not overwrite an existing path.
    if dest.exists() or dest.is_symlink():
        raise ValueError('destination appeared during preparation')
    os.rename(tmp, dest)


def prepare(store, backup, dest):
    new_destination(dest, (store, backup))
    db = checked(backup, 'db/research.db')
    if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm', '-journal')):
        raise ValueError('backup DB WAL/SHM/journal exists')
    if digest(db) != DB_HASH:
        raise ValueError('backup DB differs from reviewed snapshot')
    proposal, _ = proposed(store, backup)
    source_map = {'backup/db/research.db': db, 'store/' + DRAFT: checked(store, DRAFT)}
    for rel, expected in EVALUATORS.values():
        path = checked(backup, rel)
        if digest(path) != expected:
            raise ValueError('evaluator differs from reviewed source: ' + rel)
        source_map['backup/' + rel] = path
    for _, out, rel, _ in SUBJECTS.values():
        source_map['backup/' + out + '/card.json'] = checked(backup, out + '/card.json')
        if rel:
            source_map['store/' + rel] = checked(store, rel)
    with tempfile.TemporaryDirectory(prefix='.iips-claim-stage-', dir=str(dest.parent)) as work:
        root = Path(work) / 'bundle'; root.mkdir()
        captured = {}
        for rel, src in source_map.items():
            captured[rel] = copy_checked(src, root / rel)
        target = root / PROPOSAL; target.parent.mkdir(parents=True)
        target.write_text(json.dumps(proposal, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        if any(digest(src) != captured[rel] for rel, src in source_map.items()):
            raise ValueError('source changed during staging')
        if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm', '-journal')):
            raise ValueError('backup DB WAL/SHM/journal appeared')
        files = {rel: {'sha256': digest(root / rel), 'bytes': (root / rel).stat().st_size} for rel in inventory(root)}
        manifest = {'format': 'selected-evaluation-bundle-v1', 'scope': 'selected files only; not a full backup', 'files': files}
        (root / MANIFEST).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        verify(root)
        publish(root, dest)
    return len(files)


def restore(bundle, dest, store, backup):
    new_destination(dest, (bundle, store, backup))
    verify(bundle)
    with tempfile.TemporaryDirectory(prefix='.iips-claim-restore-', dir=str(dest.parent)) as work:
        copy = Path(work) / 'bundle'
        shutil.copytree(bundle, copy)
        verify(copy)
        # Check original again after copying; no live or existing path replaced.
        verify(bundle)
        publish(copy, dest)



def tree_files(root):
    """Return every regular file, failing on links, special files or walk errors."""
    if root.is_symlink() or not root.is_dir():
        raise ValueError('tree root missing or unsafe: ' + str(root))
    found = []
    def fail(error):
        raise error
    for directory, dirs, files in os.walk(root, followlinks=False, onerror=fail):
        parent = Path(directory)
        for name in dirs:
            child = parent / name
            if child.is_symlink() or (hasattr(child, 'is_junction') and child.is_junction()) or not inside(child, root):
                raise ValueError('directory link or unsafe path: ' + str(child))
        for name in files:
            child = parent / name
            if child.is_symlink() or not inside(child, root) or not child.is_file():
                raise ValueError('file link or non-regular file: ' + str(child))
            if child.stat().st_size > MAX_FILE:
                raise ValueError('file exceeds snapshot limit: ' + str(child))
            found.append(child.relative_to(root).as_posix())
    return sorted(found)


def snapshot_verify(bundle):
    if bundle.is_symlink() or not bundle.is_dir():
        raise ValueError('snapshot missing or unsafe')
    manifest = read_json(checked(bundle, MANIFEST))
    files = manifest.get('files') if isinstance(manifest, dict) else None
    if not isinstance(manifest, dict) or manifest.get('format') != 'quiescent-file-tree-v1' or not isinstance(files, dict):
        raise ValueError('unexpected snapshot manifest')
    if 'db/research.db' not in files or any(x in files for x in ('db/research.db-wal', 'db/research.db-shm', 'db/research.db-journal')):
        raise ValueError('snapshot DB missing or contains WAL/SHM/journal')
    tree = bundle / 'store'
    if tree_files(tree) != sorted(files) or tree_files(bundle) != sorted([MANIFEST] + ['store/' + x for x in files]):
        raise ValueError('snapshot inventory differs')
    for rel in sorted(files):
        entry = files[rel]
        if not isinstance(entry, dict) or set(entry) != {'sha256', 'bytes'}:
            raise ValueError('invalid snapshot manifest entry')
        f = checked(tree, rel)
        if f.stat().st_size != entry['bytes'] or digest(f) != entry['sha256']:
            raise ValueError('snapshot bytes differ: ' + rel)
    return manifest


def snapshot_store(store, backup, dest, acknowledged):
    if not acknowledged:
        raise ValueError('stop the store writers and pass --ack-quiescent')
    new_destination(dest, (store, backup))
    db = checked(store, 'db/research.db')
    if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm', '-journal')):
        raise ValueError('live store DB WAL/SHM/journal exists; stop writers and inspect before snapshot')
    paths = tree_files(store)
    if 'db/research.db' not in paths:
        raise ValueError('store DB missing')
    with tempfile.TemporaryDirectory(prefix='.iips-tree-snapshot-', dir=str(dest.parent)) as work:
        root = Path(work) / 'snapshot'; (root / 'store').mkdir(parents=True)
        files = {}
        for rel in paths:
            src = checked(store, rel)
            sha = copy_checked(src, root / 'store' / rel)
            files[rel] = {'sha256': sha, 'bytes': (root / 'store' / rel).stat().st_size}
        if tree_files(store) != paths:
            raise ValueError('store file inventory changed during snapshot')
        if any(digest(checked(store, rel)) != files[rel]['sha256'] for rel in paths):
            raise ValueError('store file changed during snapshot')
        if any(Path(str(db) + ext).exists() for ext in ('-wal', '-shm', '-journal')):
            raise ValueError('store DB WAL/SHM/journal appeared during snapshot')
        manifest = {'format': 'quiescent-file-tree-v1', 'files': files,
                    'limitations': ['File contents only, not an atomic application snapshot.',
                                    'No ACLs, timestamps, empty directories, external files or application dependencies.',
                                    'Hash consistency is not source authentication.']}
        (root / MANIFEST).write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        snapshot_verify(root)
        publish(root, dest)
    return len(files)


def snapshot_restore(bundle, dest, store, backup):
    new_destination(dest, (bundle, store, backup))
    manifest = snapshot_verify(bundle)
    with tempfile.TemporaryDirectory(prefix='.iips-tree-restore-', dir=str(dest.parent)) as work:
        restored = Path(work) / 'store'
        shutil.copytree(bundle / 'store', restored)
        if tree_files(restored) != sorted(manifest['files']):
            raise ValueError('restored file inventory differs')
        for rel, entry in manifest['files'].items():
            if digest(checked(restored, rel)) != entry['sha256']:
                raise ValueError('restored bytes differ: ' + rel)
        snapshot_verify(bundle)
        publish(restored, dest)


def summary(card):
    if not isinstance(card, dict) or not all(isinstance(card.get(x), list) for x in ('operator_claims', 'gaps', 'market_close_rows', 'identity_claims')):
        raise ValueError('unexpected card schema')
    enc = lambda x: json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(',', ':'), default=str)
    if any(not isinstance(item, dict) for key in ('operator_claims', 'gaps', 'market_close_rows', 'identity_claims') for item in card[key]):
        raise ValueError('unexpected non-object card entry')
    ids = Counter(enc(x) for x in card['identity_claims'])
    closes = Counter(enc({k: x.get(k) for k in ('event_date', 'retrieved_date', 'tier', 'capture_sha256', 'locator')}) for x in card['market_close_rows'] if isinstance(x, dict))
    claims = Counter(enc(x) for x in card['operator_claims'])
    gaps = Counter(enc(x) for x in card['gaps'])
    return {'subject': card.get('subject'), 'identity': ids, 'closes': closes, 'claims': claims, 'gaps': gaps}


def derive_card(raw, markdown, subject, record):
    """Add historical provenance without adding another current claim."""
    if 'operator_claim_provenance' in raw:
        raise ValueError('reserved provenance field already present: ' + subject)
    derived = dict(raw)
    if record is None:  # IHCL is outside BVPS scope.
        return derived, markdown
    historical = record['baseline_card_provenance']
    provenance = {'version': 1,
        'scope': 'operator context only; not evidence authentication or a second current claim',
        'baseline_card_provenance': historical}
    if subject == 'SBI':
        provenance['unresolved_context'] = {'state': 'UNRESOLVED_GAP',
            'origin': 'operator-directed context; baseline marker not verified'}
    else:
        provenance['current_operator_card_reference'] = record['operator_card_reference']
        provenance['tier'] = 'operator_supplied_claim'
    derived['operator_claim_provenance'] = provenance
    lines = ['\n\n## Operator claim provenance — review required',
             'Historical baseline records below are operator context, not a second current claim or independent proof.',
             'Baseline card: ' + json.dumps(historical['path'], ensure_ascii=False),
             'Baseline card SHA-256: ' + historical['sha256']]
    for claim in historical['operator_claims_as_recorded']:
        lines.append('    ' + json.dumps(claim, ensure_ascii=False, sort_keys=True))
    if not historical['operator_claims_as_recorded']:
        lines.append('No historical operator claims in the baseline card.')
    if subject == 'SBI':
        lines.append('SBI UNRESOLVED_GAP is operator context; the baseline marker was not verified.')
    lines.append('Differing locators require review; no equivalence or evidence promotion is asserted.')
    return derived, markdown.rstrip() + '\n' + '\n'.join(lines) + '\n'


def evaluate(bundle, report_path, store, backup, cards_dir=None):
    if report_path.exists() or report_path.is_symlink() or not report_path.parent.is_dir():
        raise ValueError('report must be a new file in an existing directory')
    if any(not disjoint(report_path, root) for root in (bundle, store, backup)):
        raise ValueError('report must be separate from bundle, store and backup')
    if cards_dir is not None:
        new_destination(cards_dir, (bundle, store, backup, report_path))
    tmpbase = cards_dir.parent.resolve() if cards_dir is not None else Path(tempfile.gettempdir()).resolve()
    if any(inside(tmpbase, root) for root in (bundle, store, backup)):
        raise ValueError('temporary workspace must be outside bundle, store and backup')
    manifest, proposal, refs = verify(bundle)
    bundle_manifest_hash = digest(checked(bundle, MANIFEST))
    by_subject = {x['subject']: x for x in proposal}
    report = {'scope': 'Evaluation and derived provenance cards on temporary database copies only; no full rebuild or live integration.',
              'limitations': ['Pinned evaluator output is preserved separately from derived provenance cards; this is not native evaluator support.',
                'Subprocesses are not OS sandboxed; bundle hashes establish byte consistency, not authenticity.',
                'Prior claims can remain absent from current evaluator claims while retained exactly as historical provenance.',
                'Differing locators are review-required; no equivalence or new evidence is asserted.',
                'Operator claims are not authenticated evidence; denominator proof remains open.',
                'SBI UNRESOLVED_GAP is operator context; the baseline marker was not verified.',
                'IHCL is outside BVPS scope; evaluation append rows mean database bytes are not idempotent.',
                'Corporate-action coverage, calendar eligibility, capture and full rebuild are not tested.'],
              'subjects': {}, 'bundle_manifest_sha256': bundle_manifest_hash,
              'derived_cards_requested': cards_dir is not None}
    failed = False
    with tempfile.TemporaryDirectory(prefix='.iips-claim-eval-', dir=str(tmpbase)) as work:
        root = Path(work) / 'eval'; root.mkdir(); (root / 'db').mkdir(); (root / 'scripts').mkdir()
        exports = Path(work) / 'cards'; exports.mkdir()
        copy_checked(checked(bundle, 'backup/db/research.db'), root / 'db/research.db')
        for rel, _ in EVALUATORS.values():
            copy_checked(checked(bundle, 'backup/' + rel), root / rel)
        conn = sqlite3.connect((root / 'db/research.db').as_uri() + '?mode=ro', uri=True)
        try:
            if [r[0] for r in conn.execute('PRAGMA quick_check').fetchmany(10)] != ['ok']:
                raise ValueError('temporary DB quick_check failed')
        finally:
            conn.close()
        for subject, (kind, out, rel, _) in SUBJECTS.items():
            baseline = summary(read_json(checked(bundle, 'backup/' + out + '/card.json')))
            command = [sys.executable, '-I', str(root / EVALUATORS[kind][0]), '--root', str(root),
                       '--subject', subject, '--output-dir', str(root / 'out' / subject)]
            if rel:
                item = by_subject[subject]
                command += ['--bvps-value', str(item['value']), '--bvps-locator', item['operator_card_reference']['locator_as_recorded']]
            generated = []
            for run_number in (1, 2):
                run = subprocess.run(command, cwd=str(root), capture_output=True, text=True, timeout=90)
                if run.returncode:
                    raise ValueError('evaluator failed: ' + subject + ': ' + run.stderr[-1000:])
                raw_path = checked(root, 'out/' + subject + '/card.json')
                md_path = checked(root, 'out/' + subject + '/card.md')
                raw = read_json(raw_path)
                # Validate raw evaluator schema before adding any derived fields.
                raw_summary = summary(raw)
                derived, derived_md = derive_card(raw, md_path.read_text(encoding='utf-8-sig'), subject, by_subject.get(subject))
                generated.append((raw_summary, derived.get('operator_claim_provenance')))
                if run_number == 1 and cards_dir is not None:
                    target = exports / subject; target.mkdir()
                    shutil.copyfile(raw_path, target / 'raw-evaluator-card.json')
                    shutil.copyfile(md_path, target / 'raw-evaluator-card.md')
                    (target / 'card.json').write_text(json.dumps(derived, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
                    (target / 'card.md').write_text(derived_md, encoding='utf-8')
                    if (read_json(target / 'card.json') != derived or
                            (target / 'card.md').read_text(encoding='utf-8') != derived_md or
                            digest(target / 'raw-evaluator-card.json') != digest(raw_path) or
                            digest(target / 'raw-evaluator-card.md') != digest(md_path)):
                        raise ValueError('derived card copy verification failed: ' + subject)
            first, second = generated[0][0], generated[1][0]
            metadata = generated[0][1]
            claim_list = [json.loads(x) for x, count in first['claims'].items() for _ in range(count)]
            bvps = [x for x in claim_list if x.get('kind') == 'bvps_reported_value']
            claim_ok = (len(bvps) == 1 and str(bvps[0].get('value')) == refs[subject]['value'] and
                        bvps[0].get('locator') == refs[subject]['locator'] and bvps[0].get('tier') == 'operator_supplied_claim') if rel else not bvps
            gaps = [json.loads(x) for x, count in first['gaps'].items() for _ in range(count)]
            denominator = any(x.get('area') == 'bvps_equity_denominator_proof' and x.get('status') == 'not_evidenced' for x in gaps) if kind == 'banking' else None
            old_gaps = Counter(baseline['gaps'])
            if rel and claim_ok:
                old_gaps = Counter({k: v for k, v in old_gaps.items() if not (json.loads(k).get('area') == 'bvps_reported_value' and json.loads(k).get('status') == 'not_evidenced')})
            historical = metadata.get('baseline_card_provenance') if metadata else None
            historical_claims = Counter(json.dumps(x, ensure_ascii=False, sort_keys=True, separators=(',', ':'), default=str) for x in historical['operator_claims_as_recorded']) if historical else Counter()
            missing_current = baseline['claims'] - first['claims']
            # A historical claim may be retained as provenance only when its
            # kind, exact value and tier still match a current claim. Never
            # silently downgrade a conflicting or unrelated claim.
            def claim_key(x):
                if not isinstance(x.get('kind'), str) or not x['kind'].strip() or x.get('value') is None or not isinstance(x.get('tier'), str) or not x['tier'].strip():
                    return None
                return (x['kind'], str(x['value']), x['tier'])
            current_keys = {claim_key(x) for x in claim_list} - {None}
            compatible = all(claim_key(json.loads(key)) is not None and claim_key(json.loads(key)) in current_keys for key in missing_current)
            recoverable = not bool(missing_current - historical_claims)
            checks = {'subject_matches': baseline['subject'] == subject and first['subject'] == subject,
                      'reference_claim_matches': claim_ok, 'identity_unchanged': baseline['identity'] == first['identity'],
                      'close_lineage_unchanged': baseline['closes'] == first['closes'],
                      'prior_claims_preserved_in_derived_card': recoverable,
                      'prior_claim_kind_value_tier_compatible': compatible,
                      'historical_claims_match_baseline': historical_claims == baseline['claims'] if historical else not bool(baseline['claims']),
                      'prior_gaps_preserved_except_claim_gap': not bool(old_gaps - first['gaps']),
                      'denominator_gap_open': denominator,
                      'second_run_semantically_identical': generated[0] == generated[1]}
            ok = all(v is not False for v in checks.values())
            failed |= not ok
            status = ('FAIL' if not ok else 'UNKNOWN_SBI_BASELINE_MARKER' if subject == 'SBI' else
                      'UNKNOWN_PRIOR_CLAIM_ONLY_IN_PROVENANCE' if missing_current else 'PASS_CHECKED_FIELDS')
            report['subjects'][subject] = {'status': status, 'checks': checks,
                'prior_claims_present_in_raw_evaluator_card': not bool(missing_current),
                'prior_claims_only_in_historical_provenance_count': sum(missing_current.values())}
        verify(bundle)
        if digest(checked(bundle, MANIFEST)) != bundle_manifest_hash:
            raise ValueError('bundle changed while evaluating')
        report['status'] = 'FAIL' if failed else 'UNKNOWN_REVIEW_REQUIRED'
        if cards_dir is not None:
            (exports / 'card-set-status.json').write_text(json.dumps({'status': report['status'],
                'subject_statuses': {s: x['status'] for s, x in report['subjects'].items()},
                'warning': 'Derived review-only cards, not native evaluator output or independent evidence.'}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            publish(exports, cards_dir)
    with report_path.open('x', encoding='utf-8', newline='\n') as f:
        json.dump(report, f, ensure_ascii=False, indent=2); f.write('\n')
    return 3 if failed else 4


def run_all(store, backup, destination, acknowledged):
    """One pass: file snapshot, restore, selected bundle, restore, evaluation."""
    new_destination(destination, (store, backup))
    with tempfile.TemporaryDirectory(prefix='.iips-claim-work-', dir=str(destination.parent)) as scratch:
        work = Path(scratch) / 'workspace'
        work.mkdir()
        snapshot = work / 'store-snapshot'
        snapshot_store(store, backup, snapshot, acknowledged)
        # The Phase 0 proposal is pinned to the reviewed DB snapshot. A newer
        # store requires review, not silent reuse of the older backup.
        if digest(checked(snapshot / 'store', 'db/research.db')) != DB_HASH:
            raise ValueError('live store DB differs from reviewed backup; stop for inspection')
        snapshot_restore(snapshot, work / 'restored-store', store, backup)
        bundle = work / 'evaluation-bundle'
        prepare(store, backup, bundle)
        for rel in [DRAFT] + [r for _, _, r, _ in SUBJECTS.values() if r]:
            if digest(checked(bundle / 'store', rel)) != digest(checked(snapshot / 'store', rel)):
                raise ValueError('store changed between snapshot and claim staging: ' + rel)
        restored_bundle = work / 'restored-evaluation-bundle'
        restore(bundle, restored_bundle, store, backup)
        evaluation_code = evaluate(restored_bundle, work / 'evaluation-report.json', store, backup, work / 'provenance-cards')
        manifest = snapshot_verify(snapshot)
        if tree_files(store) != sorted(manifest['files']):
            raise ValueError('source store inventory changed during the run')
        if any(digest(checked(store, rel)) != entry['sha256'] for rel, entry in manifest['files'].items()):
            raise ValueError('source store bytes changed during the run')
        summary_report = {'status': 'FAIL_CHECKED_FIELDS' if evaluation_code == 3 else 'UNKNOWN_REVIEW_REQUIRED',
            'snapshot': 'store-snapshot', 'restored_store': 'restored-store',
            'evaluation_bundle': 'evaluation-bundle', 'restored_evaluation_bundle': 'restored-evaluation-bundle',
            'evaluation_report': 'evaluation-report.json', 'derived_cards': 'provenance-cards', 'evaluation_exit_code': evaluation_code,
            'limitations': ['No live store or backup writes, full rebuild, native rebuild integration, capture re-run, scoring or routing.',
                'File snapshot is not atomic; ACLs, timestamps, empty directories and external dependencies are excluded.',
                'SBI unresolved remains operator context, not a verified baseline marker.',
                'Claims and hash matches are not independent proof; denominator gaps remain open.']}
        (work / 'run-summary.json').write_text(json.dumps(summary_report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        publish(work, destination)
    return evaluation_code



def upgrade_and_evaluate(bundle, destination, report, store, backup, cards_dir=None):
    """Preserve exact baseline claims in a new proposal; never mutate old bundle."""
    new_destination(destination, (bundle, store, backup))
    if report.exists() or report.is_symlink() or not report.parent.is_dir():
        raise ValueError('report must be a new file in an existing directory')
    if any(not disjoint(report, root) for root in (bundle, destination, store, backup)):
        raise ValueError('report must be separate from source, destination, store and backup')
    if cards_dir is not None:
        new_destination(cards_dir, (bundle, destination, report, store, backup))
    verify(bundle, allow_legacy=True)
    before = digest(checked(bundle, MANIFEST))
    prepare(bundle / 'store', bundle / 'backup', destination)
    verify(bundle, allow_legacy=True)
    if digest(checked(bundle, MANIFEST)) != before:
        raise ValueError('source bundle changed during upgrade')
    return evaluate(destination, report, store, backup, cards_dir)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--store', type=Path, default=Path(r'G:\iips-research'))
    parser.add_argument('--backup', type=Path, default=Path(r'G:\iips-research-backup-20261228-115442'))
    sub = parser.add_subparsers(dest='action', required=True)
    a = sub.add_parser('upgrade-evaluate'); a.add_argument('--bundle', type=Path, required=True); a.add_argument('--destination', type=Path, required=True); a.add_argument('--report', type=Path, required=True); a.add_argument('--cards-dir', type=Path, required=True)
    a = sub.add_parser('run'); a.add_argument('--workspace', type=Path, required=True); a.add_argument('--ack-quiescent', action='store_true')
    a = sub.add_parser('snapshot'); a.add_argument('--bundle', type=Path, required=True); a.add_argument('--ack-quiescent', action='store_true')
    a = sub.add_parser('snapshot-verify'); a.add_argument('--bundle', type=Path, required=True)
    a = sub.add_parser('snapshot-restore'); a.add_argument('--bundle', type=Path, required=True); a.add_argument('--destination', type=Path, required=True)
    a = sub.add_parser('prepare'); a.add_argument('--bundle', type=Path, required=True)
    a = sub.add_parser('verify'); a.add_argument('--bundle', type=Path, required=True)
    a = sub.add_parser('restore'); a.add_argument('--bundle', type=Path, required=True); a.add_argument('--destination', type=Path, required=True)
    a = sub.add_parser('evaluate'); a.add_argument('--bundle', type=Path, required=True); a.add_argument('--report', type=Path, required=True); a.add_argument('--cards-dir', type=Path, required=True)
    args = parser.parse_args()
    store, backup = args.store.resolve(), args.backup.resolve()
    try:
        if args.action == 'run':
            workspace = args.workspace.resolve()
            code = run_all(store, backup, workspace, args.ack_quiescent)
            print('Workspace:', workspace, '| evaluation exit:', code)
            print('SBI remains UNKNOWN; no live rebuild or native integration was performed.')
            return code
        bundle = args.bundle.resolve()
        if not disjoint(bundle, store) or not disjoint(bundle, backup):
            raise ValueError('bundle must be outside and separate from store and backup')
        if args.action == 'upgrade-evaluate':
            code = upgrade_and_evaluate(bundle, args.destination.resolve(), args.report.resolve(), store, backup, args.cards_dir.resolve())
            print('Upgraded proposal:', args.destination, '| report:', args.report, '| exit:', code)
            print('Derived cards retain historical records; differing raw-card claims remain review-required.')
            return code
        elif args.action == 'snapshot':
            print('Quiescent file-tree snapshot:', bundle, '| files:', snapshot_store(store, backup, bundle, args.ack_quiescent))
        elif args.action == 'snapshot-verify':
            snapshot_verify(bundle); print('File-tree snapshot bytes verified:', bundle)
        elif args.action == 'snapshot-restore':
            dest = args.destination.resolve(); snapshot_restore(bundle, dest, store, backup); print('File tree restored to new location:', dest)
        elif args.action == 'prepare':
            print('Prepared selected-input bundle:', bundle, '| files:', prepare(store, backup, bundle))
        elif args.action == 'verify':
            verify(bundle); print('Selected-input bundle verified:', bundle)
        elif args.action == 'restore':
            dest = args.destination.resolve(); restore(bundle, dest, store, backup); print('Restored selected-input bundle:', dest)
        else:
            code = evaluate(bundle, args.report.resolve(), store, backup, args.cards_dir.resolve())
            print('Evaluation report:', args.report, '| review remains required')
            return code
        print('No live rebuild, evidence authentication or routing change. Snapshot is file-content only, not an atomic application backup.')
        return 0
    except (OSError, ValueError, TypeError, KeyError, sqlite3.Error, subprocess.SubprocessError) as exc:
        print('STOP:', exc, file=sys.stderr)
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
