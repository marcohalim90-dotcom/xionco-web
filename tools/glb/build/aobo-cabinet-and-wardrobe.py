# AOBO cabinet & wardrobe (modul hijau tua / oak, dalam 30 cm) — C123 26 Des 2026. Satu skrip untuk 5 GLB (A2 utama, A1, A3, A4, C2).
# Dulu (furniture.aobo): A2 = dua kubus berpintu ditumpuk 40 × 80 (foto varian A2 = kotak TERBUKA lebar 80 × 40), A4 = 80 × 40 dengan 4 muka
# laci (foto A4 = lemari 2 pintu tinggi, persegi), C2 = 20 kubus 40 × 40 sehingga pintu terbaca kotak-kotak kecil (foto 01/02/05: pintu tinggi
# 40 × 80, baris tengah: satu kotak terbuka lebar + 2 kubus oak), pintu menonjol di depan kotak terbuka (dalam 31,6).
# Kini, mengikuti foto varian & komposisi C2 (160 × 200 = 2 × A4 atas + A2 & 2 kubus oak tengah + 2 × A4 bawah):
#   A1 / A3 kubus terbuka 40 × 40 × 30 — DITUKAR: dulu A1 oak & A3 hijau; foto varian A1 (img-10) = kubus hijau (Stained), A3 (img-7) =
#   kubus oak (Laminated, teks toko "A1 Finishing: Stained · A3 Finishing: Laminated"),
#   A2 kotak terbuka hijau 80 × 40 × 30, A4 lemari hijau 80 × 80 × 30 dengan 2 pintu 40 × 80 berengsel (pintu kiri di tepi kiri,
#   kanan di tepi kanan, poros di sudut DEPAN pintu agar tidak menabrak pintu tetangga; xc_motion putar sumbu Y) dan 1 rak tengah. Pintu rata dengan muka kotak terbuka (badan 28,4 + pintu 1,6).
# blender -b --factory-startup --python tools/glb/build/aobo-cabinet-and-wardrobe.py -- <root> [A2 A1 A3 A4 C2]
import sys, os, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import _c123_cab as K
a = sys.argv[sys.argv.index('--') + 1:]; root = a[0]; which = a[1:] or ['A2', 'A1', 'A3', 'A4', 'C2']
D, t, dt, gap = .30, .016, .016, .003
DOORS = []
def shell(x0, z0, w, h, mk, d=D, shelf=False):   # kotak: atas, alas, 2 sisi, punggung (muka depan di y = -D/2)
    y0, y1 = D / 2 - d, D / 2
    K.box(x0, x0 + w, y0, y1, z0, z0 + t, mk); K.box(x0, x0 + w, y0, y1, z0 + h - t, z0 + h, mk)
    K.box(x0, x0 + t, y0, y1, z0 + t, z0 + h - t, mk); K.box(x0 + w - t, x0 + w, y0, y1, z0 + t, z0 + h - t, mk)
    K.box(x0 + t, x0 + w - t, y1 - .008, y1, z0 + t, z0 + h - t, mk, bev=0)
    if shelf: K.box(x0 + t, x0 + w - t, y0 + .01, y1 - .008, z0 + h / 2 - t / 2, z0 + h / 2 + t / 2, mk)
def cube(x0, z0, mk): shell(x0, z0, .4, .4, mk)
def wide(x0, z0): shell(x0, z0, .8, .4, 'green')
def a4(x0, z0):   # lemari 80 × 80: badan 28,4 + 2 pintu berengsel
    shell(x0, z0, .8, .8, 'green', d=D - dt, shelf=True)
    for side in (0, 1):
        xa, xb = x0 + side * .4 + gap / 2, x0 + (side + 1) * .4 - gap / 2
        p = K.box(xa, xb, -D / 2, -D / 2 + dt, z0 + gap / 2, z0 + .8 - gap / 2, 'green', bev=.0012)
        n = len(DOORS) + 1; DOORS.append(n)
        hx = xa if side == 0 else xb                      # engsel: pintu kiri di tepi kiri, pintu kanan di tepi kanan
        K.mover('pintu%d' % n, [p], (hx, -D / 2, z0), axis='y', amt=(-1.75 if side == 0 else 1.75), dur=1.0, order=1)
BUILD = {
    'A1': (lambda: cube(-.2, 0, 'green'), 'model-a1.glb'),
    'A3': (lambda: cube(-.2, 0, 'terang'), 'model-a3.glb'),
    'A2': (lambda: wide(-.4, 0), 'model.glb'),
    'A4': (lambda: a4(-.4, 0), 'model-a4.glb'),
    'C2': (lambda: (a4(-.8, 0), a4(0, 0), wide(-.8, .8), cube(0, .8, 'terang'), cube(.4, .8, 'terang'), a4(-.8, 1.2), a4(0, 1.2)), 'model-c2.glb'),
}
for v in which:
    K.reset(root); DOORS.clear()
    fn, fname = BUILD[v]; fn(); K.export('aobo-cabinet-and-wardrobe', fname)
