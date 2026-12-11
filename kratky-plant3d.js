/* FormAC 3D pak choi simulation for Kratky Lab (rev. 2).
   Modelled from the reference photos in this repo
   (pak-choi-guide.jpg, stage-*.jpg, kratky-box-2.jpg):
   - Leaf = two parts: thick white spoon petiole (channelled, upright
     vase) + broad oval blade bending out after the petiole, pale
     raised midrib, diagonal veins, wavy dark margin, glossy top.
   - Roots span TWO zones of one root system (Kratky fact):
     upper AIR roots hang in the moist air gap, absorb oxygen,
     thicker, matte white, branching; lower WATER roots stay
     submerged, absorb water + nutrients, thinner, wet/translucent.
     As the level falls (Kratky: never refilled) more root hangs
     in air. Overfilling submerges air roots, which can rot.
   - Label chips (Green Leaves / Spoon Stems / Air Gap / Roots &
     Water) are buttons: click to highlight that part in 3D,
     click again to clear. Other parts dim.
   States mirror renderUnifiedKratkyPlant in index.html.
   If this module/WebGL fails, index.html keeps the SVG renderer. */
import * as THREE from "three";

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const gentleMotion = () => document.body.classList.contains("gentle-motion");
const calm = () => reducedMotion() || gentleMotion();

function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- leaf segment geometry (petiole OR blade slice of one leaf) ---------- */
function leafSegmentGeometry(len, wid, t0, t1, opts) {
  const o = Object.assign({ petFrac: 0.48, bend: 0.7, phase: 0, blade: true }, opts || {});
  const rows = o.blade ? 14 : 8, cols = 11;
  const pos = [], col = [], idx = [];
  const petCol = new THREE.Color(0xf2f5e2);
  const petCol2 = new THREE.Color(0xdfeec4);
  const bladeDeep = new THREE.Color(0x37854a);
  const bladeLight = new THREE.Color(0x7cc46a);
  const bladeEdge = new THREE.Color(0x256b34);
  const ribCol = new THREE.Color(0xe2f0c2);
  const tmp = new THREE.Color();

  function halfW(t) {
    if (t < o.petFrac) {
      const u = t / o.petFrac;
      return wid * 0.3 * (1.05 + 0.55 * u);              /* spoon petiole, wide at top */
    }
    const u = (t - o.petFrac) / (1 - o.petFrac);
    const bell = Math.pow(Math.max(0, Math.sin(Math.PI * (0.08 + 0.6 * u))), 0.8);
    let w = wid * (0.3 + 0.7 * bell);                     /* broad oval blade */
    if (u > 0.8) w *= 1 - 0.68 * Math.pow((u - 0.8) / 0.2, 1.3); /* rounded tip */
    return w * (1 + 0.05 * Math.sin(t * 30 + o.phase));   /* wavy margin */
  }

  for (let r = 0; r <= rows; r++) {
    const t = t0 + (t1 - t0) * (r / rows);
    const w = halfW(t);
    const bu = t < o.petFrac ? 0 : (t - o.petFrac) / (1 - o.petFrac);
    for (let c = 0; c <= cols; c++) {
      const s = c / cols * 2 - 1;
      const x = s * w;
      const y = t * len;
      let z = o.bend * len * 0.55 * Math.pow(bu, 1.5);    /* blade bends out at top */
      z += o.bend * len * 0.06 * t * t;
      if (t < o.petFrac) {
        z += 0.09 * len * (t / o.petFrac) * s * s;        /* petiole channel: edges curl up */
      } else {
        z -= 0.13 * len * Math.pow(Math.abs(s), 2.5) * Math.min(1, bu * 1.6); /* blade edges droop back */
        z += Math.sin(t * 22 + o.phase) * 0.014 * Math.abs(s);
      }
      z += 0.02 * len * Math.exp(-Math.pow(s / 0.15, 2)); /* raised midrib ridge */
      pos.push(x, y, z);

      if (t < o.petFrac) {
        tmp.copy(petCol).lerp(petCol2, (t / o.petFrac) * 0.7);
      } else {
        tmp.copy(bladeDeep).lerp(bladeLight, 0.2 + 0.6 * bu);
        tmp.lerp(bladeEdge, Math.pow(Math.abs(s), 2) * 0.55);
        const vf = Math.abs(((t * 3.2 - Math.abs(s) * 1.15) % 1 + 1) % 1);
        if (vf < 0.09) tmp.multiplyScalar(0.78);          /* diagonal veins */
      }
      const rib = Math.exp(-Math.pow(s / 0.13, 2));
      tmp.lerp(ribCol, rib * (t < o.petFrac ? 0.35 : 0.6));
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function bladeMaterial() {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.38, metalness: 0,
    clearcoat: 0.45, clearcoatRoughness: 0.5,
    side: THREE.DoubleSide, emissive: 0x000000, transparent: true
  });
}
function petioleMaterial() {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true, roughness: 0.55, metalness: 0,
    clearcoat: 0.1, clearcoatRoughness: 0.7,
    side: THREE.DoubleSide, emissive: 0x000000, transparent: true
  });
}

