"""Build the homepage collections and the complete project catalogue."""

import argparse
import html
import json
from pathlib import Path
import re
from responsive import responsive


ROOT = Path(__file__).resolve().parents[1]
START = '<!-- project-showcase:start -->'
END = '<!-- project-showcase:end -->'
HOME_LIMIT = 3


def escape(value):
    return html.escape(str(value), quote=True)


def poster_url(path):
    return path + '?v=metal2' if path == 'assets/studio/octo.webp' else path


def image(project, category=None, featured=False):
    cover = project.get('featuredImage') if featured else project.get('categoryImages', {}).get(category)
    cover = cover or project
    if 'image' not in cover:
        return f'<span class="project-art project-art-text" aria-hidden="true">{escape(project["label"].split(" · ")[0])}</span>'
    width, height = cover['size']
    return (f'<span class="project-art art-{escape(cover["fit"])}">'
            f'<img src="{escape(poster_url(cover["image"]))}" alt="{escape(cover["alt"])}" width="{width}" height="{height}" '
            'loading="lazy" decoding="async"></span>')


CUBE = '<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 9 5v10l-9 5-9-5V7ZM3 7l9 5 9-5M12 12v10"/></svg>'


def showcase_tile(item):
    title = escape(item['title'])
    caption = escape(item['caption'])
    url = f'projects/{escape(item["id"])}.html'
    cover = poster_url(f'assets/{escape(item["image"])}.webp')
    target = f'href="{url}"'
    action = 'Read about'
    badge = '<path d="M5 19 19 5M5 5h14v14"/>'
    if 'film' in item:
        film = escape(item['film'])
        target = (f'href="assets/{film}.mp4" data-film="{film.split("/")[-1]}" '
                  f'data-name="{title}" data-note="{escape(item["note"])}" data-project="{url}"')
        badge = '<path fill="currentColor" stroke="none" d="M6 3v18l15-9z"/>'
        action = 'Play'
    return f"""            <li class="reel">
              <div class="card-face">
                <a class="reel-picture" {target} aria-label="{action} {title}">
                  <img data-src="{cover}" loading="lazy" decoding="async" alt="{caption}">
                  <noscript><img src="{cover}" loading="lazy" alt="{caption}"></noscript>
                  <span><svg viewBox="0 0 24 24" aria-hidden="true">{badge}</svg></span>
                </a>
                <div class="reel-type">
                  <p>{caption}</p>
                  <h3><a href="{url}">{title} <span aria-hidden="true">↗</span></a></h3>
                </div>
              </div>
            </li>"""


def showcase_assembly(item, i):
    title, model = escape(item['title']), escape(item['model'])
    url = f'projects/{escape(item["id"])}.html'
    return f"""            <li class="model-scene" id="scene-{model}"{' hidden' if i else ''}>
              <div class="model-info">
                <h3>{title}</h3>
                <p>{escape(item['description'])}</p>
                <div class="scene-actions">
                  <a data-model="{model}" href="{url}">{CUBE}Open in 3D</a>
                  <a href="{url}">View project ↗</a>
                </div>
              </div>
              <div class="exhibit-frame">
                <button type="button" class="model-stage" aria-label="Explore {title} in 3D">
                  <img src="{model_poster(model)}" alt="{escape(item['caption'])}" loading="lazy" decoding="async">
                </button>
              </div>
            </li>"""


def model_poster(model):
    filename = 'steel-' + model if model in {'straight', 'flex'} else model
    return poster_url(f'assets/studio/{filename}.webp')


def model_switch(item, i):
    model = escape(item['model'])
    return (f'<button type="button" aria-pressed="{str(i == 0).lower()}" aria-controls="scene-{model}">'
            f'<img src="{model_poster(model)}" alt="" loading="lazy">{escape(item["short"])}</button>')


def project_card(project, *, heading='h3', category=None, featured=False, catalog=False):
    label = escape(project['label'])
    title = escape(project['title'])
    summary = escape(project['summary'])
    url = f'projects/{escape(project["id"])}.html'
    attributes = ''
    variants = ''
    viewer = ''
    if catalog and 'viewer' in project:
        viewer = (f'<a class="media-tag catalog-3d" data-model="{escape(project["viewer"])}" href="{url}" '
                  f'aria-label="View {title} in 3D">{CUBE}3D</a>')
    if catalog:
        groups = ' '.join(project['categories']) + (' interactive' if viewer else '')
        keywords = ' '.join(project.get('keywords', [])) + (' interactive 3D' if viewer else '')
        attributes = f' data-categories="{escape(groups)}" data-keywords="{escape(keywords)}"'
        variants = ''.join(f'\n            <template data-cover-for="{escape(group)}">{image(project, category=group)}</template>'
                           for group in project.get('categoryImages', {}))
    picture = image(project, category, featured)
    if not catalog and category == 'simulation':
        picture = (f'<div class="study-art" data-study="{escape(project["id"])}" aria-hidden="true">'
                   f'<canvas></canvas><template>{picture}</template><noscript>{picture}</noscript></div>')
    return f'''          <li class="project-tile"{attributes}>
            <div class="card-face">
              <a href="{url}" class="project-tile-link">
                {picture}
                <div class="project-tile-text">
                  <p class="project-tile-label">{label}</p>
                  <{heading}>{title}</{heading}>
                  <p>{summary}</p>
                </div>
              </a>{viewer}
            </div>{variants}
          </li>'''


