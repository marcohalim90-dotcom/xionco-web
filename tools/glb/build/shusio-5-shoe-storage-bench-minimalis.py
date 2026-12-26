# SHUSIO 5 bangku sepatu oak (150 × 50 × 43: 2 baris × 5 kotak, dudukan kain 12 cm, alas hitam menjorok) — C123 26 Des 2026.
# Proporsi sudah sesuai foto 01 (dudukan 0,28 T, kotak 0,67 T, alas 0,05 T). Cacat: semua papan saling menembus (furniture.shusio5: papan
# mendatar selebar badan + 6 sekat setinggi badan + punggung sedalam badan) → muka depan/belakang/samping sebidang & bertumpuk = z-fighting
# 2109 pasang segitiga (qa_check), terlihat berkedip di kisi kotak depan. Kini sambungan bersih: 2 sisi penuh, papan di antara sisi,
# sekat dalam di antara papan, punggung di belakang papan; ukuran kotak & dudukan sama.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
K.reset(sys.argv[sys.argv.index('--') + 1])
box = K.box
W, D, H, t = 1.5, .5, .43, .018; zb = .02; zc = .31; zm = (zb + zc) / 2; yb = D / 2 - .01
box(-W / 2 + .02, W / 2 - .02, -D / 2 + .02, D / 2 - .02, 0, zb, 'black', bev=.001)          # alas hitam menjorok
for sx in (-1, 1): box(sx * W / 2 - (t if sx > 0 else 0), sx * W / 2 + (t if sx < 0 else 0), -D / 2, D / 2, zb, zc, 'terang')   # sisi
for z0 in (zb, zm - t / 2, zc - t): box(-W / 2 + t, W / 2 - t, -D / 2, yb, z0, z0 + t, 'terang')                              # papan
box(-W / 2 + t, W / 2 - t, yb, D / 2, zb, zc, 'terang')                                                                    # punggung
for i in range(1, 5):
    x = -W / 2 + i * (W - t) / 5
    for z0, z1 in ((zb + t, zm - t / 2), (zm + t / 2, zc - t)): box(x, x + t, -D / 2, yb, z0, z1, 'terang')               # sekat dalam
box(-W / 2 + .005, W / 2 - .005, -D / 2 + .005, D / 2 - .005, zc, H, 'fabric', bev=.025)                                   # dudukan kain
K.export('shusio-5-shoe-storage-bench-minimalis')
