# Ruchika Jadhav — portfolio site

A static site (no build step). Content comes from *Ar. Ruchika Jadhav Portfolio.pdf*; the look is its own: warm paper, vermilion ink, maroon heritage.

## Run it locally

The 3D scene loads JSON and ES modules, so the site has to be served over HTTP. Opening `index.html` directly from disk won't work.

```powershell
python -m http.server 5173 --directory ruchika-portfolio
```

Then open http://localhost:5173.

## Deploy

Upload the `ruchika-portfolio` folder as it is to any static host: Netlify (drag and drop), GitHub Pages, Vercel or Cloudflare Pages. No server code is needed.

## What's where

| Path | What it is |
|---|---|
| `index.html` | Every section: hero, intro, thesis walk, work index, about, contact |
| `css/style.css` | All styling. Colour tokens are at the top (`--red`, `--maroon`, `--ochre` …) |
| `js/main.js` | Smooth scroll (Lenis), GSAP scroll animations, hero drawing, work index, project sheet |
| `js/nashik.js` | The Three.js model of the Nashik precinct and the 13-chapter scroll camera |
| `js/projects.js` | **Edit this to change project text and images** |
| `assets/nashik/plan.json` | Building footprints, river, ghats and trail, traced from the site plan on PDF p.7 |
| `assets/img/` | Images cropped from the PDF (`ink-*` = red duotones for the hero, `landmark-*` = p.9 callouts) |

## The 3D thesis walk

The model is not freehand. The colour-coded site plan on p.7 was segmented by colour into:

- 227 building footprints: heritage maroon, trail-front ochre, existing white
- the Godavari
- the ghats

These are extruded into 3D. The heritage trail is a hand-traced centreline with the original's width.

On top of that, a few pieces are modelled by hand:

- shikharas at Kalaram, Naroshankar and Gore Ram
- small shrine domes
- the Ramkund lamp tower and pavilion
- the tree clump

Scrolling runs these chapters:

- The plan starts as a line drawing.
- The river fills and the ghats colour in.
- The city rises outward from the river.
- The trail draws itself from its start at the east fork through seven landmarks (from the p.9 callouts).
- An overview shows the eight design-strategy sketches.
- At dusk, lamps light along the trail and diyas float on the river.

Landmark positions follow the p.9 axonometric callouts but are approximate. Change the `px` values in `STOPS` at the top of `js/nashik.js` to move them.

In the browser console, `__site.go(0.5)` jumps halfway through the walk, which is handy for tweaking.

## Things to check with Ruchika

- **Internship dates:** the CV says *Jun 2023 – Nov 2024* for the Architecture Intern role. That overlaps the Dec 2023 junior designer role, so it may be a typo. The site shows it as written.
- **Phone number** is left off the public site on purpose. Email, LinkedIn and Instagram are linked. Add it in the contact section if she wants it.
- **References** (other people's phone numbers and emails) from the CV are not on the site.
- The full PDF is downloadable from the contact section (`assets/Ruchika-Jadhav-Portfolio.pdf`, 9 MB).
