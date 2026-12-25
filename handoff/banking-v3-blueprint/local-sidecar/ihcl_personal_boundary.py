#!/usr/bin/env python3
"""Personal IHCL provenance view; never emits adapter or compiler inputs."""
import argparse
import json
from pathlib import Path

from hosp_identity_join import run_join

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
MANIFEST = 'evidence/real-issuer/W11-DJ-IHCL-INTAKE-2026-12-04/intake-manifest.json'
IDENTITY = 'evidence/real-issuer/W11-DJ-IDENTITY-02/identity-verification.json'
CLAIMS = 'handoff/banking-v3-blueprint/local-sidecar/ihcl-filing-isin-claims.json'
CARD = 'handoff/banking-v3-blueprint/local-sidecar/ihcl_sidecar_card.json'


def build_report(root):
    root = Path(root).resolve()
    # run_join invokes the document adapter, which passes document provenance
    # to the shared wrapper. Identity comparisons remain separate claims: the
    # wrapper has no contract for consuming them as a verified listing map.
    join = run_join(root / MANIFEST, root / IDENTITY, root, 'IHCL-IAR-FY2026', root / CLAIMS)
    card = json.loads((root / CARD).read_text(encoding='utf-8-sig'))
    if not isinstance(card, dict) or not isinstance(card.get('artifacts'), list):
        raise ValueError('invalid personal card')
    return {
        'status': 'WITHHELD',
        'identity_and_document_join': join,
        'personal_card_path': CARD,
        'personal_card_artifacts_as_supplied': card['artifacts'],
        'personal_card_caveats_as_supplied': card.get('caveats'),
        'interpretation': ('The document adapter invokes the shared wrapper. Identity comparisons and personal '
                           'artifact claims are retained alongside its report, not promoted into a listing map, '
                           'BVPS, or compiler input. Dates and retrieved_later labels are claims; no source '
                           'authentication or readiness is implied.'),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repo-root', type=Path, default=ROOT)
    args = parser.parse_args()
    print(json.dumps(build_report(args.repo_root), indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()
