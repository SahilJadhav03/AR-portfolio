const scene = document.querySelector('.skyline__scene');
const canvas = scene.querySelector('canvas');
const ctx = canvas.getContext('2d');

// Waypoints trace the red ink in the 792 × 198 reference coordinate space.
const trail = [
  [22, 137], [36, 132], [55, 118], [80, 109], [110, 104], [150, 106],
  [202, 103], [225, 107], [245, 118], [267, 131], [295, 138], [307, 145],
  [323, 147], [330, 153], [354, 153], [373, 159], [392, 165], [407, 157],
  [422, 164], [443, 162], [447, 154], [457, 151], [466, 162], [482, 162],
  [500, 157], [517, 153], [524, 128], [549, 124], [570, 112], [596, 96],
  [615, 79], [641, 67], [665, 60], [691, 54], [717, 51], [740, 51],
];

function ground(x) {
  const end = trail.findIndex(([pointX]) => pointX > x);
  if (end < 0) return trail.at(-1)[1];
  if (end === 0) return trail[0][1];
  const [a, y] = trail[end - 1], [b, nextY] = trail[end];
  return y + (nextY - y) * (x - a) / (b - a);
}

if (ctx) {
  const surface = scene.querySelector('button');
  const controls = scene.nextElementSibling;
  const pause = controls.querySelector('button');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const min = trail[0][0], max = trail.at(-1)[0];
  const hopDuration = .68;
  let playing = !motion.matches;
  let onScreen = false, frame = 0, last = 0;
  let width = 0, height = 0, pixelRatio = 1;
  let x = 172, direction = 1, stride = 0, hop = hopDuration, nextHop = 2.2;
  let manual = false;

  function glow(x, y, radius, strength) {
    const light = ctx.createRadialGradient(x, y, 1, x, y, radius);
    light.addColorStop(0, `rgba(255, 205, 116, ${strength})`);
    light.addColorStop(.38, `rgba(246, 146, 65, ${strength * .5})`);
    light.addColorStop(1, 'rgba(246, 146, 65, 0)');
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function segment(points) {
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.stroke();
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const sx = width / 792, sy = height / 198;
    const size = Math.min(1.55, Math.max(.8, sy * 1.02));
    const footY = ground(x) * sy;
    const jumping = hop < hopDuration;
    const phase = hop / hopDuration;
    const lift = jumping ? Math.sin(Math.PI * phase) * Math.min(33 * size, Math.max(0, footY - 27 * size)) : 0;
    const walking = playing && !jumping;
    const swing = walking ? Math.sin(stride) : jumping ? .7 : 0;
    const actorX = x * sx;
    if (playing || jumping) {
      for (let i = 1; i <= 4; i++) {
        const behind = x - direction * i * 3.2;
        if (behind < min || behind > max) continue;
        ctx.globalAlpha = (1 - i / 5) * .72;
        ctx.fillStyle = '#ffbf69';
        ctx.beginPath();
        ctx.arc(behind * sx, ground(behind) * sy - (2 + Math.sin(stride - i) * 2) * size, (2.6 - i * .35) * size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = `rgba(48, 28, 25, ${jumping ? .25 : .46})`;
    ctx.beginPath();
    ctx.ellipse(actorX, footY, 6 * size, 1.6 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    const y = footY - lift;
    glow(actorX + direction * 8 * size, y - 13 * size, 24 * size, .69);
    ctx.save();
    ctx.translate(actorX, y);
    ctx.scale(direction * size, size);
    ctx.lineJoin = ctx.lineCap = 'round';
    const pose = [
      [[0, -10], [2 + swing * 4, -5], [swing * 6, jumping ? -2 : 0]],
      [[0, -10], [-2 - swing * 4, -5], [-swing * 6, jumping ? -4 : 0]],
      [[0, -19], [0, -10]],
      [[0, -18], [4, -14], [8, -14]],
    ];
    ctx.strokeStyle = '#f8e6ca';
    ctx.lineWidth = 4;
    pose.forEach(segment);
    ctx.strokeStyle = '#412521';
    ctx.lineWidth = 2.2;
    pose.forEach(segment);
    ctx.fillStyle = '#412521';
    ctx.strokeStyle = '#f8e6ca';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1, -23, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    segment([[-1, -19], [-5, -17], [-10 - Math.abs(swing) * 3, -18 + swing * 2]]);
    ctx.strokeStyle = '#ca362b';
    ctx.lineWidth = 2;
    segment([[-1, -19], [-5, -17], [-10 - Math.abs(swing) * 3, -18 + swing * 2]]);
    ctx.fillStyle = '#ffcd75';
    ctx.fillRect(7, -15, 4, 5);
    ctx.strokeStyle = '#a63c23';
    ctx.lineWidth = .8;
    ctx.strokeRect(7, -15, 4, 5);
    ctx.restore();
  }

  function schedule() {
    if (!frame && onScreen && !document.hidden && (playing || manual)) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    if (playing) {
      const pace = 52;
      x += direction * pace * dt;
      if (x <= min || x >= max) {
        x = Math.max(min, Math.min(max, x));
        direction *= -1;
      }
      stride += dt * pace * .27;
      nextHop -= dt;
      if (nextHop < 0 && hop >= hopDuration) {
        hop = 0;
        nextHop = 3.2;
      }
    }
    hop = Math.min(hopDuration, hop + dt);
    if (hop >= hopDuration) manual = false;
    draw();
    schedule();
    if (!frame) last = 0;
  }

  function setPlaying(value) {
    playing = value;
    pause.textContent = value ? 'Pause' : 'Play';
    if (!value) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      hop = hopDuration;
      manual = false;
      draw();
    }
    schedule();
  }

  function jump() {
    hop = 0;
    manual = true;
    nextHop = 3.2;
    schedule();
  }
  surface.addEventListener('click', jump);
  surface.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) jump();
  });
  pause.addEventListener('click', () => setPlaying(!playing));
  motion.addEventListener('change', (event) => setPlaying(!event.matches));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = last = 0;
    } else schedule();
  });
  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    draw();
  }).observe(scene);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (onScreen) schedule();
    else {
      cancelAnimationFrame(frame);
      frame = last = 0;
    }
  }).observe(scene);

  canvas.hidden = surface.hidden = controls.hidden = false;
  setPlaying(playing);
}
