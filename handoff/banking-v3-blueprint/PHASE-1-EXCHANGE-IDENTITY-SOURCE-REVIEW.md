# Exchange-hosted equity identity leads and mirror cross-check

## Issuer / equity code evidence

The following exchange-hosted documents were read via web-rendered text. They are stronger identity leads than an uncorroborated symbol in a third-party dataset, but the underlying PDF/HTML bytes and capture timestamps were not independently saved here. They **do not** establish uninterrupted listing, a listing start date, a corporate-action history, or identity at every study date.

| Issuer | Exchange-hosted document statement | Source and locator |
|---|---|---|
| AU Small Finance Bank Limited | AUBANK, EQ, INE949L01017, equity face value ₹10; ESOP further issue | [NSE/CML/69556](https://nsearchives.nseindia.com/content/circulars/CML69556.pdf), annexure item 1, circular dated 7 Aug 2025, effective 8 Aug 2025 |
| HDFC Bank Limited | HDFCBANK, EQ, INE040A01034, equity face value ₹1; ESOP further issue | [NSE/CML/73892](https://nsearchives.nseindia.com/content/circulars/CML73892.pdf), annexure item 5, circular dated 24 Apr 2026, effective 27 Apr 2026 |
| ICICI Bank Limited | ICICIBANK, EQ, INE090A01021, equity face value ₹2; ESOP further issue | [NSE/CML/74748](https://nsearchives.nseindia.com/content/circulars/CML74748.pdf), annexure item 5, circular dated 17 Jun 2026, effective 18 Jun 2026 |
| State Bank of India | SBIN, INE062A01020, class Equity, BSE scrip 500112 | [NSE-hosted SBI integrated filing](https://nsearchives.nseindia.com/corporate/ixbrl/INTEGRATED_FILING_BANKING_89234_03052025181046_iXBRL_WEB.html), general information, FY2024–25 filing |

The first three circulars describe **further issues**, not the original listing date; their footnotes say newly allotted dematerialized shares are credited under a temporary ISIN. Do not interpret the main ISIN line as proof of the activation date of any particular new shares. SBI's filing does not state NSE EQ series in that header. The four issuer/symbol/ISIN claims agree with the four corresponding symbol/ISIN pairs in each of the reference rows in `PHASE-1-THIRD-PARTY-MARKET-LEADS.json`; that agreement is a join lead, not admission or independent proof of every reference date's identity.

## Second market source

A [second public repository](https://github.com/chartiny/nse-cm-bhavcopy/blob/c15fc4c7b0f25904da650f0ea6df9091bc9c154e/2025/nse-cm-bhavcopy-2025-12-31.csv) describes its files as NSE CM UDiFF bhavcopy reports. Its 31 December 2025 CSV was independently obtained through GitHub, SHA-256 `028d1159254836df18b005a52ba45d60afd05914e922ec82eb2c518d36492bcf`, Git blob `7896b4dd0e3204aa78697f6b654fcb27ec047b7f`. Its four selected EQ rows match the earlier third-party combined CSV on all 14 compared fields, including ISIN, close and volume. The deterministic result is `PHASE-1-MARKET-CROSSCHECK.json`; the extractor fails on missing, duplicated or hash-mismatched inputs. The source may have the same upstream as the first mirror, so this is **corroboration between copies, not independent exchange authentication**.

No corresponding file at the same repository paths was found for the three 2026 reference dates; that is a limited repository check, not evidence of missing market data. The original exchange bhavcopy, study as-of and effective-date/identity/action coverage still need verification. The 16 formal closes remain MISSING, all 192 rows ineligible, and there is no portfolio-price substitution, scoring or routing change.
