// Лоу-поли строители для острова. Общие правила стиля:
// - плоское затенение граней (flatShading) и немного неровная геометрия: вершины чуть сдвинуты, грани ловят свет по-разному;
// - случайность с фиксированным сидом, поэтому остров одинаковый при каждом открытии;
// - палитра мягкая: снег с голубым отливом, хвоя в трёх оттенках, пряничный низ, карамель как акцент.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const C = {
  sky: '#e8f0fa', snow: '#f5f8fc', snowShade: '#e3ebf6', biscuit: '#d79a5e', biscuitDark: '#a8703f', rock: '#9b8a92',
  red: '#e5484d', cream: '#fff4e6', mint: '#8fd8c1', butter: '#ffd27a', blue: '#7fb0e6', blueDeep: '#5f93d1', lilac: '#c9b8ff',
  pine: ['#2f7a68', '#3a917a', '#4fa98c'], bark: '#7d5238', metal: '#3d3644', glass: '#ffe0a0',
};
const TAU = Math.PI * 2;

// Повторяемый генератор случайных чисел
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra });
export const gloss = (extra) => new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15, flatShading: true, ...extra });
export const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

// Сдвигает вершины на случайную величину; совпадающие вершины двигаются вместе, поэтому швов не появляется
export function jitter(geo, amount, rand, { keepBottom = false } = {}) {
  const pos = geo.attributes.position, seen = new Map();
  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) minY = Math.min(minY, pos.getY(i));
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, [rand() - 0.5, rand() - 0.5, rand() - 0.5]);
    const [dx, dy, dz] = seen.get(key);
    if (keepBottom && Math.abs(pos.getY(i) - minY) < 1e-4) continue;
    pos.setXYZ(i, pos.getX(i) + dx * amount, pos.getY(i) + dy * amount, pos.getZ(i) + dz * amount);
  }
  geo.computeVertexNormals();
  return geo;
}

// Круг из треугольников со сдвинутыми через одно кольцами — характерная лоу-поли сетка; высота задаётся функцией
export function polarDisc(R, rings, segs, height, rand) {
  const pts = [[0, 0]];
  const ringStart = [0];
  for (let i = 1; i <= rings; i++) {
    ringStart.push(pts.length);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * TAU + (i % 2) * (Math.PI / segs);
      const r = (R * i) / rings + (i < rings ? (rand() - 0.5) * (R / rings) * 0.5 : 0);
      pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  const pos = new Float32Array(pts.length * 3);
  pts.forEach(([x, z], i) => pos.set([x, height(x, z), z], i * 3));
  const idx = [];
  const tri = (a, b, c) => {
    // Каждая грань смотрит вверх
    const ax = pts[a][0], az = pts[a][1], bx = pts[b][0], bz = pts[b][1], cx = pts[c][0], cz = pts[c][1];
    const ny = (cx - ax) * (bz - az) - (cz - az) * (bx - ax);
    ny > 0 ? idx.push(a, b, c) : idx.push(a, c, b);
  };
  for (let j = 0; j < segs; j++) tri(0, ringStart[1] + j, ringStart[1] + ((j + 1) % segs));
  for (let i = 2; i <= rings; i++) {
    const inner = ringStart[i - 1], outer = ringStart[i];
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % segs;
      if (i % 2) {
        tri(inner + j, outer + j, outer + j1);
        tri(inner + j, outer + j1, inner + j1);
      } else {
        tri(inner + j, outer + j, inner + j1);
        tri(inner + j1, outer + j, outer + j1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Остров: снежная шапка с сугробами, пряничный срез и скалистый пряничный низ с сосульками
export function island(heightAt, rand) {
  const g = new THREE.Group();
  const R = 4.05;
  const top = new THREE.Mesh(polarDisc(R, 14, 44, heightAt, rand), mat(C.snow, { roughness: 0.75 }));
  g.add(top);
  // Снежный край свисает волнами
  const skirt = new THREE.CylinderGeometry(R, R * 0.99, 0.34, 44, 1, true);
  const sp = skirt.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), z = sp.getZ(i), y = sp.getY(i), a = Math.atan2(z, x);
    if (y > 0) sp.setY(i, heightAt(x, z) - 0.02);
    else sp.setY(i, -0.12 - Math.max(0, Math.sin(a * 7) * 0.18 + Math.sin(a * 17 + 1) * 0.08));
  }
  skirt.computeVertexNormals();
  g.add(new THREE.Mesh(skirt, mat(C.snowShade, { side: THREE.DoubleSide })));
  // Пряничный слой
  const cake = new THREE.Mesh(jitter(new THREE.CylinderGeometry(R * 0.985, R * 0.93, 0.75, 22, 2), 0.12, rand), mat(C.biscuit));
  cake.position.y = -0.45;
  g.add(cake);
  // Скалистый низ: перевёрнутый неровный конус
  const rock = new THREE.Mesh(jitter(new THREE.ConeGeometry(R * 0.93, 2.6, 12, 4), 0.45, rand), mat(C.biscuitDark));
  rock.rotation.x = Math.PI;
  rock.position.y = -0.82 - 1.3;
  g.add(rock);
  // Сосульки и сахарные кристаллы по краю
  const ice = mat('#dfeefc', { roughness: 0.35, metalness: 0.05 });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + rand() * 0.1;
    const len = 0.15 + rand() * 0.35;
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.05 + rand() * 0.04, len, 5), ice);
    icicle.rotation.x = Math.PI;
    icicle.position.set(Math.cos(a) * R * 0.985, -0.14 - len / 2, Math.sin(a) * R * 0.985);
    g.add(icicle);
  }
  const beads = [C.red, C.mint, C.butter, C.blue];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU;
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), gloss({ color: beads[i % 4] }));
    b.position.set(Math.cos(a) * 3.88, heightAt(Math.cos(a) * 3.88, Math.sin(a) * 3.88) + 0.04, Math.sin(a) * 3.88);
    b.rotation.set(rand(), rand(), rand());
    g.add(b);
  }
  return shadowy(g);
}

