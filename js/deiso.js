import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

function buildTower(scene) {
  const finishes = {
    stone: [0xd9c9ad, .79], slab: [0xbba98a, .8], metal: [0xb09460, .54],
    glass: [0x547482, .32], paleGlass: [0x91a9af, .36], brace: [0xf2ead8, .58],
    plinth: [0xcfc5b4, .9], water: [0x76abb4, .29],
  };
  const batches = Object.fromEntries(Object.keys(finishes).map((key) => [key, []]));
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const orientation = new THREE.Quaternion();
  const noRotation = new THREE.Quaternion();
  const upright = new THREE.Vector3(0, 1, 0);

  function box(key, x, y, z, w, h, d, rotation = noRotation) {
    batches[key].push(new THREE.Matrix4().compose(position.set(x, y, z), rotation, scale.set(w, h, d)));
  }

  function brace(a, b) {
    const start = new THREE.Vector3(...a);
    const end = new THREE.Vector3(...b);
    const direction = end.clone().sub(start);
    const middle = start.lerp(end, .5);
    const rotation = orientation.setFromUnitVectors(upright, direction.clone().normalize());
    box('brace', middle.x, middle.y, middle.z, .23, direction.length(), .23, rotation);
  }

  function facade(x, z, w, d, base, floors, pitch, nx, nz) {
    const height = floors * pitch;
    box('stone', x, base + height / 2, z, w, height, d);
    for (let floor = 0; floor < floors; floor++) {
      const level = base + floor * pitch;
      box('slab', x, level + .09, z, w + .22, .18, d + .22);
      for (const side of [-1, 1]) {
        for (let i = 0; i < nx; i++) {
          const bay = w / nx;
          const offset = (i + .5) * bay - w / 2;
          box(i % 4 === 1 ? 'paleGlass' : 'glass', x + offset, level + pitch * .58, z + side * (d / 2 + .03), bay * .64, pitch * .68, .12);
          box('slab', x + offset, level + pitch * .58, z + side * (d / 2 + .1), .09, pitch * .68, .09);
        }
        for (let i = 0; i < nz; i++) {
          const bay = d / nz;
          const offset = (i + .5) * bay - d / 2;
          box('glass', x + side * (w / 2 + .03), level + pitch * .58, z + offset, .12, pitch * .68, bay * .62);
          box('slab', x + side * (w / 2 + .1), level + pitch * .58, z + offset, .09, pitch * .68, .09);
        }
      }
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i <= nx; i++) {
        box('stone', x + (i / nx - .5) * w, base + height / 2, z + side * d / 2, i % 3 === 0 ? .48 : .24, height, .58);
      }
      for (let i = 0; i <= nz; i++) {
        box('stone', x + side * w / 2, base + height / 2, z + (i / nz - .5) * d, .58, height, i % 3 === 0 ? .48 : .24);
      }
    }
    box('stone', x, base + height, z, w + .35, .29, d + .35);
  }

  box('plinth', 5, -.6, 0, 55, 1.2, 42);
  facade(4, 0, 46, 31, 0, 4, 2.4, 19, 13);
  facade(14, 0, 26, 25, 9.6, 2, 2.4, 11, 10);
  box('stone', 18, 14.5, 1, 17, .25, 14);
  box('water', 21, 14.66, 0, 6.5, .09, 10);
  facade(-5, 0, 28, 24, 9.6, 18, 2.15, 11, 9);
  facade(-5.8, -.5, 25, 22, 48.3, 12, 2.15, 10, 8);
  facade(-6.5, -1, 22, 19, 74.1, 7, 2.15, 9, 8);
  facade(-7, -1.5, 19, 17, 89.15, 3, 2.15, 8, 7);

  const crown = { x: -7, z: -1.5, y: 95.6, w: 18, d: 15 };
  const { x, y, z, w, d } = crown;
  box('stone', x, y + .25, z, w, .5, d);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 8; i++) {
      const px = x + (i / 8 - .5) * w;
      const pz = z + side * d / 2;
      box('metal', px, y + 4.1, pz, .3, 8.2, 1.1);
      if (i < 8) {
        box('stone', px + w / 16, y + 3.15, pz, w / 8 - .34, 6.3, .28);
        brace([px, y + 5.8, pz - side * .2], [px + w / 8, y + 7.4, pz - side * .2]);
      }
    }
    for (let i = 0; i <= 7; i++) {
      const px = x + side * w / 2;
      const pz = z + (i / 7 - .5) * d;
      box('metal', px, y + 3.8, pz, 1.1, 7.6, .3);
      if (i < 7) {
        box('stone', px, y + 2.9, pz + d / 14, .28, 5.8, d / 7 - .34);
        brace([px - side * .2, y + 5.4, pz], [px - side * .2, y + 7.1, pz + d / 7]);
      }
    }
    box('brace', x, y + 7.4, z + side * (d / 2 - .25), w, .24, .24);
    box('brace', x + side * (w / 2 - .25), y + 7.1, z, .24, .24, d);
  }
  for (let i = -2; i <= 2; i++) {
    const px = x + i * 3.3;
    brace([px, y + 6, z - d / 2], [px + 1.5, y + 7.25, z]);
    brace([px + 1.5, y + 7.25, z], [px, y + 6, z + d / 2]);
  }
  box('slab', x + 1.5, y + 1, z, 7, 2, 5);

  const geometry = new THREE.BoxGeometry();
  const materials = Object.entries(finishes).map(([key, [color, roughness]]) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness });
    const matrices = batches[key];
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    scene.add(mesh);
    return material;
  });
  return () => {
    scene.traverse((object) => { if (object.isInstancedMesh) object.dispose(); });
    geometry.dispose();
    materials.forEach((material) => material.dispose());
  };
}

