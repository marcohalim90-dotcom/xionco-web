# QAZTAC nakas (55 × 40 × 50, rangka baja hitam pipa 2,5 cm dua sisi loop, kayu walnut, 1 laci tarik) — C123 26 Des 2026.
# Dulu (furniture.qaztac): kotak laci 30,5–50 cm (19,5 cm = 0,39 T) dengan daun atas 3,6 cm; foto 05 depan (ukur piksel, skala lebar 55 cm):
# muka laci 15 cm, daun atas ±2 cm, bawah kotak 33 cm (kotak 0,33 T). Kini kotak 33–50 cm, daun 2 cm, muka laci 14,5 cm; rak bawah,
# rangka, siku penopang & gerak laci (xc_motion 'laci', maju 26 cm) sama dengan model lama.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
box = K.box
W, D, H, t = .55, .40, .50, .025; Kw = 'walnut'
for sx in (-1, 1):
    xa, xb = (-W / 2, -W / 2 + t) if sx < 0 else (W / 2 - t, W / 2)
    for ya, yb in ((-D / 2, -D / 2 + t), (D / 2 - t, D / 2)): box(xa, xb, ya, yb, 0, H, 'black', bev=.003)          # tiang depan / belakang
    for za, zb in ((0, t), (H - t, H)): box(xa, xb, -D / 2 + t, D / 2 - t, za, zb, 'black', bev=.003)               # rel bawah (sled) / atas
xi = W / 2 - t; zt = H - .02; zc = .33; tw = .015
box(-xi, xi, -D / 2, D / 2, zt, H, Kw, bev=.002)                                                                       # daun atas 2 cm
for sx in (-1, 1): box(sx * xi - (tw if sx > 0 else 0), sx * xi + (tw if sx < 0 else 0), -D / 2 + .02, D / 2, zc, zt, Kw, bev=.0015)   # sisi kotak laci
box(-xi + tw, xi - tw, -D / 2 + .02, D / 2, zc, zc + tw, Kw, bev=.0015); box(-xi + tw, xi - tw, D / 2 - tw, D / 2, zc + tw, zt, Kw, bev=.0015)
box(-xi, xi, -D / 2 + .012, D / 2 - .012, .082, .1, Kw, bev=.002)                                                  # rak bawah
for sx in (-1, 1): box(sx * xi - (.004 if sx > 0 else 0), sx * xi + (.004 if sx < 0 else 0), -D / 2 + t, D / 2 - t, .07, .082, 'black', bev=.001)  # siku penopang rak
zf0, zf1 = zc + .003, zt - .002; p = [box(-xi + .002, xi - .002, -D / 2, -D / 2 + .02, zf0, zf1, Kw, bev=.002)]       # muka laci (push)
zl, zh = zf0 + .015, zf1 - .025; xs = xi - tw - .006
for x in (-xs, xs - .012): p.append(box(x, x + .012, -D / 2 + .02, D / 2 - .03, zl, zh, Kw, bev=.001))
p += [box(-xs + .012, xs - .012, D / 2 - .042, D / 2 - .03, zl, zh, Kw, bev=.001), box(-xs + .012, xs - .012, -D / 2 + .02, D / 2 - .042, zl, zl + .008, Kw, bev=0)]
K.mover('laci', p, (0, -D / 2, zf0), move=[0, 0, .26], dur=.9, order=2)
K.export('qaztac')
