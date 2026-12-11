#!/usr/bin/env python3
"""Functional simulation of the four new STL-HELPERS binding functions.

The ALGORITHM of each helper in tools/windows/snapshot-to-live/STL-HELPERS.psm1 is ported here
line-for-line and exercised against the same fixture shapes the Pester suite
(STL-CAPTURE-BINDING.Tests.ps1, BIND-1..19) uses. This is a PORTABLE CHECK of the decision logic
(CI-friendly, no PowerShell engine required) - it does NOT execute the PowerShell code. The Pester
suite on the Windows host remains the authority; neither is host acceptance.
"""
import hashlib
import json
import os
import shutil
import tempfile

SUMMARY = os.path.join('SANITIZED-SUMMARY', 'w11-dep1-capture-summary.json')
EXACT = os.path.join('LOCAL-ONLY-DO-NOT-PUBLISH', 'exact-owner-bound-portfolio-capture.json')


def walk(root, dirs=False):
    out = []
    if not os.path.isdir(root):
        return out
    for name in sorted(os.listdir(root)):
        p = os.path.join(root, name)
        if os.path.isdir(p) and dirs:
            out.append(p)
    return out


def find_capture(capture_root, include_root=False):
    """Find-StlW09CaptureDirectory (IncludeRoot defaults to FALSE: children only)"""
    root_seen = os.path.isdir(capture_root)
    candidates, rejected = [], []
    if root_seen:
        root_self = None
        if include_root:
            rs, re_ = os.path.join(capture_root, SUMMARY), os.path.join(capture_root, EXACT)
            if os.path.isfile(rs) and os.path.isfile(re_):
                root_self = dict(dir=capture_root, name=os.path.basename(capture_root.rstrip('\\/')),
                                 summary=rs, exact=re_)
        if root_self:
            candidates.append(root_self)
        children = [] if root_self else walk(capture_root, dirs=True)
        for d in children:
            sp, ep = os.path.join(d, SUMMARY), os.path.join(d, EXACT)
            hs, he = os.path.isfile(sp), os.path.isfile(ep)
            if hs and he:
                candidates.append(dict(dir=d, name=os.path.basename(d), summary=sp, exact=ep))
                continue
            if hs or he:
                if hs and not he:
                    rejected.append('SANITIZED-SUMMARY summary present but LOCAL-ONLY exact capture missing inside ' + os.path.basename(d))
                if he and not hs:
                    rejected.append('LOCAL-ONLY exact capture present but SANITIZED-SUMMARY summary missing inside ' + os.path.basename(d))
    code, reason, selected = 'OK', '', None
    if not root_seen:
        code, reason = 'CAPTURE_ROOT_MISSING', 'the W09 capture root does not exist or is not a directory: ' + capture_root
    if root_seen and not candidates:
        code = 'NO_CAPTURE_CANDIDATE'
        reason = 'no capture directory under ' + capture_root + ' contains BOTH artifacts'
        if rejected:
            reason += ' (incomplete candidates: ' + '; '.join(rejected) + ')'
    if root_seen and len(candidates) > 1:
        code = 'AMBIGUOUS_CAPTURE'
        reason = 'ambiguous evidence: %d capture directories (exactly one is required)' % len(candidates)
    if len(candidates) == 1:
        selected = candidates[0]
    return dict(found=selected is not None, code=code, reason=reason,
                captureDir=selected['dir'] if selected else '',
                captureDirName=selected['name'] if selected else '',
                summaryPath=selected['summary'] if selected else '',
                exactCapturePath=selected['exact'] if selected else '',
                candidateCount=len(candidates), rejected=rejected)


def get_prop(obj, name):
    if not isinstance(obj, dict):
        return None
    return obj.get(name)


