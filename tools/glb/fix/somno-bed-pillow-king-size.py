# C123 (26 Des 2026) · SOMNO bantal tidur King (91 × 61 × 17) — sama dengan somno-bed-pillow.py (lihat catatan di sana).
# blender -b --factory-startup --python tools/glb/fix/somno-bed-pillow-king-size.py -- <root>
import sys, os
a = sys.argv[sys.argv.index('--') + 1:]
sys.argv = sys.argv[:sys.argv.index('--') + 1] + [a[0], 'somno-bed-pillow-king-size', '.91', '.61', '.17']
exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'somno-bed-pillow.py'), encoding='utf8').read(), 'somno-bed-pillow.py', 'exec'))
