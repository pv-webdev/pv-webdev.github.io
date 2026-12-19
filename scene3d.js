// Page-wide 3D: the camera travels down a column of glass shapes as you scroll.
// The project panels stay pinned to their spot in the hero and fan out into depth as the hero leaves.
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
  document.body.prepend(canvas);
  host.classList.add("is-3d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = matchMedia("(max-width: 680px)").matches;
  const perf3d = window.perf3d;
  renderer.setPixelRatio(perf3d.dpr());
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  scene.environmentIntensity = 0.8;
  scene.fog = new THREE.Fog(0x0b0b0c, 12, 30); // far shapes sink into the night, so text over them stays readable
  const FOV = 34, CAM_Z = 12;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.z = CAM_Z;
  const key = new THREE.DirectionalLight(0xffe2d4, 1.5);
  key.position.set(3, 4, 6);
  scene.add(key, new THREE.AmbientLight(0x6e6660, 0.65));
  const worldPerPx = () => (2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / innerHeight;

  // project panels, pinned to the .shots box
  const loader = new THREE.TextureLoader();
  const slabMat = new THREE.MeshPhysicalMaterial({ color: 0x1c1b1e, metalness: 0.2, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const W = 3.4, H = W / 1.6, PANELS_W = 6.8;
  const panelsGroup = new THREE.Group();
  scene.add(panelsGroup);
  const panels = [
    { src: "img/monitor-cen.jpg", p: [-1.35, 1.05, -1.6], r: [0.05, 0.42, 0.05], out: [-2.6, 1.8, -3] },
    { src: "img/excel-raport.jpg", p: [1.25, 0.35, -0.5], r: [-0.04, -0.36, -0.03], out: [2.8, 0.6, -1.5] },
    { src: "img/pizzeria-zar.jpg", p: [-0.35, -1.05, 0.8], r: [0.08, 0.18, 0.02], out: [-0.6, -2.2, 2.4] },
    { src: "img/sync-cen.jpg", p: [1.55, 1.7, -2.6], r: [0.06, -0.44, 0.04], out: [3.2, 2.8, -4.4] },
  ].map(({ src, p, r, out }, i) => {
    const g = new THREE.Group();
    const tex = loader.load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false }));
    face.position.z = 0.065;
    g.add(new THREE.Mesh(new RoundedBoxGeometry(W + 0.14, H + 0.14, 0.12, 4, 0.07), slabMat), face);
    g.userData = { base: new THREE.Vector3(...p), out: new THREE.Vector3(...out), rot: new THREE.Euler(...r), phase: i * 2.1, src, scroll: 0 };
    panelsGroup.add(g);
    return g;
  });

  // the column of glass shapes the camera travels through, spread over the page height
  const pageWorld = () => document.documentElement.scrollHeight * worldPerPx();
  const shapes = [];
  const geos = [new THREE.SphereGeometry(1, 48, 32), new THREE.TorusGeometry(0.8, 0.28, 32, 96), new THREE.IcosahedronGeometry(1, 1)];
  const colors = [0xff9a6c, 0xffc46b, 0xff6f61, 0xe8c9a8];
  const COUNT = narrow ? 14 : 30;
  for (let i = 0; i < COUNT; i++) {
    const kind = i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : 0;
    const c = colors[i % colors.length];
    const m = new THREE.Mesh(geos[kind], new THREE.MeshPhysicalMaterial({
      color: c, roughness: kind === 2 ? 0.35 : 0.08, metalness: 0, clearcoat: 1, iridescence: 0.6, iridescenceIOR: 1.4,
      emissive: c, emissiveIntensity: 0.08, flatShading: kind === 2,
    }));
    const s = 0.18 + Math.random() ** 2 * 0.75;
    m.scale.setScalar(s);
    m.userData = { u: (i + Math.random()) / COUNT, x: (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 7), z: -13 + Math.random() * 9.5, phase: Math.random() * 6, spin: (Math.random() - 0.5) * 0.6 };
    scene.add(m);
    shapes.push(m);
  }

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();
  const thin = () => shapes.forEach((m, i) => { if (i >= perf3d.count(COUNT)) m.removeFromParent(); }); // light mode keeps a share
  thin();
  perf3d.onLite(() => { renderer.setPixelRatio(1); thin(); resize(); });

  const pointer = new THREE.Vector2();
  addEventListener("pointermove", e => pointer.set(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });

  // a DOM box -> centre and width on the z=0 plane, seen from the current camera
  const ray = new THREE.Vector3();
  const onPlane = (x, y) => {
    ray.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    return camera.position.clone().addScaledVector(ray, -camera.position.z / ray.z);
  };

  // portal: the chosen panel flies onto the camera and fills the screen, then the project page opens
  const REPOS = ["monitor-cen", "excel-raport", "pizzeria-zar", "sync-cen"];
  let portal = null;
  const ndcOf = v => v.clone().project(camera);
  window.hubPortal = (repo, fromEl) => new Promise(resolve => {
    const g = panels[REPOS.indexOf(repo)];
    if (!g || portal) return resolve();
    scene.attach(g); // keep where it is on screen, leave the group
    canvas.style.zIndex = "60"; // fly over the page, not behind the project cards
    const n = ndcOf(g.getWorldPosition(new THREE.Vector3()));
    if (fromEl && (Math.abs(n.x) > 1.1 || Math.abs(n.y) > 1.1)) {
      // the hero is far above: start the panel at the clicked button instead
      const r = fromEl.getBoundingClientRect();
      g.position.copy(onPlane(r.left + r.width / 2, r.top + r.height / 2));
      g.scale.setScalar(0.25);
      g.quaternion.copy(camera.quaternion);
    }
    portal = { g, p0: g.position.clone(), q0: g.quaternion.clone(), s0: g.scale.x, t: 0, resolve };
  });
  // back button from a project (page restored from cache): put the panel back
  addEventListener("pageshow", e => {
    if (!e.persisted || !portal) return;
    panelsGroup.add(portal.g);
    portal.g.scale.setScalar(1);
    canvas.style.zIndex = "";
    portal = null;
  });
  // live preview: each panel swaps to a tall shot of its site and scrolls through it, like someone browsing
  panels.forEach(g => loader.load(g.userData.src.replace(".jpg", "-tall.jpg"), t => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.repeat.y = Math.min(1, t.image.width / (W / H) / t.image.height); // one screen of the page
    t.offset.y = 1 - t.repeat.y; // its top
    const face = g.children[1];
    face.material.map.dispose();
    face.material.map = t;
    g.userData.tall = t;
  }));
  let hoverPanel = -1; // the panel under the pointer holds still, so it can be read
  // the hero panels themselves are clickable
  const picker = new THREE.Raycaster(), pickNdc = new THREE.Vector2(9, 9);
  const faces = panels.map(g => g.children[1]);
  const panelAt = (x, y) => {
    pickNdc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    picker.setFromCamera(pickNdc, camera);
    const hit = picker.intersectObjects(faces, false)[0];
    return hit ? faces.indexOf(hit.object) : -1;
  };
  host.addEventListener("pointermove", e => { hoverPanel = panelAt(e.clientX, e.clientY); host.style.cursor = hoverPanel >= 0 ? "pointer" : ""; });
  host.addEventListener("pointerleave", () => { hoverPanel = -1; });
  host.addEventListener("click", async e => {
    const i = panelAt(e.clientX, e.clientY);
    if (i < 0) return;
    await window.hubPortal(REPOS[i]);
    location.href = `${REPOS[i]}/`;
  });

  const pace = reduce ? 0.6 : 1; // calmer, not frozen, with reduced motion
  let t = 0, last = performance.now(), tilt = 0;
  renderer.setAnimationLoop(now => {
    const dtReal = (now - last) / 1000;
    t += Math.min(0.05, dtReal) * pace;
    last = now;
    const s = window.scroll3d || { y: scrollY, velocity: 0 };
    const k = worldPerPx();
    // camera goes down with the page; the pointer adds a little parallax
    camera.position.x += (pointer.x * 0.8 - camera.position.x) * 0.05;
    camera.position.y = -s.y * k - pointer.y * 0.4;
    camera.lookAt(camera.position.x * 0.4, camera.position.y, 0);
    tilt += (THREE.MathUtils.clamp(s.velocity * 0.0009, -0.06, 0.06) - tilt) * 0.08; // banking while you scroll
    camera.rotateZ(tilt);
    camera.updateMatrixWorld();

    // panels: glued to the .shots box, fanning out as the hero scrolls away
    const r = host.getBoundingClientRect();
    const hp = THREE.MathUtils.clamp(s.y / (innerHeight * 0.9), 0, 1);
    const c = onPlane(r.left + r.width / 2, r.top + r.height / 2), l = onPlane(r.left, r.top + r.height / 2);
    panelsGroup.position.copy(c);
    panelsGroup.scale.setScalar(((c.x - l.x) * 2) / PANELS_W);
    panelsGroup.rotation.y += (pointer.x * 0.5 + hp * 0.4 - panelsGroup.rotation.y) * 0.06; // small turns: the faces stay towards the camera
    panelsGroup.rotation.x += (pointer.y * 0.3 + hp * 0.2 - panelsGroup.rotation.x) * 0.06;
    for (const g of panels) {
      if (portal && g === portal.g) continue;
      const { base, out, rot, phase } = g.userData;
      g.position.lerpVectors(base, out, hp);
      g.position.y += Math.sin(t * 0.7 + phase) * 0.12;
      g.rotation.set(rot.x + hp * 0.25, rot.y + hp * (phase - 3) * 0.1, rot.z);
      const tall = g.userData.tall;
      if (tall) { // 16 s loop: rest at the top, scroll down, rest at the bottom, scroll back
        if (panels.indexOf(g) !== hoverPanel) g.userData.scroll += Math.min(0.05, dtReal) * pace;
        const u = ((g.userData.scroll + phase * 2.3) % 16) / 16, ease = k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
        const pos = u < 0.12 ? 0 : u < 0.5 ? ease((u - 0.12) / 0.38) : u < 0.62 ? 1 : 1 - ease((u - 0.62) / 0.38);
        tall.offset.y = (1 - tall.repeat.y) * (1 - pos);
      }
    }

    if (portal) {
      portal.t = Math.min(1, portal.t + Math.min(0.05, dtReal) / 0.85);
      const e = portal.t < 0.5 ? 4 * portal.t ** 3 : 1 - (-2 * portal.t + 2) ** 3 / 2;
      const dist = 3;
      const target = camera.position.clone().add(new THREE.Vector3(0, 0, -dist).applyQuaternion(camera.quaternion));
      const fill = (2 * dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / H * 1.04; // panel height = screen height
      portal.g.position.lerpVectors(portal.p0, target, e);
      portal.g.quaternion.slerpQuaternions(portal.q0, camera.quaternion, e);
      portal.g.scale.setScalar(THREE.MathUtils.lerp(portal.s0, fill * Math.max(1, camera.aspect / 1.6), e));
      if (portal.t === 1 && portal.resolve) { portal.resolve(); portal.resolve = null; }
    }

    // shapes: placed along the page height, drifting and spinning
    const total = pageWorld();
    for (const m of shapes) {
      const { u, x, z, phase, spin } = m.userData;
      m.position.set(x + Math.cos(t * 0.4 + phase) * 0.3, 3 - u * total + Math.sin(t * 0.6 + phase) * 0.35, z);
      m.rotation.x = t * spin + phase;
      m.rotation.y = t * spin * 0.7;
    }
    renderer.render(scene, camera);
  });
}
