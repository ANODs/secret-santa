// Главный экран — маленький парящий мир: пряничный остров под снежной глазурью, на нём стопка подарков,
// ёлочки, карамельные трости, почтовый ящик для писем и гирлянда, где каждая лампочка — участник круга.
// Всё матовое, как пластилин, с мягкими тенями; карамель и бусины — глянцевые, для контраста.
// Каждый экран мини-аппа — свой кадр: камера плавно переезжает к нужному предмету, остров доворачивается к зрителю.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const C = {
  sky: '#e8f0fa', icing: '#fbfcff', biscuit: '#d9a26a', biscuitDark: '#b97f4b',
  red: '#e5484d', cream: '#fff4e6', mint: '#8fd8c1', pine: '#6cbfa3', butter: '#ffd27a', blue: '#9cc3ee', lilac: '#c9b8ff',
};

const clay = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...extra });
const candy = (opts) => new THREE.MeshPhysicalMaterial({ roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1, ...opts });
const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

function stripeTexture(a, b, repeat) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = b; g.fillRect(0, 0, 512, 64);
  g.fillStyle = a;
  for (let x = -64; x < 576; x += 64) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 28, 0); g.lineTo(x + 92, 64); g.lineTo(x + 64, 64); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, 1);
  return t;
}

// Пряник: бисквитный корж и белая глазурь с потёками по краю
function island() {
  const g = new THREE.Group();
  const cake = new THREE.Mesh(new THREE.CylinderGeometry(4, 3.7, 0.9, 72, 1), clay(C.biscuit, { roughness: 0.95 }));
  cake.position.y = -0.45;
  g.add(cake);
  const under = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 2.6, 0.5, 72), clay(C.biscuitDark, { roughness: 1 }));
  under.position.y = -1.15;
  g.add(under);
  const icing = new THREE.CylinderGeometry(4.08, 4.08, 0.28, 120, 3, false);
  const pos = icing.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    const a = Math.atan2(z, x), r = Math.hypot(x, z);
    if (r > 4 && y < 0) pos.setY(i, y - Math.max(0, Math.sin(a * 9) * 0.32 + Math.sin(a * 23) * 0.12));
    if (y > 0) pos.setY(i, y + Math.sin(x * 1.3) * Math.cos(z * 1.1) * 0.05);
  }
  icing.computeVertexNormals();
  const top = new THREE.Mesh(icing, clay(C.icing, { roughness: 0.6 }));
  top.position.y = 0.04;
  g.add(top);
  const dots = [C.red, C.mint, C.butter, C.blue];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), candy({ color: dots[i % 4] }));
    s.position.set(Math.cos(a) * 3.85, 0.2, Math.sin(a) * 3.85);
    g.add(s);
  }
  return shadowy(g);
}

function giftBox(size, paper, ribbon, h = size) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(size, h * 0.82, size, 4, size * 0.06), clay(paper, { roughness: 0.7 }));
  body.position.y = h * 0.41;
  g.add(body);
  const lid = new THREE.Group();
  lid.add(new THREE.Mesh(new RoundedBoxGeometry(size * 1.06, h * 0.2, size * 1.06, 4, size * 0.05), clay(paper, { roughness: 0.7 })));
  const rib = clay(ribbon, { roughness: 0.55 });
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(size * 1.08, h * 0.205, size * 0.16), rib));
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, h * 0.205, size * 1.08), rib));
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(size * 0.17, size * 0.055, 14, 32), rib);
    loop.position.set(s * size * 0.15, h * 0.17, 0);
    loop.rotation.set(0, 0, s * 0.6);
    loop.scale.set(1, 0.75, 0.6);
    lid.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(size * 0.07, 14, 10), rib);
  knot.position.y = h * 0.12;
  lid.add(knot);
  lid.position.y = h * 0.9;
  g.add(lid);
  const bands = [new THREE.BoxGeometry(size * 1.01, h * 0.82, size * 0.16), new THREE.BoxGeometry(size * 0.16, h * 0.82, size * 1.01)].map((geo) => {
    const m = new THREE.Mesh(geo, rib);
    m.position.y = h * 0.41;
    g.add(m);
    return m;
  });
  g.userData = { lid, bands, h };
  return shadowy(g);
}

