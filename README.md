# House of Ruchika

Architecture portfolio of Ruchika Jadhav, featuring selected work from 2019–2025 in architecture, urban design, interiors and BIM.

**[Visit the live portfolio](https://sahiljadhav03.github.io/AR-portfolio/)** · [Watch the 15-second brand film](https://sahiljadhav03.github.io/AR-portfolio/assets/video/house-of-ruchika-architecture-ad.mp4)

## Explore the portfolio

- **Virasat** follows a heritage trail through Nashik in a 13-chapter, scroll-driven 3D walk. The scene progresses from a site-plan drawing to an animated model of the Godavari, its ghats and surrounding buildings.
- **Deiso Moss — Post Oak** includes an interactive tower model with full-tower and crown-detail views alongside the project drawings.
- **Selected Works** brings together project renders, drawings and studies. The downloadable portfolio PDF is available in the Contact section.

The Virasat model uses footprints and waterways traced from the thesis site plan. Its architectural details and landmark positions are interpretive.

## Run locally

From the repository root, run the following command with Python 3 installed.

```sh
python -m http.server 5173 --bind 127.0.0.1
```

Open [localhost:5173](http://127.0.0.1:5173/). Serve the site over HTTP so the browser can load JavaScript modules and the 3D scene data. The live site is served from the root of `main` through GitHub Pages.

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` and `css/style.css` | Page structure, typography and responsive layout |
| `js/main.js` and `js/projects.js` | Navigation, scroll interactions and project content |
| `js/nashik.js` and `js/nashik-details.js` | Virasat scene, architectural details and scroll camera |
| `assets/nashik/plan.json` | Site-plan geometry for the Virasat model |
| `js/deiso.js` and `js/skyline.js` | Interactive tower viewer and animated skyline |
| `assets/` | Project imagery, portfolio PDF, logos and brand film |

Built with HTML, CSS and JavaScript, using Three.js, GSAP and Lenis. The Virasat walk uses WebGL and includes a static preview for browsers without WebGL support.
