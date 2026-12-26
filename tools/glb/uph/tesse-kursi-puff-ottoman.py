# TESSE Kursi Puff Ottoman · 40 × 40 × 40 (xionco.shop) · C123 (26 Des 2026) dibangun ulang: model SKP lama menggembung seperti
# bantal (sisi cembung, alas melengkung). Foto 01/02/05: kubus busa padat, sisi tegak lurus (profil lebar per baris foto 01 rata
# ±1 px), tepi tegak membulat ±3,5 cm, tepi atas ±2,5 cm, crown tipis, 4 glide hitam kecil masuk dari tepi (celah ±1 cm ke lantai).
import os, importlib.util


def _A():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_batchA.py')
    s = importlib.util.spec_from_file_location('uph_batchA', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m


def build(U):
    A = _A()
    F = U.fabric('#696969', 'woven')
    W = .40; z0 = .009
    A.soft_block(U, -W / 2, W / 2, -W / 2, W / 2, z0, .40, F, r=.035, rpos=(.035, .035, .024), rneg=(.035, .035, .014),
                 crown=.004, bulge=.0015, side=.0015, noise=.0008, seed=3, name='body')
    g = W / 2 - .045
    for sx in (-1, 1):
        for sy in (-1, 1):
            U.lathe([(0, 0), (.011, 0), (.012, .002), (.012, z0 + .003), (0, z0 + .003)], 'black', seg=20, c=(sx * g, sy * g, 0), name='glide')