function fir(height) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.3, 10), clay(C.biscuitDark));
  trunk.position.y = 0.15;
  g.add(trunk);
  let top = 0;
  for (let i = 0; i < 3; i++) {
    const r = (0.62 - i * 0.16) * height, h = 0.7 * height;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 28), clay(C.pine));
    cone.position.y = 0.3 + i * 0.42 * height + h / 2;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.62, h * 0.4, 28), clay(C.icing, { roughness: 0.6 }));
    cap.position.y = cone.position.y + h * 0.3;
    g.add(cap);
    top = cone.position.y + h / 2;
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.1 * height + 0.04), candy({ color: C.butter, emissive: C.butter, emissiveIntensity: 0.4 }));
  star.position.y = top + 0.04;
  g.add(star);
  return shadowy(g);
}

function cane(height) {
  const pts = [];
  for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3(0, (i / 8) * height, 0));
  for (let i = 1; i <= 12; i++) {
    const a = Math.PI - (i / 12) * Math.PI;
    pts.push(new THREE.Vector3(0.28 + Math.cos(a) * 0.28, height + Math.sin(a) * 0.28, 0));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.08, 18), candy({ map: stripeTexture(C.red, C.cream, 6 * height) })));
  return shadowy(g);
}

function lollipop(height, a, b) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, height, 10), clay(C.cream));
  stick.position.y = height / 2;
  g.add(stick);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.translate(128, 128);
  for (let r = 128; r > 0; r -= 2) {
    x.fillStyle = Math.floor(r / 14) % 2 ? a : b;
    x.beginPath(); x.arc(Math.sin(r * 0.15) * 4, 0, r, 0, 7); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const face = candy({ map: t });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 48), [candy({ color: a }), face, face]);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = height + 0.3;
  g.add(disc);
  return shadowy(g);
}

// Сердечко для печати на конверте и на боку ящика
function heartShape(size) {
  const h = new THREE.Shape(), k = size;
  h.moveTo(0, -0.9 * k);
  h.bezierCurveTo(-0.15 * k, -0.6 * k, -1 * k, -0.2 * k, -1 * k, 0.25 * k);
  h.bezierCurveTo(-1 * k, 0.75 * k, -0.35 * k, 0.95 * k, 0, 0.5 * k);
  h.bezierCurveTo(0.35 * k, 0.95 * k, 1 * k, 0.75 * k, 1 * k, 0.25 * k);
  h.bezierCurveTo(1 * k, -0.2 * k, 0.15 * k, -0.6 * k, 0, -0.9 * k);
  return h;
}

