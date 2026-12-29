"""Review-only field definitions; no candidate values or qualification changes."""
FIELDS={
 'roa':('Reported discrete-quarter return on average assets; require average-asset definition and annualisation.','RETURN_DENOMINATOR_AND_ANNUALISATION'),
 'roe':('Reported discrete-quarter return on average equity; require equity definition, period and annualisation.','RETURN_DENOMINATOR_AND_ANNUALISATION'),
 'nim':('Reported net interest margin; distinguish earning-asset denominator, average convention, off-book scope and annualisation.','NIM_DENOMINATOR_AND_ANNUALISATION'),
 'casa':('Reported current plus savings deposits ratio; confirm numerator, deposit denominator, domestic scope and period.','CASA_SCOPE_AND_DENOMINATOR'),
 'gnpa':('Gross non-performing advances ratio; confirm gross-advances denominator and disclosure scope.','GNPA_BASIS'),
 'nnpa':('Net non-performing advances ratio; confirm net-advances denominator and disclosure scope.','NNPA_BASIS'),
 'cet1':('Common equity tier 1 capital ratio on risk-weighted assets; do not substitute Tier I.','CET1_SCOPE_PROFIT_TREATMENT'),
 'car':('Total regulatory capital ratio on risk-weighted assets; identify scope and profit/dividend treatment.','CAR_SCOPE_PROFIT_TREATMENT'),
 'growth':('Reported comparable year-on-year gross advances growth; distinguish loan book from broader AUM and special-inclusion variants.','ADVANCES_VS_PORTFOLIO_GROWTH'),
 'efficiency':('Reported cost-to-income ratio; confirm operating expense and income definitions and exclusions.','COST_INCOME_BASIS'),
}
BANK_NOTES={
 ('AU_SFB','nim'):'Issuer pages describe daily-average earning assets including off-book assets; comparability to other banks remains open.',
 ('AU_SFB','cet1'):'Pillar III issuer-text leads exist for four periods; do not substitute reported Tier I for CET1. Raw bytes and historical capture remain open.',
 ('AU_SFB','growth'):'Reported advances growth differs from portfolio/AUM growth. Q3 lead remains ambiguous and must not be filled by interpolation.',
 ('HDFC_Bank','nim'):'Interest-earning-asset NIM differs from total-assets NIM; Q3/Q4/Q1 chart labels have one-decimal precision.',
 ('HDFC_Bank','efficiency'):'Source identifies core cost-to-income; reconcile exclusions before cross-bank comparison.',
 ('ICICI_Bank','gnpa'):'Use advances GNPA rather than customer-assets ratio; confirm same period and scope.',
 ('ICICI_Bank','nnpa'):'Use advances NNPA rather than customer-assets ratio; confirm same period and scope.',
 ('ICICI_Bank','growth'):'Q2 reports 30.0% including overseas FCNR(B)-backed loans and 24.1% excluding; do not silently interchange.',
 ('ICICI_Bank','efficiency'):'FY26 annual glossary defines cost to income as operating expenses divided by net interest and non-interest income; period-specific applicability still requires review.',
 ('ICICI_Bank','nim'):'FY26 annual glossary defines NIM using average interest earning assets; quarter footnotes specify annualisation by months. Do not assume applicability without source-period review.',
 ('SBI','casa'):'Source leads use domestic CASA; do not silently equate domestic with whole-bank ratios.',
 ('SBI','nim'):'Separate domestic and whole-bank margins. Q3 FY26 source reports 2.99 while later Q4 comparative reports 2.98; retain discrepancy.',
 ('SBI','roe'):'Q1 FY27 reports 17.87; Q2 remains ambiguous, and Q3/Q4 are not filled from annual ratios or later comparatives.',
 ('SBI','cet1'):'Capital source distinguishes profit treatment; Q3 FY26 profit-inclusive 12.57 differs from 10.99 lead. Do not interchange bases.',
 ('SBI','car'):'Capital source distinguishes profit treatment; Q3 FY26 profit-inclusive 15.62 differs from 14.04 lead. Do not interchange bases.',
}


def describe(issuer,quarter,field):
 if issuer not in ('AU_SFB','HDFC_Bank','ICICI_Bank','SBI') or quarter not in ('Q3FY26','Q4FY26','Q1FY27','Q2FY27') or field not in FIELDS:raise ValueError('unexpected methodology scope')
 definition,requirement=FIELDS[field]
 return {'review_status':'WITHHELD','target_definition':definition,'unresolved_methodology':requirement,
         'issuer_specific_note':BANK_NOTES.get((issuer,field),'Confirm issuer-specific scope, period and source methodology; no cross-bank equivalence assumed.'),
         'source_review_references':['PHASE-1-NIM-SOURCE-REVIEW.md','PHASE-1-CAPITAL-SOURCE-REVIEW.md','PHASE-1-BANKING-FY26-ANNUAL-REVIEW.md','PHASE-1-ALL-ROWS-SOURCE-PASS.md'],
         'interpretation':'Review context only. Does not set or change a value, qualify a candidate, establish filing authenticity or override admission gates.'}
