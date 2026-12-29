"""Index branch FY26 annual-report excerpts as unadmitted BVPS evidence."""
import csv
import hashlib
import json
from pathlib import Path

BASE=Path('handoff/banking-v3-blueprint')
EXCERPTS=BASE/'PHASE-1-BANKING-FY26-ANNUAL-EXCERPTS.json'
MANIFEST=BASE/'PHASE-1-BANKING-AR-BRANCH-MANIFEST.csv'
COMMIT='df7e2bc5f76cb6b696af4f7d92cbb7a16b55d252'
MAP={'AU_SFB':'AUBANK','HDFC_Bank':'HDFCBANK','ICICI_Bank':'ICICIBANK','SBI':'SBIN'}
EXPECTED={
 'AU_SFB':{40:('BOOK VALUE PER SHARE (₹)','267'),70:('Book Value per Share (BVPS) 267 231','book value of each fully paid-up equity share')},
 'HDFC_Bank':{234:('Book value per share as at March 31','365.68','issuance of bonus equity shares','split of equity shares')},
 'ICICI_Bank':{219:('Book value per share (`) 410.11 471.18',),447:('Book value per share Share capital plus reserves and surplus divided by outstanding number of equity shares','Net worth Total of equity share capital, employees stock options outstanding and reserves and surplus')},
 'SBI':{177:('Book value per share ₹ 512.31 as on 31.03.2026',)},
}
SUMMARY={
 'AU_SFB':{'reported_value':'267','unit':'INR/share','scope':'not_established_from_excerpt','period':'FY26 2026-03-31','interpretation':'Annual report identifies value per fully paid-up equity share; exact basis and components remain open.'},
 'HDFC_Bank':{'reported_value':'365.68','unit':'INR/share','scope':'financial-highlights context; standalone basis to be confirmed','period':'FY26 2026-03-31','interpretation':'Annual highlights show 365.68; presentation separately labels standalone 366. The issuer display precisions differ; no value substituted.'},
 'ICICI_Bank':{'reported_value':'471.18','unit':'INR/share','scope':'management-discussion key ratio; exact scope to be confirmed','period':'FY26 2026-03-31','interpretation':'Annual report glossary separately defines BVPS as share capital plus reserves and surplus divided by outstanding equity shares; verify applicability and exact components for the candidate period. Net worth is separately defined and includes employee stock options.'},
 'SBI':{'reported_value':'512.31','unit':'INR/share','scope':'not_established_from_excerpt','period':'2026-03-31','interpretation':'Issuer annual report shareholder information gives 512.31; scope, numerator and denominator remain unverified. It is not automatically a Phase 1 candidate.'},
}


def build(root):
 root=Path(root).resolve()
 with (root/MANIFEST).open(encoding='utf-8-sig',newline='') as f:
  rows=[r for r in csv.DictReader(f) if r['fiscal_year']=='FY26']
 manifest={r['ticker']:r for r in rows}
 if len(rows)!=4 or set(manifest)!=set(MAP.values()):raise ValueError('annual manifest inventory mismatch')
 doc=json.loads((root/EXCERPTS).read_text(encoding='utf-8'))
 if doc['branch_commit']!=COMMIT:raise ValueError('branch commit mismatch')
 results={}
 for item in doc['documents']:
  bank=item['issuer']
  if bank not in MAP or bank in results:raise ValueError('invalid issuer')
  m=manifest[MAP[bank]]
  if (item['source_sha256']!=m['sha256'] or item['source_bytes']!=int(m['size_bytes']) or item['source_path']!='evidence/real-issuer/W11-EV-BANKING-AR-INTAKE/raw/'+m['file_name'] or item['branch_commit']!=COMMIT or item['candidate_eligible'] is not False or item['source_issuer_authentication']!='not_established'):
   raise ValueError('source metadata mismatch')
  pages={}
  for excerpt in item['excerpts']:
   page=excerpt['physical_page'];text=excerpt['text']
   if page in pages or hashlib.sha256(text.encode('utf-8')).hexdigest()!=excerpt['utf8_sha256']:raise ValueError('duplicate or altered excerpt')
   pages[page]=text
  if set(pages)!=set(EXPECTED[bank]):raise ValueError('incomplete source pages')
  for page,terms in EXPECTED[bank].items():
   if any(term not in pages[page] for term in terms):raise ValueError('reported tokens missing')
  results[bank]={'source':{k:v for k,v in item.items() if k!='excerpts'},'page_locators':sorted(pages),
                 'reported_context':SUMMARY[bank], 'decision':'WITHHELD','candidate_eligible':False,
                 'limitations':'Branch bytes matched manifest at review; automated checks now verify the saved text excerpt and recorded metadata, not live remote bytes, issuer authenticity, chronological eligibility or share/valuation basis.'}
 if set(results)!=set(MAP):raise ValueError('four banks required')
 return results