// Ель: ярусы-конусы, у каждого края пальцами свисают лапы, сверху ярусов лежит снег
export function pine(h, rand, { star = false, tiers = 4, width = 1 } = {}) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.06 * h, 0.1 * h, 0.4 * h, 6), 0.015, rand), mat(C.bark));
  trunk.position.y = 0.2 * h;
  g.add(trunk);
  const snowMat = mat(C.snow, { roughness: 0.7 }), info = [];
  let top = 0;
  const step = 1.2 / tiers;
  for (let t = 0; t < tiers; t++) {
    const r = (0.62 - t * 0.48 / tiers) * h * width, th = (0.62 - t * 0.24 / tiers) * h, y = 0.32 * h + t * step * h + th / 2;
    const segs = 9 - (t > tiers / 2 ? 2 : 0);
    info.push({ y, th, r, segs });
    const make = (radius, height, droop) => {
      const geo = new THREE.ConeGeometry(radius, height, segs, 2);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getY(i) + height / 2) > 1e-4) continue;
        const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x);
        const k = Math.round((a / TAU) * segs * 2) % 2 === 0 ? 1.14 : 0.86;
        p.setXYZ(i, x * k, p.getY(i) - (k > 1 ? droop : 0), z * k);
      }
      return jitter(geo, 0.03 * h, rand);
    };
    const cone = new THREE.Mesh(make(r, th, 0.09 * h), mat(C.pine[Math.min(2, Math.max(0, Math.round((t / tiers) * 3) - 1 + (rand() > 0.5 ? 1 : 0)))]));
    cone.position.y = y;
    cone.rotation.y = rand() * TAU;
    g.add(cone);
    // Снег — та же форма, только меньше и выше, поэтому лежит на верхней части яруса
    const cap = new THREE.Mesh(make(r * 0.72, th * 0.42, 0.05 * h), snowMat);
    cap.position.y = y + th * 0.26;
    cap.rotation.y = cone.rotation.y + 0.2;
    g.add(cap);
    top = y + th / 2;
  }
  if (star) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.09 * h), gloss({ color: C.butter, emissive: C.butter, emissiveIntensity: 0.5, metalness: 0.4 }));
    s.position.y = top + 0.06 * h;
    s.scale.y = 1.3;
    g.add(s);
  }
  g.rotation.z = (rand() - 0.5) * 0.06;
  g.userData.tiers = info;
  g.userData.top = top;
  return shadowy(g);
}

