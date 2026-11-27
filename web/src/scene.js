// 3D-фон мини-аппа: карамельные трости, конфеты в переливающихся фантиках, леденцы-спирали, ёлочные шары и сахарный снег.
// Всё глянцевое и отражает студийное окружение. Сцена живёт за интерфейсом, плывёт при прокрутке и следует за наклоном.
// Режим «подарок» выводит в центр коробку в карамельной ленте; unwrap() разворачивает её с салютом из конфет.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CANDY = '#ff3d57', CREAM = '#fff3e4', MINT = '#4ff0c0', BUTTER = '#ffd36b', LILAC = '#b8a4ff', INK = '#0c0a12';

// Полосатая текстура: диагональ на развёртке трубки становится спиралью
function stripes(a, b, count = 1, width = 1024, height = 128) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = b;
  g.fillRect(0, 0, width, height);
  g.fillStyle = a;
  const step = width / (8 * count);
  for (let x = -height; x < width + height; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + step * 0.45, 0);
    g.lineTo(x + step * 0.45 + height, height);
    g.lineTo(x + height, height);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Спираль леденца на круглой крышке цилиндра
function swirl(colors) {
  const s = 512, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.translate(s / 2, s / 2);
  const arms = colors.length * 2;
  for (let i = 0; i < arms; i++) {
    g.fillStyle = colors[i % colors.length];
    g.beginPath();
    g.moveTo(0, 0);
    for (let r = 0; r <= s / 2; r += 4) {
      const a = (i / arms) * Math.PI * 2 + r * 0.02;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    for (let r = s / 2; r >= 0; r -= 4) {
      const a = ((i + 1) / arms) * Math.PI * 2 + r * 0.02;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const glossy = (opts) => new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06, ...opts });

function cane(color = CANDY) {
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(0, -1.5 + i * 0.21, 0));
  for (let i = 1; i <= 14; i++) {
    const a = Math.PI - (i / 14) * Math.PI;
    pts.push(new THREE.Vector3(0.42 + Math.cos(a) * 0.42, 0.6 + Math.sin(a) * 0.42, 0));
  }
  pts.push(new THREE.Vector3(0.84, 0.42, 0));
  const curve = new THREE.CatmullRomCurve3(pts);
  const map = stripes(color, CREAM, 1);
  map.repeat.set(9, 1);
  const mat = glossy({ map });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.12, 28, false), mat));
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), glossy({ color: CREAM }));
    cap.position.copy(p);
    group.add(cap);
  }
  group.userData.size = 1.2;
  return group;
}

// Конфета: глянцевое тело в полоску и два фантика-воронки, переливающиеся, как плёнка
function sweet(body, wrap) {
  const group = new THREE.Group();
  const map = stripes(body, CREAM, 2, 512, 256);
  map.repeat.set(2, 1);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.4, 48, 32), glossy({ map }));
  core.scale.set(1.3, 1, 1);
  group.add(core);
  const profile = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    profile.push(new THREE.Vector2(0.07 + Math.pow(t, 1.8) * 0.36 + Math.sin(t * 18) * 0.012, t * 0.5));
  }
  const wrapMat = glossy({ color: wrap, metalness: 0.55, roughness: 0.22, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 900], side: THREE.DoubleSide });
  for (const side of [-1, 1]) {
    const flare = new THREE.Mesh(new THREE.LatheGeometry(profile, 40), wrapMat);
    flare.rotation.z = side * -Math.PI / 2;
    flare.position.x = side * 0.5;
    group.add(flare);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.035, 12, 24), wrapMat);
    knot.rotation.y = Math.PI / 2;
    knot.position.x = side * 0.5;
    group.add(knot);
  }
  group.userData.size = 1;
  return group;
}

function lollipop(colors) {
  const group = new THREE.Group();
  const top = swirl(colors);
  const side = glossy({ color: colors[0] });
  const face = glossy({ map: top });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.18, 64), [side, face, face]);
  disc.rotation.x = Math.PI / 2;
  group.add(disc);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 16), glossy({ color: CREAM, roughness: 0.5, clearcoat: 0 }));
  stick.position.y = -1.1;
  group.add(stick);
  group.userData.size = 1.1;
  return group;
}

function bauble(color, metal = 1) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 48, 32), glossy({ color, metalness: metal, roughness: 0.08, iridescence: metal ? 0.4 : 0 })));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 24), glossy({ color: BUTTER, metalness: 1, roughness: 0.25 }));
  cap.position.y = 0.44;
  group.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), cap.material);
  ring.position.y = 0.55;
  group.add(ring);
  group.userData.size = 0.9;
  return group;
}

function star(color = BUTTER) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.16 : 0.38, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 4 });
  geo.center();
  const m = new THREE.Mesh(geo, glossy({ color, metalness: 0.9, roughness: 0.2, emissive: color, emissiveIntensity: 0.15 }));
  m.userData.size = 0.6;
  return m;
}

