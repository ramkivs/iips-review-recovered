import copy,importlib.util,json,pathlib,tempfile,unittest
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('v02',HERE/'compiler_v02.py');v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
spec2=importlib.util.spec_from_file_location('test_legacy_fixture',HERE/'test_compiler.py');old=importlib.util.module_from_spec(spec2);spec2.loader.exec_module(old)

class CompilerV02Tests(unittest.TestCase):
 def setUp(self):
  self.base=old.SidecarTests('test_well_formed_synthetic_record_only_conditional');self.base.setUp();self.addCleanup(self.base.tmp.cleanup);self.root=self.base.root;self.c=self.base.conf;self.r=self.c['requests'][0]
  self.r.update(as_of_timestamp='2026-04-30T23:00:00+05:30',session_close_date='2026-04-30',session_policy='EXPLICIT_OPEN_SESSION',financial_publication_timestamp='2026-04-20T09:00:00+05:30',financial_capture={'capture_timestamp':'2026-04-21T09:00:00+05:30','capture_precision':'TIMESTAMP','capture_provenance':'OPERATOR_ATTESTED','retrieved_later':False},evidence_mode='STRICT_POINT_IN_TIME',purpose='VALUATION')
  self.c['feeds'][0]['publication_timestamp']='2026-04-30T15:30:00+05:30'
  for d in self.c['feeds']+[self.c[k] for k in ('security_master','calendar','corporate_actions','bvps')]:d.update(capture_timestamp='2026-04-30T16:00:00+05:30',capture_precision='TIMESTAMP',capture_provenance='OPERATOR_ATTESTED',retrieved_later=False)
 def compile(self):return v.compile_data(self.c,self.root)
 def codes(self):return {x['code'] for x in self.compile()[2]}
 def q4_late(self):
  self.r.update(as_of_timestamp='2026-03-31T23:00:00+05:30',session_close_date='2026-03-30',session_policy='OPERATOR_ATTESTED_PRIOR_OPEN_SESSION',financial_publication_timestamp='2026-03-31T12:00:00+05:30',evidence_mode='RETROSPECTIVE_RESEARCH',purpose='SESSION_REFERENCE')
  self.r['financial_capture'].update(capture_timestamp='2026-04-05T12:00:00+05:30',retrieved_later=True)
  self.c['feeds'][0].update(publication_date='2026-03-30',document_date='2026-03-30',publication_timestamp='2026-03-30T15:30:00+05:30')
  for d in self.c['feeds']+[self.c[k] for k in ('security_master','calendar','corporate_actions','bvps')]:d.update(capture_timestamp='2026-04-05T12:00:00+05:30',capture_date='2026-04-05',retrieved_later=True)
  (self.root/'feed.csv').write_text('TradDt,ISIN,TckrSymb,FinInstrmId,ClsPric,Src,Sgmt\n2026-03-30,TEST-ISIN,TEST,123,100.50,BSE,CM\n')
  (self.root/'calendar.json').write_text(json.dumps([{'exchange':'BSE','date':'2026-03-30','status':'OPEN'}]))
  (self.root/'corporate_actions.json').write_text(json.dumps([{'security_id':'TEST-ISIN','covered_from':'2026-03-30','covered_through':'2026-03-31','status':'VERIFIED_NO_ACTION','check_reference':'fixture'}]))
  b=json.loads((self.root/'bvps.json').read_text());b[0]['publication_date']='2026-03-31';b[0]['observation_date']='2026-04-05';(self.root/'bvps.json').write_text(json.dumps(b))
 def test_duplicate_request_rejected(self):
  self.c['requests'].append(copy.deepcopy(self.r))
  with self.assertRaises(ValueError):self.compile()
 def test_malformed_dataset_is_withheld(self):
  (self.root/'bvps.json').write_text('[null]');self.assertIn('BVPS_DATASET_UNAVAILABLE',self.codes())
 def test_cli_adapter_and_compiler_integration(self):
  import subprocess,sys
  with tempfile.TemporaryDirectory() as tmp:
   base=pathlib.Path(tmp);inp=self.root/'input.json';inp.write_text(json.dumps(self.c));copied=base/'copy';out=base/'out'
   a=subprocess.run([sys.executable,str(HERE/'adapters_v02.py'),'--input',str(inp),'--output-dir',str(copied)],capture_output=True,text=True)
   self.assertEqual(a.returncode,0,a.stderr)
   b=subprocess.run([sys.executable,str(HERE/'compiler_v02.py'),'--input',str(copied/'bundle.json'),'--output-dir',str(out)],capture_output=True,text=True)
   self.assertEqual(b.returncode,0,b.stderr);obs=json.loads((out/'observations.json').read_text());self.assertEqual(obs[0]['status'],'CONDITIONAL_RESEARCH_ONLY');self.assertFalse(obs[0]['phase1_admission_ready'])
   again=subprocess.run([sys.executable,str(HERE/'compiler_v02.py'),'--input',str(copied/'bundle.json'),'--output-dir',str(out)],capture_output=True,text=True);self.assertNotEqual(again.returncode,0)
 def test_legacy_equivalent_fixture_and_no_certification(self):
  _,obs,exc=self.compile();self.assertEqual(exc,[]);self.assertEqual(obs[0]['status'],'CONDITIONAL_RESEARCH_ONLY');self.assertFalse(obs[0]['phase1_admission_ready']);self.assertFalse(obs[0]['live_qualified']);self.assertFalse(obs[0]['valuation_eligible'])
 def test_previous_session_and_late_capture_are_preserved(self):
  self.q4_late();_,obs,exc=self.compile();self.assertEqual(exc,[]);self.assertEqual(obs[0]['status'],'RETROSPECTIVE_RESEARCH_ONLY');self.assertTrue(obs[0]['retrieved_later']);self.assertEqual(obs[0]['session_close_date'],'2026-03-30');self.assertEqual(obs[0]['feed_capture_timestamp'],'2026-04-05T12:00:00+05:30')
 def test_prepublication_price_is_not_valuation(self):
  self.q4_late();self.r['purpose']='VALUATION';self.assertIn('PRICE_PRECEDES_FINANCIAL_PUBLICATION',self.codes())
 def test_same_day_publication_order_is_not_inferred(self):
  self.r['financial_publication_timestamp']='2026-04-30T12:00:00+05:30';self.r['financial_capture']['capture_timestamp']='2026-04-30T13:00:00+05:30';self.assertIn('SAME_DAY_PUBLICATION_SESSION_ORDER_UNRESOLVED',self.codes())
 def test_publication_after_asof_fails(self):
  self.r['financial_publication_timestamp']='2026-05-01T12:00:00+05:30';self.assertIn('FINANCIAL_PUBLICATION_AFTER_AS_OF',self.codes())
 def test_strict_late_capture_and_bad_offset_fail(self):
  self.c['feeds'][0].update(capture_timestamp='2026-05-01T01:00:00+05:30',capture_date='2026-05-01',retrieved_later=True);self.assertIn('FEED_CAPTURE_AFTER_AS_OF',self.codes())
  self.r['as_of_timestamp']='2026-04-30T23:00:00';self.assertIn('AS_OF_TIMESTAMP_INVALID_OR_MISSING',self.codes())
 def test_strict_requires_market_publication_time(self):
  self.c['feeds'][0].pop('publication_timestamp');self.assertIn('MARKET_PUBLICATION_TIMESTAMP_REQUIRED',self.codes())
 def test_market_capture_before_publication_rejected(self):
  self.c['feeds'][0]['capture_timestamp']='2026-04-30T14:00:00+05:30';self.assertIn('MARKET_CAPTURE_BEFORE_PUBLICATION',self.codes())
 def test_same_day_late_timestamp_is_not_lost(self):
  self.c['feeds'][0].update(capture_timestamp='2026-04-30T23:30:00+05:30',retrieved_later=True);self.assertIn('FEED_CAPTURE_AFTER_AS_OF',self.codes())
 def test_false_later_tag_and_missing_timestamp_fail(self):
  self.q4_late();self.c['feeds'][0]['retrieved_later']=False;self.assertIn('FEED_CAPTURE_INVALID_OR_UNTAGGED',self.codes())
  self.r['financial_capture']['capture_timestamp']=None;self.assertIn('FINANCIAL_CAPTURE_INVALID_OR_UNTAGGED',self.codes())
 def test_action_coverage_must_span_prior_session(self):
  self.q4_late();(self.root/'corporate_actions.json').write_text(json.dumps([{'security_id':'TEST-ISIN','covered_from':'2026-03-31','covered_through':'2026-03-31','status':'VERIFIED_NO_ACTION','check_reference':'fixture'}]));self.assertIn('CORPORATE_ACTION_COVERAGE_BETWEEN_SESSION_AND_PERIOD_UNVERIFIED',self.codes())
 def test_bvps_publication_must_match_financial_claim(self):
  b=json.loads((self.root/'bvps.json').read_text());b[0]['publication_date']='2026-04-19';(self.root/'bvps.json').write_text(json.dumps(b));self.assertIn('BVPS_FINANCIAL_PUBLICATION_DATE_MISMATCH',self.codes())
 def test_bvps_late_revalidation_does_not_accept_wrong_scope(self):
  self.q4_late();b=json.loads((self.root/'bvps.json').read_text());b[0]['scope']='CONSOLIDATED';(self.root/'bvps.json').write_text(json.dumps(b));self.assertIn('BVPS_JOIN_OR_PROVENANCE_UNRESOLVED',self.codes())
 def test_feed_and_dataset_late_tags_remain_distinct(self):
  self.r['evidence_mode']='RETROSPECTIVE_RESEARCH'
  for k in ('security_master','calendar','corporate_actions','bvps'):
   self.c[k].update(capture_timestamp='2026-05-01T09:00:00+05:30',retrieved_later=True)
   self.c[k].pop('capture_date')
  _,obs,exc=self.compile();self.assertEqual(exc,[]);self.assertFalse(obs[0]['retrieved_later']);self.assertTrue(obs[0]['dataset_capture_provenance']['bvps']['retrieved_later'])
 def test_asof_market_date_uses_india_time_not_utc_date(self):
  self.r['as_of_timestamp']='2026-04-30T20:00:00+00:00'
  _,obs,exc=self.compile();self.assertEqual(exc,[]);self.assertEqual(obs[0]['as_of'],'2026-05-01');self.assertEqual(obs[0]['as_of_timestamp'],'2026-04-30T20:00:00+00:00')
 def test_date_only_capture_not_strict_point_in_time(self):
  self.r['financial_capture'].update(capture_timestamp=None,capture_precision='DATE',capture_date='2026-04-21')
  self.assertIn('DATE_ONLY_CAPTURE_NOT_POINT_IN_TIME',self.codes())
 def test_no_source_mutation_and_late_data_tagging(self):
  self.q4_late();before=copy.deepcopy(self.c);v.compile_data(self.c,self.root);self.assertEqual(before,self.c)
if __name__=='__main__':unittest.main()