function stripeTexture(a, b, repeat) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const x = c.getContext('2d');
  x.fillStyle = b; x.fillRect(0, 0, 256, 32);
  x.fillStyle = a;
  for (let i = -32; i < 288; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 14, 0); x.lineTo(i + 46, 32); x.lineTo(i + 32, 32); x.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, 1);
  return t;
}

export function cane(height) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3(0, (i / 6) * height, 0));
  for (let i = 1; i <= 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    pts.push(new THREE.Vector3(0.28 + Math.cos(a) * 0.28, height + Math.sin(a) * 0.28, 0));
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.085, 7), gloss({ map: stripeTexture(C.red, C.cream, 5 * height) })));
  return shadowy(g);
}

export function lollipop(height, a, b) {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, height, 6), mat(C.cream));
  stick.position.y = height / 2;
  g.add(stick);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.translate(64, 64);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = i % 2 ? a : b;
    x.beginPath(); x.moveTo(0, 0);
    for (let r = 0; r <= 64; r += 4) { const an = (i / 8) * TAU + r * 0.05; x.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    for (let r = 64; r >= 0; r -= 4) { const an = ((i + 1) / 8) * TAU + r * 0.05; x.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const face = gloss({ map: t });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 12), [gloss({ color: a }), face, face]);
  disc.rotation.x = Math.PI / 2;
  disc.position.y = height + 0.3;
  g.add(disc);
  return shadowy(g);
}

export function giftBox(size, paper, ribbon, h = size) {
  const g = new THREE.Group();
  const paperMat = mat(paper, { roughness: 0.6 }), rib = mat(ribbon, { roughness: 0.5 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(size, h * 0.82, size, 1, size * 0.05), paperMat);
  body.position.y = h * 0.41;
  g.add(body);
  const lid = new THREE.Group();
  lid.add(new THREE.Mesh(new RoundedBoxGeometry(size * 1.06, h * 0.2, size * 1.06, 1, size * 0.04), paperMat));
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(size * 1.08, h * 0.205, size * 0.16), rib));
  lid.add(new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, h * 0.205, size * 1.08), rib));
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(size * 0.17, size * 0.06, 5, 10), rib);
    loop.position.set(s * size * 0.15, h * 0.17, 0);
    loop.rotation.set(0, 0, s * 0.6);
    loop.scale.set(1, 0.75, 0.6);
    lid.add(loop);
  }
  const knot = new THREE.Mesh(new THREE.IcosahedronGeometry(size * 0.075, 0), rib);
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

function heartShape(k) {
  const h = new THREE.Shape();
  h.moveTo(0, -0.9 * k);
  h.bezierCurveTo(-0.15 * k, -0.6 * k, -1 * k, -0.2 * k, -1 * k, 0.25 * k);
  h.bezierCurveTo(-1 * k, 0.75 * k, -0.35 * k, 0.95 * k, 0, 0.5 * k);
  h.bezierCurveTo(0.35 * k, 0.95 * k, 1 * k, 0.75 * k, 1 * k, 0.25 * k);
  h.bezierCurveTo(1 * k, -0.2 * k, 0.15 * k, -0.6 * k, 0, -0.9 * k);
  return h;
}

