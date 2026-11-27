// Отсчёт до Нового года цифрами-карамельками: каждая цифра — одна округлая линия в красно-кремовую полоску,
// как трости на острове, с тенью, бликом и тёплым свечением. При смене старая цифра падает вниз и тает,
// новая прилетает сверху с отскоком, вокруг вспыхивают снежинки.
const D = {
  0: 'M30 8C10 8 8 30 8 45s2 37 22 37 22-22 22-37-2-37-22-37Z',
  1: 'M17 23 34 9v73',
  2: 'M10 26C10 12 20 8 30 8c14 0 21 9 21 20 0 16-21 28-41 54h42',
  3: 'M12 16c6-7 12-8 18-8 12 0 20 7 20 17s-10 18-22 18c14 0 24 8 24 19 0 13-10 20-22 20-8 0-16-3-21-10',
  4: 'M40 82V10L8 60h46',
  5: 'M48 10H16l-3 32c5-4 11-5 17-5 13 0 22 9 22 22s-10 23-23 23c-8 0-15-3-20-9',
  6: 'M46 14c-5-5-10-6-15-6C16 8 9 26 9 48s9 34 22 34 21-10 21-22-9-21-21-21-20 7-22 16',
  7: 'M8 10h44L24 82',
  8: 'M30 43c-12 0-19-7-19-17S19 8 30 8s19 7 19 18-7 17-19 17-21 8-21 19 9 20 21 20 21-8 21-20-8-19-21-19Z',
  9: 'M14 76c5 5 10 6 15 6 15 0 22-18 22-40S42 8 29 8 8 18 8 30s9 21 21 21 20-7 22-16',
};

// Узор-полоска один на документ
function ensureDefs() {
  if (document.getElementById('candy-defs')) return;
  document.body.insertAdjacentHTML('beforeend', `<svg id="candy-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <pattern id="candy-stripe" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)">
      <rect width="14" height="14" fill="#fff4e6"/><rect width="7" height="14" fill="#e5484d"/>
    </pattern></defs></svg>`);
}

const digit = (n) => `<svg class="dg" viewBox="-9 -9 78 108"><path class="sh" d="${D[n]}"/><path class="cn" d="${D[n]}"/><path class="hl" d="${D[n]}"/></svg>`;

// Обновляет часы в элементе: [число, подпись] для каждой группы. Меняются только цифры, которые изменились
export function renderClock(el, groups) {
  ensureDefs();
  const key = groups.map(([v]) => String(v).length).join(',');
  if (el.dataset.shape !== key) {
    el.dataset.shape = key;
    el.innerHTML = groups.map(([v, label]) => `<div class="grp"><div class="digits">${String(v).split('').map((c) => `<span class="slot" data-d="${c}">${digit(c)}</span>`).join('')}</div><small>${label}</small></div>`).join('');
    return;
  }
  const slots = el.querySelectorAll('.slot');
  const chars = groups.map(([v]) => String(v)).join('').split('');
  chars.forEach((c, i) => {
    const slot = slots[i];
    if (!slot || slot.dataset.d === c) return;
    slot.dataset.d = c;
    const old = slot.querySelector('.dg:not(.leave)');
    if (old) {
      old.classList.add('leave');
      setTimeout(() => old.remove(), 500);
    }
    slot.insertAdjacentHTML('beforeend', digit(c));
    slot.lastElementChild.classList.add('enter');
    slot.classList.remove('puff');
    void slot.offsetWidth;
    slot.classList.add('puff');
  });
}