function giftBox() {
  const group = new THREE.Group();
  const paper = glossy({ color: CANDY, roughness: 0.3, clearcoat: 0.8 });
  const ribbonMap = stripes(MINT, CREAM, 1, 256, 256);
  ribbonMap.repeat.set(1, 4);
  const ribbon = glossy({ map: ribbonMap, roughness: 0.25 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), paper);
  group.add(body);
  const lid = new THREE.Group();
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.3, 1.62), paper));
  for (const r of [[1.66, 0.32, 0.26], [0.26, 0.32, 1.66]]) lid.add(new THREE.Mesh(new THREE.BoxGeometry(...r), ribbon));
  for (const side of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 16, 40), ribbon);
    loop.scale.set(1, 0.6, 1);
    loop.position.set(side * 0.28, 0.34, 0);
    loop.rotation.set(0, side * 0.5, side * 0.4);
    lid.add(loop);
  }
  lid.position.y = 0.72;
  group.add(lid);
  const bands = [];
  for (const r of [[1.54, 1.22, 0.26], [0.26, 1.22, 1.54]]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(...r), ribbon);
    group.add(band);
    bands.push(band);
  }
  // Свет изнутри коробки: вспыхивает, когда крышка слетает
  const glow = new THREE.PointLight(BUTTER, 0, 8, 1.5);
  glow.position.y = 0.4;
  group.add(glow);
  group.userData = { lid, bands, glow, body };
  return group;
}

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 12);

  // Цветной контровой свет: карамельный слева, мятный справа — даёт неоновый край на глянце
  const keyA = new THREE.PointLight(CANDY, 30, 30, 1.6);
  const keyB = new THREE.PointLight(MINT, 24, 30, 1.6);
  keyA.position.set(-6, 3, 4);
  keyB.position.set(6, -2, 4);
  scene.add(keyA, keyB, new THREE.AmbientLight('#ffffff', 0.25));

  const field = new THREE.Group();
  scene.add(field);
  const makers = [
    () => cane(CANDY), () => sweet(MINT, LILAC), () => lollipop([CANDY, CREAM, MINT]), () => bauble(CANDY),
    () => sweet(CANDY, BUTTER), () => star(), () => cane(MINT), () => bauble(LILAC, 0.6), () => sweet(BUTTER, MINT),
    () => lollipop([LILAC, CREAM]), () => bauble(MINT), () => star(CREAM), () => cane(CANDY), () => sweet(LILAC, CANDY),
  ];
  // Раскладываем по краям экрана: середина свободна под текст. Ниже по прокрутке — ещё ряды
  const objects = makers.map((make, i) => {
    const o = make();
    const side = i % 2 ? 1 : -1;
    const row = Math.floor(i / 2);
    // x — доля от видимой полуширины кадра на глубине предмета: так конфеты стоят у краёв и на телефоне, и на планшете
    o.userData.home = new THREE.Vector3(side * (0.72 + Math.random() * 0.3), 3.2 - row * 2.6 + Math.random() * 0.8, -1.5 - Math.random() * 3);
    o.userData.spin = new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3);
    o.userData.phase = Math.random() * 10;
    o.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    o.position.copy(o.userData.home);
    field.add(o);
    return o;
  });

  // Сахарный снег
  const snowCount = 260;
  const snowGeo = new THREE.BufferGeometry();
  const pos = new Float32Array(snowCount * 3);
  for (let i = 0; i < snowCount; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 24;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 2;
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d');
  const grad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,243,228,.6)');
  grad.addColorStop(1, 'rgba(255,243,228,0)');
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 64, 64);
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: 0.12, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, opacity: 0.8 }));
  scene.add(snow);

  // Подарок для режима распаковки и салют из конфет
  const gift = giftBox();
  gift.visible = false;
  scene.add(gift);
  const burstGeo = new THREE.SphereGeometry(0.09, 12, 8);
  const burst = new THREE.InstancedMesh(burstGeo, glossy({ color: '#ffffff' }), 90);
  burst.visible = false;
  const palette = [CANDY, MINT, BUTTER, LILAC, CREAM].map((c) => new THREE.Color(c));
  const bits = [];
  for (let i = 0; i < 90; i++) {
    burst.setColorAt(i, palette[i % palette.length]);
    bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), s: 0.6 + Math.random() * 1.2 });
  }
  scene.add(burst);

  let mode = 'hero', modeT = 0, scroll = 0, tiltX = 0, tiltY = 0, unwrapAt = 0, unwrapDone = null, running = true, bursting = 0;
  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), scaleV = new THREE.Vector3();

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // На узком экране отодвигаем камеру, чтобы конфеты оставались по краям, а не налезали на текст
    camera.position.z = w / h < 0.7 ? 14 : 11;
    camera.updateProjectionMatrix();
  };
  window.addEventListener('resize', resize);
  resize();

  window.addEventListener('pointermove', (e) => {
    tiltX = (e.clientX / window.innerWidth - 0.5) * 2;
    tiltY = (e.clientY / window.innerHeight - 0.5) * 2;
  }, { passive: true });
  window.addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    tiltX = Math.max(-1, Math.min(1, e.gamma / 30));
    tiltY = Math.max(-1, Math.min(1, (e.beta - 40) / 30));
  }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) loop();
  });

  const clock = new THREE.Clock();
  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    modeT += ((mode === 'gift' ? 1 : 0) - modeT) * dt * 2.5;

    camera.position.x += (tiltX * 0.5 - camera.position.x) * 0.04;
    camera.position.y += (-tiltY * 0.35 - camera.position.y) * 0.04;
    camera.lookAt(0, 0, 0);

    // Поле конфет уезжает вверх при прокрутке медленнее страницы и разлетается в стороны в режиме подарка
    field.position.y += (scroll * 0.006 - field.position.y) * 0.1;
    for (const o of objects) {
      const u = o.userData;
      o.rotation.x += u.spin.x * dt;
      o.rotation.y += u.spin.y * dt;
      o.rotation.z += u.spin.z * dt;
      const half = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - u.home.z) * camera.aspect;
      o.position.x = u.home.x * half * (1 + modeT * 0.5);
      o.position.y = u.home.y + Math.sin(t * 0.7 + u.phase) * 0.18;
      o.position.z = u.home.z - modeT * 3;
    }
    const sp = snowGeo.attributes.position.array;
    for (let i = 0; i < snowCount; i++) {
      sp[i * 3 + 1] -= dt * (0.25 + (i % 7) * 0.05);
      sp[i * 3] += Math.sin(t + i) * dt * 0.08;
      if (sp[i * 3 + 1] < -12) sp[i * 3 + 1] = 12;
    }
    snowGeo.attributes.position.needsUpdate = true;

    keyA.position.x = -6 + Math.sin(t * 0.4) * 1.5;
    keyB.position.y = -2 + Math.cos(t * 0.5) * 1.5;

    // Подарок: покачивается в ожидании; после касания трясётся, крышка улетает, ленты падают, изнутри бьёт свет
    gift.visible = modeT > 0.02;
    if (gift.visible) {
      const s = ease(modeT) * (innerWidth / innerHeight < 0.7 ? 1.25 : 1.1);
      const { lid, bands, glow } = gift.userData;
      if (!unwrapAt) {
        gift.scale.setScalar(s);
        gift.rotation.y = t * 0.5;
        gift.rotation.x = 0.35 + Math.sin(t * 1.3) * 0.05;
        gift.position.y = 0.4 + Math.sin(t * 1.6) * 0.12;
      } else {
        const k = (performance.now() - unwrapAt) / 1000;
        gift.rotation.y += dt * (k < 0.7 ? 6 * k : 1);
        if (k < 0.7) gift.position.x = Math.sin(k * 60) * 0.06 * k;
        const fly = ease((k - 0.7) / 0.8);
        lid.position.set(fly * 1.8, 0.72 + fly * 5, fly * 2);
        lid.rotation.set(fly * 2.4, fly * 1.5, -fly * 1.1);
        for (const b of bands) b.scale.y = 1 - fly;
        glow.intensity = k > 0.7 ? Math.max(0, 60 * (1 - (k - 0.7) / 1.6)) : 0;
        if (k > 0.7 && !bursting) {
          bursting = 1;
          burst.visible = true;
          for (const b of bits) {
            b.p.set(0, 0.6, 0);
            const a = Math.random() * Math.PI * 2;
            b.v.set(Math.cos(a) * (1 + Math.random() * 3), 4 + Math.random() * 5, Math.sin(a) * (1 + Math.random() * 3));
          }
        }
        if (k > 1.6) gift.scale.setScalar(s * Math.max(0, 1 - (k - 1.6) * 1.6));
        if (k > 2.4 && unwrapDone) {
          unwrapDone();
          unwrapDone = null;
        }
      }
    }
    if (bursting) {
      for (let i = 0; i < bits.length; i++) {
        const b = bits[i];
        b.v.y -= dt * 6;
        b.p.addScaledVector(b.v, dt);
        matrix.compose(b.p.clone().add(gift.position), quat, scaleV.setScalar(b.s));
        burst.setMatrixAt(i, matrix);
      }
      burst.instanceMatrix.needsUpdate = true;
      if (bits.every((b) => b.p.y < -10)) {
        bursting = 0;
        burst.visible = false;
      }
    }
    renderer.render(scene, camera);
  }
  loop();

  return {
    setScroll(y) { scroll = y; },
    setMode(m) {
      if (m === mode) return;
      mode = m;
      if (m === 'gift') {
        unwrapAt = 0;
        const { lid, bands } = gift.userData;
        lid.position.set(0, 0.72, 0);
        lid.rotation.set(0, 0, 0);
        for (const b of bands) b.scale.y = 1;
        gift.position.set(0, 0.4, 0);
      }
    },
    unwrap() {
      if (mode !== 'gift') return Promise.resolve();
      unwrapAt = performance.now();
      return new Promise((resolve) => (unwrapDone = resolve));
    },
  };
}

export const COLORS = { CANDY, CREAM, MINT, BUTTER, LILAC, INK };
