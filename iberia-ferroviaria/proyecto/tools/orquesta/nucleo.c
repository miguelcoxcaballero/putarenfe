// Bucles internos del motor (audio estéreo intercalado, float32). Se compila solo la primera vez; sin compilador, nucleo.py usa scipy.
#include <math.h>
#include <string.h>

// Cascada de m biquads (b0 b1 b2 a1 a2 cada uno) sobre n tramas; y puede ser x. Doble precisión en el estado: sin ruido en graves.
void biquads(const float *x, float *y, long n, const double *c, int m) {
  double z[16][4]; memset(z, 0, sizeof z);
  for (long i = 0; i < n; i++) {
    double l = x[2 * i] + 1e-20, r = x[2 * i + 1] + 1e-20;
    for (int k = 0; k < m; k++) {
      const double *q = c + 5 * k; double *s = z[k];
      double ol = q[0] * l + s[0], or_ = q[0] * r + s[1];
      s[0] = q[1] * l - q[3] * ol + s[2]; s[1] = q[1] * r - q[3] * or_ + s[3];
      s[2] = q[2] * l - q[4] * ol; s[3] = q[2] * r - q[4] * or_; l = ol; r = or_;
    }
    y[2 * i] = (float)l; y[2 * i + 1] = (float)r;
  }
}

// dst += (x + d·s)·e, con e y s dados cada `pc` muestras e interpolados. `ini` desplaza la lectura de las curvas (puede ser negativo: valor inicial).
void sumar(float *dst, const float *x, const float *d, long n, const float *e, const float *s, long nc, int pc, long ini) {
  for (long i = 0; i < n; i++) {
    long p = i + ini; float a, b;
    if (p <= 0) { a = e[0]; b = s ? s[0] : 0; }
    else { long k = p / pc; if (k >= nc - 1) { a = e[nc - 1]; b = s ? s[nc - 1] : 0; } else { float f = (float)(p - k * pc) / pc; a = e[k] + (e[k + 1] - e[k]) * f; b = s ? s[k] + (s[k + 1] - s[k]) * f : 0; } }
    if (d) { dst[2 * i] += (x[2 * i] + d[2 * i] * b) * a; dst[2 * i + 1] += (x[2 * i + 1] + d[2 * i + 1] * b) * a; }
    else { dst[2 * i] += x[2 * i] * a; dst[2 * i + 1] += x[2 * i + 1] * a; }
  }
}

// x *= g, con g cada `pc` muestras centrado en su bloque.
void ganancia(float *x, long n, const double *g, long ng, int pc) {
  for (long i = 0; i < n; i++) {
    double p = ((double)i - pc / 2) / pc, v; if (p <= 0) v = g[0]; else { long k = (long)p; if (k >= ng - 1) v = g[ng - 1]; else v = g[k] + (g[k + 1] - g[k]) * (p - k); }
    x[2 * i] *= (float)v; x[2 * i + 1] *= (float)v;
  }
}

// Lectura con la afinación desviada b[i] semitonos: interpolación «sinc» enventanada de 16 puntos con tabla.
static float T[513][16]; static int lista = 0;
static void tabla(void) {
  for (int q = 0; q <= 512; q++) { double f = q / 512., s = 0, v[16]; for (int k = 0; k < 16; k++) { double u = k - 7 - f, w = cos(u / 9. * M_PI / 2); v[k] = (fabs(u) < 1e-9 ? 1 : sin(M_PI * u) / (M_PI * u)) * w * w; s += v[k]; } for (int k = 0; k < 16; k++) T[q][k] = (float)(v[k] / s); }
  lista = 1;
}
void preparar_tabla(void) { if (!lista) tabla(); }
void doblar(const float *x, long nx, const float *b, long n, float *y) {
  double p = 0;
  for (long i = 0; i < n; i++) {
    long k = (long)p; float f = (float)(p - k) * 512; int q = (int)f; float w = f - q; const float *t0 = T[q], *t1 = T[q < 512 ? q + 1 : 512]; float l = 0, r = 0;
    if (k >= 7 && k + 9 < nx) { const float *z = x + 2 * (k - 7); for (int j = 0; j < 16; j++) { float h = t0[j] + (t1[j] - t0[j]) * w; l += z[2 * j] * h; r += z[2 * j + 1] * h; } }
    else for (int j = 0; j < 16; j++) { long m = k - 7 + j; if (m < 0) m = 0; if (m >= nx) m = nx - 1; float h = t0[j] + (t1[j] - t0[j]) * w; l += x[2 * m] * h; r += x[2 * m + 1] * h; }
    y[2 * i] = l; y[2 * i + 1] = r; p += exp2(b[i] / 12.);
  }
}