// Почтовый ящик: округлый, почтово-голубой, дверца приоткрыта, из неё торчит письмо с сердечком
export function mailbox() {
  const g = new THREE.Group();
  const W = 0.56, S = 0.26, D = 0.92;
  const arch = (w, s) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, s);
    sh.absarc(0, s, w / 2, 0, Math.PI, false);
    sh.lineTo(-w / 2, 0);
    return sh;
  };
  const soft = (shape, depth, bevel = 0.03) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 9 });
    geo.translate(0, 0, -depth / 2);
    return geo;
  };
  const body = mat(C.blue, { roughness: 0.55 }), deep = mat(C.blueDeep, { roughness: 0.55 }), wood = mat(C.bark), white = mat(C.snow, { roughness: 0.7 });
  const mound = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.34, 1), 0.06, seeded(3)), white);
  mound.scale.set(1, 0.32, 1);
  g.add(mound);
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.86, 0.12), wood);
  post.position.y = 0.43;
  g.add(post);
  const brace = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.52), wood);
  brace.position.y = 0.84;
  g.add(brace);
  const box = new THREE.Group();
  box.position.y = 0.9;
  g.add(box);
  box.add(new THREE.Mesh(soft(arch(W, S), D), body));
  const back = new THREE.Mesh(soft(arch(W * 0.98, S), 0.02, 0.02), deep);
  back.position.z = -D / 2 - 0.03;
  box.add(back);
  const door = new THREE.Group();
  door.position.set(0, 0, D / 2 + 0.04);
  door.rotation.x = 0.55;
  box.add(door);
  const plate = new THREE.Mesh(soft(arch(W * 1.04, S), 0.03, 0.02), deep);
  plate.position.z = 0.015;
  door.add(plate);
  const knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045, 0), gloss({ color: C.butter, metalness: 0.6 }));
  knob.position.set(0, S + 0.14, 0.07);
  door.add(knob);
  const env = new THREE.Group();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.018), mat(C.cream)));
  const seal = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.035), { depth: 0.01, bevelEnabled: false, curveSegments: 4 }), gloss({ color: C.red }));
  seal.position.z = 0.012;
  env.add(seal);
  env.position.set(0.03, S + 0.16, D / 2 + 0.13);
  env.rotation.set(-0.35, 0.08, -0.14);
  box.add(env);
  const capShape = new THREE.Shape();
  capShape.absarc(0, 0, W / 2 + 0.03, 0.3, Math.PI - 0.3, false);
  capShape.absarc(0, 0, W / 2 + 0.005, Math.PI - 0.3, 0.3, true);
  const cap = new THREE.Mesh(soft(capShape, D * 0.9, 0.03), white);
  cap.position.y = S;
  box.add(cap);
  const side = new THREE.Mesh(new THREE.ExtrudeGeometry(heartShape(0.07), { depth: 0.012, bevelEnabled: false, curveSegments: 5 }), mat(C.cream));
  side.rotation.y = -Math.PI / 2;
  side.position.set(-W / 2 - 0.04, S * 0.75, 0.05);
  box.add(side);
  const flag = new THREE.Group();
  flag.position.set(W / 2 + 0.05, S * 0.6, -0.12);
  box.add(flag);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.04), mat(C.butter));
  pole.position.set(0.02, 0.19, 0);
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.13, 0.17), mat(C.red));
  cloth.position.set(0.02, 0.34, 0.075);
  flag.add(pole, cloth);
  flag.rotation.x = -Math.PI / 2;
  g.userData.flag = flag;
  return shadowy(g);
}

// Снеговик из гранёных шаров: шляпа, шарф, морковка и руки-веточки
export function snowman(rand) {
  const g = new THREE.Group();
  const white = mat(C.snow, { roughness: 0.7 }), coal = mat('#2b2430', { roughness: 0.6 }), stick = mat(C.bark);
  [[0.44, 0.38], [0.32, 0.98], [0.23, 1.42]].forEach(([r, y]) => {
    const s = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(r, 1), r * 0.08, rand), white);
    s.position.y = y;
    g.add(s);
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 5), mat('#f08a3c'));
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.42, 0.32);
  g.add(nose);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), coal);
    eye.position.set(s * 0.085, 1.5, 0.2);
    g.add(eye);
    // Рука-веточка с развилкой
    const arm = new THREE.Group();
    const main = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.55, 4), stick);
    main.position.y = 0.27;
    const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.18, 4), stick);
    twig.position.set(0.05, 0.42, 0);
    twig.rotation.z = -0.7;
    arm.add(main, twig);
    arm.position.set(s * 0.28, 1.02, 0);
    arm.rotation.z = -s * 1.05;
    g.add(arm);
  }
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), coal);
    b.position.set(0, 1.12 - i * 0.14, 0.3 - i * 0.012);
    g.add(b);
  }
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.075, 5, 12), mat(C.red));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.22;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.05), mat(C.red));
  tail.position.set(0.16, 1.08, 0.2);
  tail.rotation.z = 0.25;
  g.add(scarf, tail);
  const hatMat = mat('#3d3644', { roughness: 0.6 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.035, 10), hatMat);
  brim.position.y = 1.6;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.28, 10), hatMat);
  crown.position.y = 1.76;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.183, 0.183, 0.05, 10), mat(C.red));
  band.position.y = 1.66;
  const hat = new THREE.Group();
  hat.add(brim, crown, band);
  g.add(hat);
  return shadowy(g);
}

