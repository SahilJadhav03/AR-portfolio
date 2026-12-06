import { PROJECTS } from './projects.js';

const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = matchMedia('(max-width: 760px)').matches || matchMedia('(pointer: coarse)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------------- smooth scroll ---------------- */
let lenis = null;
if (!reduce && window.Lenis) {
  lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
// console helper: __site.go(0.5) jumps to 50% through the thesis walk
window.__site = {
  lenis,
  go(p) {
    const t = document.querySelector('#thesis');
    const y = t.offsetTop + p * (t.offsetHeight - innerHeight);
    lenis ? lenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
    return y;
  },
};
const scrollToEl = (el) => {
  if (!el) return;
  if (lenis) lenis.scrollTo(el, { duration: 1.8 });
  else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  if (id.length < 2) { e.preventDefault(); scrollToEl(document.body); return; }
  const el = document.querySelector(id);
  if (el) { e.preventDefault(); scrollToEl(el); }
});

/* ---------------- split text ---------------- */
function splitWords(el) {
  const frag = document.createDocumentFragment();
  for (const node of [...el.childNodes]) {
    if (node.nodeType === 3) {
      node.textContent.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        const w = document.createElement('span'); w.className = 'w';
        const i = document.createElement('span'); i.textContent = part;
        w.appendChild(i); frag.appendChild(w);
      });
    } else {
      const w = document.createElement('span'); w.className = 'w';
      w.appendChild(node.cloneNode(true)); frag.appendChild(w);
    }
  }
  el.textContent = '';
  el.appendChild(frag);
}
$$('.split').forEach((el) => {
  splitWords(el);
  if (reduce) return;
  gsap.from($$('.w > *', el), {
    yPercent: 115, rotate: 3, duration: 1.1, ease: 'power4.out', stagger: 0.045,
    scrollTrigger: { trigger: el, start: 'top 86%' },
  });
});

/* ---------------- hero ---------------- */
const hero = $('.hero');
const inks = $$('.ink', hero);
const scrawlPaths = $$('.scrawl__ink path', hero);
const scribbles = $$('.scribbles path', hero);

function prepStroke(p) {
  const len = p.getTotalLength();
  p.style.strokeDasharray = `${len} ${len}`;
  p.style.strokeDashoffset = len;
  return len;
}

function heroIntro() {
  if (reduce) {
    gsap.set([...inks, ...$$('[data-reveal]')], { opacity: 1 });
    return;
  }
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  scribbles.forEach((p) => prepStroke(p));
  const lens = scrawlPaths.map((p) => (p.classList.contains('dot') ? 0 : prepStroke(p)));
  gsap.set(scrawlPaths.filter((p) => p.classList.contains('dot')), { opacity: 0 });

  tl.to(inks, { opacity: 1, scale: 1, duration: 1.3, stagger: { each: 0.07, from: 'random' } }, 0)
    .to(scribbles, { strokeDashoffset: 0, duration: 2.6, ease: 'power2.inOut', stagger: 0.18 }, 0.15);
  let t = 0.55;
  scrawlPaths.forEach((p, i) => {
    if (p.classList.contains('dot')) { tl.to(p, { opacity: 1, duration: 0.05 }, t); t += 0.08; return; }
    const d = 0.18 + lens[i] / 1100;
    tl.to(p, { strokeDashoffset: 0, duration: d, ease: 'power1.inOut' }, t);
    t += d * 0.72;
  });
  tl.to($$('[data-reveal]', hero), { opacity: 1, y: 0, duration: 0.9, stagger: 0.08 }, 0.9);
}
gsap.set(inks, { opacity: 0, scale: 0.94 });
gsap.set($$('[data-reveal]', hero), { y: 14 });

// mouse parallax (x/y) + scroll parallax (yPercent) are separate transform channels
if (!reduce && !isMobile) {
  const movers = inks.map((el) => ({ d: parseFloat(el.dataset.depth || 1), x: gsap.quickTo(el, 'x', { duration: 1.2, ease: 'power3' }), y: gsap.quickTo(el, 'y', { duration: 1.2, ease: 'power3' }) }));
  const scrawlX = gsap.quickTo('.scrawl svg', 'x', { duration: 1.4, ease: 'power3' });
  hero.addEventListener('pointermove', (e) => {
    const mx = e.clientX / innerWidth - 0.5, my = e.clientY / innerHeight - 0.5;
    movers.forEach((m) => { m.x(mx * 34 * m.d); m.y(my * 26 * m.d); });
    scrawlX(mx * -10);
  });
}
if (!reduce) {
  const st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  inks.forEach((el) => gsap.to(el, { yPercent: -70 * parseFloat(el.dataset.depth || 1), ease: 'none', scrollTrigger: st }));
  gsap.to('.scrawl', { yPercent: -28, opacity: 0.15, ease: 'none', scrollTrigger: st });
  gsap.to('.scribbles', { opacity: 0, ease: 'none', scrollTrigger: st });
  gsap.to('.hero__name, .hero__kicker', { y: -80, opacity: 0, ease: 'none', scrollTrigger: { ...st, end: '60% top' } });
}

