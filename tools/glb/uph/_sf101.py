# C123 (26 Des 2026) · keluarga SF3S 101 (1 / 2 / 3 dudukan, modul 112,5 × 78 × 65 xionco.shop) — dibangun ulang dari foto toko.
# Model lama (furniture.py sf101) = dudukan balok + sandaran balok 19 cm langsung di atas dudukan, tanpa RANGKA SANDARAN.
# Foto 01/02 (1 dudukan) memperlihatkan panel rangka sandaran berjok tipis di belakang bantal sandaran (tampak di sisi kiri),
# bantal sandaran empuk bersandar miring ke rangka, dudukan tebal berwelt, alas kayu terang ±10 cm.
# Ukur foto 05 (depan lurus, 2500 px; tinggi 65 cm ≈ 654 px): alas 99 px → 10 cm · muka dudukan 148 px → ±18 cm (atas ±29 cm)
# · bantal sandaran sampai 65 cm. Aturan pemilik: rangka sandaran lebih rendah dari bantal sandaran → rangka 56 cm (9 cm di bawah).
import os, math, importlib.util


def _A():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchA.py')
    s = importlib.util.spec_from_file_location('uph_batchA_sf101', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def module(U, A, x0, w, i=0):
    F = U.fabric('#c2b9ac', 'linen'); WD = 'terang'
    D = .78; y0, y1 = -D / 2, D / 2
    lg, zs = .10, .29                      # alas kayu, atas dudukan
    tF, zF = .085, .56                     # tebal & puncak rangka sandaran
    # alas kayu terang, masuk 1 cm dari tepi bantal (foto: hampir rata)
    U.rbox(x0 + .01, x0 + w - .01, y0 + .01, y1 - .01, 0, lg, WD, r=.004, name='plinth')
    # rangka sandaran berjok (panel tipis menerus selebar modul, sampai alas)
    A.soft_block(U, x0 + .004, x0 + w - .004, y1 - tF, y1 - .002, lg, zF, F, r=.025, rpos=(.025, .025, .03), crown=.004,
                 noise=.0008, seed=10 + i, face=.022, name='backframe')
    # dudukan: busa tebal berwelt di tepi atas, depan sampai rangka
    sx0, sx1, sy0, sy1 = x0 + .006, x0 + w - .006, y0 + .004, y1 - tF + .004
    A.soft_block(U, sx0, sx1, sy0, sy1, lg, zs, F, r=.035, rpos=(.035, .035, .03), rneg=(.035, .035, .02), crown=.012, bulge=.006,
                 noise=.0012, seed=20 + i, face=.018, name='seat')
    k = .012
    U.tube([(sx0 + .03, sy0 + k, zs - k), (sx1 - .03, sy0 + k, zs - k)], .0035, F, name='welt')            # welt tepi depan atas
    # bantal sandaran: empuk, bersandar miring ke rangka (punggung atas menempel rangka, bawah maju)
    T = .16
    o = A.soft_block(U, x0 + .022, x0 + w - .022, y1 - tF - T, y1 - tF + .006, zs - .015, .655, F, r=.06, rpos=(.06, .045, .07), rneg=(.06, .065, .035),
                     crown=.008, bulge=.026, noise=.0015, seed=30 + i, face=.018, name='backcushion')
    A.tilt(o, -.13, (0, y1 - tF + .006, .655), axis='X')
    zmax = max(v.co.z for v in o.data.vertices); zmin = min(v.co.z for v in o.data.vertices)
    for v in o.data.vertices: v.co.z += .65 - zmax
    return o


def build_n(U, n):
    A = _A(); w = 1.125
    for i in range(n): module(U, A, -n * w / 2 + i * w, w, i)