def test_revision(summary_path, min_revision):
    """Test-StlCaptureSummaryRevision"""
    ok, code, reason = False, 'OK', ''
    revision = count = arr = None
    capture_id, outcome, summary = '', '', None
    if not os.path.isfile(summary_path):
        code, reason = 'SUMMARY_MISSING', 'sanitized capture summary not found: ' + summary_path
    if code == 'OK':
        try:
            with open(summary_path, encoding='utf-8') as fh:
                summary = json.load(fh)
        except Exception as exc:  # noqa: BLE001
            summary = None
            code, reason = 'SUMMARY_UNREADABLE', 'not readable JSON: %s' % exc
    if code == 'OK' and summary is None:
        code, reason = 'SUMMARY_UNREADABLE', 'parsed to nothing'
    if code == 'OK':
        capture_id = str(get_prop(summary, 'captureId') or '')
        outcome = str(get_prop(summary, 'outcome') or '')
        portfolio = get_prop(summary, 'portfolio')
        revision = get_prop(portfolio, 'revision')
        count = get_prop(portfolio, 'holdingsCountReported')
        arr = get_prop(portfolio, 'holdingsArrayLength')
        if outcome != 'CONSISTENT_CAPTURE':
            code, reason = 'SUMMARY_NOT_CONSISTENT', 'outcome is not CONSISTENT_CAPTURE (read: %s)' % outcome
        if outcome == 'CONSISTENT_CAPTURE' and revision is None:
            code, reason = 'SUMMARY_REVISION_MISSING', 'no portfolio.revision'
    if code == 'OK':
        try:
            number = int(revision)
        except (TypeError, ValueError):
            number = None
        if number is None:
            code, reason = 'SUMMARY_REVISION_UNREADABLE', 'revision is not an integer'
        if number is not None and number < min_revision:
            code, reason = 'REVISION_BELOW_MINIMUM', 'capture revision %d is below %d' % (number, min_revision)
        if number is not None and number >= min_revision:
            ok, revision = True, number
    return dict(ok=ok, code=code, reason=reason, revision=revision, captureId=capture_id,
                holdingsCountReported=count, holdingsArrayLength=arr)


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def test_binding(binding_path, capture_dir, exact_path, summary_path):
    """Test-StlSameRunCaptureBinding"""
    ok, code, reason, binding = False, 'OK', '', None
    if not os.path.isfile(binding_path):
        code, reason = 'BINDING_MISSING', 'same-run binding file not found: ' + binding_path
    if code == 'OK':
        try:
            with open(binding_path, encoding='utf-8') as fh:
                binding = json.load(fh)
        except Exception as exc:  # noqa: BLE001
            binding = None
            code, reason = 'BINDING_UNREADABLE', str(exc)
    if code == 'OK' and binding is None:
        code, reason = 'BINDING_UNREADABLE', 'parsed to nothing'
    if code == 'OK':
        bdir = str(get_prop(binding, 'captureDirectory') or '')
        bex = str(get_prop(binding, 'exactCapturePath') or '')
        bsum = str(get_prop(binding, 'sanitizedSummaryPath') or '')
        bhash = str(get_prop(binding, 'exactCaptureSha256') or '')
        dirm = bdir.rstrip('\\').lower() == capture_dir.rstrip('\\').lower()
        exm = bex.rstrip('\\').lower() == exact_path.rstrip('\\').lower()
        summ = bsum.rstrip('\\').lower() == summary_path.rstrip('\\').lower()
        if not dirm:
            code, reason = 'BINDING_CAPTURE_DIR_MISMATCH', 'different capture directory'
        if dirm and not exm:
            code, reason = 'BINDING_EXACT_MISMATCH', 'different exact capture'
        if dirm and exm and not summ:
            code, reason = 'BINDING_SUMMARY_MISMATCH', 'different summary'
        if dirm and exm and summ:
            ok = True
            if bhash and os.path.isfile(exact_path):
                if bhash.lower() != sha256(exact_path).lower():
                    ok = False
                    code, reason = 'BINDING_EXACT_HASH_MISMATCH', 'digest no longer matches'
    return dict(ok=ok, code=code, reason=reason)


MARKER = 'EXACT-CAPTURE-CONTENT-MARKER-DO-NOT-LEAK'
FAILS = []
PASSES = []


def check(name, cond, detail=''):
    if cond:
        PASSES.append(name)
        print('PASS %s %s' % (name, detail))
    else:
        FAILS.append('%s :: %s' % (name, detail))
        print('FAIL %s %s' % (name, detail))


def fixture(root, dirname, revision=5, outcome='CONSISTENT_CAPTURE', write_summary=True, write_exact=True):
    d = os.path.join(root, dirname)
    os.makedirs(os.path.join(d, 'SANITIZED-SUMMARY'), exist_ok=True)
    os.makedirs(os.path.join(d, 'LOCAL-ONLY-DO-NOT-PUBLISH'), exist_ok=True)
    if write_summary:
        doc = dict(schema='s', captureId='c0ffee00-1111-2222-3333-444455556666', outcome=outcome,
                   portfolio=dict(revision=revision, holdingsCountReported=65, holdingsArrayLength=65))
        with open(os.path.join(d, SUMMARY), 'w', encoding='utf-8') as fh:
            json.dump(doc, fh)
    if write_exact:
        with open(os.path.join(d, EXACT), 'w', encoding='utf-8') as fh:
            json.dump(dict(note=MARKER), fh)
    return d


