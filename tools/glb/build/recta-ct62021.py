# RECTA CT62021 (konsol 100 × 36 × 73) — C123 26 Des 2026. Dulu: palang ambalan menembus tiang (pulau lepas, terdeteksi "ngambang")
# dan ambalan terlalu rendah (atas 43,2 cm = 0,59 T; foto 05 depan & 01 3/4: tepi depan ambalan 0,66 T). Kini palang di antara tiang, ambalan atas 48,2 cm.
# blender -b --factory-startup --python tools/glb/build/recta-ct62021.py -- <root>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
W, D, H, T = 1.0, .36, .73, .482        # T = muka atas ambalan (foto: 0,66 T); papan 1,2 cm duduk DI ATAS palang 1,5 cm
X.frame(W, D, H, .015, levels=[T - .012 - .0075])
X.board(W, D, H - .012, .012, 'blackpanel', inset=.004)
X.board(W, D, T - .012, .012, 'blackpanel', inset=.004)
X.export(root, 'recta-ct62021')
