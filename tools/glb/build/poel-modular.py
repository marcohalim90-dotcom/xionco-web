# POEL modular wardrobe & cabinet (rangka besi 12 mm 84 × 45 × 201 + kayu mindi gelap) — C123 26 Des 2026. Satu skrip untuk 6 GLB:
#   poel-modular-wardrobe: model.glb (Door), model-drawer.glb, model-shelves.glb · poel-modular-cabinet: model.glb (Shelves), model-door.glb, model-drawer.glb
# Dulu (furniture.poel_modular): palang selebar rangka MENEMBUS tiang (z-fighting); ambalan hanya menyentuh tiang di 4 sudut tanpa palang
# penopang (melayang di sisi); gantungan baju batang lepas di tengah udara (ujungnya tidak menyentuh apa pun, 21 cm dari tiang); papan atas
# menumpuk cincin atas; varian Drawer: kotak laci penuh 4–78 cm (foto varian 08/09: 2 laci RENDAH ±45 cm + ambalan di atasnya);
# ketinggian ambalan terlalu rendah (150/115/78/42; foto 05/07/08/09 depan: ±165/128/87/46).
# Kini: palang di antara tiang; tiap ambalan duduk di 2 palang samping (penopang, tidak terlihat dari depan); kabinet pintu/laci duduk di
# cincin bawah dengan cincin + papan di atasnya (87,5 cm); papan atas kayu duduk DI ATAS rangka (199–201); gantungan digantung 2 batang
# tegak dari bawah papan atas (foto 02/04), 4,5 cm di bawah papan; pintu berengsel (kiri di tepi kiri, kanan di tepi kanan) dan laci tarik
# dengan kotak laci → bisa dibuka di panggung (xc_motion, pintu order 1, laci order 2).
# blender -b --factory-startup --python tools/glb/build/poel-modular.py -- <root> [wardrobe|Door wardrobe|Drawer ...]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
a = sys.argv[sys.argv.index('--') + 1:]; root = a[0]
W, D, H, t, bt = .84, .45, 1.99, .012, .02          # H = atas rangka; papan atas 2 cm di atasnya → 201
SH = [.045, .46, .875, 1.285, 1.655]                 # bawah papan tiap level (foto); .875 = atas kabinet pintu
XI, YF, YB = W / 2 - t, -D / 2, D / 2 - t            # bukaan dalam antar tiang
def shelf(z): K.board(W, D, z, bt, 'gelap', inset=t)   # papan di antara tiang, duduk di palang samping
def cabinet(z1, kind, n0=1):
    """kotak kayu di antara tiang dari cincin bawah (t) sampai z1, muka depan rata rangka. kind: 'door' (2 pintu) / 'drawer' (2 laci)"""
    z0, ft, yb = t, .018, YB
    y0 = YF + ft
    K.box(-XI, XI, y0, yb, z0, z0 + .016, 'gelap'); K.box(-XI, XI, y0, yb, z1 - .016, z1, 'gelap')       # alas & atap
    for sx in (-1, 1): K.box(sx * XI - (.016 if sx > 0 else 0), sx * XI + (.016 if sx < 0 else 0), y0, yb, z0 + .016, z1 - .016, 'gelap')
    K.box(-XI + .016, XI - .016, yb - .008, yb, z0 + .016, z1 - .016, 'gelap', bev=0)                    # punggung
    if kind == 'door':
        zm = (z0 + z1) / 2; K.box(-XI + .016, XI - .016, y0 + .02, yb - .008, zm - .008, zm + .008, 'gelap')   # rak dalam
        for side in (0, 1):
            xa, xb = (-XI + .0015, -.0015) if side == 0 else (.0015, XI - .0015)
            p = K.box(xa, xb, YF, y0, z0 + .0015, z1 - .0015, 'gelap', bev=.0012)
            K.mover('pintu%d' % (side + 1), [p], (xa if side == 0 else xb, YF, z0), axis='y', amt=(-1.75 if side == 0 else 1.75), dur=1.0, order=1)
    else:
        hd = (z1 - z0) / 2
        for i in range(2):   # laci 1 = bawah; kotak laci (sisi, punggung, alas) ikut maju
            za, zc = z0 + i * hd + .0015, z0 + (i + 1) * hd - .0015
            p = [K.box(-XI + .0015, XI - .0015, YF, y0, za, zc, 'gelap', bev=.0012)]
            zl, zh = za + .02, zc - .03; xs = XI - .016 - .006
            for x in (-xs, xs - .012): p.append(K.box(x, x + .012, y0, y0 + .36, zl, zh, 'gelap', bev=.0008))
            p += [K.box(-xs + .012, xs - .012, y0 + .348, y0 + .36, zl, zh, 'gelap', bev=.0008), K.box(-xs + .012, xs - .012, y0, y0 + .348, zl, zl + .008, 'gelap', bev=0)]
            K.mover('laci%d' % (i + 1), p, (0, YF, za), move=[0, 0, .3], dur=.85 + .07 * i, order=2)
def build(kind, module):
    ring, sides = [], []
    if module == 'Shelves': lv = SH[:3] if kind == 'wardrobe' else SH
    elif module == 'Door': lv = [SH[2]] + ([] if kind == 'wardrobe' else SH[3:])
    else: lv = SH[2:3] + ([] if kind == 'wardrobe' else SH[3:])
    for z in lv:
        rz = z - t / 2
        (ring if (module != 'Shelves' and z == SH[2] and module == 'Door') else sides).append(rz)
        shelf(z)
    K.frame(W, D, H, t, levels=ring, sides_only=sides)
    K.board(W, D, H, bt, 'gelap', inset=0)                                                       # papan atas di atas rangka
    if module == 'Door': cabinet(SH[2] - t, 'door')
    if module == 'Drawer': cabinet(SH[1] - .01, 'drawer')
    if kind == 'wardrobe':   # gantungan: batang 16 mm digantung 2 batang tegak dari bawah papan atas
        zr, xr = H - .045, XI - .05
        K.box(-xr, xr, -.008, .008, zr - .008, zr + .008, 'black', bev=.001)
        for x in (-xr, xr - .012): K.box(x, x + .012, -.006, .006, zr + .008, H, 'black', bev=.0008)
JOBS = {'wardrobe|Door': ('poel-modular-wardrobe', 'model.glb'), 'wardrobe|Drawer': ('poel-modular-wardrobe', 'model-drawer.glb'),
        'wardrobe|Shelves': ('poel-modular-wardrobe', 'model-shelves.glb'), 'cabinet|Shelves': ('poel-modular-cabinet', 'model.glb'),
        'cabinet|Door': ('poel-modular-cabinet', 'model-door.glb'), 'cabinet|Drawer': ('poel-modular-cabinet', 'model-drawer.glb')}
for job in (a[1:] or list(JOBS)):
    kind, module = job.split('|'); K.reset(root); build(kind, module); K.export(*JOBS[job])