def main():
    work = tempfile.mkdtemp(prefix='stl-binding-sim-')
    try:
        # BIND-1
        root = os.path.join(work, 'b1', 'output', 'capture')
        os.makedirs(root)
        d = fixture(root, 'w11-dep1-capture-20261209T111212Z-0956c6b6')
        r = find_capture(root)
        check('BIND-1 dynamic nested capture discovered',
              r['found'] and r['code'] == 'OK' and r['candidateCount'] == 1
              and r['captureDir'] == d and r['captureDirName'] == 'w11-dep1-capture-20261209T111212Z-0956c6b6'
              and r['summaryPath'] == os.path.join(d, SUMMARY)
              and r['exactCapturePath'] == os.path.join(d, EXACT))
        # BIND-2 old flat layout
        root2 = os.path.join(work, 'b2', 'output', 'capture')
        os.makedirs(os.path.join(root2, 'SANITIZED-SUMMARY'))
        os.makedirs(os.path.join(root2, 'LOCAL-ONLY-DO-NOT-PUBLISH'))
        with open(os.path.join(root2, SUMMARY), 'w') as fh:
            json.dump(dict(outcome='CONSISTENT_CAPTURE', portfolio=dict(revision=5)), fh)
        with open(os.path.join(root2, EXACT), 'w') as fh:
            json.dump(dict(x=1), fh)
        r2 = find_capture(root2)
        check('BIND-2 old flat layout rejected', not r2['found'] and r2['code'] == 'NO_CAPTURE_CANDIDATE')
        # BIND-3 missing summary
        root3 = os.path.join(work, 'b3', 'output', 'capture')
        os.makedirs(root3)
        fixture(root3, 'w11-dep1-capture-a', write_summary=False)
        r3 = find_capture(root3)
        check('BIND-3 missing summary rejected',
              not r3['found'] and r3['code'] == 'NO_CAPTURE_CANDIDATE'
              and 'summary missing' in ' '.join(r3['rejected']))
        # BIND-4 missing exact
        root4 = os.path.join(work, 'b4', 'output', 'capture')
        os.makedirs(root4)
        fixture(root4, 'w11-dep1-capture-b', write_exact=False)
        r4 = find_capture(root4)
        check('BIND-4 missing exact capture rejected',
              not r4['found'] and 'exact capture missing' in ' '.join(r4['rejected']))
        # BIND-5 zero candidates
        root5 = os.path.join(work, 'b5', 'output', 'capture')
        os.makedirs(root5)
        r5 = find_capture(root5)
        check('BIND-5 zero candidates fail closed',
              not r5['found'] and r5['code'] == 'NO_CAPTURE_CANDIDATE' and r5['exactCapturePath'] == '')
        # BIND-6 missing root
        r6 = find_capture(os.path.join(work, 'b6', 'nope'))
        check('BIND-6 missing root reported', not r6['found'] and r6['code'] == 'CAPTURE_ROOT_MISSING')
        # BIND-7 ambiguity
        root7 = os.path.join(work, 'b7', 'output', 'capture')
        os.makedirs(root7)
        fixture(root7, 'w11-dep1-capture-20261209T111212Z-aaaa1111')
        fixture(root7, 'w11-dep1-capture-20261209T113000Z-bbbb2222')
        r7 = find_capture(root7)
        check('BIND-7 several candidates are ambiguous',
              not r7['found'] and r7['code'] == 'AMBIGUOUS_CAPTURE' and r7['candidateCount'] == 2
              and r7['captureDir'] == '')
        # BIND-8 no marker leak
        root8 = os.path.join(work, 'b8', 'output', 'capture')
        os.makedirs(root8)
        fixture(root8, 'w11-dep1-capture-c')
        r8 = find_capture(root8)
        check('BIND-8 discovery diagnostic leaks no exact-capture content',
              MARKER not in json.dumps(r8)[:10000] and MARKER not in r8['reason'])
        # BIND-9..12 revision gate
        root9 = os.path.join(work, 'r', 'output', 'capture')
        os.makedirs(root9)
        d9 = fixture(root9, 'w11-dep1-capture-r1', revision=5)
        r9 = test_revision(os.path.join(d9, SUMMARY), 5)
        check('BIND-9 revision 5 accepted', r9['ok'] and r9['revision'] == 5 and r9['holdingsCountReported'] == 65)
        d10 = fixture(root9, 'w11-dep1-capture-r2', revision=4)
        r10 = test_revision(os.path.join(d10, SUMMARY), 5)
        check('BIND-10 revision 4 rejected', not r10['ok'] and r10['code'] == 'REVISION_BELOW_MINIMUM')
        d11 = fixture(root9, 'w11-dep1-capture-r3', revision=9, outcome='INCONSISTENT_READ')
        r11 = test_revision(os.path.join(d11, SUMMARY), 5)
        check('BIND-11 non-consistent outcome rejected', not r11['ok'] and r11['code'] == 'SUMMARY_NOT_CONSISTENT')
        r12a = test_revision(os.path.join(work, 'nope', SUMMARY), 5)
        check('BIND-12a missing summary rejected', not r12a['ok'] and r12a['code'] == 'SUMMARY_MISSING')
        badp = os.path.join(work, 'bad', 'SANITIZED-SUMMARY', 'w11-dep1-capture-summary.json')
        os.makedirs(os.path.dirname(badp))
        with open(badp, 'w') as fh:
            fh.write('{not json')
        r12b = test_revision(badp, 5)
        check('BIND-12b unreadable summary rejected', not r12b['ok'] and r12b['code'] == 'SUMMARY_UNREADABLE')
        # BIND-13..17 binding record
        w6 = os.path.join(work, 'w06', 'output')
        os.makedirs(w6)
        cap = d9
        exe = os.path.join(cap, EXACT)
        summ = os.path.join(cap, SUMMARY)
        bp = os.path.join(w6, 'w06-capture-binding.json')
        with open(bp, 'w') as fh:
            json.dump(dict(captureDirectory=cap, exactCapturePath=exe, sanitizedSummaryPath=summ,
                           exactCaptureSha256=sha256(exe), orchestrationRunId='RUN-x'), fh)
        r13 = test_binding(bp, cap, exe, summ)
        check('BIND-13 valid binding record accepted', r13['ok'] and r13['code'] == 'OK', r13['reason'])
        bp14 = os.path.join(w6, 'other.json')
        with open(bp14, 'w') as fh:
            json.dump(dict(captureDirectory=os.path.join(root9, 'w11-dep1-capture-other'),
                           exactCapturePath=exe, sanitizedSummaryPath=summ), fh)
        r14 = test_binding(bp14, cap, exe, summ)
        check('BIND-14 other capture directory refused', not r14['ok'] and r14['code'] == 'BINDING_CAPTURE_DIR_MISMATCH')
        bp15 = os.path.join(w6, 'stale.json')
        with open(bp15, 'w') as fh:
            json.dump(dict(captureDirectory=cap, exactCapturePath=exe, sanitizedSummaryPath=summ,
                           exactCaptureSha256='0' * 64), fh)
        r15 = test_binding(bp15, cap, exe, summ)
        check('BIND-15 stale digest refused', not r15['ok'] and r15['code'] == 'BINDING_EXACT_HASH_MISMATCH')
        r16 = test_binding(os.path.join(w6, 'absent.json'), cap, exe, summ)
        check('BIND-16 missing binding refused', not r16['ok'] and r16['code'] == 'BINDING_MISSING')
        check('BIND-17 binding diagnostic leaks no content', MARKER not in json.dumps(r16))
        # root-itself resolution and the parent-vs-directory agreement rule
        rr = find_capture(d9, include_root=True)
        rr_default = find_capture(d9)
        check('BIND-19 the capture root itself is only accepted with IncludeRoot (children-only default)',
              rr_default['code'] == 'NO_CAPTURE_CANDIDATE')
        check('BIND-18 the capture root itself may be the capture directory',
              rr['found'] and rr['candidateCount'] == 1 and os.path.normcase(rr['captureDir']) == os.path.normcase(d9))
    finally:
        shutil.rmtree(work, ignore_errors=True)
    print()
    print('PASSED %d, FAILED %d' % (len(PASSES), len(FAILS)))
    for f in FAILS:
        print('  FAILED: ' + f)
    return 1 if FAILS else 0


if __name__ == '__main__':
    raise SystemExit(main())
