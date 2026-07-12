// hero3d.js — 3D immersive hero: "SA" particle formation → explode → comet lands on CTA.
// Self-contained ES module. If anything here fails, the CSS orb hero remains.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const CONFIG = {
  particleCount: 2000,        // desktop particle count (spec: 1500–2500)
  mobileFactor: 0.5,          // mobile gets half
  particleSize: 0.22,         // world units ≈ 2–3 px at cameraZ
  formDuration: 2.5,          // seconds to assemble "SA"
  holdDuration: 1.5,          // seconds to hold before exploding
  explodeDuration: 0.7,       // outward burst
  cometDuration: 3.4,         // loop around hero + dive to the CTA button
  settleDuration: 1.0,        // converge on button, fade out
  cometCount: 350,            // particles in the dedicated comet system
  cometSize: 0.55,            // comet particles are larger than dust
  cometLagMax: 0.06,          // tail length as curve-parameter lag (tight, bright streak)
  dustFactor: 0.3,            // color dim factor for ambient dust (additive = dimmer glow)
  colorA: new THREE.Color(0x5b7cff), // electric blue
  colorB: new THREE.Color(0x38e8c6), // mint
  letterText: 'SA',
  cameraZ: 60,
};

const canvas = document.getElementById('heroCanvas');
const heroSection = document.getElementById('top');
const heroBg = canvas ? canvas.parentElement : null;
const ctaBtn = document.querySelector('.hero-ctas .btn-ghost'); // "View Examples"

function bail() {
  if (canvas) canvas.remove(); // orb fallback shows automatically
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const webglOK = (() => {
  try {
    const test = document.createElement('canvas');
    return !!(test.getContext('webgl2') || test.getContext('webgl'));
  } catch { return false; }
})();

const isMobile = window.matchMedia('(pointer: coarse)').matches;

// Draw CONFIG.letterText on an offscreen 2D canvas and sample opaque pixels
// into world-space points. No image assets; letters change in CONFIG.
function sampleLetterPoints(count) {
  const w = 320, h = 160;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.font = '700 130px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(CONFIG.letterText, w / 2, h / 2);
  const data = ctx.getImageData(0, 0, w, h).data;
  const pts = [];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (data[(y * w + x) * 4 + 3] > 128) pts.push([x, y]);
    }
  }
  const scale = 0.17; // maps 320px canvas → ~54 world units wide
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [px, py] = pts[(Math.random() * pts.length) | 0];
    out[i * 3]     = (px - w / 2) * scale + (Math.random() - 0.5) * 0.3;
    out[i * 3 + 1] = (h / 2 - py) * scale + (Math.random() - 0.5) * 0.3;
    out[i * 3 + 2] = (Math.random() - 0.5) * 3;
  }
  return out;
}

let particles, particleMat, particleData;

