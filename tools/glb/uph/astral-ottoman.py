# ASTRAL Ottoman · 55 × 55 × 40 (xionco.shop) · C123 (26 Des 2026) dibangun ulang (furniture.py astral_ottoman tidak diubah).
# Cacat model lama: (1) piping putih = persegi bersudut tajam di luar badan yang dibevel 1,8 cm → di sudut cincin berdiri ±1,8 cm
# dari kulit (float-check: lepas 18 mm), terbaca seperti flens; (2) bevel satu segi pada badan memberi siluet bertakik di keempat
# sudut atas/bawah; (3) piping terlalu rendah. Foto 02 (2500 px, kolom tengah muka depan): badan kulit 1242→1955 px = 35 cm,
# piping 1752 px → 10 cm di atas dasar kulit (z ≈ 15 cm), alas kayu 85 px ≈ 4,2 cm; tepi badan membulat lembut, atas sedikit crown.
import os, math, importlib.util


def _A():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchA.py')
    s = importlib.util.spec_from_file_location('uph_batchA_ao', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    A = _A()
    U.SPEC.setdefault('piping', ('piping putih', '#e9e7e2', 0, .5, 'baked'))
    SK = U.leather('#2e2e2e')
    S, H, lg = .55, .40, .042
    U.rbox(-S / 2 + .02, S / 2 - .02, -S / 2 + .02, S / 2 - .02, 0, lg + .004, 'gelap', r=.003, name='plinth')     # alas kayu gelap masuk 2 cm (foto 02: ±1,5–2 cm)
    R = .022
    A.soft_block(U, -S / 2, S / 2, -S / 2, S / 2, lg, H, SK, r=R, rpos=(R, R, .02), rneg=(R, R, .012), crown=.005, noise=.0006, seed=4, face=.012, name='body')
    # piping Ø 7 mm mengikuti keliling bulat badan pada z = 15 cm, tertanam 1 mm
    rp, z = .0035, .15
    e = S / 2 + rp - .001
    U.tube([(x, y, z) for x, y in A.rounded_rect_pts(-e, e, -e, e, R + rp - .001, n=8)], rp, 'piping', closed=True, name='piping')
