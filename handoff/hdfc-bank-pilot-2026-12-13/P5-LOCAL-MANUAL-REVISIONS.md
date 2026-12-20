# P5 — local manual Q2 revisions

`local_hdfc_q2_revisions.ts` adds a repeatable **offline** path for manually reviewed versions of the same HDFC Bank standalone Q2 FY27 pilot at the fixed **13 December 2026 EOD** cutoff. It loads an explicitly chosen local JSON file, selects the most recent caller-asserted version available by EOD and uses the existing provisional local scorer. Later versions are excluded; multiple latest versions on the same day, malformed/unknown dates, duplicate IDs, missing evidence, or an incomplete/unreviewed latest version refuse rather than falling back to older values. Every selected field's asserted evidence date must be no later than the selected version date; the existing scope, basis, bounds, cutoff and cross-field checks also apply. Same-day means EOD only.

This path uses **only versions supplied by the user**. It does not find or authenticate corrections, prove their availability, check PDF bytes, derive date claims from a retrospective page, establish rights or detect omitted versions. `manualReviewConfirmed` and the dates are explicit user assertions, not verified facts. SEC acceptance remains distinct from dissemination. A revision can be relevant even if not labelled as a formal corrigendum. The current known real pilot score is unchanged; test revisions are fictional, not claims that HDFC issued a correction. No automated download, server, production W10/W11 route or frozen engine modification is added. A version with incomplete data will not be scored, even if an older version was complete. This is a separate local solution, not a repair of the known annual W10/W11 historical lookahead issue.

## Local use when a manually reviewed correction actually exists

From `iips-platform`, create an intentionally **unready** template in a local-only directory:

```sh
mkdir -p ../LOCAL-ONLY-DO-NOT-PUBLISH
./node_modules/.bin/tsx ../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_revisions.ts --template > ../LOCAL-ONLY-DO-NOT-PUBLISH/hdfc-q2-revisions.json
```

The template contains the existing reported ratios but an empty `versionId`, null `availableDate` and `manualReviewConfirmed: false`, so it refuses until reviewed. For each version, the owner must enter a distinct ID, an accurately supported calendar availability date, all eight reported ratios and source/date labels, and set `manualReviewConfirmed` to true only after review. Do not invent dates; the 13 December cutoff is not automatically the publication date, and SEC acceptance does not establish dissemination. Preserve prior versions, manually append actual corrections, and retain evidence separately under manual-only handling. An as-of file that omits a revision can yield a stale result; the program cannot identify the omission.

To review the selected version and its provisional score:

```sh
./node_modules/.bin/tsx ../handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_revisions.ts ../LOCAL-ONLY-DO-NOT-PUBLISH/hdfc-q2-revisions.json
```

Optionally generate a **new**, non-overwriting offline portfolio viewer for that selected version (from `iips-platform`):

```sh
./node_modules/.bin/tsx ../handoff/hdfc-bank-pilot-2026-12-13/make_local_hdfc_portfolio_view.ts --manual-revisions ../LOCAL-ONLY-DO-NOT-PUBLISH/hdfc-q2-revisions.json ../LOCAL-ONLY-DO-NOT-PUBLISH/hdfc-revision-view.html
```

The generated HTML includes the selected version, asserted date, ratios and provisional score, but no portfolio holdings. It may contain user-entered revision metadata; keep it local, not on the public preview. Open it locally and select the existing private holding JSON. It still shows the source, historical and threshold caveats. The existing standard 69.6 viewer is not overwritten or automatically changed.

## Validation

Local revision + scoring tests **8/8 pass**: fictional later and earlier corrections, ambiguous same-day versions, wrong/bad dates, missing/unreviewed newest version, duplicate IDs, leaf dates and template fail-closed behavior. Offline view tests **5/5 pass**, including a fictional revised score and disclosed version. Strict typechecking of the revision tool, test and generator passes. These are controlled tests, not evidence of an actual issuer correction or independently verified historical completeness.
