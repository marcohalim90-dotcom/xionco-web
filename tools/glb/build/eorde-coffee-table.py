# EORDE coffee table (112 × 112 × 36) — C123 26 Des 2026, dibangun ulang dari foto toko 01/05/06.
# Dulu (furniture.eorde_coffee): panel "muka laci" 78 × 18 di depan yang tidak ada di foto, radius sudut 12 cm, tanpa garis gelap di bawah daun,
# alas kuningan masuk 5 cm. Foto 05 (depan, 11,65 px/cm): daun putih ±1 cm, pita abu gelap 1,9 cm, badan 28,7 cm, alas kuningan (toko: 50 mm)
# masuk ±7,5 cm tiap sisi; foto 06 (atas): radius sudut ±15 cm, tepi luar gelap selebar badan.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _xc_tables as X
root = os.path.abspath(sys.argv[sys.argv.index('--') + 1])
X.reset()
S, H, R, PL, BAND, TOP = 1.12, .36, .15, .05, .019, .01
X.rstack(S - .15, S - .15, R - .075, [(0, 0), (0, PL)], 'brass', seg=8)                              # alas kuningan menjorok 7,5 cm
X.rstack(S, S, R, [(0, PL), (0, H - TOP - BAND)], 'grey', seg=12)                                    # badan abu
X.rstack(S, S, R, [(0, H - TOP - BAND), (0, H - TOP)], 'dark', seg=12)                              # pita gelap di bawah daun
X.rstack(S - .006, S - .006, R - .003, [(0, H - TOP), (0, H - .002), (.0015, H)], 'marble', seg=12)  # daun putih, tepi atas dibulatkan
X.export(root, 'eorde-coffee-table')