def home_showcase(data):
    projects = data['projects']
    index = {p['id']: p for p in projects}
    home_categories = [c for c in data['categories'] if c.get('home')]
    contents = []
    for category in home_categories:
        key = category['id']
        title = escape(category['title'])
        project_list = [p for p in projects if key in p['categories']]
        highlights = [index[i] for i in category['highlights']] if 'highlights' in category else project_list
        cards = '\n'.join(project_card(p, heading='h4', category=key) for p in highlights[:HOME_LIMIT])
        contents.append(f'''        <section class="collection" id="work-{key}" aria-labelledby="collection-{key}">
          <div class="collection-heading">
            <h3 id="collection-{key}">{title}</h3>
            <a class="section-more" href="catalog.html?category={key}">All {len(project_list)} studies ↗</a>
          </div>
          <ul class="project-tiles">\n{cards}\n          </ul>
        </section>''')

    cards = '\n'.join(showcase_tile(item) for item in data['featured'])
    assemblies = '\n'.join(showcase_assembly(item, i) for i, item in enumerate(data['assemblies']))
    switches = '\n              '.join(model_switch(item, i) for i, item in enumerate(data['assemblies']))
    collections = '\n\n'.join(contents)
    return f'''      <section class="section showcase" id="projects" aria-labelledby="project-heading">
        <div class="collection featured-collection" data-project-rail>
          <div class="collection-heading">
            <h2 id="project-heading">Prototypes <span>in action</span></h2>
            <div class="rail-controls" hidden>
              <button type="button" data-rail-step="-1" aria-controls="featured-track" aria-label="Previous featured projects"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg></button>
              <button type="button" data-rail-step="1" aria-controls="featured-track" aria-label="Next featured projects"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></button>
            </div>
          </div>
          <ul class="project-rail" id="featured-track" tabindex="0" aria-label="Featured project cards">
{cards}
          </ul>
          <div class="reel-meter" aria-hidden="true"><i></i></div>
        </div>

        <section class="collection assembly-gallery" id="work-cad" aria-labelledby="collection-cad">
          <div class="showroom" data-view="{escape(data['assemblies'][0]['model'])}">
            <canvas class="drift" aria-hidden="true"></canvas>
            <div class="model-head">
              <h2 id="collection-cad">{CUBE}3D assemblies</h2>
              <a class="section-more" href="catalog.html?category=interactive">All interactive projects ↗</a>
            </div>
            <ul class="model-scenes" aria-live="polite">
{assemblies}
            </ul>
            <div class="model-switches" role="group" aria-label="Choose an assembly">
              {switches}
            </div>
            <button type="button" class="motion-key" aria-label="Pause rotation" hidden>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>
            </button>
          </div>
        </section>

{collections}

        <div class="showcase-end"><a class="button secondary" href="catalog.html">Explore all {len(projects)} projects ↗</a></div>
      </section>'''


