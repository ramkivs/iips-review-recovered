"""Fictional reported-cell graph + EOD input contract; no score, no source admission."""
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from banking_eod_contract_candidate import EodMetric, check_eod_contract
from banking_inputs_candidate import FIELDS
from lineage_graph_candidate import Node, Source, validate

TEST_ISSUER='FICTIONAL_TEST_BANK_ONLY'
@dataclass(frozen=True)
class Result:
    state: str
    issues: tuple[str,...]


def check_flow(root:Path, sources:list[Source], nodes:list[Node], metrics:list[EodMetric], issuer:str, period_end:date, as_of:date)->Result:
    if issuer!=TEST_ISSUER: return Result('WITHHELD',('SYNTHETIC_ISSUER_ONLY',))
    graph=validate(root,sources,nodes,list(FIELDS),issuer,period_end,as_of)
    contract=check_eod_contract(metrics,issuer,period_end,as_of)
    issues=set(graph.issues)|set(contract.issues)
    by_node={n.id:n for n in nodes};by_source={s.id:s for s in sources}
    for metric in metrics:
        if metric.field not in FIELDS: continue
        n=by_node.get(metric.field)
        if n is None: continue
        if n.kind!='CELL': issues.add(f'{metric.field}:REPORTED_CELL_REQUIRED');continue
        if n.source_id!=metric.source_id: issues.add(f'{metric.field}:SOURCE_MISMATCH')
        if n.unit!=metric.unit: issues.add(f'{metric.field}:GRAPH_UNIT_MISMATCH')
        source=by_source.get(n.source_id)
        if source and source.published!=metric.publication_date: issues.add(f'{metric.field}:PUBLICATION_DATE_MISMATCH')
        try:
            if Decimal(n.value)!=Decimal(str(metric.value)): issues.add(f'{metric.field}:GRAPH_VALUE_MISMATCH')
        except (InvalidOperation,ValueError,TypeError): issues.add(f'{metric.field}:GRAPH_VALUE_INVALID')
    return Result('WITHHELD' if issues else 'SYNTHETIC_REPORTED_CELL_LINKAGE_ONLY',tuple(sorted(issues)))
