// Hero 3D: the three project screenshots float as glossy panels among glass spheres.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const host = document.querySelector("[data-shots]");
if (host) start(host);

function start(host) {
  const canvas = document.createElement("canvas");
  canvas.className = "scene3d";
  canvas.setAttribute("aria-hidden", "true");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return; // no WebGL: the flat screenshots stay
  }
  host.append(canvas);
  host.classList.add("is-3d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0, 11);

  const world = new THREE.Group();
  scene.add(world);

  // panels: screenshot on the front, glossy plum slab behind it
  const loader = new THREE.TextureLoader();
  const slabMat = new THREE.MeshPhysicalMaterial({ color: 0x2a1236, metalness: 0.2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const W = 3.4, H = W / 1.6;
  const panels = [
    { src: "img/monitor-cen.jpg", p: [-1.35, 1.05, -1.6], r: [0.05, 0.42, 0.05] },
    { src: "img/excel-raport.jpg", p: [1.25, 0.35, -0.5], r: [-0.04, -0.36, -0.03] },
    { src: "img/pizzeria-zar.jpg", p: [-0.35, -1.05, 0.8], r: [0.08, 0.18, 0.02] },
  ].map(({ src, p, r }, i) => {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(new RoundedBoxGeometry(W + 0.14, H + 0.14, 0.12, 4, 0.07), slabMat);
    const tex = loader.load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    face.position.z = 0.065;
    g.add(slab, face);
    g.position.set(...p);
    g.rotation.set(...r);
    g.userData = { base: g.position.clone(), phase: i * 2.1 };
    world.add(g);
    return g;
  });

  // glass spheres in the accent colours give the space its depth
  const orbs = [
    { c: 0xff9a6c, s: 0.42, p: [2.6, 1.7, -2.2] },
    { c: 0xc77dff, s: 0.3, p: [-2.9, -1.6, 0.4] },
    { c: 0xff9a6c, s: 0.18, p: [1.9, -1.9, 1.6] },
    { c: 0xc77dff, s: 0.55, p: [-2.4, 2.1, -3.4] },
  ].map(({ c, s, p }, i) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(s, 48, 32),
      new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, metalness: 0, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.4, sheen: 0.4, emissive: c, emissiveIntensity: 0.18 }),
    );
    m.position.set(...p);
    m.userData = { base: m.position.clone(), phase: i * 1.7 };
    world.add(m);
    return m;
  });

  const key = new THREE.DirectionalLight(0xffe2d4, 1.4);
  key.position.set(3, 4, 6);
  scene.add(key, new THREE.AmbientLight(0x6a3d7a, 0.6));

  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = w / h < 1.2 ? 13 : 11; // step back on tall layouts so nothing is cut
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(host);
  resize();

  const pointer = new THREE.Vector2();
  addEventListener("pointermove", e => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

  const t0 = performance.now();
  const frame = () => {
    const t = ((performance.now() - t0) / 1000) * (reduce ? 0.6 : 1); // calmer, not frozen, with reduced motion
    for (const o of [...panels, ...orbs]) {
      const { base, phase } = o.userData;
      o.position.y = base.y + Math.sin(t * 0.7 + phase) * 0.12;
      o.position.x = base.x + Math.cos(t * 0.5 + phase) * 0.06;
    }
    world.rotation.y += (pointer.x * 0.5 - world.rotation.y) * 0.05;
    world.rotation.x += (pointer.y * 0.3 - world.rotation.x) * 0.05;
    renderer.render(scene, camera);
  };
  new IntersectionObserver(([e]) => renderer.setAnimationLoop(e.isIntersecting ? frame : null)).observe(host);
}
