"""Offline synthetic source-cell/dependency graph validation; no admission or scoring.

Numbers, publication dates, rights and source-to-cell claims are caller assertions.
Matching source hashes do not prove that a cell was extracted correctly, or prove rights.
"""
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, localcontext
from hashlib import sha256
from pathlib import Path

@dataclass(frozen=True)
class Source:
    id: str
    path: str
    digest: str
    published: date | None
    disclosure_ref: str
    permission_ref: str

@dataclass(frozen=True)
class Node:
    id: str
    issuer: str
    scope: str
    period_end: date
    unit: str
    kind: str                 # CELL, SUM, DIFFERENCE, RATIO_PERCENT
    value: str                # exact decimal, no implied rounding
    source_id: str = ''
    locator: str = ''
    inputs: tuple[str, ...] = ()

@dataclass(frozen=True)
class Result:
    state: str
    issues: tuple[str, ...]
    ordered_nodes: tuple[str, ...] = ()


def validate(root: Path, sources: list[Source], nodes: list[Node], roots: list[str], issuer: str, period_end: date, as_of: date) -> Result:
    def is_date(x): return isinstance(x, date) and not isinstance(x, datetime)
    if not is_date(period_end) or not is_date(as_of): raise ValueError('date-only input required')
    issues: set[str] = set()
    if not isinstance(issuer,str) or not issuer.strip(): raise ValueError('issuer required')
    if period_end > as_of: issues.add('FUTURE_PERIOD')
    by_node: dict[str, Node] = {}; by_source: dict[str, Source] = {}
    for n in nodes:
        if not n.id or n.id in by_node: issues.add('DUPLICATE_OR_EMPTY_NODE_ID')
        else: by_node[n.id] = n
    for s in sources:
        if not s.id or s.id in by_source: issues.add('DUPLICATE_OR_EMPTY_SOURCE_ID')
        else: by_source[s.id] = s
    if not roots or len(set(roots)) != len(roots): issues.add('ROOTS_EMPTY_OR_DUPLICATE')
    state: dict[str,int] = {}; order: list[str] = []; numbers: dict[str,Decimal] = {}; cells: dict[tuple[str,str],tuple[str,str]] = {}
    def visit(node_id: str):
        if state.get(node_id)==1: issues.add('DEPENDENCY_CYCLE'); return
        if state.get(node_id)==2: return
        n=by_node.get(node_id)
        if n is None: issues.add(f'{node_id}:NODE_MISSING'); return
        state[node_id]=1
        if n.issuer != issuer: issues.add(f'{node_id}:ISSUER_MISMATCH')
        if n.scope != 'STANDALONE': issues.add(f'{node_id}:SCOPE_MISMATCH')
        if n.period_end != period_end: issues.add(f'{node_id}:PERIOD_MISMATCH')
        if not n.unit: issues.add(f'{node_id}:UNIT_MISSING')
        try:
            v=Decimal(n.value)
            if not v.is_finite(): raise InvalidOperation
            numbers[node_id]=v
        except (InvalidOperation, ValueError, TypeError): issues.add(f'{node_id}:VALUE_INVALID')
        if n.kind=='CELL':
            if n.inputs: issues.add(f'{node_id}:CELL_HAS_INPUTS')
            if not n.locator.strip(): issues.add(f'{node_id}:LOCATOR_MISSING')
            s=by_source.get(n.source_id)
            if s is None: issues.add(f'{node_id}:SOURCE_MISSING')
            else:
                key=(n.source_id,n.locator)
                definition=(n.value,n.unit)
                if key in cells and cells[key] != definition: issues.add(f'{node_id}:CELL_CONFLICT')
                else: cells[key]=definition
                if not is_date(s.published): issues.add(f'{node_id}:PUBLICATION_UNKNOWN')
                elif s.published < period_end: issues.add(f'{node_id}:PUBLICATION_BEFORE_PERIOD')
                elif s.published > as_of: issues.add(f'{node_id}:NOT_YET_PUBLIC')
                if not s.disclosure_ref.strip(): issues.add(f'{node_id}:DISCLOSURE_REF_MISSING')
                if not s.permission_ref.strip(): issues.add(f'{node_id}:PERMISSION_REF_MISSING')
                valid_hash = len(s.digest)==64 and all(c in '0123456789abcdef' for c in s.digest)
                if not valid_hash: issues.add(f'{node_id}:SHA256_INVALID')
                try:
                    base=root.resolve(strict=True); rel=Path(s.path)
                    if rel.is_absolute(): raise ValueError('absolute path')
                    path=(base/rel).resolve(strict=True)
                    if not path.is_relative_to(base) or not path.is_file(): raise ValueError('unsafe path')
                    h=sha256()
                    with path.open('rb') as f:
                        for chunk in iter(lambda:f.read(65536),b''): h.update(chunk)
                    if valid_hash and h.hexdigest()!=s.digest: issues.add(f'{node_id}:SHA256_MISMATCH')
                except (OSError,ValueError,TypeError,RuntimeError): issues.add(f'{node_id}:FILE_UNAVAILABLE_OR_UNSAFE')
        elif n.kind in ('SUM','DIFFERENCE','RATIO_PERCENT'):
            if n.source_id or n.locator: issues.add(f'{node_id}:DERIVED_HAS_CELL_BINDING')
            if len(n.inputs)!=2 or n.inputs[0]==n.inputs[1]: issues.add(f'{node_id}:INVALID_ARITY')
            for dep in n.inputs: visit(dep)
            if len(n.inputs)==2 and all(x in numbers and x in by_node for x in n.inputs) and node_id in numbers:
                a,b=(numbers[x] for x in n.inputs); a_node,b_node=(by_node[x] for x in n.inputs)
                if a_node.unit != b_node.unit: issues.add(f'{node_id}:INPUT_UNIT_MISMATCH')
                if n.kind=='RATIO_PERCENT' and n.unit!='PERCENT': issues.add(f'{node_id}:OUTPUT_UNIT_MISMATCH')
                if n.kind!='RATIO_PERCENT' and n.unit!=a_node.unit: issues.add(f'{node_id}:OUTPUT_UNIT_MISMATCH')
                if n.kind=='RATIO_PERCENT' and b==0: issues.add(f'{node_id}:ZERO_DENOMINATOR')
                else:
                    with localcontext() as ctx:
                        ctx.prec=50
                        calculated=a+b if n.kind=='SUM' else a-b if n.kind=='DIFFERENCE' else a/b*100
                    if calculated != numbers[node_id]: issues.add(f'{node_id}:ARITHMETIC_MISMATCH')
        else: issues.add(f'{node_id}:UNKNOWN_KIND')
        state[node_id]=2;order.append(node_id)
    for node_id in roots: visit(node_id)
    # Unreachable values are not validated or admitted; only requested roots and ancestors are checked.
    return Result('WITHHELD' if issues else 'SYNTHETIC_GRAPH_ONLY',tuple(sorted(issues)),tuple(order))
