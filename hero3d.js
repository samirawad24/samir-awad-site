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

// progress 0→1: particles leave letter targets along their velocities; fade to dust.
function updateDisperse(progress, dt) {
  const pos = particles.geometry.attributes.position.array;
  const { vels, count } = particleData;
  const step = easeOutCubic(progress);
  for (let i = 0; i < count; i++) {
    pos[i * 3]     += vels[i * 3]     * dt * (1 - step * 0.5);
    pos[i * 3 + 1] += vels[i * 3 + 1] * dt * (1 - step * 0.5);
    pos[i * 3 + 2] += vels[i * 3 + 2] * dt * (1 - step * 0.5);
  }
  particles.geometry.attributes.position.needsUpdate = true;
  particleMat.opacity = THREE.MathUtils.lerp(0.95, CONFIG.dustOpacity, step);
  const grow = easeOutCubic(progress);
  for (const c of crystals) c.userData.grow = grow;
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

let crystals = [];

function createCrystals() {
  const geos = [
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.OctahedronGeometry(1, 0),
  ];
  for (let i = 0; i < CONFIG.crystalCount; i++) {
    const color = i % 2 === 0 ? CONFIG.colorA : CONFIG.colorB;
    const mat = new THREE.MeshStandardMaterial({
      color, metalness: 0.1, roughness: 0.15,
      transparent: true, opacity: 0.5,
      emissive: color, emissiveIntensity: 0.35,
    });
    const mesh = new THREE.Mesh(geos[i % geos.length], mat);
    // wireframe edges catch light — the "crystal" read
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })
    );
    mesh.add(edges);

    const basePos = new THREE.Vector3(
      THREE.MathUtils.randFloatSpread(60),  // x: -30..30
      THREE.MathUtils.randFloatSpread(26),  // y: -13..13
      THREE.MathUtils.randFloat(-14, 6)     // z: behind and around text plane
    );
    mesh.position.copy(basePos);
    const baseScale = THREE.MathUtils.randFloat(1.2, 2.6);
    mesh.scale.setScalar(0); // grown in during DISPERSE
    mesh.userData = {
      baseScale,
      basePos,
      spin: new THREE.Vector3(Math.random() * 0.4 + 0.1, Math.random() * 0.5 + 0.15, Math.random() * 0.3),
      driftPhase: Math.random() * Math.PI * 2,
      hover: 0, // 0..1, eased toward hoverTarget
      hoverTarget: 0,
    };
    heroGroup.add(mesh);
    crystals.push(mesh);
  }
}

function updateCrystals(dt, t) {
  for (const c of crystals) {
    const u = c.userData;
    const speed = 1 + u.hover * 2.5; // hover spins faster
    c.rotation.x += u.spin.x * speed * dt;
    c.rotation.y += u.spin.y * speed * dt;
    c.rotation.z += u.spin.z * speed * dt;
    // slow individual drift path around basePos
    c.position.x = u.basePos.x + Math.sin(t * 0.25 + u.driftPhase) * 1.6;
    c.position.y = u.basePos.y + Math.sin(t * 0.32 + u.driftPhase * 2) * 1.2;
    c.position.z = u.basePos.z + Math.cos(t * 0.2 + u.driftPhase) * 1.0;
    // ease hover 0..1 and apply glow + scale (u.grow 0→1 is set during DISPERSE)
    u.hover += (u.hoverTarget - u.hover) * Math.min(dt * 8, 1);
    c.material.emissiveIntensity = 0.35 + u.hover * 0.65;
    c.scale.setScalar(u.baseScale * (u.grow ?? 0) * (1 + (CONFIG.hoverScale - 1) * u.hover));
  }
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
  createCrystals();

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

const pointer = new THREE.Vector2(0, 0);   // NDC -1..1
let pointerActive = false;
const raycaster = new THREE.Raycaster();

if (!isMobile) {
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pointerActive = true;
  }, { passive: true });
} else if (heroSection) {
  // Touch: tapping the hero pulses every crystal (glow + spin), then decays.
  heroSection.addEventListener('touchstart', () => {
    for (const c of crystals) c.userData.hoverTarget = 1;
    setTimeout(() => { for (const c of crystals) c.userData.hoverTarget = 0; }, 600);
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

  if (!pointerActive || phase !== 'AMBIENT') return;
  raycaster.setFromCamera(pointer, camera);
  for (const c of crystals) {
    // proximity along the ray, not exact intersection — forgiving hover
    const dist = raycaster.ray.distanceToPoint(c.position);
    c.userData.hoverTarget = dist < CONFIG.hoverRadius ? 1 : 0;
  }
}

let phase = 'FORMING';
let phaseStart = 0;
let breakEarly = false;

// First interaction after the letters have formed breaks them apart early.
['pointermove', 'wheel', 'touchstart', 'scroll'].forEach((ev) =>
  window.addEventListener(ev, () => { breakEarly = true; }, { passive: true, once: false })
);

function setPhase(name, t) { phase = name; phaseStart = t; }

function tick(dt, t) {
  if (phase === 'FORMING') {
    const p = Math.min((t - phaseStart) / CONFIG.formDuration, 1);
    updateFormation(p);
    if (p >= 1) { setPhase('HOLD', t); breakEarly = false; }
  } else if (phase === 'HOLD') {
    if (breakEarly || t - phaseStart >= CONFIG.holdDuration) setPhase('DISPERSE', t);
  } else if (phase === 'DISPERSE') {
    const p = Math.min((t - phaseStart) / CONFIG.disperseDuration, 1);
    updateDisperse(p, dt);
    if (p >= 1) setPhase('AMBIENT', t);
  } else { // AMBIENT
    updateDust(dt, t);
  }
  updateCrystals(dt, t);
  updateInteraction(dt);
}
