"""Rótulo del capó como parche pegado a la chapa.

El contrato no da sitio en la lámina a un capó de entre 35° y 53°: sus caras van a
COSTADO, donde un texto centrado no se puede pintar. El pintor deja ese rótulo suelto
en las filas 4 a 7 de la paleta (512 × 256 px, centro en 3840, 896) y esta función
pone encima de la chapa una piel separada 5 mm que lo lleva. Vale para todas las libreas
de la serie: cada lámina trae ahí el suyo («ten fe» y producto, galleta…).

    from libreas.parche import capo
    capo(v, y=1.58, ancho=.55)          # tras v.cerrar_casco(), solo de cerca y de media

`y`: altura del centro del rótulo, vista de frente. `ancho`: el de «ten fe»; la galleta
sale con la mitad de diámetro.
"""
import numpy as np

CX, CY, ANCHO_PX = 3840.0, 896.0, 448.0


def capo(v, y, ancho=.9, alto=None, x=0.0, fuera=.005, nx=16, ny=8):
    """Añade el parche a `v.malla`. `alto` recorta la altura (por defecto, la mitad del ancho)."""
    alto = alto or ancho * .56
    k = ANCHO_PX / ancho                                    # píxeles por metro
    _, n = v.piel.en(0.001, y, 'frontal')
    sube = abs(float(n[2]))                                 # subida vertical por metro de chapa
    xs = np.linspace(-ancho * .54, ancho * .54, nx + 1)
    ss = np.linspace(-alto / 2, alto / 2, ny + 1)
    P, N, U = [], [], []
    for s in ss:
        lado = np.where(xs + x < 0, -1.0, 1.0)
        q = v.piel.a_uv([(max(abs(a + x), 1e-4), y + s * sube) for a in xs], 'frontal')
        esp = np.stack([lado, np.ones_like(lado), np.ones_like(lado)], -1)
        m = v.piel.normal(q[:, 0], q[:, 1])
        P.append((v.piel.S(q[:, 0], q[:, 1]) + m * fuera) * esp)
        N.append(m * esp)
        U.append(np.stack([(CX - xs * k) / 4096.0, np.full(len(xs), (CY - s * k) / v.atlas.alto)], -1))
    P, N, U = np.concatenate(P), np.concatenate(N), np.concatenate(U)
    F = []
    for i in range(ny):
        for j in range(nx):
            a = i * (nx + 1) + j
            F += [(a, a + 1, a + nx + 2), (a, a + nx + 2, a + nx + 1)]
    F = np.array(F)
    cara = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    if (cara * N[F[:, 0]]).sum() < 0:
        F = F[:, ::-1]
    v.malla.poner(P, F, 'carroceria', N=N, uv=U, calca=True)
    return v
