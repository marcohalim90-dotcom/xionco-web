# RHOMBIO Puff Ottoman · set 82 × 82 × 46 (xionco.shop) · C123 (26 Des 2026) dibangun ulang: model SKP lama berupa kubus merah
# + potongan hijau di belakangnya, tidak seperti foto. Foto 01/02/06/07: tiga puff prisma belah ketupat 60°/120° yang bersama
# membentuk segi enam (ilusi kubus Reutersvärd): kuning = High (belakang), merah = Mid (depan kanan), hijau = Low (depan kiri).
# Tinggi diukur dari foto 08 (deret samping, kuning 665 px = 46 cm): merah 604 px → 42 cm, hijau 540 px → 37–38 cm.
# Segi enam ujung-ke-ujung 82 cm (sisi 41 cm, tepi depan rata), celah antar puff 1 cm, tepi bulat ±3 cm, welt di tepi atas, alas hitam masuk.
import os, math, importlib.util


def _A():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchA.py')
    s = importlib.util.spec_from_file_location('uph_batchA', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    A = _A()
    s = .425; h = s * math.sqrt(3) / 2       # segi enam bertepi depan rata: lebar ujung-ke-ujung ±82 cm (sudut lancip dibulatkan), dalam ±73 cm
    O = (0, 0); V0, V1, V2, V3, V4, V5 = (s, 0), (s / 2, h), (-s / 2, h), (-s, 0), (-s / 2, -h), (s / 2, -h)
    pieces = [   # (titik CCW, tinggi, warna foto 08 bagian terang) — foto 01/02: hijau tampak 2 muka (kiri-depan & depan),
        ([O, V1, V2, V3], .46, '#cf8e25'),     # High · kuning (belakang)          merah 1 muka serong kanan-depan, kuning di belakang
        ([O, V5, V0, V1], .42, '#76222c'),     # Mid · merah (kanan)
        ([O, V3, V4, V5], .375, '#3d655e'),    # Low · hijau (depan-kiri)
    ]
    zb, r = .014, .03
    for pts, h, hx in pieces:
        P = A.inset_poly(pts, .005)                         # celah 1 cm antar puff
        F = U.fabric(hx, 'woven')
        A.prism(U, P, zb, h, F, axis='z', r=r, seg=4, name='puff')
        ip = A.inset_poly(P, r * .29)
        A.welt(U, [(u, v, h - r * .29) for u, v in ip], F, r=.003, closed=True)
        B = A.inset_poly(P, .02)                            # alas hitam masuk 2 cm
        A.prism(U, B, 0, zb + .004, 'black', axis='z', r=.002, seg=1, name='base')
