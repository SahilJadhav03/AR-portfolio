/* ---------------------------------------------------------------
   विरासत — Nashik heritage precinct, rebuilt in Three.js from the
   colour-coded site plan in the thesis (portfolio p.7–9).
   Scroll progress (0..1) drives a 13-chapter walk along the trail.
---------------------------------------------------------------- */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildRiverDetails, pitchedRoof } from './nashik-details.js';

const S = 10;               // plan pixels per world unit (~1 unit = 10 m)
const FLOOR = 0.34;         // storey height in world units
export const CHAPTERS = 13;

const COL = {
  boardTop: '#f2ebe0', boardSide: '#d6c8b5', drawing: '#e4d9ca',
  white: '#fbf7f1', mustard: '#d6a34e', maroon: '#99523d', spire: '#9c4c37',
  plaza: '#b4a08e', water: '#619bb4', trail: '#ee3a2e',
  ink: '#2b211d', paper: '#f6f1ea',
  bgDay: '#efe8de', bgNoon: '#ecdfcf', bgDusk: '#2a1411',
};

// landmarks in plan pixels (picked from the plan + the p.9 callouts)
const STOPS = [
  { key: 'start',       name: 'Start of the trail', px: [1090, 426], ch: 3 },
  { key: 'sita',        name: 'Sita Gumpha',        px: [1110, 290], ch: 4 },
  { key: 'colonial',    name: 'Colonial houses',    px: [1030, 242], ch: 5 },
  { key: 'kalaram',     name: 'Kalaram Temple',     px: [905, 400],  ch: 6 },
  { key: 'goreram',     name: 'Gore Ram Mandir',    px: [835, 302],  ch: 7 },
  { key: 'ramkund',     name: 'Ramkund',            px: [462, 240],  ch: 8 },
  { key: 'naroshankar', name: 'Naroshankar Temple', px: [607, 588],  ch: 9 },
  { key: 'sarkarwada',  name: 'Sarkar Wada',        px: [412, 642],  ch: 10 },
];