function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }
function easeInOutQuad(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

function createParticles() {
  const count = Math.round(CONFIG.particleCount * (isMobile ? CONFIG.mobileFactor : 1));
  const targets = sampleLetterPoints(count);
  const starts = new Float32Array(count * 3);
  const vels = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const baseColors = new Float32Array(count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    // start: random shell far from center, so particles "fly in"
    const v = new THREE.Vector3().randomDirection().multiplyScalar(70 + Math.random() * 40);
    starts.set([v.x, v.y, v.z], i * 3);
    positions.set([v.x, v.y, v.z], i * 3);
    // explode velocity: outward burst + random drift
    const d = new THREE.Vector3().randomDirection().multiplyScalar(4 + Math.random() * 8);
    vels.set([d.x, d.y, d.z], i * 3);
    // blue→mint gradient across the letterforms by x position
    const gx = THREE.MathUtils.clamp((targets[i * 3] + 27) / 54, 0, 1);
    col.lerpColors(CONFIG.colorA, CONFIG.colorB, gx);
    colors.set([col.r, col.g, col.b], i * 3);
    baseColors.set([col.r, col.g, col.b], i * 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  particleMat = new THREE.PointsMaterial({
    size: CONFIG.particleSize, vertexColors: true, transparent: true,
    opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  particles = new THREE.Points(geo, particleMat);
  heroGroup.add(particles);
  particleData = { starts, targets, vels, baseColors, count };
}

// Dedicated comet system: fewer, larger, brighter particles. Hidden until COMET.
let cometPts, cometMat, cometData;

function createComet() {
  const count = Math.round(CONFIG.cometCount * (isMobile ? CONFIG.mobileFactor : 1));
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const lags = new Float32Array(count);
  const jits = new Float32Array(count * 3);
  const white = new THREE.Color(0xf2fbff);
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    lags[i] = Math.pow(Math.random(), 1.6) * CONFIG.cometLagMax; // dense head, thin tail
    const j = new THREE.Vector3().randomDirection().multiplyScalar(0.2 + lags[i] * 25);
    jits.set([j.x, j.y, j.z], i * 3);
    // spawn where the SA exploded; the burst hides the handoff
    positions.set([(Math.random() - 0.5) * 6, 2 + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4], i * 3);
    // white-hot head → mint → blue tail
    const tailT = lags[i] / CONFIG.cometLagMax;
    col.copy(white).lerp(tailT < 0.5 ? CONFIG.colorB : CONFIG.colorA, 0.25 + tailT * 0.75);
    colors.set([col.r, col.g, col.b], i * 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  cometMat = new THREE.PointsMaterial({
    size: CONFIG.cometSize, vertexColors: true, transparent: true,
    opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  cometPts = new THREE.Points(geo, cometMat);
  cometPts.visible = false;
  heroGroup.add(cometPts);
  cometData = { lags, jits, count };
}

// progress 0→1: every particle eased from start → letter target,
// staggered so the letters "pour in" rather than snap.
function updateFormation(progress) {
  const pos = particles.geometry.attributes.position.array;
  const { starts, targets, count } = particleData;
  for (let i = 0; i < count; i++) {
    const stagger = (i % 100) / 100 * 0.3;
    const p = easeOutCubic(THREE.MathUtils.clamp((progress - stagger) / (1 - stagger), 0, 1));
    pos[i * 3]     = THREE.MathUtils.lerp(starts[i * 3],     targets[i * 3],     p);
    pos[i * 3 + 1] = THREE.MathUtils.lerp(starts[i * 3 + 1], targets[i * 3 + 1], p);
    pos[i * 3 + 2] = THREE.MathUtils.lerp(starts[i * 3 + 2], targets[i * 3 + 2], p);
  }
  particles.geometry.attributes.position.needsUpdate = true;
}

// Outward burst after the hold. All letter particles become dimming dust.
function updateExplode(progress, dt) {
  const pos = particles.geometry.attributes.position.array;
  const colAttr = particles.geometry.attributes.color.array;
  const { vels, baseColors, count } = particleData;
  const step = easeOutCubic(progress);
  const f = THREE.MathUtils.lerp(1, CONFIG.dustFactor, step);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     += vels[i * 3]     * dt * 3 * (1 - step * 0.6);
    pos[i * 3 + 1] += vels[i * 3 + 1] * dt * 3 * (1 - step * 0.6);
    pos[i * 3 + 2] += vels[i * 3 + 2] * dt * 3 * (1 - step * 0.6);
    colAttr[i * 3]     = baseColors[i * 3] * f;
    colAttr[i * 3 + 1] = baseColors[i * 3 + 1] * f;
    colAttr[i * 3 + 2] = baseColors[i * 3 + 2] * f;
  }
  particles.geometry.attributes.position.needsUpdate = true;
  particles.geometry.attributes.color.needsUpdate = true;
}

// Ambient dust: slow perpetual drift.
function updateDust(dt, t) {
  const pos = particles.geometry.attributes.position.array;
  const { vels, count } = particleData;
  for (let i = 0; i < count; i++) {
    pos[i * 3]     += vels[i * 3]     * dt * 0.06;
    pos[i * 3 + 1] += vels[i * 3 + 1] * dt * 0.06 + Math.sin(t * 0.5 + i) * dt * 0.05;
    pos[i * 3 + 2] += vels[i * 3 + 2] * dt * 0.06;
  }
  particles.geometry.attributes.position.needsUpdate = true;
}

// ---- Comet flight ----

let cometCurve = null;
let landedLocal = null; // button position in heroGroup-local coords

// The CTA button's center, projected onto the z=0 world plane.
function buttonWorldPos() {
  if (!ctaBtn) return new THREE.Vector3(0, -10, 0);
  const r = ctaBtn.getBoundingClientRect();
  const hr = heroSection.getBoundingClientRect();
  const nx = ((r.left + r.width / 2) - hr.left) / hr.width * 2 - 1;
  const ny = -((((r.top + r.height / 2) - hr.top) / hr.height) * 2 - 1);
  const v = new THREE.Vector3(nx, ny, 0.5).unproject(camera);
  const dir = v.sub(camera.position).normalize();
  const dist = -camera.position.z / dir.z;
  return camera.position.clone().add(dir.multiplyScalar(dist));
}

// One sweeping loop around the hero, then a dive onto the button.
function buildCometCurve() {
  const halfH = Math.tan(THREE.MathUtils.degToRad(45 / 2)) * CONFIG.cameraZ;
  const halfW = halfH * camera.aspect;
  const btn = buttonWorldPos();
  cometCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2, 0),                          // where the SA was
    new THREE.Vector3(-halfW * 0.55, halfH * 0.45, -6),  // up-left
    new THREE.Vector3(0, halfH * 0.7, -10),              // across the top
    new THREE.Vector3(halfW * 0.6, halfH * 0.25, -6),    // down the right
    new THREE.Vector3(halfW * 0.45, -halfH * 0.45, 2),   // swing low
    new THREE.Vector3(-halfW * 0.15, -halfH * 0.1, 4),   // curl back in
    btn,                                                 // land on View Examples
  ], false, 'catmullrom', 0.6);
  landedLocal = heroGroup.worldToLocal(btn.clone());
}

const _pt = new THREE.Vector3();

// uHead 0→1 along the curve; comet particles trail behind the head.
function updateComet(uHead) {
  const pos = cometPts.geometry.attributes.position.array;
  const { lags, jits, count } = cometData;
  const finalBlend = THREE.MathUtils.smoothstep(uHead, 0.85, 1); // tighten onto the button
  for (let i = 0; i < count; i++) {
    const u = Math.max(uHead - lags[i] * (1 - finalBlend), 0);
    cometCurve.getPoint(u, _pt);
    const spread = 1 - finalBlend;
    const tx = _pt.x + jits[i * 3] * spread;
    const ty = _pt.y + jits[i * 3 + 1] * spread;
    const tz = _pt.z + jits[i * 3 + 2] * spread;
    // strong pull toward the moving target keeps the streak fluid
    pos[i * 3]     += (tx - pos[i * 3]) * 0.28;
    pos[i * 3 + 1] += (ty - pos[i * 3 + 1]) * 0.28;
    pos[i * 3 + 2] += (tz - pos[i * 3 + 2]) * 0.28;
  }
  cometPts.geometry.attributes.position.needsUpdate = true;
}

// After touchdown: comet sinks into the button point and fades out.
function updateSettle(progress) {
  const pos = cometPts.geometry.attributes.position.array;
  const { count } = cometData;
  for (let i = 0; i < count; i++) {
    pos[i * 3]     += (landedLocal.x - pos[i * 3]) * 0.15;
    pos[i * 3 + 1] += (landedLocal.y - pos[i * 3 + 1]) * 0.15;
    pos[i * 3 + 2] += (landedLocal.z - pos[i * 3 + 2]) * 0.15;
  }
  cometPts.geometry.attributes.position.needsUpdate = true;
  cometMat.opacity = 1 - easeOutCubic(progress);
  if (progress >= 1) cometPts.visible = false;
}

// ---- Interaction (scene tilt) ----

const pointer = new THREE.Vector2(0, 0);   // NDC -1..1

if (!isMobile) {
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
  }, { passive: true });
}

function updateInteraction(dt) {
  if (isMobile) {
    // autonomous gentle sway instead of cursor tilt
    heroGroup.rotation.y += (Math.sin(clock.elapsedTime * 0.15) * 0.06 - heroGroup.rotation.y) * dt;
    heroGroup.rotation.x += (Math.cos(clock.elapsedTime * 0.12) * 0.04 - heroGroup.rotation.x) * dt;
    return;
  }
  // whole-scene tilt toward the cursor (depth feel)
  heroGroup.rotation.y += (pointer.x * 0.12 - heroGroup.rotation.y) * Math.min(dt * 3, 1);
  heroGroup.rotation.x += (-pointer.y * 0.08 - heroGroup.rotation.x) * Math.min(dt * 3, 1);
}

// ---- Phases ----

let phase = 'FORMING';
let phaseStart = 0;
let breakEarly = false;
let glowFired = false;

// First interaction after the letters have formed breaks them apart early.
['pointermove', 'wheel', 'touchstart', 'scroll'].forEach((ev) =>
  window.addEventListener(ev, () => { breakEarly = true; }, { passive: true })
);

function setPhase(name, t) { phase = name; phaseStart = t; }

function tick(dt, t) {
  if (phase === 'FORMING') {
    const p = Math.min((t - phaseStart) / CONFIG.formDuration, 1);
    updateFormation(p);
    if (p >= 1) { setPhase('HOLD', t); breakEarly = false; }
  } else if (phase === 'HOLD') {
    if (breakEarly || t - phaseStart >= CONFIG.holdDuration) setPhase('EXPLODE', t);
  } else if (phase === 'EXPLODE') {
    const p = Math.min((t - phaseStart) / CONFIG.explodeDuration, 1);
    updateExplode(p, dt);
    if (p >= 1) { buildCometCurve(); cometPts.visible = true; setPhase('COMET', t); }
  } else if (phase === 'COMET') {
    const p = Math.min((t - phaseStart) / CONFIG.cometDuration, 1);
    updateComet(easeInOutQuad(p));
    updateDust(dt, t);
    if (p >= 1) {
      if (ctaBtn && !glowFired) { ctaBtn.classList.add('comet-glow'); glowFired = true; }
      landedLocal = heroGroup.worldToLocal(buttonWorldPos()); // account for current tilt
      setPhase('SETTLE', t);
    }
  } else if (phase === 'SETTLE') {
    const p = Math.min((t - phaseStart) / CONFIG.settleDuration, 1);
    updateSettle(p);
    updateDust(dt, t);
    if (p >= 1) setPhase('AMBIENT', t);
  } else { // AMBIENT
    updateDust(dt, t);
  }
  updateInteraction(dt);
}

// ---- Bootstrap ----

let scene, camera, renderer, heroGroup, clock;

if (!canvas || !heroSection || reducedMotion || !webglOK) {
  bail();
} else {
  init().catch(bail); // any init/runtime setup failure → orb fallback
}

async function init() {
  await document.fonts.ready; // letterform sampling needs Space Grotesk loaded

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  camera.position.z = CONFIG.cameraZ;

  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  heroGroup = new THREE.Group();
  scene.add(heroGroup);

  clock = new THREE.Clock();
  heroBg.classList.add('three-active');
  createParticles();
  createComet();

  resize();
  window.addEventListener('resize', resize);
  renderer.setAnimationLoop(animate);

  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      clock.getDelta(); // swallow the paused gap so animations don't jump
      renderer.setAnimationLoop(animate);
    } else {
      renderer.setAnimationLoop(null);
    }
  }, { threshold: 0.02 }).observe(heroSection);
}

function resize() {
  const w = heroSection.clientWidth, h = heroSection.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05); // clamp tab-switch jumps
  const t = clock.elapsedTime;
  tick(dt, t);
  renderer.render(scene, camera);
}
