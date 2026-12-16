import unittest
from consumer_hul_share_count_recheck import evaluate
T25='Issued, subscribed and fully paid up 2,34,95,91,262 (31st March, 2024: 2,34,95,91,262)'
T26='Issued, subscribed and fully paid up 2,34,95,91,262 (31st March, 2025: 2,34,95,91,262) There is no change in the number of equity shares during the year ended 31st March, 2026 and 31st March, 2025.'
class SharesTests(unittest.TestCase):
 def test_matching_year_count(self):self.assertEqual(evaluate(T25,T26)['shares'],'2349591262')
 def test_missing_wording_refused(self):
  with self.assertRaisesRegex(ValueError,'continuity'):evaluate(T25,T26.split(' There is')[0])
 def test_changed_share_count_refused(self):
  with self.assertRaisesRegex(ValueError,'share count'):evaluate(T25,T26.replace('2,34,95,91,262','2,34,95,91,263',1))
if __name__=='__main__':unittest.main()
