"""Regresión de molduras finas sin cara principal en Málaga María Zambrano."""
import unittest
import numpy as np
from malla_est import _dueno, empaquetar


class Islas(unittest.TestCase):
    def test_sin_apoyo(self):
        a = np.arange(2)
        fn = np.ones(2, bool)
        quien = _dueno(a,2,np.ones(2),fn,(np.array([0]),np.array([1])))
        np.testing.assert_array_equal(quien,a)
        p = dict(I=a, dueno=quien, fina=fn, nivel='P0', parte='base', luz=np.ones(2),
                 repetida=False, P=np.zeros((2,3,3)), U=np.zeros((2,3,2)))
        self.assertEqual(empaquetar([p],lado=64)['islas'],2)
        self.assertTrue(((p['L']>0)&(p['L']<1)).all())

    def test_vecina_con_cara(self):
        a = np.arange(5)
        fina = np.array([False, True, True, True, False])
        areas = np.array([8.,.01,.01,.01,32.])
        # La isla 2 es vecina de dos biseles y debe preferir el mayor apoyo.
        q = _dueno(a,5,areas,fina,(a[:-1],a[1:]))
        self.assertEqual(q.tolist(),[0,0,4,4,4])

if __name__ == '__main__':
    unittest.main()
