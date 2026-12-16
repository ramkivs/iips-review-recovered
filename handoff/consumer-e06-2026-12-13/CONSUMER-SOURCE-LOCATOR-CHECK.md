# Consumer source locator checks

The previous review-candidate builder verified file hashes and citation shape, but **did not parse PDF bytes or verify that cited pages/CSV lines exist**. A file with a `.pdf` extension and a matching hash could contain arbitrary bytes; a positive page number could be outside the document. This is an implementation gap, not evidence that any supplied filing is invalid.

`iips-platform/scripts/lib/consumerSourceLocatorCheck.ts` adds a separate, opt-in structural check. It rebuilds the pinned candidate and rereads source hashes, then:

- parses each PDF using `pdf-lib`, refuses malformed/encrypted PDFs, and checks each cited PDF page against the actual page count;
- checks cited CSV **physical lines** exist and are nonempty (not CSV record numbers when cells contain embedded newlines);
- rejects mismatched source types, source hash changes and unsafe archive paths.

`consumerLocatedCommitment.ts` runs these checks before calling the existing exclusive sample-commitment writer. Failed locator checks create no commitment. The earlier `writeConsumerSampleCommitment` remains a byte/hash-bound review writer and **does not** itself perform PDF parsing; callers who need structural locator checks must use the new located wrapper. The wrapper's structural check result is returned to the caller, not separately sealed inside the written artifact; re-run the check when that assertion matters.

These checks are **not an admission verifier**: parsing a PDF does not prove it is an authentic issuer filing, or that the cited page supports a claimed number, classification or date. Nor do the checks establish source scope, independently re-derive metrics, resolve estimates or give an audit pass. Hash and candidate pins still have to come from a trustworthy independent context.

The new checker was tested on generated synthetic PDFs and CSVs, including malformed PDF bytes with a matching hash, out-of-range pages/lines, source tampering, no-overwrite behavior and no file creation on failure. A targeted strict TypeScript compile passed for the new code, as did 21 relevant tests and platform typecheck. `pdf-lib` 1.17.1 was added as a platform dependency. No actual 14-record commitment or gate artifact was created: the original PDFs remain outside this workspace and the actual source-bound candidate/classification citations remain incomplete. E-06 stays NOT ENTERED; no gate or state file was changed.
