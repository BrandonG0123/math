"""The one source of every number the film draws (the same values as src/math/model.ts, which
tests them against an independent calculation; scripts/check.py checks the two agree).
Units: cm, cm², cm³."""
import math

R0 = 8.0           # intended radius
DR = 0.04          # calibration error, Δr = dr
R1 = R0 + DR       # printed radius


def volume(r): return 4 / 3 * math.pi * r ** 3
def dVdr(r): return 4 * math.pi * r ** 2     # = surface area
def d2Vdr2(r): return 8 * math.pi * r


V0 = volume(R0)
V1 = volume(R1)
SLOPE = dVdr(R0)                # V'(8) = 256π
def L(r): return V0 + SLOPE * (r - R0)


dV = SLOPE * DR                 # 10.24π
_k = 4 / 3 * math.pi
deltaV = _k * (3 * R0 ** 2 * DR + 3 * R0 * DR ** 2 + DR ** 3)   # no cancellation
ERROR = deltaV - dV
ERROR_PCT = ERROR / deltaV * 100
L1 = L(R1)
SHEET_LENGTH = 2 * math.pi * R0     # 16π
SHEET_HEIGHT = 2 * R0               # 16


def fmt(x, d=2):
    return f'{x:.{d}f}'.replace('-', '\u2212')
