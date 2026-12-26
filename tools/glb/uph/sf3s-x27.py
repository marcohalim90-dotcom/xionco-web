# SF3S X27 · 220 × 90 × 65 (xionco.shop) · sofa rangka besi hollow hitam (pipa kotak 4 cm): 4 tiang sudut sampai lantai
# (rangka, bukan kaki — sama seperti POEL), persegi samping di luar lengan (rel atas ±11 cm di bawah puncak lengan),
# rel depan/belakang setinggi alas dudukan. Lengan = bantal blok tebal 20 cm sepanjang dalam sofa, setinggi sandaran;
# 2 bantal duduk boks bertepi tegas, 2 bantal sandaran boks tegak (sedikit miring). Kain Vienna linen (foto: abu sedang).
# Catatan: foto toko berproporsi ±150 lebar; ukuran toko (220 × 90 × 65) menang → bantal per dudukan ±85 cm.
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 2.20, .90, .65
    F = U.fabric('#a3a09b', 'linen')
    S = 'black'
    t = .04                                   # pipa kotak
    zp, zs = .245, .41                         # alas dudukan (atas rel), atas bantal duduk
    zr = H - .105                              # rel atas samping
    xo = W / 2 - t / 2                         # sumbu tiang samping
    yf, yb = -D / 2 + t / 2, D / 2 - .07       # sumbu tiang depan / belakang (bantal sandaran menjorok ke belakang rangka)
    for sx in (-1, 1):
        x = sx * xo
        for y in (yf, yb):
            U.bar((x, y, 0), (x, y, zr + t / 2 - .003), t, S)                # tiang (puncak di dalam rel atas)
        U.bar((x, yf - t / 2 + .001, zr), (x, yb + t / 2 - .001, zr), t, S)   # rel atas samping (C123: menutup puncak tiang, dulu berhenti di sumbu → melayang)
        U.bar((x, yf, zp - t / 2), (x, yb, zp - t / 2), t, S)                 # rel bawah samping
    for y in (yf, yb):
        U.bar((-xo, y, zp - t / 2), (xo, y, zp - t / 2), t, S)                # rel depan / belakang
    U.rbox(-W / 2 + t, W / 2 - t, yf, yb, zp - .025, zp - .008, 'dark', r=.002, name='deck')   # papan alas (tersembunyi)
    aw = .20
    xi = W / 2 - t - aw                        # muka dalam lengan
    for sx in (-1, 1):                         # lengan blok (bantal tebal sumbu x)
        xa, xb = (-W / 2 + t + .002, -xi) if sx < 0 else (xi, W / 2 - t - .002)
        B.side_cushion(U, xa, xb, -D / 2 + .004, D / 2 - .002, zp, H, F, P=5, bend=3, face=.03, start=.86, keep=.28, name='arm')
    tb, lean = .20, .06
    yseat = B.back_front_y(zs - .05, zp, H - .004, D / 2 - .004, tb, lean) + .004
    g = .004
    for sx, P, yaw in ((-1, 4.8, 0.0), (1, 5.2, -1.2)):      # variasi per bantal + alur jahitan boxing
        xa, xb = (-xi + g, -g) if sx < 0 else (g, xi - g)
        B.box_cushion(U, xa, xb, -D / 2 + .006, yseat, zp, zs, F, P=P, bend=5, face=.03, start=.9, keep=.3, name='seat')
        B.box_back(U, xa, xb, zp, H - .004, D / 2 - .004, tb, lean, F, P=P, bend=3, face=.03, start=.84, keep=.28, yaw=yaw, name='back')
