# Hospitality E-06 — external archive footprints

Each `<issuer>.json` in this directory is a **digest-only footprint** of source documents the operator holds
*outside* the repository. It contains no document bytes, no absolute path and no archive root — by contract, not
by convention. See `scripts/w11-ev-register-external.ts` and `W11-EF`.

## Why the documents are not here

`evidence/real-issuer/` is **not** git-ignored, so a filing placed there is committed, and no source document may
enter the repository. `W11-EE` / `W11-EF` resolved that collision in `externalArchive.ts`: the identity of a
document is its **SHA-256**, not its location. The bytes stay on the operator's disk; this directory carries the
reference.

## Registering a folder

```
IIPS_EVIDENCE_ARCHIVE_DIR=<path to .../hospitality_e06/docs> \
  npx tsx scripts/w11-ev-register-external.ts LEMON_TREE
```

The root is read from the environment at run time and is never written into the footprint. A root that resolves
inside the repository is refused (`ARCHIVE_ROOT_INSIDE_REPOSITORY`).

## Verifying later

```
IIPS_EVIDENCE_ARCHIVE_DIR=<same root> \
  npx tsx scripts/w11-ev-register-external.ts LEMON_TREE --verify
```

`--verify` compares the bytes on disk against the **recorded** digest. A replaced, truncated or moved file is
refused with `DIGEST_MISMATCH`, `SOURCE_FILE_RESIZED` or `SOURCE_FILE_ABSENT`.

## What a footprint is not

It is not an admission, an observation, or a qualification. `E-06` floors — 12 governed observations, 2 fiscal
years, 8 band families, ≥2 business models — are untouched by registration. A registration says *these bytes
existed, hashed to this, and the operator asserts the right to hold them*. Extraction and scoring are separate
work items.
