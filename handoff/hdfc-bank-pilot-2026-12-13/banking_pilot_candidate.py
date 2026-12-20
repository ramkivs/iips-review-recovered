"""Synthetic end-to-end design composition. No scoring, persistence, or live routing."""
from dataclasses import dataclass
from datetime import datetime
from banking_quarter_selector_candidate import Filing, select_quarter
from banking_inputs_candidate import Input, check_inputs

@dataclass(frozen=True)
class PilotResult:
    state: str
    period_end: str | None
    issues: tuple[str, ...]


def evaluate_design(filings: list[Filing], inputs: list[Input], issuer: str, as_of: datetime) -> PilotResult:
    selection = select_quarter(filings, issuer, as_of)
    if selection.selected is None:
        return PilotResult('WITHHELD', None, (selection.reason,))
    end = selection.selected.period_end
    checked = check_inputs(inputs, issuer, end, as_of)
    # A successful structure test is deliberately not a score, readiness or admission.
    return PilotResult('WITHHELD' if checked.issues else 'SYNTHETIC_STRUCTURE_ONLY', end.isoformat(), checked.issues)
