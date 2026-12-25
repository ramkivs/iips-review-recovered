#!/usr/bin/env python3
"""Read-only HOSP-DOC-INTAKE-V1 to ephemeral shared-wrapper envelope."""
import argparse
import hashlib
import json
import re
import tempfile
from pathlib import Path

from compiler import date, text
from shared_wrapper import normalize

VERSION = 'hosp-doc-intake-adapter/0.1.0'
HEX = re.compile(r'^[0-9a-f]{64}$')
FY = re.compile(r'^FY([0-9]{4})$')


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def json_write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2, sort_keys=True) + '\n', encoding='utf-8')


def local_archive(repo_root, bundle_root, archive_path):
    """Accept only repo-relative PDF paths inside this manifest's bundle."""
    if not text(archive_path) or Path(archive_path).is_absolute():
        raise ValueError('archive path must be repository-relative')
    path = (repo_root / archive_path).resolve()
    path.relative_to(repo_root)
    path.relative_to(bundle_root)
    if path.suffix.lower() != '.pdf':
        raise ValueError('PDF path required')
    return path


def copy_and_hash(source, destination):
    """Copy local bytes while hashing; do not modify the source."""
    h = hashlib.sha256(); size = 0; header = b''
    with source.open('rb') as src, destination.open('xb') as dst:
        for block in iter(lambda: src.read(1024 * 1024), b''):
            if size == 0: header = block[:5]
            h.update(block); size += len(block); dst.write(block)
    return h.hexdigest(), size, header


