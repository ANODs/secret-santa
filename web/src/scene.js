// Главный экран — маленький парящий мир в лоу-поли: пряничный остров под снегом, еловый лес, стопка подарков,
// почтовый ящик, снеговик, кованые фонари и гирлянда, где каждая лампочка — участник круга.
// Каждый экран мини-аппа — свой кадр: камера плавно переезжает к нужному предмету, остров доворачивается к зрителю.
// Строители предметов — в lowpoly.js.
import * as THREE from 'three';
import { C, adventHouse, bigTree, cane, cloud, cookieStone, giftBox, gloss, glowSprite, icePlaque, island, lantern, lollipop, mailbox, mat, pine, rock, seeded, snowman } from './lowpoly.js';

const clay = mat, candy = gloss;

// opts.manual — для съёмки аватарки и стартовой анимации бота: время идёт только по step(dt), размер кадра фиксирован,
// а при opts.period всё движение (поворот острова, снег, гирлянда, покачивание) зацикливается ровно за period секунд
export function createScene(canvas, opts = {}) {
  const W = () => opts.width || innerWidth, H = () => opts.height || innerHeight;
  const P = opts.period, TAU = Math.PI * 2;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(opts.manual ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  // Вечер (opts.mood = 'evening') — для оформления бота: сумерки, низкое тёплое солнце, ярче фонари и огоньки
  const EVE = opts.mood === 'evening';
  // Объявлено до первого кадра: кадр читает его сразу при создании сцены
  let isolated = false, touring = false;
  renderer.toneMappingExposure = EVE ? 1.25 : 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(EVE ? '#5d5a8a' : C.sky, EVE ? 18 : 16, EVE ? 40 : 34);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  // Свет для граней: тёплое солнце сбоку и холодное небо — каждая грань получает свой оттенок
  scene.add(new THREE.HemisphereLight(EVE ? '#8f9bd6' : '#dfeaff', EVE ? '#ffb48a' : '#ffe2c8', EVE ? 0.9 : 1.25));
  const sun = new THREE.DirectionalLight(EVE ? '#ffb36b' : '#fff0dc', EVE ? 2.2 : 3.1);
  sun.position.set(EVE ? 8 : 6, EVE ? 4.5 : 9, EVE ? 3 : 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -6;
  sun.shadow.camera.right = sun.shadow.camera.top = 6;
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  const rim = new THREE.DirectionalLight(EVE ? '#9aa8ff' : '#c8dcff', EVE ? 1.8 : 1.4);
  rim.position.set(-6, 4, -6);
  scene.add(rim);

  // Мир крутится вокруг центра; floater качает его вверх-вниз
  const floater = new THREE.Group();
  const world = new THREE.Group();
  floater.add(world);
  scene.add(floater);
  const rand = seeded(2026);

  // Рельеф снега: несколько мягких сугробов в пустых местах и мелкая рябь. По этой же функции на снег встают предметы
  const DRIFTS = [[2.75, 3.4, 0.55], [5.55, 2.35, 0.5], [0.15, 2.2, 0.45], [4.25, 3.3, 0.6], [5.0, 3.25, 0.55], [3.75, 2.0, 0.4]]
    .map(([a, r, s]) => [Math.cos(a) * r, Math.sin(a) * r, s]);
  const heightAt = (x, z) => {
    let y = 0.18 + Math.sin(x * 2.1 + z * 0.7) * 0.015 + Math.cos(z * 2.4 - x) * 0.015;
    for (const [dx, dz, s] of DRIFTS) y += s * 0.45 * Math.exp(-((x - dx) ** 2 + (z - dz) ** 2) / (s * s * 1.6));
    const r = Math.hypot(x, z);
    return y - Math.max(0, r - 3.7) * 0.25;
  };
  const ground = island(heightAt, rand);
  world.add(ground);

  // Расстановка: угол на острове и радиус. По углу остров доворачивается к камере в нужном кадре
  const place = (obj, angle, r, rotY = 0) => {
    const x = Math.cos(angle) * r, z = Math.sin(angle) * r;
    obj.position.set(x, heightAt(x, z) - 0.04, z);
    obj.rotation.y = rotY;
    obj.userData.angle = angle;
    obj.userData.r = r;
    obj.userData.baseY = obj.position.y;
    world.add(obj);
    return obj;
  };

  // В центре — большая наряженная ёлка
  const tree = bigTree(rand);
  tree.position.y = heightAt(0, 0) - 0.04;
  world.add(tree);
  tree.userData.baseY = tree.position.y;
  // Подарки — горкой у ёлки слева от дорожки
  const GA = 2.08, GR = 2.05;
  const hero = giftBox(1.1, C.red, C.cream);
  place(hero, GA, GR, 0.35);
  const hx = hero.position.x, hz = hero.position.z;
  const stack = [[giftBox(0.75, C.mint, C.red), 0.62, -0.55, 0.7, 0], [giftBox(0.55, C.butter, C.blue, 0.7), -0.75, 0.2, -0.4, 0], [giftBox(0.42, C.lilac, C.cream), 0.55, -0.55, 0.2, 0.62]];
  for (const [g, dx, dz, ry, up] of stack) {
    const x = hx + dx, z = hz + dz;
    g.position.set(x, heightAt(x, z) - 0.04 + up, z);
    g.rotation.y = ry;
    world.add(g);
  }

  // Ящик вполоборота к зрителю: видны и дверца с письмом, и сердечко на боку
  const box = place(mailbox(), Math.PI * 0.12, 2.75, Math.PI * 0.38 + 0.5);
  const snowy = place(snowman(rand), 2.95, 2.85, Math.PI / 2 - 2.95); // лицом к зрителю в своём кадре
  const trees = [];
  // Перед подарками (углы около π/2) ничего не ставим: там проходит взгляд камеры в кадре распаковки
  [[6.25, 3.05], [2.4, 3.25], [3.35, 2.5], [3.6, 3.2], [4.4, 2.95], [5.2, 3.2], [5.85, 3]].forEach(([a, r], i) => {
    // Между подарками и снеговиком (i = 1) — пряничный домик адвент-календаря; один леденец сзади как карамельный акцент
    // Камень, что стоял тут раньше, создаётся и выбрасывается: иначе сдвинется случайный ряд и перетасуется весь лес
    trees[i] = place(i === 1 ? (rock(0.16, rand), adventHouse()) : i === 4 ? lollipop(1.1, C.red, C.cream) : pine(1.05 + rand() * 0.35, rand, { star: i === 3 }), a, r, rand() * 6);
  });
  trees[1].rotation.y = Math.PI / 2 - 2.4; // домик смотрит дверью к зрителю в своём кадре
  // Лес за гирляндой и по краям: высокие сзади, пониже по бокам — у сцены появляется глубина
  [[3.95, 3.6, 1.55], [4.6, 3.7, 1.9], [5.0, 3.55, 1.35], [5.4, 3.7, 1.7], [3.35, 3.65, 1.2], [6.05, 3.65, 1.05]]
    .forEach(([a, r, h], i) => place(pine(h, rand, { star: i === 2 }), a, r, rand() * 6));
  // Камни и маленькие ёлочки у края
  [[0.15, 3.3, 0.18], [2.15, 3.55, 0.14], [3.75, 2.55, 0.12], [1.05, 2.45, 0.1], [5.95, 2.5, 0.13]].forEach(([a, r, sz]) => place(rock(sz, rand), a, r));
  [[4.2, 2.45, 0.7], [4.95, 2.65, 0.6]].forEach(([a, r, h]) => place(pine(h, rand), a, r, rand() * 6));

  // Гирлянда между двумя тростями за подарками
  // Гирлянда «Компании» — справа от дорожки, перед ёлкой: ёлка становится её фоном
  const canes = [place(cane(1.9), 0.72, 2.95, -0.9), place(cane(1.9), 1.28, 2.95, 2.4)];
  const garland = new THREE.Group();
  world.add(garland);
  const garlandAngle = 1.0;
  const bulbGeo = new THREE.IcosahedronGeometry(0.085, 1);
  function setGarland(hues) {
    garland.clear();
    const a = canes[0].position.clone().setY(canes[0].position.y + 1.83), b = canes[1].position.clone().setY(canes[1].position.y + 1.83);
    const curve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(a.y - 0.75), b);
    garland.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.012, 4), clay('#4a4250')));
    const list = hues.length ? hues.slice(0, 24) : [0, 140, 200, 40, 300];
    list.forEach((h, i) => {
      const p = curve.getPoint((i + 0.5) / list.length);
      const col = new THREE.Color().setHSL(h / 360, 0.85, 0.62);
      const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.25, flatShading: true }));
      bulb.scale.y = 1.35;
      bulb.position.copy(p).add(new THREE.Vector3(0, -0.1, 0));
      bulb.userData.phase = i;
      const halo = glowSprite('255,220,170', 0.32);
      halo.position.copy(bulb.position);
      garland.add(bulb, halo);
    });
  }
  setGarland([]);

  // Дорожка из печенья: от края острова к подаркам и ветка к почтовому ящику
  const at = (a, r) => new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
  const stone = (p, i) => {
    const c = cookieStone(rand);
    c.position.set(p.x, heightAt(p.x, p.z) - 0.01, p.z);
    c.rotation.y = i;
    world.add(c);
  };
  for (let r = 3.55, i = 0; r >= 1.85; r -= 0.56, i++) stone(at(Math.PI / 2 + Math.sin(r * 2.2) * 0.07, r), i);
  const fork = at(Math.PI / 2, 2.6), mail = at(box.userData.angle, box.userData.r - 0.45);
  for (let k = 1; k <= 4; k++) stone(fork.clone().lerp(mail, k / 4.4), k + 9);
  // Кованые фонари вдоль дорожки
  const lamps = [place(lantern(), Math.PI / 2 + 0.3, 3.05, 0.3), place(lantern(), Math.PI / 2 - 0.27, 2.35, 1.1)];

  // Облака вокруг острова: медленно плывут по кругу независимо от его вращения
  // Облака висят позади острова (камера всегда спереди) и медленно дрейфуют вбок
  const clouds = [[-7.5, 2.8, -7, 1.3], [6.5, 1.2, -8, 1.6], [-4, -1.2, -9, 1.2], [7.5, 3.6, -10, 1.1]].map(([x, y, z, s]) => {
    const c = cloud(rand);
    c.scale.setScalar(s);
    c.userData = { x, y, z };
    scene.add(c);
    return c;
  });

  // Снег в три слоя: мелкая крупа, крупные медленные хлопья и редкие большие хлопья у самой камеры — так видна глубина
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d');
  const grad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Белая сердцевина и холодный голубоватый край — хлопья видны и на светлом небе, и на хвое
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.42, 'rgba(255,255,255,.95)');
  grad.addColorStop(0.62, 'rgba(150,175,210,.55)');
  grad.addColorStop(1, 'rgba(150,175,210,0)');
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 64, 64);
  const flakeTex = new THREE.CanvasTexture(dot);
  const snowLayers = [
    { n: 1100, size: 0.1, speed: 0.55, sway: 0.25, box: [11, 14, 11], opacity: 0.85 },
    { n: 320, size: 0.22, speed: 0.35, sway: 0.4, box: [10, 14, 10], opacity: 0.95 },
    { n: 50, size: 0.55, speed: 0.6, sway: 0.5, box: [6, 10, 4], z: 9, opacity: 0.7 },
  ].map((L) => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(L.n * 3), seeds = new Float32Array(L.n);
    for (let i = 0; i < L.n; i++) {
      arr.set([(Math.random() - 0.5) * 2 * L.box[0], Math.random() * L.box[1] - 4, (L.z || 0) + (Math.random() - 0.5) * 2 * L.box[2]], i * 3);
      seeds[i] = Math.random();
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ size: L.size, map: flakeTex, transparent: true, opacity: L.opacity, depthWrite: false }));
    scene.add(points);
    return { ...L, geo, seeds };
  });

  // Салют из конфет при распаковке
  const burst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), candy({ color: '#ffffff' }), 80);
  const bits = [];
  const palette = [C.red, C.mint, C.butter, C.lilac, C.blue].map((c) => new THREE.Color(c));
  for (let i = 0; i < 80; i++) {
    burst.setColorAt(i, palette[i % 5]);
    bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3() });
  }
  burst.visible = false;
  world.add(burst);

  // ───── Кадры ─────
  // angle — угол предмета на острове (его доворачиваем к камере), y — высота цели, dist — отъезд, up — подъём камеры.
  // С панелью снизу кадр сдвигается вверх смещением проекции, чтобы предмет оставался над ней
  const SHOTS = {
    home: { angle: null, y: 1.0, dist: 13, up: 5.2 },
    // Кадры для оформления бота: аватарка и стартовая анимация
    avatar: { angle: GA, r: GR, y: 0.85, dist: 4.4, up: 1.5 },
    poster: { angle: null, y: 2.15, dist: 14.5, up: 2.6 },
    avatarTree: { angle: GA + 0.35, r: 0, y: 2.85, dist: 13.6, up: 0.45 },
    letter: { angle: box.userData.angle, r: box.userData.r, y: 1.15, dist: 4.6, up: 1.2 },
    sent: { angle: box.userData.angle, r: box.userData.r, y: 1, dist: 6.8, up: 1.8 },
    // Гирлянда спереди острова, за ней ёлка
    circle: { angle: garlandAngle, r: 2.95, y: 1.5, dist: 4.6, up: 0.9 },
    santa: { angle: GA, r: GR, y: 0.9, dist: 5.2, up: 2.2 },
    tree: { angle: Math.PI / 2, r: 0, y: 2.1, dist: 9.5, up: 1.4 },
    gift: { angle: GA, r: GR, y: 0.8, dist: 5.6, up: 1.8 },
    ideas: { angle: GA, r: GR, y: 0.9, dist: 5, up: 1.7 },
    how: { angle: Math.PI * 0.82, r: 2.7, y: 0.9, dist: 4.6, up: 1.4 },
    elves: { angle: 2.4, r: 3, y: 0.9, dist: 6, up: 2.4 },
    advent: { angle: 2.4, r: 3.25, y: 0.7, dist: 4.4, up: 1.1 },
  };
  let shot = SHOTS.home, shotName = 'home', sheet = 0, sheetTarget = 0;
  const cam = { pos: new THREE.Vector3(6, 9, 24), look: new THREE.Vector3(0, 1, 0) };
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3(), rot: 0 };
  let spin = 0, tiltX = 0, tiltY = 0;
  // Пролёт первого входа: камера летит к острову из глубины неба по дуге, остров доворачивается
  let fly = null;

  function aim() {
    if (shot.angle == null) {
      goal.look.set(0, shot.y, 0);
      goal.pos.set(0, shot.y + shot.up, shot.dist);
      return;
    }
    // Остров доворачиваем кратчайшим путём так, чтобы предмет оказался ближе всего к камере
    // inside: предмет уводим на дальнюю сторону острова и смотрим на него из середины
    const cur = world.rotation.y, want = shot.angle - Math.PI / 2 + (shot.inside ? Math.PI : 0);
    goal.rot = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
    const z = shot.inside ? -shot.r : shot.r;
    goal.look.set(0, shot.y, z);
    goal.pos.set(0, shot.y + shot.up, z + shot.dist);
  }

  // ───── Остров как меню ─────
  // Предметы — пункты меню: над каждым висит табличка, касание оживляет предмет и открывает его раздел.
  // Остров можно крутить пальцем; таблички предметов на дальней стороне гаснут
  const spots = {
    ideas: { obj: hero, y: 1.9 },
    world: { obj: tree, y: tree.userData.top + 0.75 },
    letter: { obj: box, y: 1.85 },
    circles: { obj: canes[0], mid: canes[1], y: 2.5 },
    how: { obj: snowy, y: 2 },
    elves: { obj: trees[3], y: 2.7 },
    advent: { obj: trees[1], y: 1.75 },
  };
  // Таблички — 3D-льдинки в сцене; висят над предметами и всегда смотрят на зрителя
  const PLAQUE = 2.2; // масштаб табличек относительно острова
  const plaques = new THREE.Group();
  // Таблички — в отдельном слое, который рисуется последним: снег и сияние огоньков их не просвечивают,
  // а сами таблички перекрывают друг друга честно, по глубине. Свет в слое — как в сцене
  const overlay = new THREE.Scene();
  overlay.add(plaques);
  overlay.add(new THREE.HemisphereLight(EVE ? '#8f9bd6' : '#dfeaff', EVE ? '#ffb48a' : '#ffe2c8', EVE ? 1.1 : 1.25));
  const overlaySun = new THREE.DirectionalLight(EVE ? '#ffd2a0' : '#fff0dc', EVE ? 2.2 : 2.8);
  overlaySun.position.set(4, 8, 10);
  overlay.add(overlaySun);
  let onPick = () => {};
  const v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  async function setHotspots(list) {
    // Надписи рисуются шрифтом приложения — ждём, пока он загрузится
    try { await document.fonts.load('800 64px Nunito'); } catch {}
    plaques.clear();
    for (const sp of Object.values(spots)) sp.el = null;
    list.forEach(({ id, label, badge }, i) => {
      const sp = spots[id];
      if (!sp) return;
      const p = icePlaque(label, badge, seeded(11 + i));
      p.userData.spot = id;
      p.userData.phase = i * 1.3;
      p.userData.vis = 0;
      p.scale.setScalar(0.001);
      plaques.add(p);
      sp.el = p;
    });
  }
  function trigger(id) {
    spots[id].hop = performance.now();
    onPick(id);
  }
  // Касание без протаскивания — выбор предмета; протаскивание — поворот острова
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (shotName === 'home') drag = { x: e.clientX, spin, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6) drag.moved = true;
    if (drag.moved) spin = drag.spin + dx * 0.012;
  });
  addEventListener('pointerup', (e) => {
    const d = drag;
    drag = null;
    if (!d || d.moved || shotName !== 'home') return;
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // Сначала таблички — они главная мишень; потом сами предметы
    const plaqueHit = ray.intersectObjects(plaques.children.filter((p) => p.userData.vis > 0.5), true)[0];
    if (plaqueHit) for (let o = plaqueHit.object; o; o = o.parent) if (o.userData.spot) return trigger(o.userData.spot);
    const live = Object.entries(spots).filter(([, sp]) => sp.el);
    const hit = ray.intersectObjects(live.flatMap(([, sp]) => [sp.obj, sp.mid].filter(Boolean)), true)[0];
    if (!hit) return;
    for (const [id, sp] of live) {
      for (let o = hit.object; o; o = o.parent) if (o === sp.obj || o === sp.mid) return trigger(id);
    }
  });

  // Верхняя граница для табличек в координатах экрана (-1…1): под кнопкой звука и шапкой Telegram
  let topLimit = 0.85;
  const resize = () => {
    const safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tg-content-safe-area-inset-top')) || 0;
    topLimit = 1 - (2 * ((opts.labelTop ?? 70) + safe)) / H();
    renderer.setSize(W(), H(), false);
    camera.aspect = W() / H();
    // На узком экране общий план отодвигаем, чтобы остров влезал по ширине
    // Общий план держит одинаковый размер острова и на узких, и на коротких экранах (Telegram отъедает высоту шапкой)
    camera.zoom = Math.min(1, camera.aspect / 0.95, 0.5);
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  addEventListener('pointermove', (e) => { tiltX = (e.clientX / innerWidth - 0.5) * 2; tiltY = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  addEventListener('deviceorientation', (e) => {
    if (e.gamma == null) return;
    tiltX = Math.max(-1, Math.min(1, e.gamma / 25));
    tiltY = Math.max(-1, Math.min(1, (e.beta - 45) / 25));
  }, { passive: true });

  let unwrapAt = 0, unwrapDone = null, bursting = false, flagUp = 0, running = true;
  document.addEventListener('visibilitychange', () => { if (opts.manual) return; running = !document.hidden; if (running) { clock.getDelta(); loop(); } });
  let elapsed = 0;
  const clock = new THREE.Clock();
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const m4 = new THREE.Matrix4();

  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    frame(Math.min(clock.getDelta(), 0.05));
  }

  function frame(dt) {
    elapsed += dt;
    const t = elapsed;

    // Общий план медленно вращается; в остальных кадрах остров стоит, повернув нужный предмет к нам
    if (shot.angle == null) { if (!drag?.moved && !opts.still) spin += dt * (P ? TAU / P : 0.08); world.rotation.y += (spin - world.rotation.y) * (drag?.moved ? 0.25 : 0.03); }
    else { world.rotation.y += (goal.rot - world.rotation.y) * Math.min(1, dt * 2.2); spin = world.rotation.y; }
    if (opts.manual) world.rotation.y = shot.angle == null ? spin : goal.rot;
    let flyU = -1;
    if (fly) {
      flyU = Math.min(1, (performance.now() - fly.t0) / fly.dur);
      const e = flyU < 0.5 ? 4 * flyU ** 3 : 1 - (-2 * flyU + 2) ** 3 / 2;
      world.rotation.y = fly.rot0 + (fly.rot1 - fly.rot0) * (1 - (1 - flyU) ** 3);
      spin = world.rotation.y;
      cam.pos.lerpVectors(fly.from, goal.pos, e);
      cam.pos.y += Math.sin(e * Math.PI) * 3.5;
      cam.look.lerpVectors(fly.look0, goal.look, e);
      if (flyU >= 1) { const done = fly.done; fly = null; done(); }
    }
    floater.position.y = Math.sin(P ? (t * TAU) / P : t * 0.6) * 0.08;

    // Камера едет к кадру с мягким догоном — переход выглядит как проезд, а не прыжок
    const k = Math.min(1, dt * 1.8);
    if (flyU < 0) {
      cam.pos.lerp(goal.pos, k);
      cam.look.lerp(goal.look, k);
    }
    camera.position.set(cam.pos.x + tiltX * 0.35, cam.pos.y - tiltY * 0.25, cam.pos.z);
    camera.lookAt(cam.look);
    sheet += (sheetTarget - sheet) * k;
    camera.setViewOffset(W(), H(), 0, H() * 0.26 * sheet, W(), H());

    for (const c of clouds) {
      const ph = P ? (t * TAU) / P : t * 0.15;
      c.position.set(c.userData.x + Math.sin(ph + c.userData.z) * 0.6, c.userData.y + Math.sin(ph * 2 + c.userData.x) * 0.12, c.userData.z);
    }
    // Фонари чуть мерцают, как свеча
    lamps.forEach((l, i) => {
      // При съёмке петли мерцание кратно периоду, иначе — как живое пламя
      const f = P ? 1 + Math.sin((t * TAU * 6) / P + i * 2) * 0.06 : 1 + Math.sin(t * 7 + i * 2) * 0.05 + Math.sin(t * 13.3 + i) * 0.04;
      l.userData.light.intensity = (EVE ? 5 : 2.4) * f;
      l.userData.halo.scale.setScalar((EVE ? 1.5 : 0.95) * f);
    });
    // Окошки пряничного домика дышат тёплым светом
    const hf = 1 + Math.sin(P ? (t * TAU * 4) / P : t * 1.6) * 0.12;
    for (const w of trees[1].userData.windows) w.material.emissiveIntensity = 1.5 * hf;
    trees[1].userData.light.intensity = (EVE ? 0.8 : 0.4) * hf;
    for (const b of garland.children) if (b.userData.phase != null) b.material.emissiveIntensity = 0.8 + Math.sin((P ? (t * TAU * 3) / P : t * 2.2) + b.userData.phase * 1.7) * 0.6;
    // Снег: падает с ветерком; в режиме съёмки — строго за период, чтобы петля была бесшовной
    for (const L of snowLayers) {
      const p = L.geo.attributes.position.array, span = L.box[1];
      for (let i = 0; i < L.n; i++) {
        const sd = L.seeds[i];
        p[i * 3 + 1] -= dt * (P ? span / P : L.speed * (0.7 + sd * 0.6));
        if (!P) p[i * 3] += (Math.sin(t * (0.5 + sd) + sd * 20) * L.sway + 0.12) * dt;
        if (p[i * 3 + 1] < -4) p[i * 3 + 1] += span;
        if (p[i * 3] > L.box[0]) p[i * 3] -= L.box[0] * 2;
      }
      L.geo.attributes.position.needsUpdate = true;
    }
    // Ёлка: огоньки мерцают вразнобой, звезда медленно поворачивается и дышит сиянием, искры вспыхивают и гаснут
    const tu = tree.userData, tw = P ? TAU / P : 1;
    for (const l of tu.lights) {
      const k = 0.55 + 0.45 * Math.sin(t * 3 * (P ? tw * P / 3 : 1) + l.phase * 6);
      l.bulb.material.emissiveIntensity = 1.2 + k * 2;
      l.halo.material.opacity = 0.35 + k * 0.65;
    }
    // На аватарке звезда смотрит прямо в камеру; в остальное время медленно вращается
    tu.star.rotation.y = isolated ? -world.rotation.y : P ? (t * TAU) / P : t * 0.6;
    tu.starGlow.scale.setScalar((EVE ? 2 : 1.25) + Math.sin(P ? (t * TAU * 2) / P : t * 1.8) * 0.2);
    for (const s2 of tu.sparkles) {
      const v = Math.max(0, Math.sin((P ? (t * TAU * 3) / P : t * s2.speed) + s2.phase * 7));
      s2.sp.material.opacity = v ** 3;
      s2.sp.scale.setScalar(0.06 + v * 0.16);
    }

    flagUp += ((shotName === 'sent' || spots.letter.hop ? 1 : 0) - flagUp) * Math.min(1, dt * 3);
    box.userData.flag.rotation.x = -(1 - ease(flagUp)) * (Math.PI / 2);

    // Распаковка: подарок дрожит, крышка улетает, ленты опадают, вылетают конфеты
    const { lid, bands, h: hh } = hero.userData;
    if (unwrapAt) {
      const s = (performance.now() - unwrapAt) / 1000;
      hero.rotation.z = s < 0.8 ? Math.sin(s * 60) * 0.05 * s : 0;
      const fly = ease((s - 0.8) / 0.9);
      lid.position.set(fly * 1.4, hh * 0.9 + fly * 4, fly * 1.2);
      lid.rotation.set(fly * 2.2, fly * 1.2, -fly);
      for (const band of bands) band.scale.set(1, 1 - fly * 0.98, 1);
      if (s > 0.8 && !bursting) {
        bursting = true;
        burst.visible = true;
        for (const b of bits) {
          b.p.copy(hero.position).setY(1.2);
          const a = Math.random() * Math.PI * 2;
          b.v.set(Math.cos(a) * (0.8 + Math.random() * 2.2), 4 + Math.random() * 4, Math.sin(a) * (0.8 + Math.random() * 2.2));
        }
      }
      if (s > 2.6 && unwrapDone) { unwrapDone(); unwrapDone = null; }
    }
    if (bursting) {
      bits.forEach((b, i) => {
        b.v.y -= dt * 7;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0.25) { b.p.y = 0.25; b.v.multiplyScalar(0.4); b.v.y *= -0.5; }
        burst.setMatrixAt(i, m4.makeTranslation(b.p.x, b.p.y, b.p.z));
      });
      burst.instanceMatrix.needsUpdate = true;
    }
    // Ожившие предметы: прыжок с приседанием; у подарков ещё подскакивает крышка
    const now = performance.now();
    for (const sp of Object.values(spots)) {
      for (const o of [sp.obj, sp.mid]) {
        if (!o) continue;
        const k = sp.hop ? (now - sp.hop) / 1000 : 1;
        const j = k < 0.12 ? 0 : Math.sin(Math.min(1, (k - 0.12) / 0.5) * Math.PI);
        const squash = k < 0.12 ? Math.sin((k / 0.12) * Math.PI) * 0.14 : 0;
        o.position.y = (o.userData.baseY ?? 0.12) + j * 0.5;
        o.scale.set(1 + squash, 1 - squash + j * 0.06, 1 + squash);
      }
      if (sp.hop && now - sp.hop > 1400) sp.hop = 0;
    }
    if (!unwrapAt) {
      const k = spots.ideas.hop ? (now - spots.ideas.hop) / 1000 : 1;
      hero.userData.lid.position.y = hero.userData.h * 0.9 + Math.sin(Math.min(1, Math.max(0, k - 0.2) / 0.6) * Math.PI) * 0.55;
      hero.userData.lid.rotation.z = Math.sin(Math.min(1, Math.max(0, k - 0.2) / 0.6) * Math.PI) * 0.25;
    }

    // Таблички-льдинки: над предметом, лицом к камере, мягко покачиваются; на дальней стороне острова
    // и вне общего плана сжимаются и пропадают; при касании подпрыгивают вместе с предметом.
    // Подъём (чтобы не налезали друг на друга и не уходили за верх экрана) считается как цель
    // и догоняется плавно — иначе таблички дёргаются между положениями
    const home = shotName === 'home' && !fly && !touring;
    const list = [];
    for (const sp of Object.values(spots)) {
      const p = sp.el;
      if (!p) continue;
      sp.obj.getWorldPosition(v3);
      if (sp.mid) v3.lerp(sp.mid.getWorldPosition(v3b), 0.5);
      const want = home ? Math.max(0, Math.min(1, (v3.z + 1.2) / 1.4)) : 0;
      p.userData.vis += (want - p.userData.vis) * Math.min(1, dt * 6);
      const hopK = sp.hop ? Math.sin(Math.min(1, (performance.now() - sp.hop) / 450) * Math.PI) : 0;
      p.userData.base ||= new THREE.Vector3();
      p.userData.base.set(v3.x, v3.y + sp.y + Math.sin(t * 1.4 + p.userData.phase) * 0.05 + hopK * 0.35, v3.z);
      p.userData.off ??= 0;
      p.userData.goal = 0;
      p.quaternion.copy(camera.quaternion);
      p.rotateZ(Math.sin(t * 0.9 + p.userData.phase) * 0.025);
      const v = p.userData.vis;
      p.scale.setScalar(Math.max(0.001, v * PLAQUE * (1 + hopK * 0.15)));
      p.visible = v > 0.02;
      p.userData.dist = camera.position.distanceTo(p.userData.base);
      list.push(p);
    }
    const ppu = (d) => (innerHeight / (2 * Math.tan((camera.fov * Math.PI) / 360) * d)) * camera.zoom;
    const screenY = (p, lift) => v3b.copy(p.userData.base).setY(p.userData.base.y + lift).project(camera);
    const shown = list.filter((p) => p.userData.vis > 0.3).sort((a, b) => a.userData.dist - b.userData.dist);
    for (let i = 0; i < shown.length; i++) {
      const a = shown[i], k = ppu(a.userData.dist), h = 0.42 * PLAQUE;
      // Дальняя поднимается над ближними, с которыми пересекается на экране
      for (let j = 0; j < i; j++) {
        const b = shown[j];
        const pa = screenY(a, a.userData.goal), ax = (pa.x * innerWidth) / 2, ay = (pa.y * innerHeight) / 2;
        const pb = screenY(b, b.userData.goal), bx = (pb.x * innerWidth) / 2, by = (pb.y * innerHeight) / 2;
        const w = ((a.userData.width + b.userData.width) / 2) * PLAQUE * k, hh = h * k * 1.12;
        if (Math.abs(ax - bx) < w && Math.abs(ay - by) < hh) a.userData.goal += (hh - (ay - by)) / k;
      }
      // И не уходит за верх экрана
      const top = screenY(a, a.userData.goal + h / 2).y;
      if (top > topLimit) a.userData.goal -= ((top - topLimit) * innerHeight) / 2 / k;
    }
    // Плавно догоняем цель; дальние рисуем раньше ближних — ближние ложатся сверху
    list.sort((a, b) => b.userData.dist - a.userData.dist).forEach((p, i) => {
      p.userData.off += (p.userData.goal - p.userData.off) * Math.min(1, dt * 5);
      p.position.copy(p.userData.base).setY(p.userData.base.y + p.userData.off);
      p.traverse((m) => { if (m.isMesh) m.renderOrder = 1000 + i * 4 + m.userData.layer; });
    });

    renderer.render(scene, camera);
    if (plaques.children.length) {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(overlay, camera);
      renderer.autoClear = true;
    }
  }

  // Первый кадр — облёт: камера заходит издалека и сверху
  aim();
  if (opts.manual) {
    cam.pos.copy(goal.pos);
    cam.look.copy(goal.look);
  } else loop();

  // Для аватарки: на острове остаются только ёлка и подарки — чистый значок без мелочей
  const keep = new Set([ground, tree, hero, ...stack.map(([g]) => g)]);
  function isolate() {
    isolated = true;
    for (const o of world.children) if (!keep.has(o)) o.visible = false;
    for (const c of clouds) c.visible = false;
  }

  return {
    isolate,
    // Первый вход: остров далеко внизу, камера подлетает за dur миллисекунд
    intro(dur = 5200) {
      shot = SHOTS.home;
      shotName = 'home';
      sheetTarget = 0;
      aim();
      const from = new THREE.Vector3(-10, 30, 70);
      cam.pos.copy(from);
      cam.look.set(0, 6, 0);
      return new Promise((resolve) => {
        fly = { t0: performance.now(), dur, from, look0: cam.look.clone(), rot0: world.rotation.y - Math.PI * 1.4, rot1: world.rotation.y, done: resolve };
      });
    },
    // Во время тура таблички прячутся: говорит карточка тура
    tour(on) { touring = on; },
    // Съёмка: шаг времени и мгновенный переход камеры в кадр
    step: frame,
    snap() { cam.pos.copy(goal.pos); cam.look.copy(goal.look); sheet = sheetTarget; },
    camera,
    shot(name, withSheet) {
      shotName = name;
      shot = SHOTS[name] || SHOTS.home;
      sheetTarget = withSheet ? 1 : 0;
      aim();
    },
    garland: setGarland,
    hotspots: setHotspots,
    onPick(fn) { onPick = fn; },
    resetGift() {
      unwrapAt = 0;
      bursting = false;
      burst.visible = false;
      hero.rotation.z = 0;
      const { lid, bands, h } = hero.userData;
      lid.position.set(0, h * 0.9, 0);
      lid.rotation.set(0, 0, 0);
      for (const b of bands) b.scale.set(1, 1, 1);
    },
    unwrap() {
      unwrapAt = performance.now();
      return new Promise((resolve) => (unwrapDone = resolve));
    },
  };
}