const hash = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export async function createNashik({ canvas, labelsEl, isMobile, onReady }) {
  const plan = await fetch('assets/nashik/plan.json').then((r) => r.json());
  const [PW, PH] = plan.size;
  const CX = PW / 2, CY = PH / 2;
  const W = (px, py) => [(px - CX) / S, (py - CY) / S];

  /* ---------------- renderer / scene ---------------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.75);
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const bg = new THREE.Color(COL.bgDay);
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, 160, 420);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 900);

  const hemi = new THREE.HemisphereLight('#fff6ea', '#b99f86', 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 50, bottom: -50, near: 1, far: 400 });
  sun.shadow.bias = -0.0012;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  /* shared animated uniforms */
  const U = {
    uRise: { value: 0 }, uColor: { value: 0 }, uTrail: { value: 0 }, uDusk: { value: 0 },
    uTime: { value: 0 }, uWater: { value: -999 }, uPaperCol: { value: new THREE.Color(COL.white) },
    uFlowO: { value: new THREE.Vector2() }, uFlowD: { value: new THREE.Vector2() },
  };

  /* ---------------- board + linework ---------------- */
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(PW / S + 14, 2.4, PH / S + 14),
    [
      new THREE.MeshStandardMaterial({ color: COL.boardSide, roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: COL.boardSide, roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: COL.boardTop, roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: COL.boardSide, roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: COL.boardSide, roughness: 1 }),
      new THREE.MeshStandardMaterial({ color: COL.boardSide, roughness: 1 }),
    ],
  );
  board.position.y = -1.2;
  board.receiveShadow = true;
  scene.add(board);

  const roadsTex = await new THREE.TextureLoader().loadAsync('assets/nashik/roads.png');
  roadsTex.anisotropy = 8;
  const roadsMat = new THREE.MeshBasicMaterial({ color: '#6d5a4d', alphaMap: roadsTex, transparent: true, opacity: 0.45, depthWrite: false });
  const roads = new THREE.Mesh(new THREE.PlaneGeometry(PW / S, PH / S), roadsMat);
  roads.rotation.x = -Math.PI / 2;
  roads.position.y = 0.006;
  roads.renderOrder = 1;
  scene.add(roads);

  /* ---------------- helpers ---------------- */
  const toShape = (outer, holes = []) => {
    const sh = new THREE.Shape(outer.map(([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector2(wx, -wz); }));
    for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector2(wx, -wz); })));
    return sh;
  };
  const extrude = (shape, depth) => {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const fillAttr = (g, name, value, size = 1) => {
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * size);
    for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) arr[i * size + k] = Array.isArray(value) ? value[k] : value;
    g.setAttribute(name, new THREE.BufferAttribute(arr, size));
  };

  // distance of a plan point from the river axis -> buildings grow outward from the Godavari
  const riverA = [150, 0], riverB = [560, 733];
  const riverDist = (x, y) => {
    const dx = riverB[0] - riverA[0], dy = riverB[1] - riverA[1];
    const t = clamp01(((x - riverA[0]) * dx + (y - riverA[1]) * dy) / (dx * dx + dy * dy));
    return Math.hypot(x - (riverA[0] + t * dx), y - (riverA[1] + t * dy));
  };

  // inject the "rise + colour flood" behaviour into a standard material
  const riseChunk = `
    float tr = clamp((uRise - aDelay) / 0.32, 0.0, 1.0);
    tr = 1.0 - pow(1.0 - tr, 3.0);
    transformed.y = transformed.y * max(tr, 0.003) + 0.012;`;
  const patchRise = (mat, { colour = false } = {}) => {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aDelay; uniform float uRise; uniform float uColor; varying float vCol;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${riseChunk}
          vCol = clamp((uColor - aDelay) / 0.3, 0.0, 1.0);`);
      if (colour) {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying float vCol; uniform vec3 uPaperCol; uniform float uDusk;`)
          .replace('#include <color_fragment>', `
            #if defined( USE_COLOR )
              diffuseColor.rgb *= mix(uPaperCol, vColor, vCol);
            #endif`);
      }
    };
    return mat;
  };
  const depthWithRise = () => {
    const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aDelay; uniform float uRise;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${riseChunk}`);
    };
    return m;
  };

  /* ---------------- buildings ---------------- */
  const stopPos = Object.fromEntries(STOPS.map((s) => [s.key, s.px]));
  const nearest = (px) => {
    let best = null, bd = Infinity;
    for (const b of plan.buildings) {
      if (b.t !== 'h') continue;
      const d = Math.hypot(b.c[0] - px[0], b.c[1] - px[1]);
      if (d < bd) { bd = d; best = b; }
    }
    return bd < 40 ? best : null;
  };
  const special = new Map();   // building -> override
  const kal = nearest(stopPos.kalaram); if (kal) special.set(kal, { h: 0.9 });
  const gr = nearest(stopPos.goreram); if (gr) special.set(gr, { h: 0.55, spire: { r: 0.62, h: 1.7 } });

  const geoms = [], edges = [];
  const tint = { w: new THREE.Color(COL.white), m: new THREE.Color(COL.mustard), h: new THREE.Color(COL.maroon) };
  const tmpC = new THREE.Color();
  const domes = [];
  const heightOf = new Map();

  for (const b of plan.buildings) {
    const r = hash(b.c[0], b.c[1]);
    let h;
    if (b.t === 'w') h = (b.a < 140 ? 1 + Math.round(r) : 2 + Math.floor(r * 3)) * FLOOR + 0.04;
    else if (b.t === 'm') h = (2 + Math.floor(r * 2)) * FLOOR + 0.1;
    else h = b.h.length ? 0.5 : (b.a < 120 ? 0.6 : 3 * FLOOR + r * 0.35);
    // small round heritage pieces = shrines with a dome
    let perim = 0; const o = b.o;
    for (let i = 0; i < o.length; i++) { const p = o[i], q = o[(i + 1) % o.length]; perim += Math.hypot(q[0] - p[0], q[1] - p[1]); }
    const circ = 4 * Math.PI * b.a / (perim * perim);
    const domed = b.t === 'h' && circ > 0.87 && b.a < 700 && !b.h.length;
    if (domed) {
      h = 0.45;
      domes.push({ c: b.c, r: Math.sqrt(b.a / Math.PI) / S, base: h });
    }
    const sp = special.get(b);
    if (sp) h = sp.h;
    heightOf.set(b, h);

    const shape = toShape(b.o, b.h);
    const g = extrude(shape, h);
    const delay = clamp01(riverDist(b.c[0], b.c[1]) / 620) * 0.75 + r * 0.25;
    tmpC.copy(tint[b.t]);
    const j = (hash(b.c[1], b.c[0]) - 0.5) * (b.t === 'w' ? 0.05 : 0.09);
    tmpC.offsetHSL(0, 0, j);
    fillAttr(g, 'aDelay', delay);
    fillAttr(g, 'color', [tmpC.r, tmpC.g, tmpC.b], 3);
    geoms.push(g);
    if (!sp && !domed) {
      const roof = pitchedRoof(b, h, W);
      if (roof) {
        tmpC.offsetHSL(0, .055, -.045);
        fillAttr(roof, 'aDelay', delay);
        fillAttr(roof, 'color', [tmpC.r, tmpC.g, tmpC.b], 3);
        geoms.push(roof);
      }
    }

    const e = new THREE.EdgesGeometry(g, 28);
    fillAttr(e, 'aDelay', delay);
    edges.push(e);
  }

  const bMat = patchRise(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 }), { colour: true });
  const buildings = new THREE.Mesh(mergeGeometries(geoms), bMat);
  buildings.castShadow = buildings.receiveShadow = true;
  buildings.customDepthMaterial = depthWithRise();
  scene.add(buildings);

  const eMat = patchRise(new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.6 }));
  const edgeLines = new THREE.LineSegments(mergeGeometries(edges), eMat);
  scene.add(edgeLines);
  geoms.forEach((g) => g.dispose()); edges.forEach((g) => g.dispose());

  /* ---------------- plaza (ghats) ---------------- */
  const plazaGeo = mergeGeometries(plan.plaza.map((p) => extrude(toShape(p.o, p.h), 0.13)));
  const plazaMat = new THREE.MeshStandardMaterial({ color: COL.drawing, roughness: 0.95 });
  plazaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uColor = U.uColor;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaving;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaving = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPaving; uniform float uColor;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vPaving.xz * vec2(1.8, 2.8);
        p.x += mod(floor(p.y), 2.0) * 0.5;
        vec2 tile = fract(p), aa = max(fwidth(p), vec2(0.008));
        vec2 edge = min(tile, 1.0 - tile);
        float joints = 1.0 - min(smoothstep(0.0, aa.x * 1.4, edge.x), smoothstep(0.0, aa.y * 1.4, edge.y));
        float variation = fract(sin(dot(floor(p), vec2(127.1, 311.7))) * 43758.5453) - 0.5;
        diffuseColor.rgb *= 1.0 + smoothstep(0.0, 0.7, uColor) * (variation * 0.08 - joints * 0.14);`);
  };
  const plaza = new THREE.Mesh(plazaGeo, plazaMat);
  plaza.receiveShadow = plaza.castShadow = true;
  scene.add(plaza);
  const plazaEdge = new THREE.LineSegments(new THREE.EdgesGeometry(plazaGeo, 30), new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.5 }));
  scene.add(plazaEdge);
  const riverDetails = buildRiverDetails(plan, W);
  scene.add(riverDetails);

  /* ---------------- water ---------------- */
  const waterShapes = plan.water.map((p) => toShape(p.o, p.h));
  const waterGeo = mergeGeometries(waterShapes.map((s) => { const g = new THREE.ShapeGeometry(s, 8); g.rotateX(-Math.PI / 2); return g; }));
  waterGeo.translate(0, 0.03, 0);
  // flow direction from upstream (top-left) to downstream (bottom)
  const fo = W(150, 0), fd = new THREE.Vector2(410, 733).normalize();
  U.uFlowO.value.set(fo[0], fo[1]); U.uFlowD.value.copy(fd);
  let flowMax = 0;
  { const pos = waterGeo.attributes.position; for (let i = 0; i < pos.count; i++) flowMax = Math.max(flowMax, (pos.getX(i) - fo[0]) * fd.x + (pos.getZ(i) - fo[1]) * fd.y); }
  const waterMat = new THREE.MeshStandardMaterial({ color: COL.water, roughness: 0.22, metalness: 0.05 });
  waterMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n varying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uWater; uniform float uTime; uniform float uDusk; uniform vec2 uFlowO; uniform vec2 uFlowD;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float f = dot(vWPos.xz - uFlowO, uFlowD);
        if (f > uWater) discard;
        float rip = sin(vWPos.x * 0.9 + vWPos.z * 0.7 - uTime * 1.2) * sin(vWPos.z * 1.3 - vWPos.x * 0.4 + uTime * 0.8);
        vec2 ripple = vWPos.xz * vec2(2.8, 3.9);
        float wave = sin(ripple.x + sin(ripple.y * 0.7 - uTime) * 1.6 + uTime * 0.9)
          * sin(ripple.y - ripple.x * 0.32 - uTime * 1.25);
        wave += 0.4 * sin(ripple.x * 1.87 + ripple.y * 0.53 - uTime * 1.6);
        float glint = smoothstep(0.29, 1.24, wave);
        glint *= 1.0 - smoothstep(0.35, 1.45, length(fwidth(ripple)));
        diffuseColor.rgb *= 0.91 + 0.09 * rip;
        diffuseColor.rgb += vec3(0.063, 0.112, 0.138) * glint * (1.0 - uDusk * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), smoothstep(uWater - 2.5, uWater, f) * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.07, 0.09), uDusk * 0.6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, 0.34, 0.12) * uDusk * (0.17 + 0.07 * rip);`);
  };
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.receiveShadow = true;
  scene.add(water);

  /* ---------------- heritage trail ---------------- */
  const trailW = plan.trailWidth / S / 2;
  const paths = plan.trail.map((pts) => {
    const v = pts.map(([x, y]) => { const [wx, wz] = W(x, y); return new THREE.Vector3(wx, 0, wz); });
    const curve = new THREE.CatmullRomCurve3(v, false, 'centripetal', 0.5);
    const len = curve.getLength();
    const sp = curve.getSpacedPoints(Math.max(8, Math.round(len * 6)));
    const dist = [0];
    for (let i = 1; i < sp.length; i++) dist.push(dist[i - 1] + sp[i].distanceTo(sp[i - 1]) * S);
    return { sp, dist, len: dist[dist.length - 1] };
  });
  const trailMax = Math.max(...paths.map((p) => p.len));

  const ribbon = ({ sp, dist }, top = 0.17) => {
    const pos = [], nor = [], dst = [], idx = [];
    const n = sp.length;
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = sp[Math.max(0, i - 1)], b = sp[Math.min(n - 1, i + 1)];
      const t = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
      const nx = -t.z, nz = t.x;
      L.push([sp[i].x + nx * trailW, sp[i].z + nz * trailW]);
      R.push([sp[i].x - nx * trailW, sp[i].z - nz * trailW]);
    }
    const quad = (p0, p1, p2, p3, nrm, d0, d1) => {
      const base = pos.length / 3;
      pos.push(...p0, ...p1, ...p2, ...p3);
      for (let k = 0; k < 4; k++) nor.push(...nrm);
      dst.push(d0, d1, d0, d1);
      // pick the winding whose face normal agrees with the intended normal
      const ex = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]], ey = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const cx = ex[1] * ey[2] - ex[2] * ey[1], cy = ex[2] * ey[0] - ex[0] * ey[2], cz = ex[0] * ey[1] - ex[1] * ey[0];
      if (cx * nrm[0] + cy * nrm[1] + cz * nrm[2] >= 0) idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      else idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    };
    for (let i = 0; i < n - 1; i++) {
      const d0 = dist[i], d1 = dist[i + 1];
      // top
      quad([L[i][0], top, L[i][1]], [L[i + 1][0], top, L[i + 1][1]], [R[i][0], top, R[i][1]], [R[i + 1][0], top, R[i + 1][1]], [0, 1, 0], d0, d1);
      // side walls
      const sideL = new THREE.Vector3(L[i][0] - R[i][0], 0, L[i][1] - R[i][1]).normalize();
      quad([L[i][0], 0, L[i][1]], [L[i + 1][0], 0, L[i + 1][1]], [L[i][0], top, L[i][1]], [L[i + 1][0], top, L[i + 1][1]], [sideL.x, 0, sideL.z], d0, d1);
      quad([R[i][0], top, R[i][1]], [R[i + 1][0], top, R[i + 1][1]], [R[i][0], 0, R[i][1]], [R[i + 1][0], 0, R[i + 1][1]], [-sideL.x, 0, -sideL.z], d0, d1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aDist', new THREE.Float32BufferAttribute(dst, 1));
    g.setIndex(idx);
    return g;
  };
  const trailGeo = mergeGeometries(paths.map((p) => ribbon(p)));
  const trailMat = new THREE.MeshStandardMaterial({ color: COL.trail, roughness: 0.6 });
  trailMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n attribute float aDist; varying float vDist;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vDist = aDist;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n varying float vDist; uniform float uTrail; uniform float uDusk; uniform float uTime;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vDist > uTrail) discard;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float head = smoothstep(uTrail - 70.0, uTrail, vDist) * step(uTrail, ${trailMax.toFixed(1)} + 1.0);
        float pulse = smoothstep(0.82, 1.0, fract(vDist / 26.0 - uTime * 0.55));
        totalEmissiveRadiance += vec3(1.0, 0.22, 0.12) * (head * 0.9 + uDusk * (0.55 + pulse * 1.6));`);
  };
  const trailDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  trailDepth.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n attribute float aDist; varying float vDist;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vDist = aDist;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n varying float vDist; uniform float uTrail;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (vDist > uTrail) discard;');
  };
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.customDepthMaterial = trailDepth;
  trail.castShadow = trail.receiveShadow = true;
  scene.add(trail);

  /* ---------------- landmark pieces (spires, domes, lamp tower) ---------------- */
  const specials = new THREE.Group();
  scene.add(specials);
  const spireMat = new THREE.MeshStandardMaterial({ color: COL.spire, roughness: 0.75, flatShading: true });
  const domeMat = new THREE.MeshStandardMaterial({ color: '#a5352c', roughness: 0.7 });
  const lightStone = new THREE.MeshStandardMaterial({ color: '#efe6da', roughness: 0.85 });
  const shikhara = (r, h) => {
    const prof = [[0, 0], [r, 0], [r, 0.2 * h], [r * 1.05, 0.22 * h], [r * 0.96, 0.26 * h], [r * 0.93, 0.36 * h], [r * 0.85, 0.5 * h],
      [r * 0.7, 0.64 * h], [r * 0.5, 0.76 * h], [r * 0.3, 0.84 * h], [r * 0.38, 0.86 * h], [r * 0.38, 0.89 * h], [r * 0.12, 0.91 * h],
      [r * 0.16, 0.95 * h], [r * 0.04, 1.0 * h], [0, 1.0 * h]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(prof, 16);
    const m = new THREE.Mesh(g, spireMat);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const place = (obj, px, base = 0, delay = 0.2) => {
    const [x, z] = W(px[0], px[1]);
    obj.position.set(x, base, z);
    obj.userData.delay = delay;
    obj.userData.base = base;
    specials.add(obj);
    return obj;
  };
  const delayAt = (px) => clamp01(riverDist(px[0], px[1]) / 620) * 0.75 + 0.2;
  place(shikhara(0.95, 2.9), [905, 401], 0, delayAt([905, 401]));                 // Kalaram
  place(shikhara(0.9, 2.1), [607, 588], 0, delayAt([607, 588]));                  // Naroshankar
  if (gr) place(shikhara(0.62, 1.7), gr.c, heightOf.get(gr), delayAt(gr.c));      // Gore Ram
  for (const d of domes) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(d.r * 0.92, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
    dome.castShadow = true;
    place(dome, d.c, d.base, delayAt(d.c));
  }
  { // Ramkund: deep-stambh (lamp tower) + domed pavilion
    const t = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 2.6, 10), lightStone);
    shaft.position.y = 1.3; shaft.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 10), lightStone);
    cap.position.y = 2.9; cap.castShadow = true;
    t.add(shaft, cap);
    place(t, [440, 228], 0.13, 0.12);
    const pav = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.55, 16), lightStone);
    drum.position.y = 0.28; drum.castShadow = true;
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.72, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lightStone);
    cup.position.y = 0.55; cup.castShadow = true;
    pav.add(drum, cup);
    place(pav, [497, 300], 0.13, 0.12);
  }

  /* ---------------- dusk: lamps along the trail + diyas on the river ---------------- */
  const m4 = new THREE.Matrix4();
  const lampPts = [];
  for (const p of paths) {
    for (let d = 20; d < p.len; d += 34) {
      let i = 0; while (i < p.dist.length - 1 && p.dist[i] < d) i++;
      const a = p.sp[Math.max(0, i - 1)], b = p.sp[Math.min(p.sp.length - 1, i + 1)];
      const t = new THREE.Vector3().subVectors(b, a).normalize();
      const side = (lampPts.length % 2 ? 1 : -1) * (trailW + 0.12);
      lampPts.push(new THREE.Vector3(p.sp[i].x - t.z * side, 0, p.sp[i].z + t.x * side));
    }
  }
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.6), toneMapped: false, transparent: true, opacity: 0 });
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), lampMat, lampPts.length);
  const poleMat = new THREE.MeshStandardMaterial({ color: '#2b211d', transparent: true, opacity: 0 });
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 5), poleMat, lampPts.length);
  lampPts.forEach((p, i) => {
    m4.makeTranslation(p.x, 0.78, p.z); lamps.setMatrixAt(i, m4);
    m4.makeTranslation(p.x, 0.37, p.z); poles.setMatrixAt(i, m4);
  });
  scene.add(lamps, poles);

  // diyas: sample points inside the river near Ramkund
  const inPoly = (pt, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const diyaPts = [];
  let guard = 0;
  while (diyaPts.length < 90 && guard++ < 20000) {
    const pt = [200 + Math.random() * 420, 150 + Math.random() * 560];
    if (plan.water.some((w) => w.a > 2000 && inPoly(pt, w.o) && !w.h.some((h) => inPoly(pt, h)))) {
      const [x, z] = W(pt[0], pt[1]);
      diyaPts.push({ x, z, ph: Math.random() * Math.PI * 2, sp: 0.3 + Math.random() * 0.5 });
    }
  }
  const diyaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.7, 0.5), toneMapped: false, transparent: true, opacity: 0 });
  const diyas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 4), diyaMat, diyaPts.length);
  scene.add(diyas);

  /* ---------------- dotted leader lines + HTML labels ---------------- */
  const stops = STOPS.map((s) => {
    const [x, z] = W(s.px[0], s.px[1]);
    // trail distance at the closest point to this stop
    let best = Infinity, bestD = 0;
    for (const p of paths) for (let i = 0; i < p.sp.length; i += 3) {
      const d = Math.hypot(p.sp[i].x - x, p.sp[i].z - z);
      if (d < best) { best = d; bestD = p.dist[i]; }
    }
    const top = s.key === 'kalaram' ? 3.4 : s.key === 'start' ? 1.2 : 2.6;
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, top - 1.6, z), new THREE.Vector3(x, top + 1.6, z)]);
    const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: COL.maroon, dashSize: 0.12, gapSize: 0.14, transparent: true, opacity: 0 }));
    line.computeLineDistances();
    scene.add(line);
    const el = document.createElement('div');
    el.className = 'lm-label' + (s.key === 'start' ? ' is-start' : '');
    const n = STOPS.indexOf(s);
    el.innerHTML = s.key === 'start' ? `<b>Start →</b>` : `<b>0${n}</b><span>${s.name}</span>`;
    el.style.opacity = 0;
    labelsEl.appendChild(el);
    return { ...s, x, z, anchor: new THREE.Vector3(x, top + 1.7, z), trailD: bestD, line, el };
  });

  /* ---------------- camera keyframes ---------------- */
  const st = Object.fromEntries(stops.map((s) => [s.key, s]));
  const K = (pos, tgt, off = [0.16, 0]) => ({ pos: new THREE.Vector3(...pos), tgt: new THREE.Vector3(...tgt), off });
  const at = (k, dx, dy, dz, ty = 0.6) => K([st[k].x + dx, dy, st[k].z + dz], [st[k].x, ty, st[k].z]);
  const KF = [
    K([0, 158, 9], [0, 0, 0.5], [0, 0]),          // 0 title — plan drawing
    K([8, 34, 66], [-14, 0, -6]),                 // 1 river
    K([78, 82, 90], [4, 0, 3]),                   // 2 fabric
    at('start', 40, 30, 36),                      // 3 trail start
    at('sita', 28, 27, 36),                       // 4
    at('colonial', -14, 28, 38),                  // 5
    at('kalaram', 27, 27, 35, 1.2),               // 6
    at('goreram', -26, 27, 33),                   // 7
    at('ramkund', 24, 29, 38),                    // 8
    at('naroshankar', 32, 26, 28),                // 9
    at('sarkarwada', -22, 29, 38),                // 10
    K([10, 108, 74], [0, 0, -4], [0, 0.13]),      // 11 overview + strategies
    K([20, 46, 88], [-8, 0, -4], [0.16, 0]),      // 12 dusk, looking up the Godavari
  ];
  if (isMobile) {
    KF[0] = K([14, 160, 0], [0, 0, 0], [0, 0]);   // west-up so the long plan fits a tall screen
    KF.forEach((k, i) => { k.off = i === 0 ? [0, 0] : [0, 0.2]; const d = new THREE.Vector3().subVectors(k.pos, k.tgt); k.pos.copy(k.tgt).addScaledVector(d, i === 0 ? 1.35 : 1.25); });
  }
  // gentle orbit while holding on a chapter
  const drift = (k, amt) => {
    const d = new THREE.Vector3().subVectors(k.pos, k.tgt);
    d.applyAxisAngle(new THREE.Vector3(0, 1, 0), amt * 0.12).multiplyScalar(1 - amt * 0.06);
    return d.add(k.tgt);
  };

  // trail head per chapter
  const trailHeadAt = (c) => {
    if (c < 3.1) return 0;
    if (c < 3.6) return lerp(0, 70, smooth(3.1, 3.6, c));
    let head = 70;
    for (const s of stops) {
      if (s.key === 'start') continue;
      const target = Math.max(head, s.key === 'ramkund' ? paths[0].len + 4 : s.trailD + 55);
      head = lerp(head, target, smooth(s.ch - 0.05, s.ch + 0.4, c));
    }
    return lerp(head, trailMax + 2, smooth(10.6, 11.4, c));
  };

  /* ---------------- post-processing ---------------- */
  let composer = null, bloom = null;
  if (!isMobile) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0, 0.55, 0.82);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  /* ---------------- state + update ---------------- */
  const cDay = new THREE.Color(COL.bgDay), cNoon = new THREE.Color(COL.bgNoon), cDusk = new THREE.Color(COL.bgDusk);
  const cDraw = new THREE.Color(COL.drawing), cPlaza = new THREE.Color(COL.plaza);
  const sunDay = new THREE.Color('#fff1dc'), sunDusk = new THREE.Color('#ff8c55');
  const skyDay = new THREE.Color('#fff6ea'), skyDusk = new THREE.Color('#9a5a5e');
  const gndDay = new THREE.Color('#b99f86'), gndDusk = new THREE.Color('#5a2c20');
  const tmpV = new THREE.Vector3(), tmpT = new THREE.Vector3(), proj = new THREE.Vector3();
  let width = 1, height = 1, progress = 0, shown = 0, chapter = 0;
  const off = { x: 0, y: 0 };

  function poseAt(c) {
    const i = Math.min(CHAPTERS - 1, Math.max(0, Math.floor(c) || 0));
    const f = c - i;
    const k = KF[i];
    const TRAVEL = 0.38;
    if (i === 0 || f >= TRAVEL) {
      const a = i === 0 ? f : (f - TRAVEL) / (1 - TRAVEL);
      tmpV.copy(drift(k, a)); tmpT.copy(k.tgt);
      off.x = k.off[0]; off.y = k.off[1];
    } else {
      const prev = KF[i - 1];
      const u = easeInOut(f / TRAVEL);
      const from = drift(prev, 1);
      tmpV.lerpVectors(from, k.pos, u);
      tmpT.lerpVectors(prev.tgt, k.tgt, u);
      const lift = Math.sin(Math.PI * u) * Math.min(22, from.distanceTo(k.pos) * 0.28);
      tmpV.y += lift;
      off.x = lerp(prev.off[0], k.off[0], u); off.y = lerp(prev.off[1], k.off[1], u);
    }
  }

  function update(c, time, dt) {
    if (!Number.isFinite(c)) c = 0;
    chapter = Math.min(CHAPTERS - 1, Math.max(0, Math.floor(c)));
    poseAt(c);
    camera.position.copy(tmpV);
    camera.lookAt(tmpT);
    camera.setViewOffset(width, height, -off.x * width, off.y * height, width, height);

    // build-up sequence
    U.uWater.value = lerp(-8, flowMax + 3, smooth(0.45, 1.7, c));
    U.uRise.value = lerp(0, 1.32, smooth(1.55, 2.75, c));
    U.uColor.value = lerp(0, 1.32, smooth(1.9, 3.0, c));
    U.uTrail.value = trailHeadAt(c);
    const dusk = smooth(11.35, 12.35, c);
    U.uDusk.value = dusk;
    U.uTime.value = time;
    plazaMat.color.lerpColors(cDraw, cPlaza, smooth(0.8, 1.7, c));
    eMat.opacity = lerp(0.62, 0.2, smooth(2.2, 3.2, c)) * (1 - dusk * 0.6);
    plazaEdge.material.opacity = lerp(0.5, 0.0, smooth(1.0, 1.8, c));
    roadsMat.opacity = lerp(0.5, 0.3, smooth(1, 3, c)) * (1 - dusk * 0.5);
    const detailRise = smooth(1.45, 2.65, c);
    riverDetails.visible = detailRise > 0;
    riverDetails.scale.y = Math.max(.001, detailRise);
    const rise = U.uRise.value;
    specials.children.forEach((o) => {
      const t = clamp01((rise - o.userData.delay) / 0.32);
      const k = Math.max(0.001, 1 - Math.pow(1 - t, 3));
      o.scale.y = k;
      o.position.y = o.userData.base * (o.userData.base > 0.2 ? k : 1);
      o.visible = t > 0;
    });

    // light + atmosphere
    const noon = smooth(2.5, 9.5, c);
    bg.copy(cDay).lerp(cNoon, noon).lerp(cDusk, dusk);
    scene.fog.color.copy(bg);
    scene.fog.near = lerp(160, 130, dusk); scene.fog.far = lerp(420, 380, dusk);
    const sunAng = lerp(-0.5, 2.55, smooth(0, 12.6, c));
    const sunH = lerp(95, 14, dusk) - noon * 18;
    sun.position.set(Math.cos(sunAng) * 90, sunH, Math.sin(sunAng) * 70 + 20);
    sun.target.position.set(0, 0, 0);
    sun.color.copy(sunDay).lerp(sunDusk, dusk);
    sun.intensity = lerp(2.4, 2.1, dusk);
    hemi.color.copy(skyDay).lerp(skyDusk, dusk);
    hemi.groundColor.copy(gndDay).lerp(gndDusk, dusk);
    hemi.intensity = lerp(1.5, 1.05, dusk);
    if (bloom) bloom.strength = lerp(0.0, 0.95, dusk);
    renderer.toneMappingExposure = lerp(1.06, 1.1, dusk);

    lampMat.opacity = poleMat.opacity = dusk;
    lamps.visible = poles.visible = dusk > 0.01;
    diyaMat.opacity = smooth(0.4, 1, dusk);
    diyas.visible = dusk > 0.01;
    if (diyas.visible) {
      diyaPts.forEach((d, i) => {
        const bob = Math.sin(time * 2 + d.ph) * 0.03;
        m4.makeTranslation(d.x + Math.sin(time * d.sp + d.ph) * 0.25, 0.1 + bob, d.z + Math.sin(time * d.sp * 0.35 + d.ph) * 0.9);
        diyas.setMatrixAt(i, m4);
      });
      diyas.instanceMatrix.needsUpdate = true;
    }

    // labels + leader lines
    for (const s of stops) {
      const visible = c >= s.ch - 0.2 && c < 12.2;
      const active = chapter === s.ch;
      const op = visible ? (active ? 1 : 0.75) : 0;
      s.line.material.opacity = op * (1 - dusk);
      s.el.classList.toggle('is-active', active);
      proj.copy(s.anchor).project(camera);
      const onScreen = proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1;
      s.el.style.opacity = onScreen ? op : 0;
      if (onScreen) {
        const sx = (proj.x * 0.5 + 0.5) * width, sy = (-proj.y * 0.5 + 0.5) * height;
        s.el.style.transform = `translate(${sx - 11}px, ${sy - 11}px)`;
      }
    }
  }

  function render() {
    if (composer) composer.render(); else renderer.render(scene, camera);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // keep the whole precinct in frame on tall screens
    camera.fov = width / height < 0.9 ? 44 : width / height < 1.3 ? 36 : 30;
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(DPR); composer.setSize(width, height); }
  }

  /* ---------------- loop ---------------- */
  let running = false, raf = 0, last = performance.now(), elapsed = 0;
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; elapsed += dt;
    shown += (progress - shown) * (1 - Math.exp(-dt * 5.5));
    if (!Number.isFinite(shown)) shown = progress;
    if (Math.abs(progress - shown) < 1e-5) shown = progress;
    update(shown * CHAPTERS, elapsed, dt);
    render();
  };

  resize();
  update(0, 0, 0);
  render();
  onReady && onReady();

  return {
    stops,
    get chapter() { return chapter; },
    setProgress(p) { if (Number.isFinite(p)) progress = clamp01(p) * 0.99999; },
    resize,
    start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } },
    stop() { running = false; cancelAnimationFrame(raf); },
    heading() { return Math.atan2(tmpT.x - camera.position.x, -(tmpT.z - camera.position.z)) * 180 / Math.PI; },
  };
}