def audit_manifest(manifest_path, repo_root, selected_id):
    """Return a provenance diagnostic; all generated sidecar inputs are ephemeral."""
    repo_root = Path(repo_root).resolve(); manifest_path = Path(manifest_path).resolve()
    manifest_path.relative_to(repo_root)
    if not repo_root.is_dir() or not manifest_path.is_file():
        raise ValueError('repository root or manifest unavailable')
    raw = manifest_path.read_bytes()
    doc = json.loads(raw.decode('utf-8-sig'))
    if not isinstance(doc, dict) or doc.get('schema') != 'HOSP-DOC-INTAKE-V1':
        raise ValueError('expected HOSP-DOC-INTAKE-V1 manifest')
    if not isinstance(doc.get('documents'), list):
        raise ValueError('documents must be an array')
    errors = set(); seen = set(); entries = []; docs = {}; digest_files = {}
    issuer_block = doc.get('issuer') if isinstance(doc.get('issuer'), dict) else {}
    issuer = issuer_block.get('cin') if text(issuer_block.get('cin')) else None
    if issuer is None: errors.add('ISSUER_CLAIM_MISSING')
    if not doc['documents']: errors.add('SOURCE_DOCUMENTS_MISSING')
    selected = None

    with tempfile.TemporaryDirectory(prefix='hosp-doc-adapter-') as temporary:
        root = Path(temporary); (root / 'documents').mkdir()
        for index, item in enumerate(doc['documents']):
            if not isinstance(item, dict):
                errors.add('SOURCE_DOCUMENT_REFERENCE_INVALID'); continue
            docid = item.get('intakeId')
            if not text(docid):
                errors.add('SOURCE_DOCUMENT_REFERENCE_INVALID'); continue
            if docid in seen:
                errors.add('SOURCE_DOCUMENT_ID_DUPLICATE'); continue
            seen.add(docid)
            archive = item.get('archivePath'); expected = item.get('declaredSha256'); size = item.get('declaredBytes')
            alias = f'document-{index:04d}.pdf'
            local_rel = 'documents/' + alias
            claim = {'intake_id': docid, 'kind': item.get('kind'), 'fiscal_year': item.get('fiscalYear'),
                     'period_start': item.get('periodStart'), 'period_end': item.get('periodEnd'),
                     'archive_path': archive, 'declared_sha256': expected, 'declared_bytes': size,
                     'published_at': item.get('publishedAt'), 'retrieved_at': item.get('retrievedAt'),
                     'publisher': item.get('publisher'), 'provenance_claim': item.get('provenance'),
                     'locator_claim': item.get('locator'), 'source_entry': item,
                     'computed_sha256': None, 'computed_bytes': None,
                     'bytes_match': False, 'ephemeral_alias': local_rel}
            entries.append(claim)
            if docid == selected_id: selected = item
            docs[docid] = {'file': alias, 'sha256': expected, 'bytes': size}
            if isinstance(expected, str) and HEX.fullmatch(expected) and type(size) is int and size > 0:
                digest_files[local_rel] = {'sha256': expected, 'bytes': size}
            else:
                errors.add('SOURCE_HASH_OR_SIZE_INVALID'); continue
            if not text(item.get('kind')) or not text(item.get('publisher')):
                errors.add('DOCUMENT_PROVENANCE_INCOMPLETE')
            start, end = item.get('periodStart'), item.get('periodEnd')
            published, retrieved = item.get('publishedAt'), item.get('retrievedAt')
            if not all(date(v) for v in (start, end, published, retrieved)):
                errors.add('DOCUMENT_DATE_OR_PERIOD_INVALID')
            else:
                if start > end: errors.add('DOCUMENT_PERIOD_INVALID')
                if published > retrieved: errors.add('DOCUMENT_CHRONOLOGY_INVALID')
                if published < end: errors.add('DOCUMENT_PUBLICATION_BEFORE_PERIOD_END')
            fiscal = item.get('fiscalYear')
            if item.get('kind') == 'ANNUAL_REPORT' and (not isinstance(fiscal, str) or not FY.fullmatch(fiscal) or not date(end) or fiscal[2:] != end[:4]):
                errors.add('DOCUMENT_FISCAL_YEAR_MISMATCH')
            try:
                source = local_archive(repo_root, manifest_path.parent, archive)
                if not source.is_file(): raise FileNotFoundError(archive)
                computed, nbytes, header = copy_and_hash(source, root / local_rel)
                claim['computed_sha256'] = computed; claim['computed_bytes'] = nbytes
                claim['bytes_match'] = computed == expected and nbytes == size and header == b'%PDF-'
                if not claim['bytes_match']: errors.add('SOURCE_BYTES_HASH_OR_FORMAT_MISMATCH')
            except FileNotFoundError:
                errors.add('SOURCE_BYTES_MISSING_FOR_REHASH')
            except (OSError, ValueError):
                errors.add('SOURCE_DOCUMENT_REFERENCE_INVALID')

        if not text(selected_id) or selected is None:
            errors.add('DOCUMENT_SELECTION_MISSING_OR_AMBIGUOUS')
        else:
            fiscal = selected.get('fiscalYear'); match = FY.fullmatch(fiscal) if isinstance(fiscal, str) else None
            # Only deterministic labels are translated; financial scope and as-of are not guessed.
            selected_period = {'periods_path': None, 'period_type': 'ANNUAL' if selected.get('kind') == 'ANNUAL_REPORT' else None,
                               'fiscal_year': match.group(1) if match else None, 'period_end': selected.get('periodEnd'),
                               'scope': None, 'as_of': None, 'market_date': None}
        if selected is None:
            selected_period = {'periods_path': None, 'period_type': None, 'fiscal_year': None,
                               'period_end': None, 'scope': None, 'as_of': None, 'market_date': None}

        # Derived manifests are temporary schema translations, not source attestations. Hash the generated bytes.
        json_write(root / 'source-bytes.json', {'documents': docs})
        b = (root / 'source-bytes.json').read_bytes()
        digest_files['source-bytes.json'] = {'sha256': sha(b), 'bytes': len(b)}
        json_write(root / 'digests.json', {'files': digest_files})
        envelope = {'issuer': issuer, 'period': selected_period,
                    'source_manifest': {'digests_path': 'digests.json', 'source_bytes_path': 'source-bytes.json',
                                        'pdf_directory': 'documents', 'document_ids': list(docs)},
                    'identity': {}, 'market_data': {}}
        shared = normalize(envelope, root)
        errors.update(shared['exceptions'])
        # Propagate adapter failures even if sidecar did not recognize a document-specific problem.
        return {'adapter_version': VERSION, 'status': 'WITHHELD',
                'manifest_path': str(manifest_path.relative_to(repo_root)), 'manifest_sha256': sha(raw),
                'manifest_id': doc.get('manifestId'), 'issuer_claim': issuer_block,
                'selected_document_id': selected_id, 'documents': entries,
                'envelope': envelope, 'envelope_storage': 'EPHEMERAL_REMOVED_AFTER_RUN',
                'shared_wrapper_report': shared, 'exceptions': sorted(errors),
                'interpretation': 'Byte matching and schema translation only; issuer, scope, rights, completeness and source authenticity remain unverified.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', required=True, help='HOSP-DOC-INTAKE-V1 manifest')
    parser.add_argument('--repo-root', required=True, help='root for repository-relative archivePath values')
    parser.add_argument('--document-id', required=True, help='explicit intakeId for period metadata')
    args = parser.parse_args()
    try:
        report = audit_manifest(args.manifest, args.repo_root, args.document_id)
        print(json.dumps(report, indent=2, sort_keys=True, ensure_ascii=False))
        return 0
    except (OSError, UnicodeError, ValueError, TypeError, json.JSONDecodeError) as exc:
        print(json.dumps({'status': 'INPUT_ERROR', 'error': str(exc)}))
        return 2


if __name__ == '__main__':
    raise SystemExit(main())