// Почтовый ящик: округлый, как деревенский, с приоткрытой дверцей, из которой торчит письмо.
// Перед ящика смотрит в +z: в кадре письма остров доворачивает его к камере
function mailbox() {
  const g = new THREE.Group();
  const W = 0.56, S = 0.26, D = 0.92; // ширина, высота прямой части, длина
  const arch = (w, s) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, 0);
    sh.lineTo(w / 2, 0);
    sh.lineTo(w / 2, s);
    sh.absarc(0, s, w / 2, 0, Math.PI, false);
    sh.lineTo(-w / 2, 0);
    return sh;
  };
  const soft = (shape, depth, bevel = 0.035) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 32 });
    geo.translate(0, 0, -depth / 2);
    return geo;
  };
  // Почтовый голубой: ящик не сливается с красными подарками за ним
  const red = clay('#7fb0e6', { roughness: 0.5 });
  const redDeep = clay('#5f93d1', { roughness: 0.5 });
  const wood = clay(C.biscuitDark, { roughness: 0.9 });
  const white = clay(C.icing, { roughness: 0.6 });

  // Сугроб и столбик
  const mound = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 16), white);
  mound.scale.set(1, 0.32, 1);
  g.add(mound);
  const post = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.86, 0.13, 3, 0.03), wood);
  post.position.y = 0.43;
  g.add(post);
  const brace = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.06, 0.52, 3, 0.02), wood);
  brace.position.y = 0.84;
  g.add(brace);

  const box = new THREE.Group();
  box.position.y = 0.9;
  g.add(box);
  const body = new THREE.Mesh(soft(arch(W, S), D), red);
  box.add(body);
  // Задняя стенка темнее — так видна глубина
  const backPlate = new THREE.Mesh(soft(arch(W * 0.98, S), 0.02, 0.02), redDeep);
  backPlate.position.z = -D / 2 - 0.03;
  box.add(backPlate);

  // Дверца на петле снизу, приоткрыта
  const door = new THREE.Group();
  door.position.set(0, 0.0, D / 2 + 0.04);
  door.rotation.x = 0.55;
  box.add(door);
  const doorPlate = new THREE.Mesh(soft(arch(W * 1.04, S), 0.03, 0.025), redDeep);
  doorPlate.position.z = 0.015;
  door.add(doorPlate);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), candy({ color: C.butter, metalness: 0.6 }));
  knob.position.set(0, S + 0.14, 0.07);
  door.add(knob);

  // Конверт торчит из щели над дверцей
  const env = new THREE.Group();
  const paper = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.24, 0.018, 2, 0.008), clay(C.cream, { roughness: 0.7 }));
  env.add(paper);
  const flapShape = new THREE.Shape();
  flapShape.moveTo(-0.17, 0.12); flapShape.lineTo(0.17, 0.12); flapShape.lineTo(0, -0.01); flapShape.lineTo(-0.17, 0.12);
  const flap = new THREE.Mesh(new THREE.ShapeGeometry(flapShape), clay('#f3e2cd', { side: THREE.DoubleSide }));
  flap.position.z = 0.011;
  env.add(flap);
  const seal = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.035), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 }), candy({ color: C.red }));
  seal.position.set(0, 0.0, 0.012);
  env.add(seal);
  env.position.set(0.03, S + 0.16, D / 2 + 0.13);
  env.rotation.set(-0.35, 0.08, -0.14);
  box.add(env);

  // Снежная шапка по арке с каплями по краю
  const capShape = new THREE.Shape();
  capShape.absarc(0, 0, W / 2 + 0.03, 0.3, Math.PI - 0.3, false);
  capShape.absarc(0, 0, W / 2 + 0.005, Math.PI - 0.3, 0.3, true);
  const cap = new THREE.Mesh(soft(capShape, D * 0.9, 0.03), white);
  cap.position.y = S;
  box.add(cap);
  for (let i = 0; i < 7; i++) {
    const a = 0.35 + (i / 6) * (Math.PI - 0.7);
    const drip = new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 2) * 0.012, 14, 10), white);
    drip.scale.y = 1.5;
    drip.position.set(Math.cos(a) * (W / 2 + 0.035), S + Math.sin(a) * (W / 2 + 0.02) - 0.03, D / 2 - 0.02 - (i % 3) * 0.02);
    box.add(drip);
  }

  // Сердечко на боку
  const side = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.07), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3 }), clay(C.cream, { roughness: 0.5 }));
  side.rotation.y = -Math.PI / 2;
  side.position.set(-W / 2 - 0.04, S * 0.75, 0.05);
  box.add(side);

  // Флажок на правом боку: шарнир у середины, поднимается, когда письмо отправлено
  const flag = new THREE.Group();
  flag.position.set(W / 2 + 0.05, S * 0.6, -0.12);
  box.add(flag);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), candy({ color: C.butter, metalness: 0.6 }));
  pin.rotation.z = Math.PI / 2;
  flag.add(pin);
  const pole = new THREE.Mesh(new RoundedBoxGeometry(0.025, 0.42, 0.04, 2, 0.01), clay(C.butter, { roughness: 0.5 }));
  pole.position.set(0.02, 0.19, 0);
  flag.add(pole);
  const cloth = new THREE.Mesh(new RoundedBoxGeometry(0.025, 0.13, 0.17, 2, 0.012), clay(C.red, { roughness: 0.5 }));
  cloth.position.set(0.02, 0.34, 0.075);
  flag.add(cloth);
  flag.rotation.x = -Math.PI / 2;

  g.userData.flag = flag;
  return shadowy(g);
}

