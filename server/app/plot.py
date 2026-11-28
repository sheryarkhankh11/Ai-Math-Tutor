"""Samples a function with NumPy so the browser can draw it."""
import numpy as np
import sympy as sp

from .solver import X, MathError, clean, parse


def plot(text, xmin, xmax, n=600):
    if not xmin < xmax or xmax - xmin > 2000:
        raise MathError('Choose an x range where the minimum is smaller than the maximum (at most 2000 wide).')
    s = clean(text)
    if '=' in s:
        left, right = [p.strip() for p in s.split('=', 1)]
        f = parse(right) if left == 'y' else parse(left) - parse(right)
    else:
        f = parse(s)
    if f.free_symbols - {X}:
        raise MathError('Use x as the only variable to graph.')
    fn = sp.lambdify(X, f, 'numpy')
    xs = np.linspace(xmin, xmax, n)
    with np.errstate(all='ignore'):
        raw = np.broadcast_to(np.asarray(fn(xs), dtype=complex), xs.shape)
    ys = np.where(np.abs(raw.imag) < 1e-9, raw.real, np.nan)
    finite = ys[np.isfinite(ys)]
    if finite.size == 0:
        raise MathError('That function has no real values on this range.')
    ys = np.where(np.abs(ys) <= 10 * (np.percentile(np.abs(finite), 90) + 1), ys, np.nan)

    def g(t):
        with np.errstate(all='ignore'):
            return float(np.real(complex(fn(float(t)))))

    roots = []
    for i in range(n - 1):
        a, b = ys[i], ys[i + 1]
        if a == 0:
            roots.append(round(float(xs[i]), 4) + 0.0)
        elif np.isfinite(a) and np.isfinite(b) and a * b < 0:
            lo, hi = xs[i], xs[i + 1]
            for _ in range(40):
                mid = (lo + hi) / 2
                lo, hi = (lo, mid) if g(lo) * g(mid) <= 0 else (mid, hi)
            r = (lo + hi) / 2
            if abs(g(r)) < 1e-6:
                roots.append(round(float(r), 4) + 0.0)
        if len(roots) >= 8:
            break
    y0 = g(0.0) if xmin <= 0 <= xmax else None
    points = [[round(float(x), 4), round(float(y), 4)] if np.isfinite(y) else None for x, y in zip(xs, ys)]
    return {'ok': True, 'points': points, 'roots': roots, 'yIntercept': None if y0 is None or not np.isfinite(y0) else round(y0, 4) + 0.0}