/* ---------- palette rules (mirrors the SVG renderer) ---------- */
function paletteFor(cfg) {
  const ec = cfg.ec, ph = cfg.ph, light = cfg.light, temp = cfg.temp, mood = cfg.mood || "";
  const tint = new THREE.Color(0xffffff);
  if (ec < 1.5 || mood === "pale") tint.set(0xb9d68a);
  else if (ec > 2.4 || ph < 5.3 || mood === "high_ec") tint.set(0x7fae84);
  if (ph > 6.5) tint.set(0xd8cf7e);
  if (light < 200 || mood === "low_light") tint.set(0xc2df9a);
  if (temp > 27 || mood === "wilted") tint.set(0xaec48a);
  return tint;
}
function rootStressFor(cfg) {
  const { stage, waterPct, ec, ph, temp } = cfg;
  return (waterPct > 85 && stage >= 1) || waterPct < 15 || ph < 5.1 || ph > 7.2 || ec > 2.6 || temp > 28;
}
function droopFor(cfg) {
  const { stage, waterPct, temp, mood } = cfg;
  return temp > 27 || waterPct < 15 || (waterPct > 85 && stage >= 1) ||
    mood === "wilted" || mood === "low_water" || mood === "high_water" ? 1 : 0;
}

/* ---------- root segment geometry (unit length, origin at top) ---------- */
function rootCurvePoint(gt, phase, x0, z0, ang, drift) {
  return new THREE.Vector3(
    x0 + Math.sin(gt * 5 + phase) * 0.05 * gt + Math.cos(ang) * drift * gt * 0.45,
    0,
    z0 + Math.cos(gt * 4 + phase * 2) * 0.05 * gt + Math.sin(ang) * drift * gt * 0.4
  );
}
function rootSegmentGeometry(phase, x0, z0, ang, drift, seg, radius) {
  const pts = [];
  for (let k = 0; k <= 4; k++) {
    const lt = k / 4;
    const gt = seg === "air" ? lt : 1 + lt;
    const p = rootCurvePoint(gt, phase, x0, z0, ang, drift);
    p.y = -lt;
    pts.push(p);
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, radius || 0.015, 5);
}

