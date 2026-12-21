# Filing discovery and revision relevance — research and fictional experiment

**Status: P2 BLOCKED; no admission, source certification or live routing.**

## SEC research, bounded and incomplete

The SEC [company search for 6-K filings before December 14, 2026](https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001144967&type=6-K&dateb=20261214&owner=exclude&count=100) lists many later filings as well as the October 19 Q2 filing. Filing type, issuer, or most recent filing date alone cannot establish that a filing revises the target quarterly results. For example:

- [October 19 accession 0001193125-26-424682](https://www.sec.gov/Archives/edgar/data/1144967/000119312526424682/d124031dex99.htm), distinct from Q2 accession ending 424680, concerns director reappointment and management cessation, not the quarterly figures in its reviewed exhibit.
- [November 10 accession 0001193125-26-454314](https://www.sec.gov/Archives/edgar/data/1144967/000119312526454314/d111437dex99.htm) and [November 23 accession 0001193125-26-470865](https://www.sec.gov/Archives/edgar/data/1144967/000119312526470865/d136652dex99.htm) concern separate shareholder ballots in the reviewed exhibit text. They are not selected as revisions just because they are later or comparatively large.
- The [6-K/A filtered query](https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001144967&type=6-K%2FA&dateb=20261214&owner=exclude&count=100) returned no rows when viewed. **This is only a current filtered search result**, not proof that no amended/revised results exist: revisions can be disclosed in ordinary 6-Ks, other forms, other sources or post-acceptance corrections. We did not examine all subsequent exhibits, all form types, or the historical state of the index. No claim of no revisions or complete source history is made.

SEC index filing date is neither a confirmed precise public-dissemination timestamp nor proof of a past search's completeness. In production, corrected/removed submissions, alternate sources, target-period scope, revision relationships, capture chronology and identity need governance and independent verification.

## Fixture experiment

`fictional_discovery_audit.py` is an isolated in-memory consistency check on **fictional** page and relationship assertions. It rejects wrong window/scope, missing or cyclic cursor links, unreachable pages, duplicate IDs, invalid dates, and unknown classifications. It allows explicitly unrelated filings to remain outside the candidate set; it does not infer relevance or choose a winning version. Its only non-withheld state is `FICTIONAL_CONSISTENCY_ONLY`, never qualified or executable.

Seven tests include the critical counterexamples: an omitted entry and an empty search can still pass consistency checks. No local pagination or asserted completeness proves the upstream result complete; no source requests, real search results, signatures, publication facts, scoring or engine calls occur in the fixture. Trusted discovery covering relevant forms/sources and immutable history remain a separate unresolved requirement. Test results: fixture plus SEC manual-comparison, CASA, RBI and EOD tests **25/25 passed**.
