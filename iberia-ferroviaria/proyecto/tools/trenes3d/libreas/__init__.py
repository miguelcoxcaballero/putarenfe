"""Pintor de libreas de ten fe. Punto de entrada: pintar() y guardar()."""
import os
import sys

_aqui = os.path.dirname(os.path.abspath(__file__))
for _r in (_aqui, os.path.dirname(_aqui)):
    if _r not in sys.path:
        sys.path.insert(0, _r)

from pintor import pintar, guardar, familias, EPOCAS        # noqa: E402,F401
