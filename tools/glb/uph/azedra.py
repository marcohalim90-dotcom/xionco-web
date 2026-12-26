# AZEDRA · 210 × 90 × 80 (xionco.shop; dudukan 43, tebal dudukan 16, kaki 16) · sofa 3 dudukan rangka kayu mindi
# finishing walnut: lengan = bingkai kayu (tiang depan & belakang, rel atas lebar 10 cm, rel bawah) dengan panel kain
# tertanam di sisi luar & dalam, apron kayu depan/belakang di bawah dudukan, 4 kaki bulat kayu Ø 5 cm (masuk 5 cm),
# panel sandaran jok tersembunyi (10 cm lebih rendah dari bantal), 2 bantal duduk boks + 2 bantal sandaran boks miring
# dengan alur jahitan boxing. Kain Grizilia (foto: abu sedang).
import importlib.util, os
_s = importlib.util.spec_from_file_location('_batchB', os.path.join(os.path.dirname(__file__), '_batchB.py'))
B = importlib.util.module_from_spec(_s); _s.loader.exec_module(B)


def build(U):
    W, D, H = 2.10, .90, .80
    F = U.fabric('#757472', 'linen')
    # C123 (audit warna vs foto 01): rangka foto = jati oranye-cokelat (median #845239), bukan walnut merah gelap (#673e2f, kelas
    # 'gelap'). Kunci kayu produk ini: tekstur jati diwarnai ke median foto, kelas panggung 'natural' + xc_wood_adj hex = median foto.
    U.WOODLIB['azedra-teak'] = ('wood-teak', '#845239', .7, 'natural')
    WD = 'azedra-teak'
    zl, zap, zs, za = .16, .265, .43, .715      # kaki, atas apron, atas dudukan, atas lengan
    aw, st, r = .10, .045, .004                 # lebar lengan, tebal tiang/rel bingkai, radius tepi kayu (seragam)
    U.legs4(W, D, WD, kind='round', h=zl, inset=.05, r=.025)
    for sx in (-1, 1):
        x0, x1 = (-W / 2, -W / 2 + aw) if sx < 0 else (W / 2 - aw, W / 2)
        U.rbox(x0, x1, -D / 2, -D / 2 + st, zl, za - .035, WD, r=r, name='stile_f')               # tiang depan
        U.rbox(x0, x1, D / 2 - st, D / 2, zl, za - .035, WD, r=r, name='stile_b')                 # tiang belakang
        U.rbox(x0, x1, -D / 2, D / 2, za - .035, za, WD, r=r, name='armtop')                       # rel atas lengan
        U.rbox(x0, x1, -D / 2 + st, D / 2 - st, zl, zl + .04, WD, r=r, name='armbottom')           # rel bawah
        U.rbox(x0 + .008, x1 - .008, -D / 2 + st - .002, D / 2 - st + .002, zl + .038, za - .033, F, r=.012, name='armpanel')  # panel kain
    xi = W / 2 - aw
    U.rbox(-xi - .002, xi + .002, -D / 2 + .008, -D / 2 + .008 + .028, zl, zap, WD, r=r, name='apron_f')      # apron depan
    U.rbox(-xi - .002, xi + .002, D / 2 - .028, D / 2, zl, zap, WD, r=r, name='apron_b')                      # apron belakang
    U.rbox(-xi, xi, -D / 2 + .036, D / 2 - .028, zap - .03, zap + .003, WD, r=.002, name='deck')              # alas (tersembunyi; C123: bantal duduk menapak, dulu celah 12 mm)
    U.rbox(-xi, xi, D / 2 - .10, D / 2 - .004, zap, H - .10, F, r=.02, name='backpanel')                      # panel sandaran
    tb, lean = .18, .12
    zbk, ztk, yrear = zs - .075, H + .008, D / 2 - .083   # C123: sandaran bersandar ke panel (dulu 4 mm di depannya)
    ys = B.back_front_y(zs - .05, zbk, ztk, yrear, tb, lean) - .002
    g = .004
    for sx, P, yaw in ((-1, 4.8, 0.0), (1, 5.2, -1.2)):
        xa, xb = (-xi + .004, -g) if sx < 0 else (g, xi - .004)
        B.box_cushion(U, xa, xb, -D / 2 + .012, ys, zap, zs, F, P=P, bend=3, face=.03, start=.82, keep=.3, name='seat')
        B.box_back(U, xa + .004, xb - .004, zbk, ztk, yrear, tb, lean, F, P=P, bend=2.5, face=.03, start=.78, keep=.3, yaw=yaw, name='back')
    U.M(WD)['xc_wood_adj'] = {'hex': '#845239'}
