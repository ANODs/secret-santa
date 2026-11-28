// Снежный покров на верхней кромке панели — одним куском под её точную ширину, без повторяющихся плиток:
// мягкие неровные сугробы сверху, несколько подтёков разной длины по кромке, скруглённые концы и голубая тень.
// Узор зависит от сида, поэтому у каждой панели свой, но при перерисовке не прыгает.

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// Контур: верх — сугробы, низ — кромка (EDGE) с подтёками вниз
function capPath(w, rand, lift = 0) {
  const EDGE = 15 + lift, TOP = 5 + lift;
  // Верхний край: от левого скругления к правому через бугры разной высоты
  let d = `M0 ${EDGE} C0 ${EDGE - 7} 6 ${TOP + 3} 14 ${TOP + 2}`;
  let x = 14;
  while (x < w - 30) {
    const step = 26 + rand() * 30;
    const nx = Math.min(w - 14, x + step);
    const peak = TOP - 1 + rand() * 4;
    d += ` Q${(x + nx) / 2} ${peak - 3} ${nx} ${TOP + 1 + rand() * 2.5}`;
    x = nx;
  }
  d += ` Q${w - 4} ${TOP + 1} ${w} ${EDGE - 5} C${w} ${EDGE - 2} ${w - 2} ${EDGE} ${w - 6} ${EDGE}`;
  // Нижний край справа налево: ровная кромка с подтёками
  x = w - 6;
  while (x > 20) {
    const gap = 30 + rand() * 46;
    const dripX = x - gap;
    if (dripX < 18) break;
    const half = 4 + rand() * 4, len = 4 + rand() * 9;
    d += ` L${dripX + half + 3} ${EDGE}`;
    d += ` C${dripX + half} ${EDGE} ${dripX + half} ${EDGE + len} ${dripX} ${EDGE + len}`;
    d += ` C${dripX - half} ${EDGE + len} ${dripX - half} ${EDGE} ${dripX - half - 3} ${EDGE}`;
    x = dripX - half - 3;
  }
  d += ` L6 ${EDGE} C2 ${EDGE} 0 ${EDGE - 2} 0 ${EDGE}Z`;
  return d;
}

// Кладёт снег на верх элемента. seed — чтобы узор был стабильным
export function frost(el, seed = 1) {
  if (!el) return;
  el.querySelector(':scope > .snowcap')?.remove();
  const w = Math.max(60, el.clientWidth - 24);
  const shade = capPath(w, rng(seed), 1.6), snow = capPath(w, rng(seed));
  el.insertAdjacentHTML('afterbegin', `<svg class="snowcap" width="${w}" height="34" viewBox="0 0 ${w} 34" aria-hidden="true">
    <path d="${shade}" fill="#cfdff1"/><path d="${snow}" fill="#ffffff"/></svg>`);
}
