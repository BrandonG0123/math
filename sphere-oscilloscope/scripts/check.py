"""Checks src/model.py against the values src/math/model.test.ts pins (an independent calculation)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'src'))
import model as M

PY = dict(V0=2144.6606, V1=2176.9916, SLOPE=804.2477, dV=32.1699, deltaV=32.331, ERROR=0.16112, L1=2176.8305)
for k, v in PY.items():
    got = getattr(M, k)
    assert abs(got - v) < 5e-4 * max(1, abs(v)) / 10, f'{k}: {got} vs {v}'
assert abs(M.ERROR_PCT - 0.498) < 0.01
assert M.fmt(M.dV) == '32.17' and M.fmt(M.deltaV) == '32.33' and M.fmt(M.ERROR) == '0.16'
print('model: ok', {k: round(getattr(M, k), 4) for k in PY})