/* ---------------- loader ---------------- */
const loader = $('.loader');
const pctEl = $('.loader__pct');
const lineEl = $('.loader__line');
const waitImg = (img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = r; }));
const tasks = [document.fonts ? document.fonts.ready : Promise.resolve(), ...inks.map(waitImg)];
let done = 0;
const shown = { v: 0 };
const bump = () => {
  done++;
  gsap.to(shown, {
    v: done / tasks.length, duration: 0.4, overwrite: true,
    onUpdate: () => { lineEl.style.setProperty('--p', shown.v); pctEl.textContent = String(Math.round(shown.v * 100)).padStart(3, '0'); },
  });
};
tasks.forEach((p) => p.then(bump));
Promise.race([Promise.all(tasks), new Promise((r) => setTimeout(r, 4500))]).then(() => {
  setTimeout(() => {
    loader.classList.add('is-done');
    heroIntro();
    ScrollTrigger.refresh();
  }, 450);
});

/* ---------------- thesis: 3D scroll story ---------------- */
const thesis = $('#thesis');
const sticky = $('.thesis__sticky', thesis);
const navMark = $('.nav__mark');
const contact = $('#contact');
const chapters = $$('.chapter', thesis);
const rail = $('.hud__rail', thesis);
const legend = $('.legend', thesis);
const progressBar = $('.thesis__progress', thesis);
const north = $('.hud__north svg', thesis);
const N = chapters.length;
chapters.forEach(() => rail.appendChild(document.createElement('li')));
const ticks = [...rail.children];

let nashik = null;
let thesisP = 0;
let lastActive = -2;
let mapFeather = null;

function updateNavMark() {
  const logo = navMark.getBoundingClientRect();
  const y = (logo.top + logo.bottom) / 2;
  const contactBounds = contact.getBoundingClientRect();
  const dusk = sticky.classList.contains('is-dusk') && !thesis.classList.contains('no-webgl');
  const darkBounds = dusk ? sticky.getBoundingClientRect() : null;
  navMark.classList.toggle('is-dark', (contactBounds.top <= y && y < contactBounds.bottom) ||
    (darkBounds !== null && darkBounds.top <= y && y < darkBounds.bottom));
}

addEventListener('scroll', updateNavMark, { passive: true });
addEventListener('resize', updateNavMark);

function setChapterUI(p) {
  const c = p * N;
  const feather = Math.max(0, 1 - c / 0.9) * 26;
  if (mapFeather !== feather) {
    sticky.style.setProperty('--map-feather', `${feather}%`);
    mapFeather = feather;
  }
  const i = Math.min(N - 1, Math.floor(c));
  const f = c - i;
  const active = i === 0 ? (c < 0.86 ? 0 : -1) : f > 0.16 ? i : -1;
  if (active !== lastActive) {
    chapters.forEach((el, k) => el.classList.toggle('is-active', k === active));
    lastActive = active;
  }
  ticks.forEach((t, k) => { t.classList.toggle('is-past', k < i); t.classList.toggle('is-active', k === i); });
  legend.classList.toggle('is-on', c > 2.25 && c < 11.2);
  sticky.classList.toggle('is-dusk', c > 11.55);
  updateNavMark();
  progressBar.style.setProperty('--p', p.toFixed(4));
}

ScrollTrigger.create({
  trigger: thesis, start: 'top top', end: 'bottom bottom',
  onUpdate: (self) => { thesisP = self.progress; nashik && nashik.setProgress(thesisP); setChapterUI(thesisP); },
});
ScrollTrigger.create({
  trigger: thesis, start: 'top bottom', end: 'bottom top',
  onToggle: (self) => { if (!nashik) return; self.isActive ? nashik.start() : nashik.stop(); },
});
setChapterUI(0);

// rail ticks jump to their chapter
ticks.forEach((t, k) => {
  t.style.pointerEvents = 'auto'; t.style.cursor = 'pointer';
  t.addEventListener('click', () => {
    const top = thesis.offsetTop + ((k + 0.5) / N) * (thesis.offsetHeight - innerHeight);
    lenis ? lenis.scrollTo(top, { duration: 2 }) : scrollTo({ top, behavior: 'smooth' });
  });
});

