# RECTA W-series CT-62012 (konsol 150 × 40 × 85, rangka 20 × 20 mm, 2 ambalan hitam + kotak laci kayu) — C123 26 Des 2026.
# Dulu (furniture.recta_w_ct62012): palang menembus tiang (z-fighting), kotak kayu 3–27 cm melayang 1 cm di atas palang bawah,
# cincin palang di 26–28 cm memotong muka kotak (foto 05 depan: tidak ada palang di atas kotak), kotak 24 cm (foto 05: ±19,5 cm = 0,23 T),
# ambalan tengah atas 51,2 cm (foto 05: ±54 cm).
# Kini: palang di antara tiang; kotak kayu 2,0–21,5 cm DUDUK di atas palang bawah, muka laci rata depan rangka; ambalan tengah duduk di atas
# palang (muka atas 54,7 cm); papan atas di dalam cincin atas.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
W, D, H, t = 1.5, .4, .85, .02
SH = .547                                        # muka atas ambalan tengah
K.frame(W, D, H, t, levels=[SH - .012 - t / 2])
K.board(W, D, SH - .012, .012, 'blackpanel', inset=.004)
K.board(W, D, H - .012, .012, 'blackpanel', inset=t)
zb, zt = t, .215                                 # kotak kayu duduk di palang bawah
K.box(-W / 2 + t, W / 2 - t, -D / 2 + .018, D / 2 - t, zb, zt, 'terang', bev=.002)            # badan kotak (di belakang muka laci)
K.box(-W / 2 + t + .002, W / 2 - t - .002, -D / 2, -D / 2 + .018, zb + .002, zt - .002, 'terang', bev=.0015)   # muka laci (rata depan rangka)
K.export('recta-w-series-ct-62012-console-table-rak-cabinet-industrial-xionco')
