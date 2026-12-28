# Phase 1 targeted evidence export

Run one standard-library Python script on Windows to prepare a **single ZIP** for review. It performs no network requests, uploads, scoring, qualification, store rebuild or modifications to source PDFs/database. It includes only:

1. The three mismatch PDFs from the prior NSE receipt folder, after checking each against its receipt hash and size.
2. `targeted-evidence.json`: recognized market-close observations and allowlisted identity/capture metadata for `AU_SFB`, `HDFC_Bank`, `SBI` and `ICICI_Bank` only.

No complete database, raw capture blob, unrelated subject or entire receipt folder is included. The script copies the SQLite DB and any WAL/SHM to a temporary location, checks the inputs did not change during copying and uses only the copy. Even then a file copy may not be an atomic snapshot; close applications writing to the store before running. Payload extraction uses a conservative allowlist: missing rows, fields or identities are explicitly not proof that they do not exist. Relative source references and permitted claims may still contain information you consider private; **open and review the ZIP before sharing**. Hashes and clock values are claims, not proof of filing origin, price eligibility or historic capture.

## Windows PowerShell

Download `phase1_targeted_export.py` into your Downloads folder. Python 3.10+ is required; no additional Python packages are needed. Then run:

```powershell
python "$env:USERPROFILE\Downloads\phase1_targeted_export.py" --output G:\iips-phase1-evidence-NEW.zip
```

The script defaults to `G:\iips-research` and its `phase1-nse-receipts-NEW` subfolder; override with `--store` and `--receipts` if yours differ. Choose an output ZIP that does not exist and is outside both input folders. It prints the number of recognized closes per bank and any warnings. If it fails or reports zero rows, do not interpret that as missing market data; preserve the error/warning so the schema can be reviewed. The export is local only and does not automatically publish anything.
