import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function inside(polygon, x, z) {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [a, b] = polygon[i], [c, d] = polygon[j];
    if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) hit = !hit;
  }
  return hit;
}

export function pitchedRoof(building, height, world) {
  if (building.t === 'w' || building.h.length || building.a < 55) return null;
  const outline = building.o;
  let best;
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i], [nx, nz] = outline[(i + 1) % outline.length];
    const length = Math.hypot(nx - x, nz - z);
    if (length < 4) continue;
    const u = (nx - x) / length, v = (nz - z) / length;
    const a = outline.map(([x, z]) => x * u + z * v);
    const b = outline.map(([x, z]) => -x * v + z * u);
    const lo = Math.min(...a), hi = Math.max(...a), left = Math.min(...b), right = Math.max(...b);
    const area = (hi - lo) * (right - left);
    if (!best || area < best.area) best = { u, v, lo, hi, left, right, area };
  }
  if (!best || building.a / best.area < .77) return null;

  const { u, v, lo, hi, left, right } = best;
  const w = (hi - lo) * .82, d = (right - left) * .82;
  const a = (lo + hi) / 2, b = (left + right) / 2;
  const plan = (s, t) => [(a + s) * u - (b + t) * v, (a + s) * v + (b + t) * u];
  const corners = [plan(-w / 2, -d / 2), plan(w / 2, -d / 2), plan(w / 2, d / 2), plan(-w / 2, d / 2)];
  if (!corners.every(([x, z]) => inside(outline, x, z))) return null;
  const ridge = w > d ? [plan(-(w - d) * .4, 0), plan((w - d) * .4, 0)] :
    [plan(0, -(d - w) * .4), plan(0, (d - w) * .4)];
  const lift = Math.min(.47, Math.min(w, d) * .025);
  const points = [...corners, ...ridge].map((point, i) => {
    const [x, z] = world(...point);
    return [x, height + (i < 4 ? -.018 : lift), z];
  });
  const triangles = w > d ? [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0] :
    [0, 4, 1, 1, 4, 2, 2, 4, 5, 2, 5, 3, 3, 5, 0, 0, 5, 4];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(triangles.flatMap((i) => points[i]), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(triangles.length * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

export function buildRiverDetails(plan, world) {
  const batches = new Map();
  const palette = { stone: '#a28972', coping: '#cfbda1', brick: '#a86b55', dark: '#634a39',
    leaf: '#6d793f', lightLeaf: '#88984a', brass: '#a1844f', pale: '#ddd0b6' };
  const model = new THREE.Group();
  const box = (key, x, y, z, w, h, d, angle = 0) => {
    add(key, new THREE.BoxGeometry(w, h, d), x, y, z, angle);
  };
  function add(key, geometry, x, y, z, angle = 0) {
    geometry.rotateY(angle).translate(x, y, z);
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(geometry.toNonIndexed());
    geometry.dispose();
  }
  const beam = (key, from, to, y, h, width) => {
    const [x, z] = world(...from), [nx, nz] = world(...to);
    box(key, (x + nx) / 2, y, (z + nz) / 2, Math.hypot(nx - x, nz - z), h, width, -Math.atan2(nz - z, nx - x));
  };

  // Crossings read from the reference, aligned to the original plan's banks.
  const bridges = [
    [[173, 166], [250, 98], 1.24], [[448, 352], [511, 351], .69],
    [[446, 465], [515, 443], .54], [[485, 583], [565, 552], .76],
  ];
  for (const [from, to, width] of bridges) {
    beam('brick', from, to, .21, .30, width);
    beam('pale', from, to, .386, .06, width * .95);
    const dx = to[0] - from[0], dz = to[1] - from[1], length = Math.hypot(dx, dz);
    const count = Math.ceil(length / 12);
    for (const side of [-1, 1]) {
      const shift = width * 4.45 * side;
      const a = [from[0] - dz / length * shift, from[1] + dx / length * shift];
      const b = [to[0] - dz / length * shift, to[1] + dx / length * shift];
      beam('coping', a, b, .57, .065, .09);
      for (let i = 0; i <= count; i++) {
        const [x, z] = world(a[0] + dx * i / count, a[1] + dz * i / count);
        box('stone', x, .48, z, .105, .22, .105);
      }
    }
  }

  // Repeated stone treads and landings follow the edges of the central ghats.
  const banks = [
    [[277, 167], [293, 183], [328, 207], [357, 223], [392, 248], [429, 268]],
    [[443, 268], [446, 303], [446, 338]],
    [[465, 374], [469, 407], [477, 441]],
    [[484, 473], [493, 516], [510, 552]],
    [[508, 372], [514, 402], [522, 433]],
    [[530, 453], [541, 484], [547, 519], [558, 544]],
  ];
  for (const bank of banks) {
    for (let i = 1; i < bank.length; i++) {
      const from = bank[i - 1], to = bank[i];
      beam('brick', from, to, .067, .105, .92);
      beam('stone', from, to, .123, .075, .66);
      beam('coping', from, to, .17, .04, .35);
    }
  }

  const plazaContains = (x, z) => plan.plaza.some((p) => inside(p.o, x, z) && !p.h.some((h) => inside(h, x, z)));
  const clear = (x, z) => plazaContains(x, z) &&
    !plan.water.some((p) => inside(p.o, x, z)) && !plan.buildings.some((p) => inside(p.o, x, z));
  // Low circular pavilions mark the arrival court at the head of the ghats.
  for (const [px, pz, radius] of [[338, 165, 1.03], [360, 175, 1.55], [390, 164, 1.10], [410, 178, .78]]) {
    const [x, z] = world(px, pz);
    add('stone', new THREE.CylinderGeometry(radius * 1.17, radius * 1.17, .14, 24), x, .20, z);
    add('dark', new THREE.CylinderGeometry(radius * .89, radius, .38, 24), x, .43, z);
    add('brass', new THREE.CylinderGeometry(radius * .93, radius * 1.04, .20, 24), x, .69, z);
  }

  const trees = [[419, 165], [432, 179], [430, 465], [444, 485], [452, 512], [458, 548], [479, 582], [546, 296],
    [558, 324], [563, 343], [574, 390], [575, 471], [552, 522], [563, 530], [592, 530]];
  for (const [i, [px, pz]] of trees.entries()) {
    if (!clear(px, pz)) continue;
    const [x, z] = world(px, pz), r = .37 + (i % 3) * .09;
    add('dark', new THREE.CylinderGeometry(.045, .065, .65, 6), x, .45, z);
    add('leaf', new THREE.IcosahedronGeometry(r, 1), x, .78, z);
    add('lightLeaf', new THREE.IcosahedronGeometry(r * .78, 1), x + .16, .91, z - .1);
  }
  const kiosks = [[455, 162], [468, 171], [460, 188], [542, 334], [547, 348], [554, 363], [583, 514], [590, 527]];
  for (const [px, pz] of kiosks) {
    if (!clear(px, pz)) continue;
    const [x, z] = world(px, pz);
    box('stone', x, .30, z, .59, .31, .43, -.4);
    add('brass', new THREE.CylinderGeometry(.18, .53, .27, 4), x, .55, z, Math.PI / 4 - .4);
  }
  for (const [key, geometries] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), new THREE.MeshStandardMaterial({ color: palette[key], roughness: .87 }));
    geometries.forEach((geometry) => geometry.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
  return model;
}
