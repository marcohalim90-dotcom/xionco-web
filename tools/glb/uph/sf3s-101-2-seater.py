# SF3S 101 2 dudukan · 225.0 × 78 × 65 (xionco.shop) · C123 (26 Des 2026): dibangun ulang — lihat _sf101.py
# (rangka sandaran berjok yang hilang ditambahkan, bantal sandaran empuk miring, dudukan berwelt, alas kayu terang 10 cm).
import os, importlib.util


def build(U):
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_sf101.py')
    s = importlib.util.spec_from_file_location('uph_sf101', p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
    m.build_n(U, 2)
