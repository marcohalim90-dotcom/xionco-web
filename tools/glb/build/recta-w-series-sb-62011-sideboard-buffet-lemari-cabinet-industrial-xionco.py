# RECTA W-series SB-62011 (sideboard 150 × 40 × 85, rangka 20 × 20 mm, kabinet kayu 3 pintu + papan atas hitam) — C123 26 Des 2026.
# Dulu (furniture.recta_w_sb62011): palang menembus tiang (z-fighting), kabinet 3–62 cm melayang 1 cm di atas palang bawah (celah terang
# di render depan), cincin palang di 61–63 cm memotong atas kabinet (foto 05 depan: tidak ada palang di atas kabinet).
# Kini: palang di antara tiang; kabinet DUDUK di palang bawah (2–60 cm; foto 05: atas kabinet 0,70 T), 3 pintu sama lebar rata depan rangka,
# papan atas di dalam cincin atas.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
W, D, H, t = 1.5, .4, .85, .02
K.frame(W, D, H, t)
K.board(W, D, H - .012, .012, 'blackpanel', inset=t)
zb, zt, yf = t, .60, -D / 2 + .018
K.box(-W / 2 + t, W / 2 - t, yf, D / 2 - t, zb, zt, 'terang', bev=.002)                         # badan kabinet
x0, x1, gap = -W / 2 + t + .002, W / 2 - t - .002, .003; w = (x1 - x0) / 3
for i in range(3): K.box(x0 + i * w + gap / 2, x0 + (i + 1) * w - gap / 2, -D / 2, yf, zb + .003, zt - .012, 'terang', bev=.0012)   # pintu
K.export('recta-w-series-sb-62011-sideboard-buffet-lemari-cabinet-industrial-xionco')
