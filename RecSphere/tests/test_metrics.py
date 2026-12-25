import unittest
import numpy as np
from ml.train import evaluate, fit, hybrid, storefront
from scipy.sparse import csr_matrix


class ModelTest(unittest.TestCase):
    def test_rank_discount_and_coverage(self):
        pred = np.array([[2.,3.,1.],[0.,1.,4.]])
        actual = np.array([[True,False,False],[False,False,True]])
        self.assertEqual(evaluate(pred, actual, 2), [50.,100.,81.546,100.])

    def test_item_overlap(self):
        x=csr_matrix([[1.,1.,0.],[0.,0.,1.],[1.,1.,0.]])
        sims=fit(x,['blue hat','blue cap','red shoe'],2)
        self.assertAlmostEqual(sims['collaborative'][0,1],1.)
        self.assertEqual(hybrid(sims)[0].argmax(),1)

    def test_catalog_training(self):
        shop=storefront()
        for m in shop['models'].values():
            self.assertEqual(len(m),len(shop['products']))
            self.assertTrue(np.allclose(np.diag(m),0))


if __name__ == '__main__':
    unittest.main()
