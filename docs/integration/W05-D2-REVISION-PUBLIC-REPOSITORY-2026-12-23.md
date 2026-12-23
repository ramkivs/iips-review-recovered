# W05 D2 revision: a public repository is acceptable

**Date (UTC):** 2026-12-23
**Deciding authority:** Ramki, sole owner, sole user, Principal / Program Authority
**Tracker:** §16.644
**Supersedes:** D2 of `W05-D1-D2-DECISION-IMPLEMENTATION-REGISTER-2026-11-17.md`, as far as stated below

> **Status: APPROVED.** The Principal was told that GitHub reports this repository as public and that it holds
> 83 PDFs, and was asked whether to record that as acceptable and remove the Materials intake check. The answer:
> "yes record that public is acceptable and remove that check from the Materials intake."

## Decision

This repository may be public, including while it holds issuer filings and figures taken from them. The
2026-11-17 requirement that it stay private no longer applies, and neither does that decision's bar on publishing
source documents and derived figures here. This covers every sector.

## What does not change

- **D1:** filings come from official exchange or issuer sources, downloaded by hand, with source, date and SHA-256 recorded.
- **D3:** no scripted or automated retrieval.
- **Third-party rights:** this accepts the exposure. It does not establish that any issuer or exchange permits
  republication. The rights questions recorded in the W05 documents remain as they were.
- No filing, issuer, dataset or engine is admitted, verified or certified.

## Applied

- GitHub reported `isPrivate: false` on 2026-12-23. No repository setting was changed.
- `iips-platform/scripts/lib/w11evMaterialsIntake.ts` no longer refuses files or figures on repository visibility.
  Its custody, hash, two-reader and floor checks are unchanged.
- The matching precondition is removed from the Materials intake spec, worksheet and README.
- Records written before this date are kept as history.
