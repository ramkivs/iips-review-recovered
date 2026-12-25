import copy,importlib.util,json,pathlib,tempfile,unittest
HERE=pathlib.Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('sidecar',HERE/'compiler.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class SidecarTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup);self.root=pathlib.Path(self.tmp.name)
  self.req={'issuer':'FICTIONAL_BANK','quarter':'QX','period_end':'2026-03-31','scope':'STANDALONE','as_of':'2026-04-30','market_date':'2026-04-30','feed_id':'feed','security_id':'TEST-ISIN','listing_id':'listing','bvps_join_key':'bvps-1'}
  def put(name,contents): (self.root/name).write_text(contents,encoding='utf-8')
  put('feed.csv','TradDt,ISIN,TckrSymb,FinInstrmId,ClsPric,Src,Sgmt\n2026-04-30,TEST-ISIN,TEST,123,100.50,BSE,CM\n')
  datasets={'security_master':[{'issuer':'FICTIONAL_BANK','security_id':'TEST-ISIN','listing_id':'listing','share_class':'ORDINARY','exchange':'BSE','ticker':'TEST','instrument_id':'123'}], 'calendar':[{'exchange':'BSE','date':'2026-04-30','status':'OPEN'}], 'corporate_actions':[{'security_id':'TEST-ISIN','covered_from':'2026-03-31','covered_through':'2026-04-30','status':'VERIFIED_NO_ACTION','check_reference':'test-check'}], 'bvps':[{'join_key':'bvps-1','issuer':'FICTIONAL_BANK','security_id':'TEST-ISIN','share_class':'ORDINARY','period_end':'2026-03-31','scope':'STANDALONE','value':'50.00','currency':'INR','basis':'COMMON_BOOK_EQUITY_PER_ORDINARY_SHARE','source_ref':'fixture','locator':'page 1','sha256':'a'*64,'publication_date':'2026-04-20','observation_date':'2026-04-21'}]}
  meta=lambda n:{'path':n+'.json','version':'test-v1','provider':'test-provider','locator':'test-locator','capture_date':'2026-04-30'}
  for name,val in datasets.items():put(name+'.json',json.dumps(val))
  self.conf={'requests':[self.req],'feeds':[{'feed_id':'feed','path':'feed.csv','provider':'test-provider','locator':'test-source','capture_date':'2026-04-30','document_date':'2026-04-30','publication_date':'2026-04-30','basis':'RAW_UNADJUSTED','currency':'INR','exchange':'BSE','segment':'CM','record_kind':'SOURCED_MARKET_CLOSE'}],**{k:meta(k) for k in datasets}}
 def compile(self):return m.compile_data(self.conf,self.root)
 def test_well_formed_synthetic_record_only_conditional(self):
  manifest,obs,exc=self.compile();self.assertEqual(exc,[]);self.assertEqual(obs[0]['reported_close'],'100.50');self.assertEqual(obs[0]['status'],'CONDITIONAL_RESEARCH_READY');self.assertEqual(len(manifest['market_feeds'][0]['sha256']),64)
 def test_missing_batch_fail_closed(self):
  self.conf={'requests':[{'issuer':'BANK','quarter':'Q1'}],'feeds':[]};_,obs,exc=self.compile();codes={e['code'] for e in exc};self.assertEqual(obs[0]['status'],'WITHHELD');self.assertIsNone(obs[0]['reported_close']);self.assertTrue({'EOD_CLOSE_MISSING_OR_NOT_UNIQUE','CALENDAR_UNAVAILABLE','CORPORATE_ACTIONS_UNAVAILABLE','SECURITY_MASTER_UNAVAILABLE','BVPS_DATASET_UNAVAILABLE','PRICE_BASIS_UNKNOWN_OR_NOT_RAW'}<=codes)
 def test_unknown_basis_and_missing_calendar_block(self):
  self.conf['feeds'][0]['basis']='UNKNOWN';self.conf['calendar']=None;_,obs,exc=self.compile();self.assertEqual(obs[0]['status'],'WITHHELD');self.assertTrue({'PRICE_BASIS_UNKNOWN_OR_NOT_RAW','CALENDAR_UNAVAILABLE'}<={x['code'] for x in exc})
 def test_mismatch_or_ambiguous_join_block(self):
  self.req['security_id']='WRONG';_,obs,exc=self.compile();self.assertTrue({'SECURITY_MASTER_JOIN_UNRESOLVED','EOD_CLOSE_MISSING_OR_NOT_UNIQUE','BVPS_JOIN_OR_PROVENANCE_UNRESOLVED'}<={x['code'] for x in exc})
 def test_late_publication_and_action_exception(self):
  self.conf['feeds'][0]['publication_date']='2026-05-01';_,obs,exc=self.compile();self.assertIn('PUBLICATION_DATE_MARKET_DATE_MISMATCH',{x['code'] for x in exc});(self.root/'corporate_actions.json').write_text('[]');_,obs,exc=self.compile();self.assertIn('CORPORATE_ACTION_COVERAGE_OR_CHECK_UNRESOLVED',{x['code'] for x in exc})
 def test_duplicate_close_is_not_selected(self):
  p=self.root/'feed.csv';p.write_text(p.read_text()+p.read_text().splitlines()[1]+'\n');_,obs,exc=self.compile();self.assertIsNone(obs[0]['reported_close']);self.assertIn('EOD_CLOSE_MISSING_OR_NOT_UNIQUE',{x['code'] for x in exc})
 def test_multiple_feeds_same_issuer_different_quarters(self):
  req=copy.deepcopy(self.req);req['quarter']='QY';req['feed_id']='feed2';self.conf['requests'].append(req);feed=copy.deepcopy(self.conf['feeds'][0]);feed['feed_id']='feed2';self.conf['feeds'].append(feed);manifest,obs,exc=self.compile();self.assertEqual(len(manifest['market_feeds']),2);self.assertEqual(len(obs),2);self.assertEqual(exc,[])
 def test_reject_path_escape(self):
  self.conf['feeds'][0]['path']='../feed.csv';manifest,obs,exc=self.compile();self.assertEqual(manifest['market_feeds'][0]['status'],'INVALID_PATH');self.assertEqual(obs[0]['status'],'WITHHELD')
if __name__=='__main__':unittest.main()
