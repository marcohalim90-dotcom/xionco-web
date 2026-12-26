# SF3S 174 · 200 × 80 × 84 (xionco.shop) · sofa rangka kayu solid (meranti, finishing jati muda) gaya minimalis modern:
# rangka samping = persegi tertutup (rel bawah menapak lantai, tiang depan & belakang, rel lengan di atas, rel tengah
# setinggi alas dudukan) — rangka/sled, bukan kaki; rel depan & belakang setinggi alas, 1 kaki tengah depan & belakang
# (masuk 2,5 cm), rel sandaran belakang setinggi lengan (lebih rendah ±18 cm dari bantal). 1 bantal duduk panjang
# (bench) tebal 20 cm + 2 bantal sandaran boks miring. Kain Vienna linen (foto: putih gading).
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 2.00, .80, .84
    F = U.fabric('#e4ded3', 'linen')
    WD = 'oak'
    t = .055                                    # penampang kayu
    zr0, zr1 = .205, .265                       # rel alas (depan/belakang/samping tengah)
    za = .66                                    # atas rel lengan
    zs = .465                                   # atas bantal duduk
    r = .004
    for sx in (-1, 1):
        x0, x1 = (-W / 2, -W / 2 + t) if sx < 0 else (W / 2 - t, W / 2)
        U.rbox(x0, x1, -D / 2, D / 2, 0, .045, WD, r=r, name='sled')                                # rel bawah (menapak)
        U.rbox(x0, x1, -D / 2, -D / 2 + t, .045, za - .045, WD, r=r, name='post_f')                 # tiang depan
        U.rbox(x0, x1, D / 2 - t, D / 2, .045, za - .045, WD, r=r, name='post_b')                   # tiang belakang
        U.rbox(x0, x1, -D / 2, D / 2, za - .045, za, WD, r=r, name='armrail')                      # rel lengan
        U.rbox(x0, x1, -D / 2 + t, D / 2 - t, zr0, zr1, WD, r=r, name='siderail')                  # rel samping tengah
    xi = W / 2 - t
    U.rbox(-xi, xi, -D / 2, -D / 2 + t, zr0, zr1, WD, r=r, name='rail_f')                          # rel depan
    U.rbox(-xi, xi, D / 2 - .045, D / 2, zr0, zr1, WD, r=r, name='rail_b')                         # rel belakang bawah
    U.rbox(-xi, xi, D / 2 - .04, D / 2, za - .05, za - .005, WD, r=r, name='backrail')             # rel sandaran
    for y in (-D / 2 + .025, D / 2 - .025 - t):                                                     # kaki tengah (masuk 2,5 cm)
        U.rbox(-t / 2, t / 2, y, y + t, 0, zr0, WD, r=r, name='leg')
    U.rbox(-xi + .006, xi - .006, -D / 2 + t, D / 2 - .045, zr1 - .03, zr1 + .003, WD, r=.002, name='slats')     # papan alas (tersembunyi; C123: bantal menapak)
    # bantal
    tb, lean = .17, .14
    # C123: bantal duduk sedalam rangka (sampai rel belakang) dan bantal sandaran BERDIRI di atas bantal duduk (tenggelam 1,2 cm),
    # bersandar ke rel sandaran — seperti foto 01/02. Dulu dudukan berhenti di depan sandaran dan sandaran menggantung 17 cm di atas alas.
    zbk, ztk, yrear = zs - .012, H + .011, D / 2 - .005
    ys = D / 2 - .047
    g = .003
    B.box_cushion(U, -xi + .004, xi - .004, -D / 2 + .012, ys, zr1, zs, F, P=5, bend=3, face=.03, start=.82, keep=.3, name='seat')
    for sx, P, yaw in ((-1, 4.7, 0.0), (1, 5.3, -1.5)):            # variasi: pressure & putar sedikit per bantal
        xa, xb = (-xi + .006, -g) if sx < 0 else (g, xi - .006)
        B.box_back(U, xa, xb, zbk, ztk, yrear, tb, lean, F, P=P, bend=2.5, face=.03, start=.78, keep=.32, yaw=yaw, name='back')