// Кованый фонарь: столб с кольцами, шестигранный плафон с тёплым стеклом, крыша со снегом, мягкий ореол
let haloTexture;
export function lantern() {
  const g = new THREE.Group();
  const iron = mat(C.metal, { roughness: 0.45, metalness: 0.3 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.1, 6), iron);
  base.position.y = 0.05;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.05, 6), iron);
  post.position.y = 0.6;
  g.add(base, post);
  for (const y of [0.35, 0.95]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 6), iron);
    ring.position.y = y;
    g.add(ring);
  }
  const lamp = new THREE.Group();
  lamp.position.y = 1.25;
  g.add(lamp);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.27, 6), new THREE.MeshStandardMaterial({ color: C.glass, emissive: '#ffb347', emissiveIntensity: 1.8, flatShading: true, roughness: 0.3 }));
  lamp.add(glass);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.3, 0.022), iron);
    bar.position.set(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12);
    bar.rotation.y = -a;
    bar.rotation.z = Math.cos(a) * 0.06;
    lamp.add(bar);
  }
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.07, 0.06, 6), iron);
  bottom.position.y = -0.165;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.15, 0.03, 6), iron);
  rim.position.y = 0.15;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 6), iron);
  roof.position.y = 0.245;
  const snow = new THREE.Mesh(jitter(new THREE.ConeGeometry(0.16, 0.08, 6), 0.012, seeded(9)), mat(C.snow, { roughness: 0.7 }));
  snow.position.y = 0.3;
  const finial = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), gloss({ color: C.butter, metalness: 0.6 }));
  finial.position.y = 0.36;
  lamp.add(bottom, rim, roof, snow, finial);
  shadowy(g);
  glass.castShadow = false;
  // Ореол — спрайт с мягким градиентом, светится поверх тумана и не даёт тени
  if (!haloTexture) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const grad = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,214,140,0.9)');
    grad.addColorStop(0.35, 'rgba(255,190,100,0.35)');
    grad.addColorStop(1, 'rgba(255,190,100,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 128, 128);
    haloTexture = new THREE.CanvasTexture(c);
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.setScalar(0.95);
  lamp.add(halo);
  const light = new THREE.PointLight('#ffbe6a', 2.4, 3, 1.6);
  lamp.add(light);
  g.userData = { halo, light, glass };
  return g;
}

export function cookieStone(rand) {
  const c = new THREE.Group();
  const disc = new THREE.Mesh(jitter(new THREE.CylinderGeometry(0.25, 0.27, 0.08, 8), 0.02, rand), mat(C.biscuit));
  const pipe = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 4, 8), mat(C.snow, { roughness: 0.5 }));
  pipe.rotation.x = Math.PI / 2;
  pipe.position.y = 0.045;
  c.add(disc, pipe);
  return shadowy(c);
}

export function rock(size, rand) {
  const m = new THREE.Mesh(jitter(new THREE.DodecahedronGeometry(size, 0), size * 0.35, rand), mat(C.rock, { roughness: 0.9 }));
  m.scale.y = 0.6;
  m.rotation.set(rand() * TAU, rand() * TAU, 0);
  return shadowy(m);
}

// Облако из нескольких гранёных шаров
export function cloud(rand) {
  const g = new THREE.Group();
  const m = mat('#ffffff', { roughness: 0.95, transparent: true, opacity: 0.92 });
  const n = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const r = 0.45 + rand() * 0.45;
    const s = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(r, 1), r * 0.15, rand), m);
    s.position.set((i - n / 2) * 0.55 + rand() * 0.2, (rand() - 0.3) * 0.35, (rand() - 0.5) * 0.4);
    s.scale.y = 0.75;
    g.add(s);
  }
  return g;
}

// Мягкое пятно света для ореолов, искр и звезды
const glowCache = {};
export function glowTexture(color = '255,214,140') {
  if (glowCache[color]) return glowCache[color];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${color},1)`);
  grad.addColorStop(0.25, `rgba(${color},0.45)`);
  grad.addColorStop(1, `rgba(${color},0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, 128, 128);
  return (glowCache[color] = new THREE.CanvasTexture(c));
}
export const glowSprite = (color, size) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
};