function snowman() {
  const g = new THREE.Group();
  const white = clay(C.icing, { roughness: 0.7 });
  [[0.42, 0.38], [0.3, 0.98], [0.21, 1.4]].forEach(([r, y]) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), white);
    s.position.y = y;
    g.add(s);
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 12), clay('#f08a3c'));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.4, 0.3);
  g.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), clay('#2b2430'));
    eye.position.set(s * 0.08, 1.47, 0.19);
    g.add(eye);
  }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 12, 32), clay(C.red));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.2;
  g.add(scarf);
  return shadowy(g);
}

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
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(C.sky, 16, 34);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  scene.add(new THREE.HemisphereLight('#e6f0ff', '#ffe6cf', 1.5));
  const sun = new THREE.DirectionalLight('#fff0dc', 2.6);
  sun.position.set(5, 9, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = sun.shadow.camera.bottom = -6;
  sun.shadow.camera.right = sun.shadow.camera.top = 6;
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#cfe2ff', 1.2);
  rim.position.set(-6, 4, -6);
  scene.add(rim);

  // Мир крутится вокруг центра; floater качает его вверх-вниз
  const floater = new THREE.Group();
  const world = new THREE.Group();
  floater.add(world);
  scene.add(floater);
  world.add(island());

  // Расстановка: угол на острове и радиус. По углу остров доворачивается к камере в нужном кадре
  const place = (obj, angle, r, rotY = 0) => {
    obj.position.set(Math.cos(angle) * r, 0.12, Math.sin(angle) * r);
    obj.rotation.y = rotY;
    obj.userData.angle = angle;
    obj.userData.r = r;
    world.add(obj);
    return obj;
  };

  const hero = giftBox(1.3, C.red, C.cream);
  place(hero, Math.PI / 2, 0.2, 0.2);
  const g2 = giftBox(0.9, C.mint, C.red);
  g2.position.set(0.95, 0.12, -0.35);
  g2.rotation.y = 0.7;
  world.add(g2);
  const g3 = giftBox(0.62, C.butter, C.blue, 0.8);
  g3.position.set(-0.95, 0.12, 0.25);
  g3.rotation.y = -0.4;
  world.add(g3);
  const g4 = giftBox(0.5, C.lilac, C.cream);
  g4.position.set(0.85, 0.85, -0.35);
  g4.rotation.y = 0.2;
  world.add(g4);

  // Ящик развёрнут щелью к зрителю в кадре письма: поворот = π/2 − угол на острове
  // Вполоборота к зрителю: видны и дверца с письмом, и сердечко на боку
  const box = place(mailbox(), Math.PI * 0.12, 2.75, Math.PI * 0.38 + 0.5);
  const snowy = place(snowman(), Math.PI * 0.82, 2.7, Math.PI * 0.3);
  const trees = [];
  // Перед подарками (углы около π/2) ничего не ставим: там проходит взгляд камеры в кадре распаковки
  [[0.95, 3.25], [2.35, 3.1], [2.95, 2.3], [3.6, 3.1], [4.4, 2.9], [5.2, 3.2], [5.85, 3]].forEach(([a, r], i) => {
    trees[i] = place(i % 3 === 1 ? lollipop(0.9 + (i % 2) * 0.3, i % 2 ? C.red : C.mint, C.cream) : fir(0.8 + ((i * 37) % 5) / 10), a, r, i);
  });

  // Гирлянда между двумя тростями за подарками
  const canes = [place(cane(1.9), Math.PI * 1.32, 2.2, 0.4), place(cane(1.9), Math.PI * 1.68, 2.2, 2.6)];
  const garland = new THREE.Group();
  world.add(garland);
  const garlandAngle = Math.PI * 1.5;
  function setGarland(hues) {
    garland.clear();
    const a = canes[0].position.clone().setY(1.95), b = canes[1].position.clone().setY(1.95);
    const curve = new THREE.QuadraticBezierCurve3(a, a.clone().lerp(b, 0.5).setY(1.2), b);
    garland.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.012, 6), clay('#5b5560')));
    const list = hues.length ? hues.slice(0, 24) : [0, 140, 200, 40, 300];
    list.forEach((h, i) => {
      const p = curve.getPoint((i + 0.5) / list.length);
      const col = new THREE.Color().setHSL(h / 360, 0.85, 0.62);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.25 }));
      bulb.scale.y = 1.35;
      bulb.position.copy(p).add(new THREE.Vector3(0, -0.1, 0));
      bulb.userData.phase = i;
      garland.add(bulb);
    });
  }
  setGarland([]);

  // ───── Пейзаж: сугробы, дорожка из печенья, фонарики, задний ряд ёлок ─────
  const at = (a, r, y = 0.14) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  const driftMat = clay(C.icing, { roughness: 0.65 });
  // Мягкие сугробы в пустых местах — у острова появляется рельеф
  [[0.5, 1.9, 0.55], [2.0, 2.1, 0.45], [2.75, 3.4, 0.6], [3.3, 1.7, 0.5], [3.95, 3.3, 0.5], [4.7, 1.6, 0.45], [5.55, 2.2, 0.55], [6.1, 1.6, 0.4], [1.2, 3.5, 0.45]].forEach(([a, r, size]) => {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(size, 32, 16), driftMat);
    drift.scale.set(1.3, 0.28, 1);
    drift.position.copy(at(a, r, 0.12));
    drift.rotation.y = a;
    drift.receiveShadow = drift.castShadow = true;
    world.add(drift);
  });
  // Дорожка из печенья с белой глазурью по краю: от края острова к подаркам и ветка к почтовому ящику
  const cookieGeo = new THREE.CylinderGeometry(0.25, 0.26, 0.08, 28);
  const pipeGeo = new THREE.TorusGeometry(0.2, 0.022, 8, 28);
  const cookieMat = clay(C.biscuit, { roughness: 0.85 }), pipeMat = clay(C.icing, { roughness: 0.5 });
  const cookie = (p, i) => {
    const c = new THREE.Group();
    const disc = new THREE.Mesh(cookieGeo, cookieMat);
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.y = 0.045;
    c.add(disc, pipe);
    c.position.copy(p).setY(0.17);
    c.rotation.y = i;
    world.add(shadowy(c));
  };
  const main = [];
  for (let r = 3.55; r >= 1.3; r -= 0.56) main.push(at(Math.PI / 2 + Math.sin(r * 2.2) * 0.07, r));
  main.forEach(cookie);
  const fork = at(Math.PI / 2, 2.6), mail = at(box.userData.angle, box.userData.r - 0.45);
  for (let k = 1; k <= 4; k++) cookie(fork.clone().lerp(mail, k / 4.4), k + 9);
  // Фонарики у дорожки: тёплый свет в холодном снегу
  const lantern = (a, r) => {
    const l = new THREE.Group();
    const dark = clay('#4a4250', { roughness: 0.5 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.75, 10), dark);
    post.position.y = 0.37;
    const frame = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.2, 0.16, 2, 0.03), dark);
    frame.position.y = 0.84;
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), new THREE.MeshStandardMaterial({ color: '#ffe2a3', emissive: '#ffc864', emissiveIntensity: 2.2 }));
    glow.position.y = 0.84;
    glow.scale.set(1, 1.2, 1);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.1, 4), dark);
    roof.position.y = 0.99;
    roof.rotation.y = Math.PI / 4;
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10), driftMat);
    hat.scale.y = 0.4;
    hat.position.y = 1.04;
    const light = new THREE.PointLight('#ffc36b', 1.6, 2.2, 1.5);
    light.position.y = 0.84;
    l.add(post, frame, glow, roof, hat, light);
    l.position.copy(at(a, r, 0.12));
    l.scale.setScalar(1.35);
    // Рамка «стеклянная»: светящийся шар виден сквозь неё, поэтому делаем рамку чуть меньше по бокам
    frame.scale.set(1, 1, 1);
    frame.material = frame.material.clone();
    frame.material.transparent = true;
    frame.material.opacity = 0.35;
    world.add(shadowy(l));
  };
  lantern(Math.PI / 2 + 0.34, 2.95);
  lantern(Math.PI / 2 - 0.3, 1.85);
  // Задний ряд ёлок за гирляндой — у сцены появляется глубина
  [[3.95, 3.55, 1.25], [4.55, 3.6, 1.45], [5.0, 3.55, 1.15], [5.6, 3.45, 1.35]].forEach(([a, r, h], i) => place(fir(h), a, r, i * 2));

  // Снег: мягкие хлопья вокруг острова
  const flakes = 320;
  const snowGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(flakes * 3);
  for (let i = 0; i < flakes; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.random() * 9;
    sp.set([Math.cos(a) * r, Math.random() * 12 - 3, Math.sin(a) * r], i * 3);
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d');
  const grad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 64, 64);
  const snowMat = new THREE.PointsMaterial({ size: 0.13, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false });
  scene.add(new THREE.Points(snowGeo, snowMat));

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
    home: { angle: null, y: 0.3, dist: 12.5, up: 5.6 },
    // Кадры для оформления бота: аватарка и стартовая анимация
    avatar: { angle: Math.PI / 2, r: 0.2, y: 0.95, dist: 4.6, up: 1.7 },
    poster: { angle: null, y: 0.2, dist: 13, up: 5.4 },
    letter: { angle: box.userData.angle, r: box.userData.r, y: 1.15, dist: 4.6, up: 1.2 },
    sent: { angle: box.userData.angle, r: box.userData.r, y: 1, dist: 6.8, up: 1.8 },
    circle: { angle: garlandAngle, r: 2.2, y: 1.5, dist: 5.6, up: 1.2 },
    santa: { angle: Math.PI / 2, r: 0.2, y: 0.9, dist: 5.4, up: 2.4 },
    gift: { angle: Math.PI / 2, r: 0.2, y: 0.8, dist: 6.2, up: 2 },
    ideas: { angle: Math.PI / 2, r: 0.2, y: 0.9, dist: 5, up: 1.8 },
    how: { angle: Math.PI * 0.82, r: 2.7, y: 0.9, dist: 4.6, up: 1.4 },
    elves: { angle: 2.4, r: 3, y: 0.9, dist: 6, up: 2.4 },
  };
  let shot = SHOTS.home, shotName = 'home', sheet = 0, sheetTarget = 0;
  const cam = { pos: new THREE.Vector3(6, 9, 24), look: new THREE.Vector3(0, 1, 0) };
  const goal = { pos: new THREE.Vector3(), look: new THREE.Vector3(), rot: 0 };
  let spin = 0, tiltX = 0, tiltY = 0;

  function aim() {
    if (shot.angle == null) {
      goal.look.set(0, shot.y, 0);
      goal.pos.set(0, shot.y + shot.up, shot.dist);
      return;
    }
    // Остров доворачиваем кратчайшим путём так, чтобы предмет оказался ближе всего к камере
    const cur = world.rotation.y, want = shot.angle - Math.PI / 2;
    goal.rot = cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur));
    goal.look.set(0, shot.y, shot.r);
    goal.pos.set(0, shot.y + shot.up, shot.r + shot.dist);
  }

  // ───── Остров как меню ─────
  // Предметы — пункты меню: над каждым висит табличка, касание оживляет предмет и открывает его раздел.
  // Остров можно крутить пальцем; таблички предметов на дальней стороне гаснут
  const spots = {
    ideas: { obj: hero, y: 2.1 },
    letter: { obj: box, y: 1.85 },
    circles: { obj: canes[0], mid: canes[1], y: 2.5 },
    how: { obj: snowy, y: 2 },
    elves: { obj: trees[3], y: 2.7 },
  };
  const layer = document.createElement('div');
  layer.id = 'labels';
  document.body.appendChild(layer);
  let onPick = () => {};
  const v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function setHotspots(list) {
    layer.textContent = '';
    for (const sp of Object.values(spots)) sp.el = null;
    for (const { id, label, badge } of list) {
      const sp = spots[id];
      if (!sp) continue;
      const el = document.createElement('button');
      el.className = 'spot';
      el.innerHTML = `<span>${label}${badge ? `<i>${badge}</i>` : ''}</span>`;
      el.onclick = (e) => { e.stopPropagation(); trigger(id); };
      layer.appendChild(el);
      sp.el = el;
    }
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
    const live = Object.entries(spots).filter(([, sp]) => sp.el);
    const hit = ray.intersectObjects(live.flatMap(([, sp]) => [sp.obj, sp.mid].filter(Boolean)), true)[0];
    if (!hit) return;
    for (const [id, sp] of live) {
      for (let o = hit.object; o; o = o.parent) if (o === sp.obj || o === sp.mid) return trigger(id);
    }
  });

  const resize = () => {
    renderer.setSize(W(), H(), false);
    camera.aspect = W() / H();
    // На узком экране общий план отодвигаем, чтобы остров влезал по ширине
    camera.zoom = Math.min(1, camera.aspect / 0.95);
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
    if (shot.angle == null) { if (!drag?.moved) spin += dt * (P ? TAU / P : 0.08); world.rotation.y += (spin - world.rotation.y) * (drag?.moved ? 0.25 : 0.03); }
    else { world.rotation.y += (goal.rot - world.rotation.y) * Math.min(1, dt * 2.2); spin = world.rotation.y; }
    if (opts.manual) world.rotation.y = shot.angle == null ? spin : goal.rot;
    floater.position.y = Math.sin(P ? (t * TAU) / P : t * 0.6) * 0.08;

    // Камера едет к кадру с мягким догоном — переход выглядит как проезд, а не прыжок
    const k = Math.min(1, dt * 1.8);
    cam.pos.lerp(goal.pos, k);
    cam.look.lerp(goal.look, k);
    camera.position.set(cam.pos.x + tiltX * 0.35, cam.pos.y - tiltY * 0.25, cam.pos.z);
    camera.lookAt(cam.look);
    sheet += (sheetTarget - sheet) * k;
    camera.setViewOffset(W(), H(), 0, H() * 0.26 * sheet, W(), H());

    for (const b of garland.children) if (b.userData.phase != null) b.material.emissiveIntensity = 0.8 + Math.sin((P ? (t * TAU * 3) / P : t * 2.2) + b.userData.phase * 1.7) * 0.6;
    const p = snowGeo.attributes.position.array;
    for (let i = 0; i < flakes; i++) {
      p[i * 3 + 1] -= dt * (P ? 12 / P : 0.3 + (i % 5) * 0.06);
      if (!P) p[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.06;
      if (p[i * 3 + 1] < -3) p[i * 3 + 1] = 9;
    }
    snowGeo.attributes.position.needsUpdate = true;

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
        o.position.y = 0.12 + j * 0.5;
        o.scale.set(1 + squash, 1 - squash + j * 0.06, 1 + squash);
      }
      if (sp.hop && now - sp.hop > 1400) sp.hop = 0;
    }
    if (!unwrapAt) {
      const k = spots.ideas.hop ? (now - spots.ideas.hop) / 1000 : 1;
      hero.userData.lid.position.y = hero.userData.h * 0.9 + Math.sin(Math.min(1, Math.max(0, k - 0.2) / 0.6) * Math.PI) * 0.55;
      hero.userData.lid.rotation.z = Math.sin(Math.min(1, Math.max(0, k - 0.2) / 0.6) * Math.PI) * 0.25;
    }

    renderer.render(scene, camera);

    // Таблички следуют за предметами; на дальней стороне острова и вне общего плана гаснут
    const home = shotName === 'home';
    layer.classList.toggle('on', home);
    for (const sp of Object.values(spots)) {
      if (!sp.el) continue;
      sp.obj.getWorldPosition(v3);
      if (sp.mid) v3.lerp(sp.mid.getWorldPosition(v3b), 0.5);
      v3.y += sp.y;
      const depth = v3.z;
      v3.project(camera);
      const vis = home ? Math.max(0, Math.min(1, (depth + 1.4) / 1.6)) : 0;
      // Табличка не выходит за край экрана: держим её центр в 72 px от краёв
      const lx = Math.max(72, Math.min(innerWidth - 72, ((v3.x + 1) / 2) * innerWidth));
      sp.el.style.transform = `translate(${lx}px, ${((1 - v3.y) / 2) * innerHeight}px)`;
      sp.el.style.opacity = vis;
      sp.el.style.zIndex = Math.round(depth * 10 + 100);
      sp.el.style.pointerEvents = vis > 0.5 ? 'auto' : 'none';
    }
  }

  // Первый кадр — облёт: камера заходит издалека и сверху
  aim();
  if (opts.manual) {
    cam.pos.copy(goal.pos);
    cam.look.copy(goal.look);
  } else loop();

  return {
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