(async () => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) throw new Error('no webgl2');
    const { createNashik } = await import('./nashik.js');
    nashik = await createNashik({
      canvas: $('.thesis__canvas', thesis),
      labelsEl: $('.thesis__labels', thesis),
      isMobile,
    });
    nashik.setProgress(thesisP);
    const r = thesis.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) nashik.start();
    addEventListener('resize', () => nashik.resize());
    gsap.ticker.add(() => { if (north) north.style.transform = `rotate(${-nashik.heading()}deg)`; });
  } catch (err) {
    console.warn('3D scene unavailable:', err);
    thesis.classList.add('no-webgl');
    updateNavMark();
  }
})();

/* ---------------- work index ---------------- */
const list = $('.index');
const peek = $('.peek');
const peekImg = $('img', peek);
list.innerHTML = PROJECTS.map((p, i) => `
  <li class="row${p.feature ? ' row--feature' : ''}" data-cat="${p.cat}">
    <button class="row__btn" data-id="${p.id}" aria-haspopup="dialog">
      <span class="row__num">${String(i + 1).padStart(2, '0')}</span>
      <span class="row__title">${p.title}${p.feature ? '<i class="badge">3D walk</i>' : ''}${p.sub ? `<small>${p.sub}</small>` : ''}</span>
      <span class="row__cat">${p.catLabel}</span>
      <span class="row__loc">${p.loc}</span>
      <span class="row__arrow" aria-hidden="true">→</span>
    </button>
  </li>`).join('');

// preload covers lazily on first hover of the list
let coversLoaded = false;
list.addEventListener('pointerenter', () => {
  if (coversLoaded) return; coversLoaded = true;
  PROJECTS.forEach((p) => { const im = new Image(); im.src = `assets/img/${p.cover}.webp`; });
});
const px = gsap.quickTo(peek, 'x', { duration: 0.55, ease: 'power3' });
const py = gsap.quickTo(peek, 'y', { duration: 0.55, ease: 'power3' });
gsap.set(peek, { xPercent: -50, yPercent: -50 });
list.addEventListener('pointermove', (e) => { px(e.clientX + 170); py(e.clientY); });
$$('.row__btn', list).forEach((btn) => {
  const p = PROJECTS.find((x) => x.id === btn.dataset.id);
  btn.addEventListener('pointerenter', () => { peekImg.src = `assets/img/${p.cover}.webp`; peek.classList.add('is-on'); gsap.to(peek, { scale: 1, duration: 0.4 }); });
  btn.addEventListener('pointerleave', () => { peek.classList.remove('is-on'); gsap.to(peek, { scale: 0.85, duration: 0.3 }); });
  btn.addEventListener('click', () => openSheet(p.id, btn));
});
if (!reduce) {
  gsap.from($$('.row', list), { y: 40, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.05, scrollTrigger: { trigger: list, start: 'top 85%' } });
}

// filters
$$('.filters button').forEach((b) => b.addEventListener('click', () => {
  $$('.filters button').forEach((x) => x.classList.toggle('is-on', x === b));
  const f = b.dataset.filter;
  const rows = $$('.row', list);
  rows.forEach((r) => r.classList.toggle('is-hidden', !(f === 'all' || r.dataset.cat === f)));
  const vis = rows.filter((r) => !r.classList.contains('is-hidden'));
  if (!reduce) gsap.fromTo(vis, { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.04, ease: 'power3.out' });
  ScrollTrigger.refresh();
}));

/* ---------------- project sheet ---------------- */
const sheet = $('.sheet');
const panel = $('.sheet__panel', sheet);
let current = -1, opener = null;
let disposeTower = null;

function clearTower() {
  disposeTower?.();
  disposeTower = null;
}

