"""Offline fictional search-coverage audit, not a source, ingestion or scoring system.

The snapshot and all metadata are caller assertions. Passing these consistency checks
never establishes that a source is complete, authentic, public, or permitted for use.
"""
from dataclasses import dataclass
from datetime import date, datetime

@dataclass(frozen=True)
class Entry:
    accession: str
    filed: date
    classification: str  # RELATIONSHIP ASSERTION, not inferred from filing type/title

@dataclass(frozen=True)
class Page:
    cursor: str
    next_cursor: str | None
    entries: tuple[Entry, ...]

@dataclass(frozen=True)
class Snapshot:
    issuer: str
    form_family: str
    start: date
    end: date
    initial_cursor: str
    pages: tuple[Page, ...]

@dataclass(frozen=True)
class Audit:
    state: str
    reasons: tuple[str, ...]
    related: tuple[str, ...] = ()


def valid_day(d):
    return isinstance(d, date) and not isinstance(d, datetime)


def audit_discovery(snapshot: Snapshot, expected_start: date, as_of: date) -> Audit:
    def no(reason): return Audit('WITHHELD', (reason,))
    if not valid_day(as_of) or not valid_day(expected_start) or expected_start > as_of:
        return no('INVALID_REQUEST_WINDOW')
    if snapshot.issuer != 'FICTIONAL_TEST_BANK_ONLY' or snapshot.form_family != 'FICTIONAL_ALL_FORMS':
        return no('SEARCH_SCOPE_MISMATCH')
    if not valid_day(snapshot.start) or not valid_day(snapshot.end) or snapshot.start != expected_start or snapshot.end != as_of:
        return no('SEARCH_WINDOW_MISMATCH')
    if not isinstance(snapshot.initial_cursor, str) or not snapshot.initial_cursor:
        return no('INVALID_CURSOR')
    pages = {}
    for p in snapshot.pages:
        if not isinstance(p.cursor, str) or not p.cursor or p.cursor in pages:
            return no('DUPLICATE_OR_INVALID_CURSOR')
        if p.next_cursor is not None and (not isinstance(p.next_cursor, str) or not p.next_cursor):
            return no('INVALID_CURSOR')
        pages[p.cursor] = p
    visited, ids, related = set(), set(), []
    cursor = snapshot.initial_cursor
    while cursor is not None:
        if cursor in visited: return no('CURSOR_CYCLE')
        if cursor not in pages: return no('PAGE_MISSING')
        visited.add(cursor)
        page = pages[cursor]
        for entry in page.entries:
            if not isinstance(entry.accession, str) or not entry.accession.strip() or entry.accession in ids:
                return no('DUPLICATE_OR_INVALID_ACCESSION')
            ids.add(entry.accession)
            if not valid_day(entry.filed) or not expected_start <= entry.filed <= as_of:
                return no('ENTRY_OUTSIDE_WINDOW')
            if entry.classification not in ('RELATED', 'UNRELATED'):
                return no('RELATIONSHIP_UNKNOWN')
            if entry.classification == 'RELATED': related.append(entry.accession)
        cursor = page.next_cursor
    if visited != set(pages): return no('UNREACHABLE_PAGE')
    return Audit('FICTIONAL_CONSISTENCY_ONLY', ('NO_COMPLETENESS_OR_AUTHENTICITY_PROOF',), tuple(related))
