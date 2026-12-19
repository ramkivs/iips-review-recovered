"""Re-extract selected PDF pages as text. Requires PyMuPDF; page numbers are one-based."""
from pathlib import Path
import hashlib
import pymupdf
root = Path(__file__).resolve().parent
sources = {
    'GCPL_Annual_Report_202122_compressed_0ef87ff8a7.pdf': ('906f24cf5e49a2a0d85eecceeb16da77eefabcdd181c2a64a1912050f9a7e681', [377, 378, 406, 407]),
    'GCPL_Annual_Report_2022_23.pdf': ('587db40db5b5a03c4e340bfcd811758f6f0d5fc3f923637ab3740c5bbd5578e8', [340, 370]),
    'GCPL_Annual_and_Integrated_Report_2023_24.pdf': ('7aaefb604b92480e0f01d021123e3421881889b072d7cbd22b9b38add4ecf674', [37, 468, 469, 501, 502, 514, 515, 521, 546]),
    'GCPL_Annual_and_Integrated_Report_2024_25_63fd0640e3.pdf': ('70b1e1c718091f8be4ad084c637938fe7d89356e847e55021217819b0a939dfa', [43, 493, 576]),
    'emami-ltd-q4-fy26-results.pdf': ('e1e0c5ba22277a57ab4b7e91e6375b826beff9a30ba4a880f8c565d71bc39885', [9, 10]),
    'ITC-Financial-Result-Q2-FY2027-cfs.pdf': ('49a01cd447bba1a5c3c19b966e18510c9433cdd5af5c3938557f161acff994aa', [1, 2]),
}
for name, (expected, pages) in sources.items():
    path = root / 'pdfs' / name
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
        raise ValueError(f'PDF hash mismatch: {name}')
    with pymupdf.open(path) as doc:
        for number in pages:
            result = doc[number - 1].get_text(sort=True)
            (root / 'extracts' / f'{path.stem}-p{number}.txt').write_text(result, encoding='utf-8')
            print(f'{name}: PDF page {number}/{len(doc)} extracted')
