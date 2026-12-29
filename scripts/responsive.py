"""Attach local image variants to the existing markup without changing original links."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
PREVIEWS = ROOT / 'assets' / 'previews'
SOURCE = re.compile(r' (data-)?(poster|src)="(\.\./)?(assets/[^"?]+\.(?:jpg|png|webp))(?:\?[^"]*)?"')
GENERATED = re.compile(r' (?:data-)?srcset="[^"]*assets/previews/[^"]*"(?: sizes="[^"]*")?')


def versions(filename, prefix):
    stem = Path(filename).relative_to('assets').with_suffix('')
    directory = PREVIEWS / stem.parent
    for candidate in directory.glob(stem.name + '-*.webp'):
        width = candidate.stem[len(stem.name) + 1:]
        if width.isdecimal():
            yield int(width), prefix + candidate.relative_to(ROOT).as_posix()


def responsive(html, page):
    """Run after generating the collection, including category-specific template covers."""
    detail = page.parent.name == 'projects'
    number = 0

    def update(match):
        nonlocal number
        tag = GENERATED.sub('', match.group())
        source = SOURCE.search(tag)
        if not source or 'srcset=' in tag:
            return tag
        deferred, attr, prefix, filename = source.groups()
        prefix = prefix or ''
        if attr == 'poster':
            # Video posters have no srcset. Remember the full-size source for the next build.
            if filename.startswith('assets/previews/'):
                return tag
            options = sorted(versions(filename, prefix))
            choices = [url for width, url in options if 400 <= width <= 768]
            if not choices:
                return tag
            original = ' data-poster="' + prefix + filename + '"'
            tag = re.sub(r' (?:data-)?poster="[^"]*"', '', tag)
            return tag[:-1] + original + ' poster="' + choices[-1] + '">'

        number += 1
        # The opening animation zooms in. Keep the original for the larger view.
        if filename.endswith('/steel-flex-open.webp'):
            small = 'assets/previews/studio/steel-flex-open-768.webp'
            return (tag[:-1] + f' srcset="{small} 768w, {filename} 1281w"'
                    ' sizes="(max-width:720px) 90vw, 1040px">')
        lead = detail and number == 1
        if detail and not lead and 'loading=' not in tag and 'fetchpriority=' not in tag:
            tag = tag[:-1] + ' loading="lazy">'
        if lead and 'loading=' not in tag and 'fetchpriority=' not in tag:
            tag = tag[:-1] + ' fetchpriority="high">'
        nearby = html[max(0, match.start()-180):match.start()]
        switch = 'aria-controls="scene-' in nearby and 'alt=""' in tag
        if switch:
            low, high, slot = 128, 128, '56px'
        elif page.name == 'catalog.html':
            low, high, slot = 400, 768, '(max-width:520px) 90vw, (max-width:820px) 45vw, 400px'
        elif detail and filename.endswith('/payload.webp'):
            low, high, slot = 256, 768, '(max-width:700px) 100px, 238px'
        elif detail:
            low, high = 400, 1120
            desktop = '960px' if 'project-image' in tag else '760px' if lead else '560px'
            slot = '(max-width:700px) 91vw, ' + desktop
        else:
            low, high = 400, 768
            slot = '(max-width:720px) 90vw, ' + ('740px' if 'model-stage' in nearby else '440px')

        variants = [(w, url) for w, url in sorted(versions(filename, prefix)) if low <= w <= high]
        if not variants:
            return tag
        # Keep high-resolution plots, measurements and drawings available for dense screens.
        native = re.search(r' width="(\d+)"', tag)
        if detail and native and not filename.endswith('/payload.webp'):
            width = int(native.group(1))
            if width > variants[-1][0] and (variants[-1][0] < 680 or
                    re.search(r'scope|certificate|_cfd_|wing_|bom_|results|diagram|profile|heights|schematic', filename)):
                variants.append((width, prefix + filename))
        candidates = ', '.join(f'{url} {width}w' for width, url in variants)
        key = 'data-srcset' if deferred else 'srcset'
        sizes = ''
        if len(variants) > 1:
            if 'loading="lazy"' in tag:
                slot = 'auto, ' + slot
            sizes = f' sizes="{slot}"'
        return tag[:-1] + f' {key}="{candidates}"{sizes}>'

    return re.sub(r'<(?:img|video)\b[^>]*>', update, html)
