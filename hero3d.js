// hero3d.js — 3D immersive hero: "SA" particle formation → floating crystals.
// Self-contained ES module. If anything here fails, the CSS orb hero remains.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const CONFIG = {
  particleCount: 2000,        // desktop particle count (spec: 1500–2500)
  mobileFactor: 0.5,          // mobile gets half
  particleSize: 0.22,         // world units ≈ 2–3 px at cameraZ
  formDuration: 2.5,          // seconds to assemble "SA"
  holdDuration: 1.5,          // seconds to hold before dispersing
  disperseDuration: 1.8,      // seconds for break-apart / crystal grow-in
  dustOpacity: 0.28,          // ambient dust opacity after disperse
  crystalCount: 10,           // spec: 8–12
  hoverScale: 1.15,
  hoverRadius: 6,             // world-unit proximity for hover reaction
  colorA: new THREE.Color(0x5b7cff), // electric blue
  colorB: new THREE.Color(0x38e8c6), // mint
  letterText: 'SA',
  cameraZ: 60,
};

const canvas = document.getElementById('heroCanvas');
const heroSection = document.getElementById('top');
const heroBg = canvas ? canvas.parentElement : null;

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

function createParticles() {
  const count = Math.round(CONFIG.particleCount * (isMobile ? CONFIG.mobileFactor : 1));
  const targets = sampleLetterPoints(count);
  const starts = new Float32Array(count * 3);
  const vels = new Float32Array(count * 3);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < count; i++) {
    // start: random shell far from center, so particles "fly in"
    const v = new THREE.Vector3().randomDirection().multiplyScalar(70 + Math.random() * 40);
    starts.set([v.x, v.y, v.z], i * 3);
    positions.set([v.x, v.y, v.z], i * 3);
    // disperse velocity: gentle outward + random drift, used after HOLD
    const d = new THREE.Vector3().randomDirection().multiplyScalar(4 + Math.random() * 8);
    vels.set([d.x, d.y, d.z], i * 3);
    // blue→mint gradient across the letterforms by x position
    const gx = THREE.MathUtils.clamp((targets[i * 3] + 27) / 54, 0, 1);
    col.lerpColors(CONFIG.colorA, CONFIG.colorB, gx);
    colors.set([col.r, col.g, col.b], i * 3);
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
  particleData = { starts, targets, vels, count };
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

  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 1.2);
  key.position.set(5, 8, 10);
  scene.add(key);

  clock = new THREE.Clock();
  heroBg.classList.add('three-active');
  createParticles();

  resize();
  window.addEventListener('resize', resize);
  renderer.setAnimationLoop(animate);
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

function tick(dt, t) {
  updateFormation(Math.min(t / CONFIG.formDuration, 1));
}
