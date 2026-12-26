# RECTA ST62019 (meja samping 40 × 40 × 60, ukuran toko) — C123 26 Des 2026. Dulu: palang ambalan menembus tiang (pulau lepas, terdeteksi "ngambang").
# Kini palang di antara tiang. Ambalan atas 33,2 cm = 0,55 T sesuai foto 05/01.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
W, D, H = .4, .4, .6
T = .332                                 # muka atas ambalan; papan duduk DI ATAS palang
X.frame(W, D, H, .015, levels=[T - .012 - .0075])
X.board(W, D, H - .012, .012, 'blackpanel', inset=.004)
X.board(W, D, T - .012, .012, 'blackpanel', inset=.004)
X.export(root, 'recta-st62019')
