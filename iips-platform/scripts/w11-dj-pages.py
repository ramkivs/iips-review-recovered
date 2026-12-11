#!/usr/bin/env python3
"""W11-DJ — extract per-page text from the IHCL filing with pypdf.

The repository has no PDF toolchain in `iips-platform/`, and the earlier `L038-DELTA` work used a pypdf sidecar
the same way. This script is the only non-TypeScript step in W11-DJ and it is deterministic: same bytes in, same
pages out. It writes `docs/integration/artifacts/w11-dj-2026-12-04/pages.json`, an array indexed from page 1.

    python3 -m pip install --target /tmp/pylib pypdf
    PYTHONPATH=/tmp/pylib python3 iips-platform/scripts/w11-dj-pages.py

Nothing here reads the network.
"""
import json
import os
import sys

from pypdf import PdfReader

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PDF = os.path.join(REPO, "evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/documents/IHCL-Annual-Report.pdf")
OUT = os.path.join(REPO, "docs/integration/artifacts/w11-dj-2026-12-04/pages.json")


def main() -> int:
    reader = PdfReader(PDF)
    pages = []
    for index, page in enumerate(reader.pages):
        try:
            pages.append(page.extract_text() or "")
        except Exception as error:  # noqa: BLE001 - record, never silently drop
            pages.append(f"[[EXTRACT_ERROR page {index + 1}: {type(error).__name__}: {error}]]")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as handle:
        json.dump(pages, handle)
    empty = [i + 1 for i, text in enumerate(pages) if len(text.strip()) < 20]
    print(f"pages={len(pages)} chars={sum(len(t) for t in pages)} near_empty={len(empty)} {empty[:10]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
