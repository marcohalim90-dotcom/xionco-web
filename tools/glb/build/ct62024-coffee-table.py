# CT62024 meja kopi bundar ø70 × 44 — C123 26 Des 2026, dibangun ulang dari foto toko 05 (depan, 19,5 px/cm).
# Dulu: daun 10 cm tebal & membulat seperti jamur (angka "100 mm" dari deskripsi yang tersalin dari ROULED); kaki kerucut berakhir di 34 cm.
# Foto: tepi daun penuh ±3 cm di atas lereng bawah ke r ±22 cm (total daun ±5,4 cm), bibir tipis di tepi atas, kaki kerucut r 17,4 → 14,1 cm sampai 38,6 cm.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
ZB = .386
X.lathe([(0, 0), (.166, 0), (.1745, .008), (.141, ZB), (0, ZB)], 'terang')
X.lathe([(0, ZB), (.215, ZB), (.255, .394), (.30, .403), (.35, .411), (.35, .435), (.347, .44), (.33, .44), (.322, .4365), (0, .4365)], 'terang')
X.export(root, 'ct62024-coffee-table')