def catalog_page(data, home):
    projects = data['projects']
    navigation = home[home.index('    <header class="site-header">'):home.index('    <main id="main">')]
    navigation = navigation.replace('<a href="catalog.html">Projects</a>', '<a href="catalog.html" class="nav-current" aria-current="page">Projects</a>')
    for section in ('fit', 'experience', 'contact'):
        navigation = navigation.replace(f'href="#{section}"', f'href="index.html#{section}"')
    footer = home[home.index('    <footer class="footer'):home.index('  </body>')]
    categories = ['          <button type="button" data-category="all" aria-pressed="true">All projects</button>']
    categories.append('          <button type="button" data-category="interactive" aria-pressed="false">Interactive 3D</button>')
    for c in data['categories']:
        categories.append(f'          <button type="button" data-category="{escape(c["id"])}" aria-pressed="false">{escape(c["title"])}</button>')
    controls = '\n'.join(categories)
    cards = '\n'.join(project_card(p, catalog=True) for p in projects)
    return f'''<!doctype html>
<html lang="en-NZ">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Project catalogue | Ricardo Xie</title>
    <meta name="description" content="Explore Ricardo Xie's mechanical engineering catalogue, including CAD models, physical prototypes, simulations and practical engineering projects.">
    <link rel="canonical" href="https://zxie588-alt.github.io/catalog.html">
    <link rel="icon" href="favicon.svg" type="image/svg+xml">
    <script src="assets/js/theme.js?v=orbit1"></script>
    <script defer fetchpriority="low" src="assets/js/details.js?v=tilt1"></script>
    <script defer src="assets/js/connect.js?v=1"></script>
    <script async src="assets/js/image-cdn.js?v=1"></script>
    <script type="module" src="assets/studio/media.js?v=1"></script>
    <script src="assets/js/collections.js" defer></script>
    <link rel="stylesheet" href="styles.css">
    <link rel="stylesheet" href="portfolio.css?v=3">
    <link rel="stylesheet" href="collections.css?v=3">
    <link rel="stylesheet" href="assets/field/dec.css?v=1">
    <link rel="stylesheet" href="assets/studio/studio.css?v=metal2">
    <link rel="stylesheet" href="assets/studio/spectrum.css?v=connect1">
    <script type="module" src="assets/studio/studio.js?v=media1"></script>
  </head>
  <body class="portfolio-catalog">
    <a class="skip-link" href="#main">Skip to content</a>
{navigation}    <main id="main" class="section catalog" data-catalog>
      <header class="catalog-intro">
        <p class="eyebrow">Ricardo Xie · Engineering portfolio</p>
        <h1>Project catalogue</h1>
        <p class="lead">Search by mechanism, software or test method. Projects can appear in more than one category.</p>
      </header>

      <div class="catalog-controls" hidden>
        <form class="catalog-search" role="search" aria-label="Search the project catalogue">
          <label for="project-query">Search projects</label>
          <div class="search-row"><input type="search" name="q" id="project-query" placeholder="Try “cable”, “CFD” or “Fusion”" autocomplete="off">
          <button type="button" class="button secondary" data-catalog-reset>Reset</button></div>
        </form>
        <div class="catalog-filters" role="group" aria-label="Filter projects by category">
{controls}
        </div>
      </div>

      <p class="catalog-count" role="status" id="catalog-count">{len(projects)} projects</p>
      <div class="catalog-empty" hidden><h2>No projects found</h2><p>Try a shorter search or choose a different category.</p></div>
      <ul class="project-tiles catalog-results" aria-label="Projects" aria-describedby="catalog-count">
{cards}
      </ul>
      <div class="catalog-more" hidden><button type="button" class="button secondary">Show more projects</button></div>
    </main>
{footer}  </body>
</html>
'''


def validate(data):
    projects = data['projects']
    by_id = {p['id']: p for p in projects}
    categories = {c['id'] for c in data['categories']}
    pages = {p.stem for p in (ROOT / 'projects').glob('*.html')}
    if len(by_id) != len(projects) or set(by_id) != pages:
        raise ValueError(f'One record per project page is required. Unmatched: {set(by_id) ^ pages}')
    for item in data['featured'] + data['assemblies']:
        if item['id'] not in by_id:
            raise ValueError(f'Unknown project {item["id"]}')
        for field, suffix in [('image', '.webp'), ('film', '.mp4')]:
            if field in item and not (ROOT / 'assets' / (item[field]+suffix)).is_file():
                raise ValueError(f'Missing {field} for {item["id"]}')
    for item in projects + data['assemblies']:
        model = item.get('viewer') or item.get('model')
        if model in {'flex', 'straight'}:
            model = 'steel-' + model
        if model and not all((ROOT / 'assets/studio' / (model+ext)).is_file() for ext in ['.glb', '.webp']):
            raise ValueError(f'Missing 3D assets for {model}')
    for p in projects:
        if not p['categories'] or set(p['categories']) - categories:
            raise ValueError(f'Invalid categories on {p["id"]}')
        for cover in [p, p.get('featuredImage', {}), *p.get('categoryImages', {}).values()]:
            if 'image' in cover and (not (ROOT / cover['image']).is_file() or len(cover['size']) != 2):
                raise ValueError(f'Invalid cover on {p["id"]}')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check the existing generated pages without writing.')
    args = parser.parse_args()
    data = json.loads((ROOT / 'data/projects.json').read_text('utf-8'))
    validate(data)
    index = ROOT / 'index.html'
    home = index.read_text('utf-8')
    region = re.compile(re.escape(START) + r'.*?' + re.escape(END), flags=re.S)
    updated, matches = region.subn(lambda _: START + '\n' + home_showcase(data) + '\n      ' + END, home)
    if matches != 1:
        raise ValueError('The homepage needs one generated project showcase region.')
    updated = re.sub(r'View all [0-9]+ projects', f'View all {len(data["projects"])} projects', updated)
    outputs = {index: updated, ROOT / 'catalog.html': catalog_page(data, updated)}
    for path in (ROOT / 'projects').glob('*.html'):
        outputs[path] = path.read_text('utf-8')
    for path, rendered in outputs.items():
        rendered = responsive(rendered, path)
        if args.check:
            if not path.is_file() or path.read_text('utf-8') != rendered:
                raise SystemExit(f'{path.name} is out of date. Run scripts/build_catalog.py.')
        elif not path.is_file() or path.read_text('utf-8') != rendered:
            path.write_text(rendered, encoding='utf-8', newline='\n')
    print(f'{len(data["projects"])} projects across {len(data["categories"])} categories.')


if __name__ == '__main__':
    main()
