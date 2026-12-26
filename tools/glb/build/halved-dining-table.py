# HALVED meja makan 200 × 100 × 75 — C123 26 Des 2026. Dulu: balok sungkai 122 × 34 cm dalamnya (kotak tebal);
# foto 01: ujung papan kayu hanya ±7 px vs sirip kaca 60 cm = 55 px → papan ±8 cm tebal. Kaca atas 8 mm, sirip kaca gelap 15 mm (toko).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
W, D, H = 2.0, 1.0, .75
X.box(-W / 2, W / 2, -D / 2, D / 2, H - .008, H, 'glass', bev=0)
X.box(-.72, .5, -.04, .04, 0, H - .008, 'terang', bev=.003)
X.box(.5, .515, -.3, .3, 0, H - .008, 'smoke', bev=.001)
X.export(root, 'halved-dining-table')
