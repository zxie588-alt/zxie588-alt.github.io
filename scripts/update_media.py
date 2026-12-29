"""Refresh the delivery checks for the portfolio's published models and clips."""
import argparse
import base64
import hashlib
from pathlib import Path
import re
import json

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / 'assets/studio/media.js'
# Keep this list explicit. Private experiments and unused CAD versions stay out.
MODELS = """steel-flex steel-flex-lite steel-straight steel-straight-lite
octo octo-lite payload jellyfish jellyfish-lite rig sensor ventilation kit hub""".split()
CLIPS = """catapult/demonstration.mp4 field/squid.mp4 lab/air-sampling.mp4
lab/filter-rinse.mp4 lab/jellyfish-tank.mp4 lab/meter-check.mp4 lab/radio-control.mp4
lab/tank-turn.mp4 studio/assembly-lite.mp4 studio/assembly-lite.webm
studio/assembly.mp4 studio/midnight.webm studio/reels/air-sampling.mp4
studio/reels/jellyfish-tank.mp4 studio/reels/meter-check.mp4
studio/reels/radio-control.mp4 studio/reels/squid.mp4""".split()


def index():
    models, films = {}, {}
    for name in sorted(MODELS):
        path = f'assets/studio/{name}.glb'
        data = (ROOT / path).read_bytes()
        if data[:4] != b'glTF' or len(data) != int.from_bytes(data[8:12], 'little'):
            raise ValueError(path)
        models['/' + path] = 'sha256-' + base64.b64encode(hashlib.sha256(data).digest()).decode()
    for name in sorted(CLIPS):
        path = f'assets/{name}'
        with (ROOT / path).open('rb') as fh:
            head = fh.read(8)
        if head[4:] != b'ftyp' and head[:4] != b'\x1aE\xdf\xa3':
            raise ValueError(path)
        films['/' + path] = (ROOT / path).stat().st_size
    return (f'const models = {json.dumps(models, indent=2)};\n'
            f'const films = {json.dumps(films, indent=2)};')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    old = JS.read_text(encoding='utf-8')
    new, n = re.subn(r'(?<=// BEGIN media index\n).*?(?=\n// END media index)', index(), old, flags=re.S)
    if n != 1:
        raise ValueError('Missing media index markers')
    if args.check and new != old:
        raise SystemExit('Run python scripts/update_media.py')
    if old != new:
        JS.write_text(new, encoding='utf-8', newline='\n')
    print(f'Checked {len(MODELS)} active models and {len(CLIPS)} video files.')
