#!/usr/bin/env python3
"""Static evaluation of STL-CAPTURE-BINDING.Tests.ps1 assertions against the real contract files.

No PowerShell engine is available here, so this walks the It blocks, extracts every
  <Target> | Should -Match <pattern>            (and -Not -Match)
  $x.IndexOf(<literal>)
assertion, converts the PowerShell single-quoted literal to the raw pattern, and evaluates it with
Python's re. This catches exactly the class of defect that produced the 12 host failures (a needle
that cannot match because PowerShell interpolated it, or because it points at the wrong file).

CI-friendly contract check only: it does NOT execute PowerShell and is not host acceptance.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEST = os.path.join(ROOT, 'tools', 'windows', 'snapshot-to-live', 'STL-CAPTURE-BINDING.Tests.ps1')
TARGETS = {
    'RunnerText': os.path.join(ROOT, 'w06-w13-host-rerun.ps1'),
    'W06Text': os.path.join(ROOT, 'tools', 'windows', 'snapshot-to-live', '04-w06-quote-freshness-measure.ps1'),
    'W13Text': os.path.join(ROOT, 'tools', 'windows', 'snapshot-to-live', '08-w13-valuation-verify.ps1'),
}


def read_text(path):
    with open(path, encoding='utf-8') as fh:
        lines = fh.read().split('\n')
    return ''.join(line + '\r\n' for line in lines if line is not None)


def ps_single_quoted(literal):
    """PowerShell single-quoted string: '' is an escaped quote, everything else is literal."""
    body = literal[1:-1]
    return body.replace("''", "'")


def find_ps_string(text, start):
    """Return (content, end_index) of the PowerShell string literal starting at text[start]."""
    quote = text[start]
    i = start + 1
    while i < len(text):
        if quote == "'":
            if text[i] == "'":
                if i + 1 < len(text) and text[i + 1] == "'":
                    i += 2
                    continue
                return text[start:i + 1], i
        else:
            if text[i] == '"':
                return text[start:i + 1], i
        i += 1
    raise ValueError('unterminated string at %d' % start)




def composite_literal(expr):
    """Evaluate a concatenation of PowerShell single-quoted literals and [char]39 factors.

    Returns the resulting text, or None when the expression is not such a concatenation.
    Accepts   'a'   'a' + [char]39   'a' + $p + 'b'   (the $p form is handled by the caller)
    """
    out = []
    i = 0
    while i < len(expr):
        ch = expr[i]
        if ch in ' \t':
            i += 1
            continue
        if ch == '+':
            i += 1
            continue
        if ch == "'":
            literal, after = find_ps_string(expr, i)
            out.append(ps_single_quoted(literal))
            i = after + 1
            continue
        m = re.match(r'\[char\]39', expr[i:])
        if m:
            out.append("'")
            i += m.end()
            continue
        return None
    return ''.join(out)


def parse_pattern(src, pos, offset, target, fails):
    """Evaluate the pattern forms this suite actually uses, or record why one cannot be evaluated.

    Supported forms (all patterns are LITERALS - a variable inside one is a defect):
      'literal'                             PowerShell single-quoted pattern
      "literal"                             double-quoted, only without any $ (no interpolation)
      ([regex]::Escape(<expr>))             expr = literal concatenation, escaped for regex use
      ('prefix' + $p + 'suffix')            loop-variable concatenation (expanded below)
    The is_dollar() predicate knows about single-quoted regions and [char]39, so a literal '$' is not
    mistaken for an interpolation, and a real $variable is never silently accepted.
    """
    inner = None
    escaped = False
    if src.startswith('([regex]::Escape(', pos):
        escaped = True
        inner, _ = balanced_region(src, pos + len('([regex]::Escape('))
    elif src[pos] == '(':
        inner, _ = balanced_region(src, pos + 1)
    if inner is not None:
        if is_dollar(inner):
            m = re.fullmatch(r"\s*'([^']*)'\s*\+\s*\$(\w+)\s*\+\s*'(?:([^']*))'\s*", inner)
            if m:
                values = loop_values(src, '$' + m.group(2), offset)
                if not values:
                    fails.append('%s: cannot resolve loop variable $%s at offset %d' % (target, m.group(2), offset))
                    return None
                for value in values:
                    pattern = m.group(1) + re.escape(value) + m.group(3)
                    if re.search(pattern, docs_for(target)) is None:
                        fails.append('%s: loop expansion %r -> NO MATCH %r' % (target, value, pattern))
                return ''
            fails.append('%s: pattern at offset %d interpolates a variable (%r)' % (target, offset, inner.strip()[:70]))
            return None
        text = composite_literal(inner)
        if text is None:
            fails.append('%s: unsupported expression at offset %d (%r)' % (target, offset, inner.strip()[:70]))
            return None
        return re.escape(text) if escaped else text

    if src[pos] == "'":
        literal, _ = find_ps_string(src, pos)
        return ps_single_quoted(literal)
    if src[pos] == '"':
        literal, _ = find_ps_string(src, pos)
        if '$' in literal:
            fails.append('%s: double-quoted pattern at offset %d INTERPOLATES a variable' % (target, offset))
            return None
        return literal[1:-1]
    fails.append('%s: assertion at offset %d uses an unsupported pattern form' % (target, offset))
    return None


def balanced_region(src, start):
    """Return the text from start up to the matching ')' and the index just past it."""
    depth = 1
    i = start
    while i < len(src):
        ch = src[i]
        if ch == "'":
            _, i = find_ps_string(src, i)
            i += 1
            continue
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
            if depth == 0:
                return src[start:i], i
        i += 1
    return None, len(src)


def is_dollar(expr):
    """True when a variable is referenced OUTSIDE single-quoted regions and [char]39 factors."""
    i = 0
    while i < len(expr):
        ch = expr[i]
        if ch == "'":
            _, i = find_ps_string(expr, i)
            i += 1
            continue
        if expr.startswith('[char]39', i):
            i += len('[char]39')
            continue
        if ch == '$':
            return True
        i += 1
    return False


def loop_values(src, var, before):
    """Values of the nearest `foreach ($x in @('a', 'b')) {` BEFORE the assertion offset."""
    needle = 'foreach (%s in @(' % var
    idx = src.rfind(needle, 0, before)
    if idx < 0:
        return []
    end = src.find(')', idx)
    body = src[idx + len(needle):end]
    return re.findall(r"'([^']*)'", body)


def docs_for(target):
    return _DOCS[target]


_DOCS = {}

def main():
    test_src = read_text(TEST)
    docs = {name: read_text(path) for name, path in TARGETS.items()}
    _DOCS.update(docs)
    for name, path in TARGETS.items():
        print('%-10s %s (%d chars)' % (name, os.path.relpath(path, ROOT), len(docs[name])))

    fails = []
    checked = 0

    # --- Should -Match / -Not -Match assertions whose subject is one of the contract texts -------
    subject_re = re.compile(r'\$(script:)?(RunnerText|W06Text|W13Text)\s*\|\s*Should\s+(-Not\s+)?-Match\s+')
    for m in subject_re.finditer(test_src):
        target = m.group(2)
        negate = m.group(3) is not None
        pos = m.end()
        pattern = parse_pattern(test_src, pos, m.start(), target, fails)
        if pattern is None:
            continue
        try:
            hit = re.search(pattern, docs[target]) is not None
        except re.error as exc:
            fails.append('%s: invalid regex %r (%s)' % (target, pattern, exc))
            continue
        checked += 1
        if pattern == '':
            continue  # evaluated inside parse_pattern (loop expansion)
        ok = (not hit) if negate else hit
        if not ok:
            fails.append('%s: %s %r' % (target, 'unexpected match' if negate else 'NO MATCH', pattern))

    # --- IndexOf(<literal>) needles on the contract texts ---------------------------------------
    idx_re = re.compile(r'\$(script:)?(RunnerText|W06Text|W13Text)\.IndexOf\(\s*')
    for m in idx_re.finditer(test_src):
        target = m.group(2)
        pos = m.end()
        # Only LITERAL needles are contract checks. An expression such as ($hn + ' -') is position
        # arithmetic used to compare offsets inside the test itself, not a claim about a contract
        # file, so it is skipped rather than reported.
        if test_src[pos] not in "'\"":
            continue
        literal, _ = find_ps_string(test_src, pos)
        needle = ps_single_quoted(literal) if literal[0] == "'" else literal[1:-1]
        checked += 1
        if needle not in docs[target]:
            fails.append('%s: IndexOf needle %r not found' % (target, needle))

    # --- BIND-18 path contract: the runner path must walk three levels up ----------------------
    checked += 1
    path_line = [l for l in test_src.split('\n') if '$script:Runner = [System.IO.Path]::GetFullPath(' in l]
    if not path_line:
        fails.append('Runner: no single canonical path expression found')
    else:
        hops = path_line[0].count("'..'")
        if hops != 3:
            fails.append('Runner: path walk uses %d ".." hops, expected 3 (repo root)' % hops)

    print('\nassertions statically evaluated: %d' % checked)
    if fails:
        print('FAILURES (%d):' % len(fails))
        for f in fails:
            print('  - ' + f)
        return 1
    print('all statically evaluable assertions match the real contract files')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
