import unittest
from decimal import Decimal
from consumer_source_sample import extract


class SalesSubtotal(unittest.TestCase):
    def read(self, prior='110.00', income='125.00', with_total=True):
        words=[(0,0,200,5,'Consolidated statement of profit and loss year ended March 2025 INR crore')]
        data=[('Revenue from sale of products','100.00','90.00'),
              ('Other operating revenue','20.00','20.00')]
        if with_total:data.append(('Total revenue from operations','120.00',prior))
        data.extend([('Other income','5.00','6.00'),('Total income',income,'116.00'),
                     ('Finance costs','1.00','2.00'),('Depreciation','3.00','4.00'),
                     ('Profit before tax','10.00','11.00')])
        for i,(label,current,previous) in enumerate(data,1):
            y=i*12
            words.extend([(0,y-8,200,y,label),(280,y-8,320,y,current),(360,y-8,400,y,previous)])
        return extract(words,2025,False,320,400,check_sales=True)

    def test_two_column_subtotal(self):
        result=self.read()
        self.assertEqual(result['current']['revenue'],Decimal('120'))
        self.assertEqual(result['prior']['revenue'],Decimal('110'))
        self.assertTrue(result['revenueBridge']['componentsChecked'])
        self.assertTrue(result['revenueBridge']['incomeChecked'])

    def test_inconsistent_or_missing_subtotal(self):
        for result in (self.read(prior='109.99'),self.read(income='130.00'),self.read(with_total=False)):
            self.assertEqual(result['problem'],'REVENUE_SUBTOTAL_UNPROVEN')
