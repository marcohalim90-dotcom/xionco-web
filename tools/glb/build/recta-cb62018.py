# RECTA CB62018 (rak buku 100 × 36 × 168, besi hitam + ambalan hitam) — C123 26 Des 2026.
# Dulu (furniture.recta_cb62018): palang tiap level selebar rangka MENEMBUS tiang (muka luar sebidang dengan tiang → z-fighting) dan
# float-check menandai palang + ambalan di 47 / 127 cm "ngambang" (celah 3 mm, 40 cm kosong di bawah); papan ambalan terbenam di dalam palang.
# Kini: palang di antara tiang (menempel muka dalam tiang), papan 1,2 cm DUDUK DI ATAS palang 1,5 cm seperti foto 02 (papan di atas rel),
# muka atas papan sama dengan model lama (7,2 / 49,2 / 89,2 / 129,2 cm), papan atas mengisi cincin atas rata 168 cm.
# blender -b --factory-startup --python tools/glb/build/recta-cb62018.py -- <root>
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
W, D, H, t = 1.0, .36, 1.68, .015
TOPS = (.072, .492, .892, 1.292)                 # muka atas ambalan
K.frame(W, D, H, t, levels=[z - .012 - t / 2 for z in TOPS])
for z in TOPS: K.board(W, D, z - .012, .012, 'blackpanel', inset=.004)
K.board(W, D, H - .012, .012, 'blackpanel', inset=t)   # papan atas di dalam cincin atas (muka atas rata, tidak menumpuk palang)
K.export('recta-cb62018')
