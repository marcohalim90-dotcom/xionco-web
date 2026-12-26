# RECTA ST62020 (rak 35 × 35 × 100, ukuran toko) — C123 26 Des 2026. Dulu: palang ambalan menembus tiang (pulau lepas, terdeteksi "ngambang").
# Kini palang di antara tiang (menempel muka dalam tiang). Ketinggian ambalan sudah sesuai foto (atas 15,2 & 63,2 cm = 0,15 / 0,63 T).
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
W, D, H = .35, .35, 1.0
TOPS = (.632, .152)                      # muka atas ambalan (sama dengan model lama); papan duduk DI ATAS palang
X.frame(W, D, H, .015, levels=[t - .012 - .0075 for t in TOPS])
X.board(W, D, H - .012, .012, 'blackpanel', inset=.004)
for t in TOPS: X.board(W, D, t - .012, .012, 'blackpanel', inset=.004)
X.export(root, 'recta-st62020')
