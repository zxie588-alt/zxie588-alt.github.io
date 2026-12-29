# Ricardo Xie: Engineering Portfolio

Portfolio of Ricardo (Zhicong) Xie, mechanical engineering student at the University of Auckland
(Master of Engineering Studies (Mechanical), University of Auckland, completing July 2027).

Live site: https://zxie588-alt.github.io/

CV: https://zxie588-alt.github.io/assets/resumes/Ricardo_Xie_CV.pdf

## Adding projects

Add the case study to `projects/` and one matching record to `data/projects.json`. The record
determines the title, categories, search keywords and cover. A project can be in more than one
category and use a different cover in each homepage collection. The `featured` list selects
prototype photos and films. The `assemblies` list selects the homepage CAD views.

Run `python scripts/build_catalog.py` from the repository root to update the catalogue,
homepage showcase and responsive image attributes on the project pages. When adding or
replacing images, run `node scripts/build_previews.cjs` with Sharp available, then run the
Python command again to pick up the new preview sizes. Commit the generated WebP files
under `assets/previews/` alongside the HTML. Original files still serve enlarged views.
Use `python scripts/build_catalog.py --check` to detect stale pages.
Add the public case-study URL to `sitemap.xml` when publishing a new page. GitHub Pages serves the
checked-in HTML, so it requires no build or JavaScript to display the project catalogue.

## Image delivery

GitHub Pages serves the images directly. On the public site, `assets/js/image-cdn.js` can
request an alternate copy from wsrv.nl if a visible image fails or stalls for 1.6 seconds.
Only public WebP variants under `assets/previews/` qualify. The backup receives the preview
URL without a referrer or cookies. Save-Data connections use it only on failure. The
script leaves the original links, videos, interactive models and CV on GitHub Pages.
Remove the image-cdn script tags from the HTML and catalogue template to disable it.

## Interactive models

Serve locally with `python -m http.server 8000 --bind 127.0.0.1`. Open
`http://127.0.0.1:8000/catalog.html?category=interactive` to test the 3D filter.
Append `#model-flex` to a viewer-enabled page for a direct link to the flexed exoskeleton.

For a new public model, put a display-only GLB and matching transparent WebP preview
in `assets/studio/`. Add the matching ID, project slug, camera direction and caption to
`models.js`. Set the project’s `viewer` field to the ID. Include the studio stylesheet,
module and a `data-model` link on the case study. The optional `extras.explode` vector
on each GLB node is a local displacement for the exploded view. All files published here
are downloadable, so keep private source assemblies and project archives outside the site.

The local renderer bundle uses Three.js 0.180.0 with OrbitControls, GLTFLoader and
MeshoptDecoder. To rebuild, install that release and esbuild 0.25.10 in a scratch
directory, copy `scripts/studio-vendor.js` there and run
`npx esbuild studio-vendor.js --bundle --format=esm --target=es2020 --minify --outfile=three.min.js`.
Copy the output to `assets/studio/` and keep its third-party notices in `LICENSES.txt`.

## Contact

zxie588@aucklanduni.ac.nz · https://www.linkedin.com/in/ricardo-xie-6394643b4/