/* ---------- one chamber scene ---------- */
const TANK = { w: 3.4, h: 1.7, d: 2.1 };
function buildScene(mount) {
  const wrap = document.createElement("div");
  wrap.className = "plant3d-wrap";
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.domElement.className = "plant3d-canvas";
  mount.appendChild(wrap);
  wrap.appendChild(renderer.domElement);

  const hint = document.createElement("span");
  hint.className = "plant3d-hint";
  wrap.appendChild(hint);
  const labels = document.createElement("div");
  labels.className = "plant3d-labels";
  wrap.appendChild(labels);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1.4, 0.1, 100);

  scene.add(new THREE.HemisphereLight(0xfff6e0, 0x5a7a5a, 1.15));
  const key = new THREE.DirectionalLight(0xffe3b3, 2.9);
  key.position.set(5, 8, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  fill.position.set(-3, 3, 6);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xbfe3ff, 1.0);
  rim.position.set(-6, 4, -5);
  scene.add(rim);

  const sunMat = new THREE.MeshBasicMaterial({ color: 0xf2c45a, transparent: true, opacity: 0.9 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), sunMat);
  sun.position.set(-2.7, 3.3, -1.2);
  scene.add(sun);
  const sunGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfde8b2, transparent: true, opacity: 0.3 })
  );
  sunGlow.position.copy(sun.position);
  scene.add(sunGlow);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 36),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const tankMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.52, transparent: true });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.5, transparent: true });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdff2f7, roughness: 0.06, metalness: 0,
    transparent: true, opacity: 0.15, side: THREE.DoubleSide
  });
  const potMat = new THREE.MeshStandardMaterial({ color: 0x232a31, roughness: 0.45, transparent: true });
  const spongeMat = new THREE.MeshStandardMaterial({ color: 0xefe0a8, roughness: 0.95, transparent: true });
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x454f58, roughness: 0.5, transparent: true });
  /* air roots: thicker, matte, dry-looking white. water roots: thin, wet, translucent. */
  const rootAirMat = new THREE.MeshStandardMaterial({
    color: 0xf7f1de, roughness: 0.92, emissive: 0x000000, transparent: true
  });
  const rootWaterMat = new THREE.MeshStandardMaterial({
    color: 0xe6e0c8, roughness: 0.22, emissive: 0x000000, transparent: true, opacity: 0.82
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0xcfe6ea, roughness: 0.05, transparent: true, opacity: 0.38, emissive: 0x000000
  });

  const model = new THREE.Group();
  scene.add(model);
  function panel(w, h, d, x, y, z, m) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    p.position.set(x, y, z);
    p.castShadow = true; p.receiveShadow = true;
    model.add(p);
    return p;
  }
  panel(TANK.w, TANK.h, 0.08, 0, TANK.h / 2, -TANK.d / 2 + 0.04, tankMat);
  panel(0.08, TANK.h, TANK.d, -TANK.w / 2 + 0.04, TANK.h / 2, 0, tankMat);
  panel(0.08, TANK.h, TANK.d, TANK.w / 2 - 0.04, TANK.h / 2, 0, tankMat);
  panel(TANK.w, 0.09, TANK.d, 0, 0.045, 0, tankMat);
  panel(TANK.w, TANK.h, 0.04, 0, TANK.h / 2, TANK.d / 2, glassMat);
  panel(TANK.w + 0.14, 0.13, TANK.d + 0.14, 0, TANK.h + 0.065, 0, lidMat);
  panel(TANK.w - 0.5, 0.07, TANK.d - 0.5, 0, TANK.h + 0.16, 0, lidMat);

  const water = new THREE.Mesh(new THREE.BoxGeometry(TANK.w - 0.22, 1, TANK.d - 0.22), waterMat);
  model.add(water);

  /* air-gap highlight volume (shown only when Air Gap chip is active) */
  const airBandMat = new THREE.MeshBasicMaterial({
    color: 0xf2b544, transparent: true, opacity: 0, depthWrite: false
  });
  const airBand = new THREE.Mesh(new THREE.BoxGeometry(TANK.w - 0.26, 1, TANK.d - 0.26), airBandMat);
  model.add(airBand);

  const rndB = mulberry(7);
  const bubbles = [];
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.022 + rndB() * 0.02, 8, 6), bubbleMat);
    b.position.set((rndB() - 0.5) * 2.6, rndB() * 1.2, (rndB() - 0.5) * 1.4);
    b.userData.speed = 0.05 + rndB() * 0.09;
    model.add(b);
    bubbles.push(b);
  }

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.23, 0.46, 24, 1, true), potMat);
  pot.position.set(0, TANK.h - 0.08, 0);
  pot.castShadow = true;
  model.add(pot);
  const potRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 10, 28), potMat);
  potRim.rotation.x = Math.PI / 2;
  potRim.position.set(0, TANK.h + 0.15, 0);
  model.add(potRim);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.02), ribMat);
    rib.position.set(Math.sin(a) * 0.275, TANK.h - 0.08, Math.cos(a) * 0.275);
    rib.rotation.y = a;
    model.add(rib);
  }
  const sponge = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.09, 0.44), spongeMat);
  sponge.position.set(0, TANK.h + 0.16, 0);
  model.add(sponge);

  /* roots: each root = air segment (matte, thick) + water segment (wet, thin) */
  const roots = new THREE.Group();
  roots.position.set(0, TANK.h - 0.28, 0);
  model.add(roots);
  const rootPairs = [];
  const rndR = mulberry(42);
  for (let i = 0; i < 30; i++) {
    const ang = rndR() * Math.PI * 2;
    const rad = rndR() * 0.17;
    const sx = Math.cos(ang) * rad, sz = Math.sin(ang) * rad;
    const drift = 0.12 + rndR() * 0.38;
    const phase = rndR() * 6;
    const thick = 0.007 + rndR() * 0.007;
    const airGeo = rootSegmentGeometry(phase, sx, sz, ang, drift, "air", thick);
    const waterGeo = rootSegmentGeometry(phase, sx, sz, ang, drift, "water", thick * 0.62);
    const airMesh = new THREE.Mesh(airGeo, rootAirMat);
    const waterMesh = new THREE.Mesh(waterGeo, rootWaterMat);
    roots.add(airMesh);
    roots.add(waterMesh);
    rootPairs.push({ air: airMesh, water: waterMesh, idx: i, thick: thick });
    if (i % 2 === 0) {
      const latPts = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(ang) * 0.1, -0.35, Math.sin(ang) * 0.1),
        new THREE.Vector3(Math.cos(ang) * 0.24, -1, Math.sin(ang) * 0.24)
      ];
      const lat = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(latPts), 10, 0.0045, 5),
        rootWaterMat
      );
      lat.position.set(sx, 0, sz);
      roots.add(lat);
      rootPairs[rootPairs.length - 1].lat = lat;
      rootPairs[rootPairs.length - 1].latAng = ang;
    }
  }

  /* plant: petiole + blade meshes per leaf, cotyledons at base */
  const plant = new THREE.Group();
  plant.position.set(0, TANK.h + 0.2, 0);
  model.add(plant);
  const bladeMats = [bladeMaterial(), bladeMaterial(), bladeMaterial()];
  const petMat = petioleMaterial();
  const holders = [];
  function addLeaf(ring, azimuth, tilt, len, wid, bend, phase) {
    const holder = new THREE.Group();
    holder.rotation.order = "YXZ";
    holder.rotation.y = azimuth;
    const petFrac = ring === "outer" ? 0.52 : ring === "mid" ? 0.5 : 0.45;
    const pet = new THREE.Mesh(
      leafSegmentGeometry(len, wid, 0, petFrac, { petFrac: petFrac, bend: bend, phase: phase, blade: false }),
      petMat
    );
    pet.castShadow = true;
    const blade = new THREE.Mesh(
      leafSegmentGeometry(len, wid, petFrac - 0.02, 1, { petFrac: petFrac, bend: bend, phase: phase, blade: true }),
      ring === "outer" ? bladeMats[0] : ring === "mid" ? bladeMats[1] : bladeMats[2]
    );
    blade.castShadow = true;
    holder.add(pet);
    holder.add(blade);
    holder.position.set(Math.sin(azimuth) * 0.075, 0, Math.cos(azimuth) * 0.075);
    holder.userData = { baseTilt: tilt, phase: phase, ring: ring };
    holder.rotation.x = tilt;
    plant.add(holder);
    holders.push(holder);
    return holder;
  }
  const seed = mulberry(99);
  for (let i = 0; i < 5; i++) {
    addLeaf("outer", (i / 5) * Math.PI * 2 + seed() * 0.5, 0.24 + seed() * 0.08, 1.55, 0.34, 0.5, seed() * 6);
  }
  for (let i = 0; i < 4; i++) {
    addLeaf("mid", (i / 4) * Math.PI * 2 + 0.4 + seed() * 0.5, 0.18 + seed() * 0.07, 1.4, 0.3, 0.55, seed() * 6);
  }
  for (let i = 0; i < 3; i++) {
    addLeaf("inner", (i / 3) * Math.PI * 2 + 0.2 + seed() * 0.6, 0.1 + seed() * 0.06, 1.2, 0.26, 0.4, seed() * 6);
  }
  const cotyledons = new THREE.Group();
  [-0.6, 0.6].forEach(function (tilt, i) {
    const h = new THREE.Group();
    h.rotation.order = "YXZ";
    h.rotation.y = i * 2.4 + 0.5;
    h.rotation.x = tilt;
    const m = new THREE.Mesh(
      leafSegmentGeometry(0.52, 0.42, 0.08, 1, { petFrac: 0.15, bend: 0.15, phase: i, blade: true }),
      bladeMats[1]
    );
    m.castShadow = true;
    h.add(m);
    cotyledons.add(h);
  });
  plant.add(cotyledons);

  /* highlight state (chips) */
  let activePart = null;   /* null | leaves | stems | airgap | roots */
  let lastFocus = "__none__";

  /* drag to turn */
  let yaw = -0.28, pitch = 0.2, dragging = false, lx = 0, ly = 0;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", (e) => {
    dragging = true; lx = e.clientX; ly = e.clientY;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    yaw -= (e.clientX - lx) * 0.008;
    pitch = Math.max(0.08, Math.min(1.15, pitch + (e.clientY - ly) * 0.006));
    lx = e.clientX; ly = e.clientY;
  });
  ["pointerup", "pointercancel"].forEach((ev) =>
    el.addEventListener(ev, () => { dragging = false; }));

  function resize() {
    const w = wrap.clientWidth || 320;
    const h = Math.round(w * 0.74);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(wrap);
  resize();

  const cur = {
    stageF: 0, waterPct: 58, droop: 0, stretch: 1, lightI: 2.2,
    tint: new THREE.Color(0xffffff),
    rootAirCol: new THREE.Color(0xf7f1de), rootWaterCol: new THREE.Color(0xe6e0c8),
    op: { blade: 1, pet: 1, root: 1, water: 1, tank: 1, band: 0 }
  };
  let target = null;
  let visible = true;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(wrap);
  }

  const _petWhite = new THREE.Color(0xffffff);
  const _petTmp = new THREE.Color();
  function applyState(t) {
    const s = cur.stageF;
    const plantScale = s < 1 ? 0.5 + (0.72 - 0.5) * s : 0.72 + 0.28 * (s - 1);
    plant.scale.set(plantScale, plantScale * cur.stretch, plantScale);
    cotyledons.visible = s < 0.75;
    cotyledons.scale.setScalar(Math.max(0.01, 1 - Math.max(0, s - 0.3) * 1.4));
    holders.forEach((h) => {
      const ring = h.userData.ring;
      let rs = 1;
      if (ring === "outer") rs = THREE.MathUtils.clamp((s - 0.5) / 0.7, 0.01, 1);
      if (ring === "mid") rs = THREE.MathUtils.clamp((s - 0.15) / 0.6, 0.01, 1);
      h.scale.setScalar(rs);
      h.visible = rs > 0.02;
    });

    const interiorH = TANK.h - 0.12;
    const waterTop = 0.09 + (cur.waterPct / 100) * interiorH;
    water.scale.y = Math.max(0.02, waterTop - 0.09);
    water.position.y = 0.09 + (waterTop - 0.09) / 2;
    water.visible = cur.waterPct > 3;

    /* two-zone roots: air segment down to the water surface, water segment below */
    const rootBaseY = TANK.h - 0.28;
    const airLen = THREE.MathUtils.clamp(rootBaseY - waterTop, 0.04, 1.4);
    const baseLen = 0.35 + 0.55 * s;
    const reachLen = Math.max(baseLen, rootBaseY - (waterTop - 0.22));
    const totalLen = Math.min(1.5, Math.max(baseLen, reachLen));
    const waterLen = Math.max(0.1, totalLen - airLen);
    const rootThin = 0.62 + 0.38 * Math.min(1, s);
    const rootCount = Math.round(3 + 27 * (s / 2));
    rootPairs.forEach((rp) => {
      const on = rp.idx < rootCount;
      rp.air.visible = on;
      rp.water.visible = on && water.visible;
      if (!on) return;
      rp.air.scale.y = airLen;
      rp.air.scale.x = rp.air.scale.z = rootThin;
      rp.water.scale.y = waterLen;
      rp.water.scale.x = rp.water.scale.z = rootThin;
      rp.water.position.y = -airLen;
      if (rp.lat) {
        rp.lat.visible = on && water.visible && s > 0.9;
        rp.lat.position.y = -(airLen + waterLen * 0.4);
        rp.lat.scale.y = waterLen * 0.55;
      }
    });

    /* air-gap band between water surface and lid */
    const gapH = Math.max(0.01, TANK.h - waterTop);
    airBand.scale.y = gapH;
    airBand.position.y = waterTop + gapH / 2;
    airBand.visible = cur.op.band > 0.01;
    airBandMat.opacity = cur.op.band * (calm() ? 0.22 : 0.2 + 0.07 * Math.sin(t * 3));

    /* colours */
    bladeMats.forEach((m) => { m.color.copy(cur.tint); });
    bladeMats[2].color.copy(cur.tint).multiplyScalar(1.22);
    _petTmp.copy(_petWhite).lerp(cur.tint, 0.4);
    petMat.color.copy(_petTmp);
    rootAirMat.color.copy(cur.rootAirCol);
    rootWaterMat.color.copy(cur.rootWaterCol);
    key.intensity = cur.lightI;
    const sunO = THREE.MathUtils.clamp(cur.lightI / 3.2, 0.25, 1);
    sunMat.opacity = sunO;
    sunGlow.material.opacity = sunO * 0.3;

    /* highlight opacities */
    const op = cur.op;
    bladeMats.forEach((m) => { m.opacity = op.blade; });
    petMat.opacity = op.pet;
    rootAirMat.opacity = op.root;
    rootWaterMat.opacity = op.root * 0.82;
    waterMat.opacity = 0.38 * op.water;
    tankMat.opacity = op.tank;
    lidMat.opacity = op.tank;
    potMat.opacity = op.tank;
    spongeMat.opacity = op.tank;
    ribMat.opacity = op.tank;
    const ss = 1.05 - 0.35 * s;
    sponge.scale.set(ss, 1, ss);

    /* highlight glow (gentle pulse unless calm) */
    const pulse = calm() ? 0.9 : 0.85 + 0.3 * Math.sin(t * 3);
    bladeMats.forEach((m) => {
      m.emissive.setHex(activePart === "leaves" ? 0x2a5c1a : 0x000000);
      m.emissiveIntensity = pulse;
    });
    petMat.emissive.setHex(activePart === "stems" ? 0x5c5c26 : 0x000000);
    petMat.emissiveIntensity = pulse;
    rootAirMat.emissive.setHex(activePart === "roots" ? 0x5c4016 : 0x000000);
    rootWaterMat.emissive.setHex(activePart === "roots" ? 0x5c4016 : 0x000000);
    rootAirMat.emissiveIntensity = pulse;
    rootWaterMat.emissiveIntensity = pulse;

    bubbles.forEach((b) => {
      b.visible = water.visible && b.position.y < waterTop - 0.05;
    });

    const r = 7.4;
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * r,
      Math.sin(pitch) * r + 1.1,
      Math.cos(yaw) * Math.cos(pitch) * r
    );
    camera.lookAt(0, 1.35, 0);
  }

  function opTargets() {
    switch (activePart) {
      case "leaves": return { blade: 1, pet: 0.32, root: 0.28, water: 0.4, tank: 0.55, band: 0 };
      case "stems": return { blade: 0.3, pet: 1, root: 0.28, water: 0.4, tank: 0.55, band: 0 };
      case "roots": return { blade: 0.3, pet: 0.35, root: 1, water: 0.6, tank: 0.55, band: 0 };
      case "airgap": return { blade: 0.45, pet: 0.45, root: 0.7, water: 0.8, tank: 0.75, band: 1 };
      default: return { blade: 1, pet: 1, root: 1, water: 1, tank: 1, band: 0 };
    }
  }

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || !target) return;

    const k = calm() ? 1 : 1 - Math.pow(0.0015, dt);
    cur.stageF += (target.stageF - cur.stageF) * k;
    cur.waterPct += (target.waterPct - cur.waterPct) * k;
    cur.droop += (target.droop - cur.droop) * k;
    cur.stretch += (target.stretch - cur.stretch) * k;
    cur.lightI += (target.lightI - cur.lightI) * k;
    cur.tint.lerp(target.tint, k);
    cur.rootAirCol.lerp(target.rootAirCol, k);
    cur.rootWaterCol.lerp(target.rootWaterCol, k);
    const ot = target.op;
    Object.keys(ot).forEach((key2) => { cur.op[key2] += (ot[key2] - cur.op[key2]) * k; });

    const t = now / 1000;
    const swayAmp = calm() ? 0 : 0.022;
    holders.forEach((h) => {
      h.rotation.x = h.userData.baseTilt + cur.droop * 0.32 +
        Math.sin(t * 0.9 + h.userData.phase) * swayAmp;
    });
    if (!calm()) {
      bubbles.forEach((b) => {
        b.position.y += b.userData.speed * dt;
        if (b.position.y > 1.55) b.position.y = 0.12;
      });
    }
    applyState(t);
    renderer.render(scene, camera);
  }
  requestAnimationFrame(loop);

  const PARTS = ["leaves", "stems", "airgap", "roots"];
  function refreshChips() {
    labels.querySelectorAll("button[data-part]").forEach((b) => {
      const on = b.dataset.part === activePart;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  labels.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-part]");
    if (!btn) return;
    const part = btn.dataset.part;
    activePart = activePart === part ? null : part;
    if (target) target.op = opTargets();
    refreshChips();
  });

  let lastLabelKey = "";
  function setLabels(cfg) {
    const bm = cfg.lang === "bm";
    hint.textContent = bm ? "Seret untuk pusing · Ketik label untuk sorot" : "Drag to turn · Tap a label to highlight";
    const key2 = (bm ? "bm" : "en") + cfg.waterPct;
    if (key2 === lastLabelKey) return;
    lastLabelKey = key2;
    const texts = bm
      ? { leaves: "Daun Hijau", stems: "Batang Putih", airgap: `Ruang Udara (${Math.round(100 - cfg.waterPct)}%)`, roots: `Akar & Air (${Math.round(cfg.waterPct)}%)` }
      : { leaves: "Green Leaves", stems: "Spoon Stems", airgap: `Air Gap (${Math.round(100 - cfg.waterPct)}%)`, roots: `Roots & Water (${Math.round(cfg.waterPct)}%)` };
    labels.innerHTML = PARTS.map((p) =>
      `<button type="button" class="plant3d-chip" data-part="${p}" aria-pressed="false">${texts[p]}</button>`
    ).join("");
    refreshChips();
    el.setAttribute("aria-label", bm
      ? "Model 3D pak choi dalam bekas Kratky. Ketik label untuk menyerlahkan bahagian."
      : "3D model of a pak choi plant in a Kratky container. Tap a label to highlight a part.");
  }

  return {
    update(cfg) {
      const stage = THREE.MathUtils.clamp(Number(cfg.stage) || 0, 0, 2);
      const waterPct = THREE.MathUtils.clamp(Number(cfg.waterPct) ?? 58, 5, 96);
      const light = Number(cfg.light) ?? 320;
      const stressed = rootStressFor({
        stage, waterPct, ec: Number(cfg.ec) ?? 1.8,
        ph: Number(cfg.ph) ?? 6, temp: Number(cfg.temp) ?? 22
      });
      target = {
        stageF: stage,
        waterPct: waterPct,
        droop: droopFor({ stage, waterPct, temp: cfg.temp ?? 22, mood: cfg.mood || "" }),
        stretch: (light < 200 || cfg.mood === "low_light") ? 1.22 : 1,
        lightI: 0.9 + (THREE.MathUtils.clamp(light, 0, 600) / 600) * 2.1 * (cfg.mood === "low_light" ? 0.55 : 1),
        tint: paletteFor({
          ec: Number(cfg.ec) ?? 1.8, ph: Number(cfg.ph) ?? 6,
          light, temp: Number(cfg.temp) ?? 22, mood: cfg.mood || ""
        }),
        rootAirCol: new THREE.Color(stressed ? 0xb08a58 : 0xf7f1de),
        rootWaterCol: new THREE.Color(stressed ? 0x8a6a42 : 0xe6e0c8),
        op: opTargets()
      };
      const focus = (cfg.focusPart !== undefined) ? cfg.focusPart : null;
      if (focus !== null && focus !== lastFocus) {
        lastFocus = focus;
        activePart = focus === "light" ? "leaves"
          : focus === "roots" ? "roots"
          : (focus === "water" || focus === "feed") ? "airgap" : null;
        refreshChips();
      }
      target.op = opTargets();
      if (!this._warm) {
        cur.stageF = target.stageF; cur.waterPct = target.waterPct;
        cur.droop = target.droop; cur.stretch = target.stretch;
        cur.lightI = target.lightI; cur.tint.copy(target.tint);
        cur.rootAirCol.copy(target.rootAirCol);
        cur.rootWaterCol.copy(target.rootWaterCol);
        cur.op = Object.assign({}, target.op);
        this._warm = true;
      }
      setLabels({ ...cfg, waterPct });
    }
  };
}

/* ---------- registry: one scene per chamber, created once ---------- */
const registry = new Map();
function mount(chamber, cfg) {
  let inst = registry.get(chamber);
  if (!inst) {
    chamber.innerHTML = "";
    chamber.classList.add("plant3d-host");
    inst = buildScene(chamber);
    registry.set(chamber, inst);
  }
  inst.update(cfg);
}

window.__plant3D = { mount };
document.querySelectorAll(".chamber-box[data-cfg]").forEach((ch) => {
  try { mount(ch, JSON.parse(ch.dataset.cfg)); } catch (e) { /* SVG stays */ }
});
window.__plant3dReady = true;
