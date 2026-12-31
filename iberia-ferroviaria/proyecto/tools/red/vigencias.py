"""Restricciones históricas de geometrías del grafo de transporte combinado."""
def vigencia(pts):
    # Intersección con el tubo de la Variante de Pajares en la vertiente
    # asturiana. La rampa anterior, mucho más sinuosa, se conserva en 2022.
    if any(-5.846<x<-5.824 and 43.001<y<43.043 for x,y in pts):
        return {'opens':'2023-11-29'}
    return {}
