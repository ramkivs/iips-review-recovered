"""Synthetic test-only data. No fixture data is real financial evidence."""
import copy
import csv
import io
import json
import pathlib
import subprocess
import sys
import tempfile
import unittest

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import adapters
import compiler


class AdapterTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root = pathlib.Path(self.tmp.name)
        self.request = {'issuer': 'FICTIONAL', 'quarter': 'QX', 'period_end': '2026-03-31',
                        'scope': 'STANDALONE', 'as_of': '2026-04-30', 'market_date': '2026-04-30',
                        'feed_id': 'test-feed', 'security_id': 'TEST-ISIN', 'listing_id': 'test-listing', 'bvps_join_key': 'test-bvps'}
        self.feedrow = {'TradDt': '2026-04-30', 'ISIN': 'TEST-ISIN', 'TckrSymb': 'TEST',
                        'FinInstrmId': '123', 'ClsPric': '10.50', 'Src': 'BSE', 'Sgmt': 'CM'}
        self.calrow = {'exchange': 'BSE', 'date': '2026-04-30', 'status': 'OPEN',
                       'covered_from': '2026-04-01', 'covered_through': '2026-04-30'}
        self.cover = {'record_type': 'COVERAGE', 'security_id': 'TEST-ISIN', 'covered_from': '2026-03-31',
                      'covered_through': '2026-04-30', 'coverage_status': 'VERIFIED',
                      'checked_types': 'SPLIT|BONUS|RIGHTS|DIVIDEND', 'check_reference': 'fictional-check',
                      'event_type': '', 'event_date': ''}
        self.jsonfile('feed.json', [self.feedrow]); self.jsonfile('calendar.json', [self.calrow]); self.jsonfile('actions.json', [self.cover])
        self.jsonfile('master.json', [{'issuer': 'FICTIONAL', 'security_id': 'TEST-ISIN', 'listing_id': 'test-listing',
                                      'share_class': 'ORDINARY', 'exchange': 'BSE', 'ticker': 'TEST', 'instrument_id': '123'}])
        self.jsonfile('bvps.json', [{'join_key': 'test-bvps', 'issuer': 'FICTIONAL', 'security_id': 'TEST-ISIN', 'share_class': 'ORDINARY',
                                    'period_end': '2026-03-31', 'scope': 'STANDALONE', 'value': '5', 'currency': 'INR',
                                    'basis': 'COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE', 'source_ref': 'fiction', 'locator': 'p1',
                                    'sha256': 'a' * 64, 'publication_date': '2026-04-29', 'observation_date': '2026-04-30'}])
        def meta(path): return {'path': path, 'version': 'test-only', 'provider': 'fictional', 'locator': 'fictional-source', 'capture_date': '2026-04-30'}
        self.config = {'request': self.request, 'listing': {'ticker': 'TEST', 'instrument_id': '123'},
                       'feed': {**meta('feed.json'), 'feed_id': 'test-feed', 'publication_date': '2026-04-30',
                                'currency': 'INR', 'exchange': 'BSE', 'segment': 'CM', 'basis': 'RAW_UNADJUSTED', 'record_kind': 'SOURCED_MARKET_CLOSE'},
                       'calendar': meta('calendar.json'), 'corporate_actions': meta('actions.json'),
                       'security_master': meta('master.json'), 'bvps': meta('bvps.json')}

    def jsonfile(self, name, obj):
        (self.root / name).write_text(json.dumps(obj), encoding='utf-8')

    def run_adapter(self, cfg=None):
        out = self.root / ('out' + str(len(list(self.root.glob('out*')))))
        out.mkdir()
        result, report = adapters.adapter(cfg or self.config, self.root.resolve(), out.resolve())
        manifest, obs, exceptions = compiler.compile_data(result, out)
        return out, result, report, manifest, obs, {x['code'] for x in exceptions}

    def test_json_clean_pass_through_compiler_and_determinism(self):
        a, result, report, _, obs, exc = self.run_adapter()
        b, result2, report2, _, _, _ = self.run_adapter()
        self.assertEqual(report['status'], 'ADAPTED_NOT_AUTHENTICATED')
        self.assertEqual(report['exceptions'], []); self.assertEqual(exc, set())
        self.assertEqual(obs[0]['status'], 'CONDITIONAL_RESEARCH_READY')
        self.assertEqual(obs[0]['reported_close'], '10.50')
        self.assertEqual(report['observations'][0]['source_row_locator'], 'JSON array index 0')
        self.assertEqual(result, result2); self.assertEqual(report, report2)
        for f in a.iterdir(): self.assertEqual(f.read_bytes(), (b / f.name).read_bytes())

    def test_cli_writes_bundle_compiler_consumes_without_overwrite(self):
        self.jsonfile('bundle.json', self.config)
        out = self.root / 'cli-out'
        command = [sys.executable, str(HERE / 'adapters.py'), '--input', str(self.root / 'bundle.json'), '--output-dir', str(out)]
        run = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stdout + run.stderr)
        compiled = subprocess.run([sys.executable, str(HERE / 'compiler.py'), '--input', str(out / 'compiler-input.json'),
                                   '--output-dir', str(self.root / 'compiled')], capture_output=True, text=True)
        self.assertEqual(compiled.returncode, 0, compiled.stdout + compiled.stderr)
        self.assertEqual(json.loads(compiled.stdout)['ready'], 1)
        self.assertEqual(subprocess.run(command, capture_output=True).returncode, 2)

    def test_csv_clean_and_source_locator(self):
        for filename, columns, row, key in [('feed.csv', adapters.FEED_COLUMNS, self.feedrow, 'feed'),
                                             ('calendar.csv', adapters.CAL_COLUMNS, self.calrow, 'calendar'),
                                             ('actions.csv', adapters.ACTION_COLUMNS, self.cover, 'corporate_actions')]:
            with (self.root / filename).open('w', newline='', encoding='utf-8') as f:
                w = csv.DictWriter(f, fieldnames=columns); w.writeheader(); w.writerow(row)
            self.config[key]['path'] = filename
        _, _, report, _, obs, exc = self.run_adapter()
        self.assertEqual(exc, set()); self.assertEqual(report['observations'][0]['source_row_locator'], 'CSV data record 1')
        self.assertEqual(obs[0]['reported_close'], '10.50')

    def test_missing_date(self):
        self.request['market_date'] = None
        _, _, report, _, obs, exc = self.run_adapter()
        self.assertIn('MARKET_DATE_MISSING_OR_INVALID', report['exceptions'])
        self.assertIn('MARKET_DATE_MISSING_OR_INVALID', exc); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_non_inr_or_adjusted_rejected(self):
        self.config['feed']['currency'] = 'USD'; self.config['feed']['basis'] = 'ADJUSTED'
        _, result, report, _, obs, _ = self.run_adapter()
        self.assertIn('CURRENCY_MISSING_OR_NOT_INR', report['exceptions'])
        self.assertIn('PRICE_BASIS_UNKNOWN_OR_NOT_RAW', report['exceptions'])
        self.assertEqual(result['feeds'], []); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_duplicate_close_rejected(self):
        self.jsonfile('feed.json', [self.feedrow, self.feedrow])
        _, result, report, _, obs, exc = self.run_adapter()
        self.assertIn('EOD_CLOSE_MISSING_OR_NOT_UNIQUE', report['exceptions'])
        self.assertEqual(result['feeds'], []); self.assertIn('EOD_CLOSE_MISSING_OR_NOT_UNIQUE', exc)
        self.assertIsNone(obs[0]['reported_close'])

    def test_missing_columns_or_invalid_date_rejected(self):
        row = copy.deepcopy(self.feedrow); del row['ClsPric']; self.jsonfile('feed.json', [row])
        _, result, report, _, _, _ = self.run_adapter()
        self.assertIn('MARKET_FEED_UNAVAILABLE', report['exceptions']); self.assertEqual(result['feeds'], [])
        self.config['feed']['path'] = '../escape.json'
        _, _, report, _, _, _ = self.run_adapter(); self.assertIn('MARKET_FEED_UNAVAILABLE', report['exceptions'])
        self.config['feed']['path'] = 'feed.json'; self.jsonfile('feed.json', [self.feedrow])
        self.config['feed']['publication_date'] = '2026-02-30'
        _, _, report, _, obs, _ = self.run_adapter()
        self.assertIn('PUBLICATION_DATE_MISSING_OR_INVALID', report['exceptions']); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_calendar_missing_or_outside_coverage(self):
        self.calrow['covered_through'] = '2026-04-29'; self.jsonfile('calendar.json', [self.calrow])
        _, result, report, _, obs, exc = self.run_adapter()
        self.assertNotIn('calendar', result)
        self.assertTrue({'CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED', 'CALENDAR_UNAVAILABLE'} <= set(report['exceptions']))
        self.assertIn('CALENDAR_UNAVAILABLE', exc); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_action_coverage_missing_or_unverified(self):
        self.cover['checked_types'] = 'SPLIT|BONUS|RIGHTS'; self.jsonfile('actions.json', [self.cover])
        _, result, report, _, obs, exc = self.run_adapter()
        self.assertNotIn('corporate_actions', result)
        self.assertTrue({'CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED', 'CORPORATE_ACTIONS_UNAVAILABLE'} <= set(report['exceptions']))
        self.assertIn('CORPORATE_ACTIONS_UNAVAILABLE', exc); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_all_action_types_inside_window_fail_closed(self):
        for kind in sorted(adapters.ACTION_TYPES):
            with self.subTest(kind=kind):
                event = {**self.cover, 'record_type': 'EVENT', 'event_type': kind, 'event_date': '2026-04-15'}
                self.jsonfile('actions.json', [self.cover, event])
                _, result, report, _, obs, _ = self.run_adapter()
                self.assertIn('CORPORATE_ACTION_BASIS_CONFLICT', report['exceptions'])
                self.assertNotIn('corporate_actions', result); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_outside_action_window_is_not_a_conflict(self):
        event = {**self.cover, 'record_type': 'EVENT', 'event_type': 'BONUS', 'event_date': '2026-05-01'}
        self.jsonfile('actions.json', [self.cover, event])
        _, _, report, _, _, exc = self.run_adapter()
        self.assertEqual(report['exceptions'], []); self.assertEqual(exc, set())

    def test_invalid_event_and_hidden_event_on_coverage_fail(self):
        for event in ({**self.cover, 'record_type': 'EVENT', 'event_date': '', 'event_type': 'DIVIDEND'},
                      {**self.cover, 'event_type': 'BONUS', 'event_date': '2026-04-15'}):
            with self.subTest(event=event):
                self.jsonfile('actions.json', [self.cover, event])
                _, result, report, _, obs, _ = self.run_adapter()
                self.assertIn('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED', report['exceptions'])
                self.assertNotIn('corporate_actions', result); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_missing_action_file_and_market_date_mismatch(self):
        self.config['corporate_actions']['path'] = 'absent.json'
        self.request['market_date'] = '2026-04-29'
        _, result, report, _, obs, _ = self.run_adapter()
        self.assertIn('CORPORATE_ACTIONS_UNAVAILABLE', report['exceptions'])
        self.assertIn('MARKET_DATE_AS_OF_MISMATCH', report['exceptions'])
        self.assertNotIn('corporate_actions', result); self.assertEqual(obs[0]['status'], 'WITHHELD')

    def test_late_capture_and_duplicate_calendar_fail(self):
        self.config['feed']['capture_date'] = '2026-05-01'
        self.jsonfile('calendar.json', [self.calrow, self.calrow])
        _, _, report, _, obs, _ = self.run_adapter()
        self.assertIn('CAPTURE_AFTER_AS_OF', report['exceptions'])
        self.assertIn('CALENDAR_COVERAGE_OR_OPEN_SESSION_UNVERIFIED', report['exceptions'])
        self.assertEqual(obs[0]['status'], 'WITHHELD')


if __name__ == '__main__':
    unittest.main()
