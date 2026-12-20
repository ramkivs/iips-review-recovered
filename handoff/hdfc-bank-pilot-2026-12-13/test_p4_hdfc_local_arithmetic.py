"""Independent Decimal arithmetic check of the personal HDFC Q2 pilot.

Verifies the frozen band/weight calculation, not source truth, historical
availability, quarterly calibration, W10/W11 or investment suitability.
"""
import json
import subprocess
import unittest
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PLATFORM = ROOT / 'iips-platform'
SCRIPT = ROOT / 'handoff/hdfc-bank-pilot-2026-12-13/local_hdfc_q2_score.ts'
D = Decimal


def independent_calculation():
    """Manual transcription of frozen bands, independent of the TS engine."""
    roa, roe, nim = D('1.78'), D('13.5'), D('3.32')
    casa, gnpa, nnpa = D('31.6'), D('1.11'), D('0.37')
    cet1, car = D('17.1'), D('18.87')
    roa_band = 90 if roa > D('1.8') else 75 if roa >= D('1.5') else 65 if roa >= D('1.2') else 55 if roa >= D('0.9') else 35
    roe_band = 90 if roe >= 16 else 75 if roe >= 13 else 60 if roe >= 10 else 50 if roe >= 6 else 30
    nim_band = 85 if nim >= 4 else 70 if nim >= 3 else 55 if nim >= 2 else 40
    casa_band = 90 if casa > 45 else 75 if casa >= 35 else 60 if casa >= 25 else 40
    gnpa_band = 90 if gnpa < 1 else 75 if gnpa < 2 else 65 if gnpa < 3 else 45 if gnpa < 5 else 15
    nnpa_band = 90 if nnpa < D('.5') else 75 if nnpa < 1 else 65 if nnpa < D('1.5') else 45 if nnpa < D('2.5') else 15
    cet1_band = 85 if cet1 >= 13 else 70 if cet1 >= 11 else 55 if cet1 >= 9 else 30
    car_band = 85 if car >= 15 else 70 if car >= 13 else 55 if car >= 11 else 30
    pillars = {
        'profitability': D(roa_band)*D('.4') + D(roe_band)*D('.3') + D(nim_band)*D('.3'),
        'asset-quality': (D(gnpa_band)+D(nnpa_band))/2,
        'funding-quality': D(casa_band),
        'capital-strength': (D(cet1_band)+D(car_band))/2,
        'growth': D(50), 'operating-efficiency': D(50), 'valuation': D(50),
    }
    raw = (pillars['asset-quality']*D('.25') + pillars['profitability']*D('.20') +
           pillars['funding-quality']*D('.15') + pillars['capital-strength']*D('.15') +
           pillars['growth']*D('.10') + pillars['operating-efficiency']*D('.10') + pillars['valuation']*D('.05'))
    return pillars, raw, raw.quantize(D('.1'), rounding=ROUND_HALF_UP)


class HdfcLocalIndependentCheck(unittest.TestCase):
    def test_decimal_breakdown(self):
        pillars, raw, rounded = independent_calculation()
        self.assertEqual(pillars['profitability'], D('73.5'))
        self.assertEqual(pillars['asset-quality'], D('82.5'))
        self.assertEqual(pillars['funding-quality'], D('60'))
        self.assertEqual(pillars['capital-strength'], D('85'))
        self.assertEqual(raw, D('69.575'))
        self.assertEqual(rounded, D('69.6'))

    def test_independent_arithmetic_matches_real_local_command(self):
        result = subprocess.run([str(PLATFORM / 'node_modules/.bin/tsx'), str(SCRIPT)], cwd=PLATFORM, check=True, capture_output=True, text=True, timeout=30)
        output = json.loads(result.stdout, parse_float=D)
        self.assertEqual(output['status'], 'LOCAL_PROVISIONAL_ONLY')
        self.assertEqual(output['scope'], 'STANDALONE')
        self.assertEqual(output['periodEnd'], '2026-09-30')
        self.assertEqual(output['asOfEod'], '2026-12-13')
        inputs = {row['id']: D(str(row['value'])) for row in output['ratios']}
        self.assertEqual(inputs, {'BM-001': D('1.78'), 'BM-002': D('13.5'), 'BM-003': D('3.32'), 'BM-004': D('31.6'), 'BM-005': D('1.11'), 'BM-006': D('0.37'), 'BM-014': D('17.1'), 'BM-015': D('18.87')})
        pillars, _, score = independent_calculation()
        for name, value in pillars.items():
            self.assertEqual(D(str(output['pillars'][name])), value, name)
        self.assertEqual(output['composite'], score)
        self.assertTrue(any('UNVALIDATED_FOR_INTERIM' in note for note in output['caveats']))
        self.assertTrue(any('not dissemination' in note for note in output['caveats']))


if __name__ == '__main__':
    unittest.main()