export function mountTower(viewer) {
  const stage = viewer.querySelector('.tower-viewer__stage');
  const status = viewer.querySelector('.tower-viewer__status');
  const buttons = [...viewer.querySelectorAll('[data-view]')];
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Interactive model of the Deiso Moss tower');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e3d8);
  const camera = new THREE.PerspectiveCamera(39, 1, .5, 500);
  scene.add(new THREE.HemisphereLight(0xfff8e9, 0x797f8c, 2.15));
  const sunlight = new THREE.DirectionalLight(0xffe6c3, 2.35);
  sunlight.position.set(75, 135, 55);
  scene.add(sunlight);
  const fill = new THREE.DirectionalLight(0xd9e9ff, .8);
  fill.position.set(-50, 75, -85);
  scene.add(fill);
  const disposeModel = buildTower(scene);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minPolarAngle = .25;
  controls.maxPolarAngle = Math.PI * .52;
  let view = 'tower';
  const events = new AbortController();
  const options = { signal: events.signal };
  const render = () => renderer.render(scene, camera);
  controls.addEventListener('change', render);

  function setView(next) {
    view = next;
    const crown = view === 'crown';
    const fit = Math.max(1, (crown ? .85 : .62) / camera.aspect);
    controls.target.set(crown ? -7 : -2, crown ? 95 : 48, -1);
    const offset = crown ? new THREE.Vector3(31, 21, 30) : new THREE.Vector3(118, 55, 150);
    camera.position.copy(controls.target).addScaledVector(offset, fit);
    controls.minDistance = crown ? 15 : 45;
    controls.maxDistance = 290;
    controls.update();
    buttons.filter((button) => button.dataset.view !== 'reset').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.view === view));
    });
  }

  function resize() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    camera.aspect = stage.clientWidth / stage.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
    render();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  viewer.querySelector('.tower-viewer__controls').addEventListener('click', (event) => {
    const button = event.target.closest('[data-view]');
    if (button) setView(button.dataset.view === 'reset' ? view : button.dataset.view);
  }, options);
  canvas.addEventListener('wheel', (event) => {
    if (document.activeElement !== canvas) event.stopImmediatePropagation();
  }, { ...options, capture: true });
  canvas.addEventListener('keydown', (event) => {
    const moves = { ArrowLeft: [-.15, 0, 1], ArrowRight: [.15, 0, 1],
      ArrowUp: [0, -.12, 1], ArrowDown: [0, .12, 1], '+': [0, 0, .85],
      '=': [0, 0, .85], '-': [0, 0, 1.17] };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    const [theta, phi, zoom] = move;
    const orbit = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    orbit.theta += theta;
    orbit.phi += phi;
    orbit.radius *= zoom;
    camera.position.setFromSpherical(orbit).add(controls.target);
    controls.update();
  }, options);
  canvas.addEventListener('webglcontextlost', () => {
    canvas.hidden = true;
    status.hidden = false;
    status.textContent = '3D is unavailable. The project drawings are below.';
    buttons.forEach((button) => { button.disabled = true; });
  }, options);
  stage.append(canvas);
  resize();
  setView(view);
  status.hidden = true;
  buttons.forEach((button) => { button.disabled = false; });
  return () => {
    events.abort();
    observer.disconnect();
    controls.dispose();
    disposeModel();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
}
