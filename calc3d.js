// The quote card's 3D: each ticked service drops in as a labelled glass block and the blocks stack into a "project".
// Unticked blocks slide out and the rest settle. The page script sends { keys, labels, colors } in "calc:change".
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const H = 0.62, GAP = 0.05, W = 2.3, D = 1.3;

function label(text, color) {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 140;
  const g = c.getContext("2d");
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1a0820";
  g.font = `700 ${text.length > 9 ? 50 : 60}px Unbounded, Onest, system-ui, sans-serif`;
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function start(host) {
  const canvas = document.createElement("canvas");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return; // no WebGL: the price and the button are all the card needs
  }
  host.prepend(canvas);
  const perf3d = window.perf3d;
  renderer.setPixelRatio(perf3d.dpr());
  renderer.toneMapping = THREE.NeutralToneMapping;
  perf3d.onLite(() => { renderer.setPixelRatio(1); resize(); });

  const scene = new THREE.Scene();
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  scene.environmentIntensity = 0.9;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const sun = new THREE.DirectionalLight(0xffe0d0, 1.6);
  sun.position.set(3, 6, 4);
  scene.add(sun);

  const tower = new THREE.Group();
  scene.add(tower);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.95, 0.1, 64), new THREE.MeshPhysicalMaterial({ color: 0x2a1238, roughness: 0.4, clearcoat: 0.6 }));
  plate.position.y = -0.05;
  tower.add(plate);

  const geo = new RoundedBoxGeometry(W, H, D, 4, 0.1);
  const blocks = new Map(); // key -> block
  const leaving = [];
  let order = [];

  function sideMat(color) {
    return new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, iridescence: 0.45, iridescenceIOR: 1.4, emissive: color, emissiveIntensity: 0.06 });
  }
  function redrawWhenFont(mat, text, color) {
    const font = "700 60px Unbounded";
    if (document.fonts.check(font, text)) return;
    document.fonts.load(font, text).then(() => { if (!mat.map) return; mat.map.dispose(); mat.map = label(text, color); });
  }
  function update({ keys, labels, colors }) {
    for (const [k, b] of blocks) if (!keys.includes(k)) { b.t = 0; b.dir = Math.random() < 0.5 ? -1 : 1; leaving.push(b); blocks.delete(k); }
    for (const k of keys) {
      let b = blocks.get(k);
      if (!b) {
        const side = sideMat(colors[k]);
        const front = new THREE.MeshStandardMaterial({ map: label(labels[k], colors[k]), roughness: 0.35 });
        redrawWhenFont(front, labels[k], colors[k]);
        // RoundedBoxGeometry keeps the box's 6 face groups: +x, -x, +y, -y, +z (front), -z
        const m = new THREE.Mesh(geo, [side, side, side, side, front, side]);
        m.rotation.y = (Math.random() - 0.5) * 0.16; // stacked by hand, not by a machine
        // the new top block drops from above; one that goes under others slides in from the side, so nothing passes through a block
        const i = keys.indexOf(k), top = i === keys.length - 1;
        b = { m, front, key: k, y: top ? H / 2 + i * (H + GAP) + 3 : H / 2 + i * (H + GAP), vy: 0, x: top ? 0 : (Math.random() < 0.5 ? -6 : 6) };
        m.position.set(b.x, b.y, 0);
        tower.add(m);
        blocks.set(k, b);
      } else if (b.label !== labels[k]) { // language changed
        b.front.map.dispose();
        b.front.map = label(labels[k], colors[k]);
        redrawWhenFont(b.front, labels[k], colors[k]);
      }
      b.label = labels[k];
    }
    order = keys;
  }
  addEventListener("calc:change", e => update(e.detail));
  if (window.calcState) update(window.calcState);

  const pointer = { x: 0 };
  host.addEventListener("pointermove", e => { const r = host.getBoundingClientRect(); pointer.x = (e.clientX - r.left) / r.width - 0.5; });
  host.addEventListener("pointerleave", () => { pointer.x = 0; });

  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host);
  resize();

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pace = reduce ? 0.6 : 1; // calmer, not frozen, with reduced motion
  let t = 0, last = performance.now(), camY = 1;
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000) * pace;
    last = now;
    t += dt;
    order.forEach((k, i) => {
      const b = blocks.get(k), target = H / 2 + i * (H + GAP);
      if (b.y > target + 1e-3 || b.vy > 0) { // falling (or bouncing): gravity, and the block below is solid
        b.vy -= 22 * dt;
        b.y += b.vy * dt;
        if (b.y <= target) { b.y = target; b.vy = b.vy < -2 ? -b.vy * 0.22 : 0; }
      } else { b.y += (target - b.y) * (1 - Math.exp(-dt * 14)); b.vy = 0; } // lifted when a block slides in below
      b.x += (0 - b.x) * (1 - Math.exp(-dt * 7));
      b.m.position.set(b.x, b.y, 0);
    });
    for (let i = leaving.length - 1; i >= 0; i--) {
      const b = leaving[i];
      b.t += dt;
      b.m.position.x += b.dir * dt * 7;
      b.m.rotation.z -= b.dir * dt * 3;
      b.m.scale.setScalar(Math.max(0.001, 1 - b.t / 0.4));
      if (b.t >= 0.4) { b.m.removeFromParent(); b.front.map.dispose(); new Set(b.m.material).forEach(m => m.dispose()); leaving.splice(i, 1); }
    }
    tower.rotation.y += (Math.sin(t * 0.45) * 0.35 - 0.45 + pointer.x * 0.6 - tower.rotation.y) * 0.06;
    // the camera rises and backs off as the stack grows, so the whole project stays in frame
    const height = Math.max(1, order.length) * (H + GAP);
    camY += (height / 2 - camY) * 0.06;
    const dist = 6.2 + height * 1.1;
    camera.position.set(0, camY + dist * 0.38, dist);
    camera.lookAt(0, camY, 0);
    renderer.render(scene, camera);
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { last = performance.now(); renderer.setAnimationLoop(frame); }
    else renderer.setAnimationLoop(null);
  }).observe(host);
}

// started last: the constants above must exist first
const host = document.querySelector("[data-tower]");
if (host) document.fonts.ready.then(() => start(host)); // labels are drawn with the page font
