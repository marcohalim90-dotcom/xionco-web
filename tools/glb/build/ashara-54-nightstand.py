# ASHARA 54 nakas krem gloss 3 laci — C123 26 Des 2026, dibangun ulang dari foto toko 05 (depan) & 06 (atas).
# Dulu (furniture.ashara): 60 × 45 × 50 (T/L 0,83; foto 0,925), alas gelap 3 cm (foto 2,3 %), tepi atas tajam (foto: membulat), list kuningan di 0,37 / 0,69 T.
# Kini 60 × 45 × 57 (T/L 0,95; deskripsi toko "Drawer Height 19 cm" → 3 laci ±18 cm), alas 2,5 cm masuk 3 cm, tepi atas r 1,5 cm, sudut tegak r 3 cm,
# list kuningan di 0,346 / 0,666 T seperti foto.
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
W, D, H, PL, R, RT = .6, .45, .57, .025, .03, .015
X.rstack(W - .06, D - .06, .012, [(0, 0), (0, PL)], 'dark', seg=4)
prof = [(0, PL), (0, H - RT)] + [(RT * (1 - math.cos(math.radians(a))), H - RT + RT * math.sin(math.radians(a))) for a in (18, 36, 54, 72, 90)]
X.rstack(W, D, R, prof, 'cream', seg=10)
for f in (.346, .666):
    z = f * H; X.rstack(W + .001, D + .001, R + .0005, [(0, z - .003), (0, z + .003)], 'brass', seg=10)
X.export(root, 'ashara-54-nightstand')
