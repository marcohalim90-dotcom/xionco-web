# SHUSIO W3 konsol oak (150 × 40 × 85: 3 pintu, ruang terbuka bawah) — C123 26 Des 2026.
# Bentuk & proporsi sudah sesuai foto 05 depan (pintu 0,71 T, ruang bawah 0,26 T). Cacat: papan rak di 20 cm menembus papan punggung sampai
# muka belakang (furniture.shusio_w3: y sampai D/2) → muka belakang sebidang & bertumpuk dengan punggung = z-fighting (qa_check: 89 pasang
# segitiga) yang berkedip saat diputar ke belakang. Kini rak berhenti di muka depan punggung; bagian lain sama persis.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
box = K.box
W, D, H, t = 1.5, .4, .85, .02
box(-W / 2, -W / 2 + t, -D / 2, D / 2, 0, H, 'terang'); box(W / 2 - t, W / 2, -D / 2, D / 2, 0, H, 'terang')
box(-W / 2 + t, W / 2 - t, -D / 2, D / 2, H - t, H, 'terang'); box(-W / 2 + t, W / 2 - t, -D / 2, D / 2, 0, t, 'terang')
box(-W / 2 + t, W / 2 - t, -D / 2 + .02, D / 2 - .012, .2, .2 + t, 'terang'); box(-W / 2 + t, W / 2 - t, D / 2 - .012, D / 2, t, H - t, 'terang')
x0, x1, gap = -W / 2 + t, W / 2 - t, .003; w = (x1 - x0) / 3
for i in range(3): box(x0 + i * w + gap / 2, x0 + (i + 1) * w - gap / 2, -D / 2, -D / 2 + .018, .2 + t + gap / 2, H - t - gap / 2, 'terang', bev=.0012)
K.export('shusio-w3-console-table')
