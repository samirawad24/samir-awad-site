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

// Filled in by later tasks (particles, crystals, interaction, phases).
function tick(dt, t) {}