// Большая наряженная ёлка в центре острова: шары на кончиках лап, спираль огоньков, звезда с сиянием и искры вокруг
export function bigTree(rand) {
  const H = 3.3;
  const tree = pine(H, rand, { tiers: 6, width: 0.72 });
  const g = new THREE.Group();
  g.add(tree);
  tree.rotation.z = 0;
  const colors = [C.red, C.butter, C.blue, C.lilac, C.mint, '#ffffff'];
  // Шары висят на кончиках нижних лап каждого яруса
  tree.userData.tiers.forEach((t, ti) => {
    for (let k = 0; k < t.segs; k++) {
      if ((k + ti) % 2) continue;
      const a = (k / t.segs) * Math.PI * 2 + ti * 0.4;
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + (5 - ti) * 0.008, 1), gloss({ color: colors[(k + ti) % colors.length], metalness: 0.35, roughness: 0.2 }));
      ball.position.set(Math.cos(a) * t.r * 0.98, t.y - t.th / 2 - 0.02, Math.sin(a) * t.r * 0.98);
      ball.castShadow = true;
      g.add(ball);
    }
  });
  // Огоньки по спирали: от низа к макушке, радиус сужается вместе с ёлкой
  const lights = [];
  const bulbGeo = new THREE.IcosahedronGeometry(0.042, 1);
  const warm = ['#fff1c4', '#ffc24a', '#ff6f7a', '#8fd0ff', '#ffe38a'];
  const n = 70, base = tree.userData.tiers[0], topY = tree.userData.top;
  for (let i = 0; i < n; i++) {
    const u = i / n, y = base.y - base.th * 0.3 + u * (topY - base.y);
    const r = (1 - u) * base.r * 0.92 + 0.06;
    const a = u * Math.PI * 2 * 5.5;
    const col = new THREE.Color(warm[i % warm.length]);
    const bulb = new THREE.Mesh(bulbGeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.4, flatShading: true }));
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const halo = glowSprite(['255,226,150', '255,190,90', '255,120,130', '150,210,255', '255,230,140'][i % 5], 0.42);
    halo.position.copy(bulb.position);
    g.add(bulb, halo);
    lights.push({ bulb, halo, phase: rand() * 10 });
  }
  // Звезда: объёмная пятиконечная, золотая, с медленно дышащим сиянием
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.11 : 0.27, a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 1 });
  starGeo.center();
  const star = new THREE.Mesh(starGeo, gloss({ color: '#ffcf5a', emissive: '#ffb627', emissiveIntensity: 0.9, metalness: 0.5, roughness: 0.25 }));
  star.position.y = topY + 0.22;
  const starGlow = glowSprite('255,205,110', 1.3);
  starGlow.position.copy(star.position);
  g.add(star, starGlow);
  // Искры: мелкие вспышки вокруг ёлки, загораются и гаснут по очереди
  const sparkles = [];
  for (let i = 0; i < 36; i++) {
    const sp = glowSprite('255,245,220', 0.12);
    const u = rand(), a = rand() * Math.PI * 2, r = (1 - u) * base.r * 1.25 + 0.25;
    sp.position.set(Math.cos(a) * r, 0.3 + u * (topY + 0.3), Math.sin(a) * r);
    sparkles.push({ sp, phase: rand() * 10, speed: 1.5 + rand() * 2 });
    g.add(sp);
  }
  g.userData = { lights, star, starGlow, sparkles, top: topY };
  return g;
}

