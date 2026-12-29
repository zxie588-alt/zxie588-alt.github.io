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

## Video and model delivery

GitHub Pages is the primary source. On the live portfolio, `assets/studio/media.js`
can also fetch specific published assets from [jsDelivr](https://github.com/jsdelivr/jsdelivr/blob/master/Terms%20of%20Use.md).
Local previews and other hosts use their own files. The alternate route is only
for media used in the site itself. Keep private CAD, source footage and archives out.

- After a model request fails or stops receiving data for 2.4 seconds, the viewer
  tries the CDN. It checks the alternate GLB against the published SHA-256 digest,
  cancels the slower transfer and parses the model once.
- On playback failure or 2.6 seconds of buffering, the player first requests 32 bytes
  from the CDN to check range support, file length and format. It can then switch
  streams and request the same playback position. A failing CDN stream falls back
  to Pages. Save-Data and 2G skip speculative requests on both routes.

The CDN follows the public `main` branch and can lag behind a deployment. Use a new
filename when replacing a clip. Update the lists in `scripts/update_media.py` and run
`python scripts/update_media.py` to refresh the checks for published files.
Run `python scripts/update_media.py --check` and `python scripts/build_catalog.py --check`
before deploying.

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

The header opens a contact dialog with email, copy and LinkedIn actions. The
original contact link also works with JavaScript disabled. Keep the details in
`assets/js/connect.js` and the home page in sync when changing addresses.

## Likes

All pages share the `/` counter for this site's origin on [iine](https://iine.to/).
The client uses iine's published browser key and sends only the site path in the
request body. Reads are optional and begin after page load. Only a button click
can increment the counter. A confirmed like sets a local flag so further clicks
replay the animation. A visitor using a different browser can like again.
Local previews play the effect without sending any counter requests.
