"""Offline fictional selection + bundle evidence + reported-cell lineage.

Not W11, not an admission gate: dates, identities, rights, completeness, cell
locations and values remain unverified caller assertions. No production route.
"""
from dataclasses import dataclass
from datetime import date
from pathlib import Path
from banking_eod_evidence_candidate import Manifest, evaluate
from banking_eod_graph_flow_candidate import TEST_ISSUER, check_flow
from banking_eod_selection_candidate import Filing
from lineage_graph_candidate import Node, Source

@dataclass(frozen=True)
class Result:
    state: str
    issues: tuple[str, ...]
    version_id: str | None = None
    period_end: date | None = None


def check_quarter(root: Path, filings: list[Filing], manifests: list[Manifest], nodes_by_version: dict[str, list[Node]], issuer: str, as_of: date, pinned_end: date | None = None) -> Result:
    if issuer != TEST_ISSUER:
        return Result('WITHHELD', ('SYNTHETIC_ISSUER_ONLY',))
    evidence = evaluate(root, filings, manifests, issuer, as_of, pinned_end)
    if evidence.state != 'SYNTHETIC_EOD_LINKAGE_ONLY':
        return Result('WITHHELD', evidence.issues)
    # evaluate() has rejected reused version IDs for this issuer/scope.
    matches = [f for f in filings if f.issuer == issuer and f.scope == 'STANDALONE' and f.version_id == evidence.version_id]
    if len(matches) != 1:
        return Result('WITHHELD', ('VERSION_ID_AMBIGUOUS',))
    filing = matches[0]
    nodes = nodes_by_version.get(filing.version_id)
    if nodes is None:
        return Result('WITHHELD', ('VERSION_GRAPH_MISSING',))
    # Build source metadata directly from the checked manifests, avoiding an
    # independent source table that could point at different bytes or dates.
    sources = [Source(m.source_id, m.relative_path, m.sha256_hex, m.published_date, m.disclosure_ref, m.permission_ref) for m in manifests]
    graph = check_flow(root, sources, nodes, list(filing.items), issuer, filing.period_end, as_of)
    if graph.issues:
        return Result('WITHHELD', graph.issues)
    return Result('SYNTHETIC_JOIN_ONLY', ('NOT_QUALIFIED_OR_SCORED',), filing.version_id, filing.period_end)