// Ледяная табличка над предметом острова: гранёная пластина со снежной шапкой и сосульками,
// надпись вырезана в лёд — тёмная тень сверху и светлый блик снизу дают углубление.
// Возвращает группу; ширина зависит от текста. badge — число в красном кружке на краю
export function icePlaque(text, badge, rand = seeded(7)) {
  const H = 0.42, S = 512 / 0.95; // высота пластины и плотность текстуры (пикселей на единицу)
  const font = '800 64px Nunito, system-ui, sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font;
  const textW = probe.measureText(text).width / S;
  const W = textW + 0.36 + (badge ? 0.3 : 0);
  const g = new THREE.Group();

  // Пластина: скруглённый брусок с фасками, чуть неровный — как отколотый лёд
  const ice = new THREE.MeshPhysicalMaterial({
    color: '#b9dcff', emissive: '#5d9be0', emissiveIntensity: 0.32, roughness: 0.12, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true,
  });
  const slab = new THREE.Mesh(jitter(new RoundedBoxGeometry(W, H, 0.12, 1, 0.07), 0.012, rand), ice);
  g.add(slab);
  // Снежная шапка по верху
  const cap = new THREE.Mesh(jitter(new RoundedBoxGeometry(W * 0.94, 0.07, 0.15, 1, 0.03), 0.02, rand), mat(C.snow, { roughness: 0.6 }));
  cap.position.y = H / 2 + 0.01;
  g.add(cap);
  for (let i = 0; i < 4; i++) {
    const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045 + rand() * 0.03, 0), cap.material);
    lump.position.set((rand() - 0.5) * W * 0.85, H / 2 + 0.035, (rand() - 0.5) * 0.06);
    lump.scale.y = 0.6;
    g.add(lump);
  }
  // Сосульки снизу
  for (let i = 0; i < 3; i++) {
    const len = 0.08 + rand() * 0.1;
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.025, len, 5), ice);
    icicle.rotation.x = Math.PI;
    icicle.position.set((rand() - 0.5) * W * 0.7, -H / 2 - len / 2 + 0.01, 0.01);
    g.add(icicle);
  }

  // Надпись, вырезанная в лёд
  const cw = Math.ceil(W * S), ch = Math.ceil(H * S);
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const x = c.getContext('2d');
  x.font = font;
  x.textBaseline = 'middle';
  const tx = 0.18 * S, ty = ch / 2 + 4;
  // Светлый блик по нижнему краю выреза, тёмная тень по верхнему, внутри — глубокий синий лёд
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.fillText(text, tx + 2.5, ty + 3.5);
  x.fillStyle = 'rgba(8,30,70,0.8)';
  x.fillText(text, tx - 2, ty - 2.5);
  x.fillStyle = '#1f5596';
  x.fillText(text, tx, ty);
  if (badge) {
    const bx = cw - 0.2 * S, r = 0.12 * S;
    x.fillStyle = '#e5484d';
    x.beginPath(); x.arc(bx, ch / 2, r, 0, 7); x.fill();
    x.fillStyle = '#fff';
    x.font = '900 52px Nunito, system-ui, sans-serif';
    x.textAlign = 'center';
    x.fillText(String(badge), bx, ch / 2 + 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  face.position.z = 0.078; // с запасом: грани пластины чуть неровные и могут выступать вперёд
  g.add(face);
  // Табличка рисуется отдельным слоем поверх сцены (см. scene.js). Порядок внутри: лёд, снег и сосульки, надпись
  slab.userData.layer = 0;
  face.userData.layer = 2;
  g.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = false;
    if (m.userData.layer == null) m.userData.layer = 1;
  });
  g.userData.width = W;
  return g;
}

