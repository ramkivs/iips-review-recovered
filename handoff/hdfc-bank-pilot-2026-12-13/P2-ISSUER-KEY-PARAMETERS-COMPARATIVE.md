# Issuer key-parameters manual review and comparative check

## Uploaded Q2 PDF: independent page rendering

The user supplied the issuer Q2 key-parameters PDF (240,009 bytes; SHA-256 `4cc3b714c4de34f2129b450f67979ed70d3981bd426cb8a2f8610c3ecabe84f1`) and its screenshot. Using PyMuPDF installed in a non-snapshot cache, rendered **page 2 of the uploaded PDF** at 1.5× and visually inspected it. It shows the same relevant September 2026 column and cells as the supplied screenshot: NIM on assets **3.2%**, NIM on interest-earning assets **3.3%**, CASA **31.6%**, and GNPA/gross advances **1.11%**. The table heading also shows the 30 June 2026 comparative column. The footer says prior periods have been regrouped/reclassified where necessary; this is a generic statement, not evidence of a specific metric restatement.

The independently rendered PNG has SHA-256 `befd9b3b592944c85a5fb52cf98afc33bc6972a70bf41846f86820308cfa3da1` and 186,417 bytes; it is **not byte-identical** to the user's screenshot (SHA-256 `38958e9d9d91215de8ff40a933ff3d7bca7a5ce73aa45bc7576a6b1be86f3f56`, 242,553 bytes). Both rendered images are 894×1264; decoded pixel bytes also differ. The relevant cells and column were visually compared, not an assertion of pixel-level equality. A matching user-reported PDF digest identifies the uploaded bytes, not independent origin, historical publication, permission or absence of corrections. The BSE results PDF was not supplied, so the previously supplied PAT image cannot be independently linked to BSE PDF bytes by this check.

Manual visual findings are retained in [Q2 gate triage](P2-Q2FY27-GATE-TRIAGE.md); no automatic PDF storage/display, dataset entry or scoring was enabled.

## Narrow prior-quarter comparison

Compared the 30 June 2026 column in the uploaded Q2 page visually with the web-extracted [issuer Q1 key-parameters page](https://www.hdfc.bank.in/malayalam/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-1/key-parameters-financial-results-for-the-quarter-ended-june-30-2026.pdf):

| Comparable June 2026 figure | Q1 document extract | Q2 uploaded page image |
|---|---:|---:|
| NIM / total assets | 3.3% | 3.3% |
| NIM / interest-earning assets | 3.4% | 3.4% |
| CASA / deposits | 32.3% | 32.3% |
| GNPA / gross advances | 1.17% | 1.17% |

For these four displayed, rounded figures, **no difference was observed**. This is not proof of no restatements overall, or proof of identical underlying unrounded values. The Q1 PDF was read as a web extraction, not locally byte-pinned or visually verified, and neither original-vintage availability nor a full correction history was established. Q2's 3.2%/3.3% are consistent with the separate release's 3.16%/3.32% under ordinary one-decimal rounding; it does not establish the bank's precise annualisation or average-denominator methodology.

Additional narrow comparison: the [Q1 standalone financial-results web extract](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-1/financial-results-for-the-quarter-ended-june-30-2026.pdf) shows June 2026 ROA (average, not annualized) 0.46%, NNPA 0.41%, CAR 19.57%, and PAT ₹19,059.72 crore. These match the June comparative column as visually read from the supplied Q2 filing image. Its June PBT ₹25,108.30 crore less tax ₹6,048.58 crore equals ₹19,059.72 crore. An earlier Q2 web extraction gave PAT ₹19,069.72 crore; that OCR reading is inconsistent with the displayed arithmetic and the visual comparative, and should not be used. Q1 PDF bytes and Q1 original image have not been checked, so this is a limited source-extract comparison, not authenticated restatement clearance.

A separate web-extract comparison of the [Q1 presentation](https://www.hdfc.bank.in/content/dam/hdfcbankpws/in/en/pdf/about-us/financial-results/2026-2027/quarter-1/q1fy27-earnings-presentation.pdf) and Q2 presentation's historical chart finds Q1 ROE 13.8% and CET1 17.4% in both. This is a lead at displayed precision, not visual byte-pinned confirmation or proof of quarterly return methodology.

## Independent manual arithmetic of the user-provided image

On a magnified view of the supplied Q2 standalone image, the Q2 / Q1 / half-year PBT values read ₹25,909.80 / ₹25,108.30 / ₹51,018.10 crore; tax reads ₹6,399.84 / ₹6,048.58 / ₹12,448.42 crore; and PAT reads ₹19,509.96 / ₹19,059.72 / ₹38,569.68 crore. Each PBT minus tax equals PAT and the two quarters add to the half year. The half-year figure ₹38,569.68 crore also rounds to ₹385.7 billion, consistent with the issuer press release. Web OCR had instead reported ₹38,669.68 crore: that value is not consistent with these visually read cells and arithmetic. Four exact-decimal checks in `test_p2_manual_image_arithmetic.py` pass; the test checks the transcription, not source authenticity or admission. Independently authenticated BSE PDF bytes remain unavailable.

## Method and replay

Commands (manual local review only; do not automate exchange document collection):

```
PYTHONPATH=.cache/pymupdf python - <<'PY'
import pymupdf, hashlib
pdf = '/tmp/arena-coding-uploads/ir_q2fy27_03_key-parameters-financial-results-for-the-quarter-ended-sep-30-2026.pdf'
d = pymupdf.open(pdf)
png = d[1].get_pixmap(matrix=pymupdf.Matrix(1.5,1.5), alpha=False).tobytes('png')
print(len(d), len(png), hashlib.sha256(png).hexdigest())
for block in d[1].get_text('blocks'):
    if any(x in block[4] for x in ('Net Interest Margin - assets', 'Net Interest Margin - interest', 'CASA ratio', 'Total GNPA as a ratio of gross')):
        print(block[:4], repr(block[4]))
PY
```

Renderer version can change pixel/PNG output. The temporary rendered file and third-party package are excluded cache; attachments were not copied into the repository. Outstanding gates are actual source-history and use rights, ROA/ROE/NIM method verification and a governed quarterly integration—not another request for the two screenshots already provided.
