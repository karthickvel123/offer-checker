"""Render synthetic evaluation inputs; never generate model predictions.

Requires Pillow. Does not change the frozen synthetic-v1 dataset.
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import hashlib
import json
import textwrap

root = Path(__file__).resolve().parent.parent / 'evaluation' / 'challenges'
source = json.loads((root / 'source.json').read_text(encoding='utf-8'))
fonts = [Path('C:/Windows/Fonts/arial.ttf'), Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')]
font_path = next((p for p in fonts if p.exists()), None)
if font_path is None:
    raise SystemExit('Install Arial or DejaVu Sans before rendering fixtures.')
font = ImageFont.truetype(str(font_path), 30)
label = ImageFont.truetype(str(font_path), 20)
cases = []
for item in source['cases']:
    lines = []
    for paragraph in item['sourceText'].splitlines():
        lines.extend(textwrap.wrap(paragraph, width=42))
        lines.append('')
    im = Image.new('RGB', (900, max(700, 190 + len(lines) * 45)), 'white')
    draw = ImageDraw.Draw(im)
    draw.text((45, 35), 'SYNTHETIC INPUT / ' + item['id'], font=label, fill='#334155')
    for index, line in enumerate(lines):
        draw.text((45, 110 + index * 45), line, font=font, fill='#111827')
    path = root / (item['id'] + '.png')
    im.save(path)
    cases.append({**item, 'image': path.name,
                  'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                  'source': 'synthetic',
                  'settings': {'discount': 20000, 'minimum': 99900, 'inclusive': False,
                               'method': 'upi', 'currency': 'INR'}})
(root / 'manifest.json').write_text(json.dumps({**source, 'cases': cases}, indent=2) + '\n', encoding='utf-8')
print(f'Rendered {len(cases)} challenge inputs. No model calls or predictions generated.')