// Пряничный домик адвент-календаря: печенье, сахарная глазурь по кромке, крыша под снегом,
// тёплые окошки (по одному на каждую неделю декабря) и венок на двери
export function adventHouse() {
  const g = new THREE.Group();
  const W = 0.66, H = 0.46, D = 0.56, PEAK = 0.32;
  const cookie = mat(C.biscuit, { roughness: 0.8 }), dark = mat(C.biscuitDark, { roughness: 0.8 });
  const icing = mat(C.cream, { roughness: 0.5 }), white = mat(C.snow, { roughness: 0.7 });
  const mound = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.5, 1), 0.07, seeded(41)), white);
  mound.scale.set(1, 0.22, 0.9);
  g.add(mound);
  // Стены одним профилем: прямоугольник с фронтоном
  const prof = new THREE.Shape();
  prof.moveTo(-W / 2, 0); prof.lineTo(W / 2, 0); prof.lineTo(W / 2, H); prof.lineTo(0, H + PEAK); prof.lineTo(-W / 2, H); prof.lineTo(-W / 2, 0);
  const walls = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: D, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 }), cookie);
  walls.position.set(0, 0.04, -D / 2);
  g.add(walls);
  // Крыша — два пряничных ската, на них толстый снег; по кромке — волна глазури
  const slope = Math.atan2(PEAK, W / 2), len = Math.hypot(W / 2, PEAK) + 0.1;
  for (const s of [-1, 1]) {
    const side = new THREE.Group();
    side.position.set((s * W) / 4, 0.04 + H + PEAK / 2 + 0.03, 0);
    side.rotation.z = -s * slope;
    g.add(side);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, D + 0.16), dark);
    side.add(plate);
    const snow = new THREE.Mesh(jitter(new RoundedBoxGeometry(len - 0.02, 0.07, D + 0.12, 1, 0.03), 0.012, seeded(43 + s)), white);
    snow.position.y = 0.055;
    side.add(snow);
    for (let i = 0; i < 6; i++) {
      const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), icing);
      drop.position.set(s * (len / 2 - 0.01), -0.03, -D / 2 - 0.05 + (i + 0.5) * ((D + 0.1) / 6));
      drop.scale.y = 1.4;
      side.add(drop);
    }
  }
  // Глазурь по фронтону
  for (const s of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(W / 2, PEAK) + 0.02, 0.028, 0.03), icing);
    trim.position.set((s * W) / 4, 0.04 + H + PEAK / 2, D / 2 + 0.03);
    trim.rotation.z = -s * slope;
    g.add(trim);
  }
  // Труба со снежной шапкой
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.1), mat(C.red, { roughness: 0.6 }));
  chimney.position.set(0.17, 0.04 + H + PEAK * 0.62, -0.1);
  const chimCap = new THREE.Mesh(jitter(new THREE.IcosahedronGeometry(0.075, 0), 0.01, seeded(47)), white);
  chimCap.scale.y = 0.5;
  chimCap.position.set(0.17, chimney.position.y + 0.11, -0.1);
  g.add(chimney, chimCap);
  // Окошки светятся тёплым: два по бокам двери и круглое на фронтоне
  const glow = new THREE.MeshStandardMaterial({ color: C.glass, emissive: '#ffb347', emissiveIntensity: 1.5, flatShading: true, roughness: 0.3 });
  const windows = [];
  const win = (x, y, round = false) => {
    const pane = new THREE.Mesh(round ? new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10) : new THREE.BoxGeometry(0.12, 0.13, 0.02), glow);
    if (round) pane.rotation.x = Math.PI / 2;
    pane.position.set(x, y, D / 2 + 0.012);
    const frame = new THREE.Mesh(round ? new THREE.TorusGeometry(0.065, 0.014, 4, 10) : new THREE.BoxGeometry(0.15, 0.16, 0.012), icing);
    frame.position.set(x, y, D / 2 + (round ? 0.022 : 0.006));
    g.add(frame, pane);
    if (!round) {
      for (const [w, h] of [[0.014, 0.13], [0.12, 0.014]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), icing);
        bar.position.set(x, y, D / 2 + 0.024);
        g.add(bar);
      }
    }
    windows.push(pane);
  };
  win(-0.21, 0.32);
  win(0.21, 0.32);
  win(0, 0.04 + H + 0.1, true);
  // Дверь-арка с венком
  const doorShape = new THREE.Shape();
  doorShape.moveTo(-0.075, 0); doorShape.lineTo(0.075, 0); doorShape.lineTo(0.075, 0.17);
  doorShape.absarc(0, 0.17, 0.075, 0, Math.PI, false); doorShape.lineTo(-0.075, 0);
  const door = new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape, { depth: 0.02, bevelEnabled: false, curveSegments: 8 }), mat(C.red, { roughness: 0.55 }));
  door.position.set(0, 0.04, D / 2 + 0.005);
  g.add(door);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.017, 5, 10), mat(C.pine[1]));
  wreath.position.set(0, 0.21, D / 2 + 0.04);
  const bow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.018, 0), gloss({ color: C.butter, metalness: 0.5 }));
  bow.position.set(0, 0.17, D / 2 + 0.06);
  g.add(wreath, bow);
  // Леденцы у двери
  for (const s of [-1, 1]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6), mat(C.cream));
    stick.position.set(s * 0.37, 0.2, D / 2 + 0.06);
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.055, 1), gloss({ color: s < 0 ? C.red : C.mint }));
    top.scale.z = 0.5;
    top.position.set(s * 0.37, 0.39, D / 2 + 0.06);
    g.add(stick, top);
  }
  const light = new THREE.PointLight('#ffb35c', 0.4, 0.9, 2);
  light.position.set(0, 0.3, D / 2 + 0.22);
  g.add(light);
  g.userData.windows = windows;
  g.userData.light = light;
  g.scale.setScalar(1.3);
  return shadowy(g);
}
