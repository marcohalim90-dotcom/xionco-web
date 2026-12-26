# EORDE Curio TV cabinet (183 × 39 × 28, kaki/plint 38 mm, 3 ruang pajang kaca gelap 60 × 18,5) — C123 26 Des 2026.
# Dulu (furniture.eorde_curio): badan = satu balok PADAT, kaca gelap opak ditempel di muka, strip LED terkubur di dalam balok →
# di panggung terbaca kotak hitam polos; foto 01/02 toko: 3 ruang pajang terbuka di balik kaca asap, bersekat, menyala hangat dari atas.
# Kini: badan berongga (alas, atap, 2 sisi, 2 sekat, punggung) dengan 3 ruang 59 × 33 × 19, kaca asap tembus pandang (alpha .5) di muka,
# strip LED di bawah atap tiap ruang, daun abu & plint menjorok seperti dulu. Ukuran luar sama (183 × 39 × 28).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.SPEC['smoke'] = ('kaca gelap', '#2b2b2b', .1, .08, 'baked', .5)
K.reset(sys.argv[sys.argv.index('--') + 1])
W, D, H, lg, tp, t = 1.83, .39, .28, .038, .012, .018
K.box(-W / 2 + .03, W / 2 - .03, -D / 2 + .03, D / 2 - .03, 0, lg, 'dark')                       # plint menjorok
K.box(-W / 2, W / 2, -D / 2, D / 2, H - tp, H, 'grey', bev=.002)                                  # daun abu
zf0, zf1 = lg + .02, H - tp - .018                                                               # bukaan muka (kaca 18,6 cm)
K.box(-W / 2, W / 2, -D / 2 + .006, D / 2, lg, zf0, 'dark', bev=.002)                              # alas + list bawah muka
K.box(-W / 2, W / 2, -D / 2 + .006, D / 2, zf1, H - tp, 'dark', bev=.002)                          # atap + list atas muka
for sx in (-1, 1): K.box(sx * W / 2 - (t if sx > 0 else 0), sx * W / 2 + (t if sx < 0 else 0), -D / 2 + .006, D / 2, zf0, zf1, 'dark', bev=.0015)   # sisi
K.box(-W / 2 + t, W / 2 - t, D / 2 - .012, D / 2, zf0, zf1, 'dark', bev=0)                         # punggung
for x in (-.305, .305): K.box(x - .009, x + .009, -D / 2 + .012, D / 2 - .012, zf0, zf1, 'dark', bev=.001)   # sekat
for i in range(3):
    x = (i - 1) * .61
    K.box(x - .3, x + .3, -D / 2 - .0005, -D / 2 + .0055, zf0 - .002, zf1 + .002, 'smoke', bev=.001)   # kaca asap (menutup bukaan)
    K.box(x - .28, x + .28, -D / 2 + .012, -D / 2 + .022, zf1 - .004, zf1, 'led', bev=0)              # strip LED di bawah atap
K.export('eorde-curio-tv-cabinet')