function fillSheet(idx) {
  clearTower();
  const p = PROJECTS[idx];
  current = idx;
  $('.sheet__meta', sheet).textContent = `${String(idx + 1).padStart(2, '0')} / ${p.catLabel}`;
  $('.sheet__title', sheet).textContent = p.title;
  $('.sheet__place', sheet).textContent = [p.sub, p.loc].filter(Boolean).join(' — ');
  const meta = Object.entries(p.meta || {});
  $('.sheet__body', sheet).innerHTML = `<p>${p.lead}</p>${p.body.map((t) => `<p>${t}</p>`).join('')}${meta.length ? `<dl>${meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}`;
  const gallery = $('.sheet__gallery', sheet);
  gallery.innerHTML = p.images.map(([src, kind]) =>
    `<figure class="${kind === 'wide' ? 'is-wide' : kind === 'third' ? 'is-third' : ''}"><img src="assets/img/${src}.webp" alt="${p.title} — ${src.replace(/-/g, ' ')}" loading="lazy"></figure>`).join('')
    + (p.cta ? `<a class="cta" href="${p.cta.href}" data-close>${p.cta.label} <span>→</span></a>` : '');
  if (p.id === 'deiso') {
    gallery.insertAdjacentHTML('afterbegin', `
      <section class="tower-viewer" aria-labelledby="tower-title">
        <div class="tower-viewer__header">
          <h3 id="tower-title">Explore the tower in 3D</h3>
          <div class="tower-viewer__controls mono" aria-label="Model views">
            <button type="button" data-view="tower" aria-pressed="true" disabled>Full tower</button>
            <button type="button" data-view="crown" aria-pressed="false" disabled>Crown detail</button>
            <button type="button" data-view="reset" disabled>Reset view</button>
          </div>
        </div>
        <div class="tower-viewer__stage">
          <p class="tower-viewer__status mono" role="status">Loading 3D model…</p>
        </div>
        <p class="tower-viewer__caption">Drag to orbit. Pinch or use + and − to zoom. Use arrow keys when the model is focused. Model interpreted from the portfolio drawings.</p>
      </section>`);
    const viewer = $('.tower-viewer', gallery);
    let cancelled = false;
    let unmount;
    disposeTower = () => { cancelled = true; unmount?.(); };
    import('./deiso.js').then(({ mountTower }) => {
      if (!cancelled && viewer.isConnected) unmount = mountTower(viewer);
    }).catch(() => {
      if (!cancelled) $('.tower-viewer__status', viewer).textContent = '3D is unavailable. The project drawings are below.';
    });
  }
  panel.scrollTop = 0;
  if (!reduce) gsap.from($$('.sheet__head > *, .sheet__body > *, .sheet__gallery > *', sheet), { y: 24, opacity: 0, duration: 0.7, stagger: 0.04, ease: 'power3.out', delay: 0.1 });
}
function openSheet(id, from) {
  opener = from || null;
  fillSheet(PROJECTS.findIndex((p) => p.id === id));
  sheet.hidden = false;
  lenis && lenis.stop();
  document.documentElement.style.overflow = 'hidden';
  requestAnimationFrame(() => { sheet.classList.add('is-open'); $('.sheet__close', sheet).focus({ preventScroll: true }); });
}
function closeSheet(then) {
  sheet.classList.remove('is-open');
  setTimeout(() => {
    clearTower();
    sheet.hidden = true;
    document.documentElement.style.overflow = '';
    lenis && lenis.start();
    opener && opener.focus({ preventScroll: true });
    then && then();
  }, reduce ? 0 : 650);
}
sheet.addEventListener('click', (e) => {
  const c = e.target.closest('[data-close]');
  if (c) {
    e.preventDefault(); e.stopPropagation();
    const href = c.getAttribute('href');
    closeSheet(href ? () => scrollToEl(document.querySelector(href)) : null);
  }
  const s = e.target.closest('[data-step]');
  if (s) fillSheet((current + Number(s.dataset.step) + PROJECTS.length) % PROJECTS.length);
});
addEventListener('keydown', (e) => {
  if (sheet.hidden || e.defaultPrevented) return;
  if (e.key === 'Escape') closeSheet();
  if (e.key === 'ArrowRight') fillSheet((current + 1) % PROJECTS.length);
  if (e.key === 'ArrowLeft') fillSheet((current - 1 + PROJECTS.length) % PROJECTS.length);
  if (e.key === 'Tab') { // keep focus inside the dialog
    const f = $$('button:not(:disabled), a[href], [tabindex="0"]', panel); const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});

/* ---------------- about + contact ---------------- */
if (!reduce) {
  $$('.cv__list li, .awards li, .tags li').forEach((el) => {
    gsap.from(el, { y: 24, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
  });
  gsap.from('.portrait', { scale: 0.9, opacity: 0, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: '.portrait', start: 'top 85%' } });
  gsap.from('.intro__body p, .facts li', { y: 30, opacity: 0, duration: 1, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.intro__body', start: 'top 85%' } });
}
ScrollTrigger.create({ trigger: '.contact__mail', start: 'top 85%', once: true, onEnter: () => $('.contact__mail').classList.add('is-drawn') });

addEventListener('load', () => ScrollTrigger.refresh());
