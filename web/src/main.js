// Мини-апп «Санта от души»: экраны, навигация и связь с ботом. Без фреймворка: каждый экран рисует HTML и вешает обработчики.
import './style.css';
import { createScene } from './scene.js';
import { STR } from './i18n.js';
import { FORMATS, FORMAT_IDS, icon } from './formats.js';

const tg = window.Telegram?.WebApp;
const params = new URLSearchParams(location.search);
const devId = params.get('dev');
const inTelegram = !!tg?.initData;
const lang = (tg?.initDataUnsafe?.user?.language_code || params.get('lang') || navigator.language || 'ru').startsWith('ru') ? 'ru' : 'en';
const T = STR[lang], F = FORMATS[lang];
const API = import.meta.env.VITE_API || '';
document.documentElement.lang = lang;

const app = document.getElementById('app');
const scene = (() => {
  try { return createScene(document.getElementById('scene')); } catch (e) { console.warn(e); return { setScroll() {}, setMode() {}, unwrap: () => Promise.resolve() }; }
})();
window.addEventListener('scroll', () => scene.setScroll(scrollY), { passive: true });

if (tg) {
  tg.ready();
  tg.expand();
  try {
    tg.setHeaderColor('#0c0a12');
    tg.setBackgroundColor('#0c0a12');
    tg.setBottomBarColor?.('#0c0a12');
    tg.disableVerticalSwipes?.();
  } catch {}
}

// ───── Мелочи ─────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const haptic = (kind = 'light') => {
  try { ['success', 'error', 'warning'].includes(kind) ? tg.HapticFeedback.notificationOccurred(kind) : tg.HapticFeedback.impactOccurred(kind); } catch {}
};
const hue = (n) => (n * 47) % 360;
const orb = (n) => `<div class="orb" style="--c:hsl(${hue(n)},85%,60%)"></div>`;
const date = (ms, withTime) => new Date(ms).toLocaleString(T.dateFmt, { day: 'numeric', month: 'long', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) });
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}
const confirmBox = (text) => new Promise((resolve) => (tg?.showConfirm && inTelegram ? tg.showConfirm(text, resolve) : resolve(window.confirm(text))));
const openLink = (url) => (inTelegram && /^https:\/\/t\.me\//.test(url) ? tg.openTelegramLink(url) : inTelegram ? tg.openLink(url) : window.open(url, '_blank'));

async function api(method, path, body) {
  const headers = { 'content-type': 'application/json' };
  if (inTelegram) headers.authorization = `tma ${tg.initData}`;
  else if (devId) headers.authorization = `dev ${devId}`;
  const res = await fetch(`${API}/api/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({ error: 'server' }));
  if (!res.ok) {
    const e = new Error(data.error || 'server');
    e.code = data.error;
    throw e;
  }
  return data;
}
const fail = (e) => {
  haptic('error');
  toast(T.err[e.code] || T.err.server);
};

// Отсчёты на странице обновляются одним таймером
const countdown = (to) => `<div class="count" data-to="${to}"></div>`;
setInterval(tickCounts, 1000);
function tickCounts() {
  for (const el of document.querySelectorAll('[data-to]')) {
    const s = Math.max(0, Math.floor((Number(el.dataset.to) - Date.now()) / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60, sec = s % 60;
    const two = (v) => String(v).padStart(2, '0');
    const u = lang === 'ru' ? ['д', 'ч', 'м', 'с'] : ['d', 'h', 'm', 's'];
    el.innerHTML = d ? `${d}<small>${u[0]}</small>${two(h)}<small>${u[1]}</small>${two(m)}<small>${u[2]}</small>` : `${two(h)}<small>${u[1]}</small>${two(m)}<small>${u[2]}</small>${two(sec)}<small>${u[3]}</small>`;
  }
}

// Гирлянда: провод провисает, на нём лампочка на каждого участника
function garland(faces, max = 28) {
  const list = faces.length ? faces.slice(0, max) : [[0], [120], [200], [300], [40]];
  const w = 100, n = list.length;
  const y = (x) => 8 + 30 * 4 * (x / w) * (1 - x / w);
  let path = 'M0 8';
  for (let x = 2; x <= w; x += 2) path += ` L${x} ${y(x).toFixed(2)}`;
  const bulbs = list.map((f, i) => {
    const x = (w * (i + 0.5)) / n, top = y(x);
    const c = `hsl(${f[0]},95%,62%)`;
    return `<g class="bulb" style="animation-delay:${(i % 7) * -0.4}s,${i * 40}ms"><rect x="${x - 0.7}" y="${top}" width="1.4" height="2" fill="rgba(255,243,228,.4)"/><ellipse cx="${x}" cy="${top + 5.2}" rx="1.6" ry="3" fill="${c}" style="filter:drop-shadow(0 0 2px ${c});animation-delay:${(i % 5) * -0.5}s"/></g>`;
  }).join('');
  return `<div class="garland"><svg viewBox="0 0 100 50" preserveAspectRatio="none"><path class="wire" vector-effect="non-scaling-stroke" d="${path}"/>${bulbs}</svg></div>`;
}

// ───── Навигация ─────
const history = [];
let current = null, me = null, poller = null;
function go(name, arg, opts = {}) {
  if (current && !opts.replace) history.push(current);
  current = { name, arg };
  show();
}
function back() {
  current = history.pop() || { name: 'home' };
  show();
}
if (tg?.BackButton) tg.BackButton.onClick(back);

async function show() {
  clearInterval(poller);
  poller = null;
  if (current.name !== 'pair') scene.setMode('hero');
  if (tg?.BackButton) history.length ? tg.BackButton.show() : tg.BackButton.hide();
  window.scrollTo(0, 0);
  const screen = SCREENS[current.name] || SCREENS.home;
  try {
    await screen(current.arg);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="page skeleton"><div class="center"><p>${esc(T.err[e.code] || T.err.server)}</p><button class="btn ghost small" data-act="home">${T.home}</button></div></div>`;
    app.querySelector('[data-act=home]').onclick = () => { history.length = 0; go('home', null, { replace: true }); };
  }
  tickCounts();
}
const page = (html, cta = '') => {
  app.innerHTML = `<div class="page">${html}</div>${cta ? `<div class="cta"><div>${cta}</div></div>` : ''}`;
  return app;
};
const loading = () => { app.innerHTML = '<div class="skeleton"><div class="spinner"></div></div>'; };
const on = (sel, fn, root = app) => root.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => fn(e, el)));
const backBtn = () => (inTelegram ? '' : `<button class="top-back" data-back><svg class="ic" width="18" height="18" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>${T.back}</button>`);
const bindBack = () => on('[data-back]', back);

// ───── Главная ─────
const SCREENS = {};

SCREENS.home = async () => {
  if (!me) loading();
  me = await api('GET', 'me');
  const w = me.world;
  const phase = w.status === 'open' ? 0 : w.opened >= w.pairs && w.pairs ? 3 : 2;
  const steps = T.steps.map(([b, s], i) => {
    const when = i === 0 ? date(w.draw_at) : i === 1 ? date(w.draw_at) : i === 2 ? date(w.gift_by) : date(w.gift_by);
    const cls = i < (phase === 0 ? 0 : phase) ? 'done' : i === (phase === 0 ? (w.card ? 1 : 0) : phase) ? 'now' : '';
    return `<li class="${cls}"><b>${b}<em>${i === 0 ? '→ ' : ''}${when}</em></b><span>${s}</span></li>`;
  }).join('');

  const pairs = [
    ...me.santa.map((p) => `<div class="card tap hot" data-pair="${p.id}" style="--i:0"><div class="row">${orb(p.code)}<div class="grow"><p class="kicker">${T.youAreSanta}</p><h2>${esc(p.name)}</h2><p class="sub">${esc(p.circle === 'world' ? T.world : p.circle_name)} · ${p.status === 'active' ? T.progress[p.progress] : p.status === 'delivered' ? T.wrapped : T.openedSub}</p></div>${chev}</div></div>`),
    ...me.ward.map((p) => `<div class="card tap ${p.status === 'delivered' ? 'hot' : 'mint'}" data-pair="${p.id}"><div class="row"><div class="grow"><p class="kicker">${T.yourSanta} · ${esc(p.circle === 'world' ? T.world : p.circle_name)}</p>${lights(p)}<h3>${p.status === 'delivered' ? T.tapGift : T.progressWard[scale(p)]}</h3></div>${chev}</div></div>`),
  ].join('');

  const elves = me.orphans ? `<div class="card tap" data-go="elves"><div class="row"><div class="grow"><p class="kicker">${T.elves}</p><h3>${T.elvesSub(me.orphans)}</h3></div>${chev}</div></div>` : '';

  const worldCard = `<div class="card">
    <div class="row between"><p class="kicker">${T.world}</p><p class="kicker">${w.status === 'open' ? T.draw : T.giftBy}</p></div>
    ${countdown(w.status === 'open' ? w.draw_at : w.gift_by)}
    <p class="sub">${w.status === 'open' ? `${T.letters(w.count)} · ${T.worldSub}` : T.under(w.delivered, w.pairs)}</p>
    ${garland(Array.from({ length: Math.min(28, Math.max(5, w.count)) }, (_, i) => [hue(i * 7 + 3)]))}
    <div class="bar"><i style="width:${w.status === 'open' ? Math.min(100, 8 + w.count) : (100 * w.delivered) / Math.max(1, w.pairs)}%"></i></div>
    ${w.status === 'open' ? `<div class="btns"><button class="btn ${w.card ? 'ghost' : 'candy'}" data-letter="world">${w.card ? T.myLetter : T.write}</button></div>` : `<p class="sub" style="margin-top:12px">${w.card ? '' : T.closed}</p>`}
  </div>`;

  const circles = me.circles.map((c) => `<div class="card tap" data-circle="${c.id}"><div class="row"><div class="grow"><h3>${esc(c.name)}</h3><p class="sub">${T.people(c.count)} · ${c.status === 'open' ? `${T.drawAt} ${date(c.draw_at)}` : T.under(c.delivered, c.pairs)}${c.owner ? ` · ${T.owner}` : ''}</p></div>${chev}</div></div>`).join('');

  const ideas = FORMAT_IDS.map((id) => `<div class="idea" data-idea="${id}">${icon(id, 26)}<div><b>${esc(F[id].name)}</b><br><small>${esc(F[id].time)}</small></div></div>`).join('');

  const rules = T.rules.map(([b, s], i) => `<div><i>0${i + 1}</i><p style="margin:0"><b>${b}</b><span>${s}</span></p></div>`).join('');

  const showCta = w.status === 'open' && !w.card;
  page(`
    <h1 class="wordmark"><span>${T.brand1}</span><span class="${lang === 'ru' ? 'candy' : 'hollow'}">${T.brand2}</span></h1>
    <p class="tagline">${T.tagline}</p>
    <p class="lead">${T.lead}</p>
    <div class="stagger">${pairs}${elves}</div>
    <div class="section">${worldCard}</div>
    <div class="section"><p class="kicker">${T.world}</p><ol class="timeline">${steps}</ol></div>
    <div class="section"><h2>${T.circles}</h2><p class="sub" style="margin-bottom:14px">${T.circlesSub}</p>${circles}<button class="btn ghost" data-go="new">${plus} ${T.newCircle}</button></div>
    <div class="section"><h2>${T.ideas}</h2><p class="sub" style="margin-bottom:14px">${T.ideasSub}</p><div class="rail">${ideas}</div></div>
    <div class="section card"><h2 style="margin-bottom:16px">${T.rulesTitle}</h2><div class="rules">${rules}</div></div>
    <div class="divider"></div>
  `, showCta ? `<button class="btn candy" data-letter="world">${T.write}</button>` : '');
  on('[data-pair]', (e, el) => go('pair', Number(el.dataset.pair)));
  on('[data-circle]', (e, el) => go('circle', el.dataset.circle));
  on('[data-letter]', (e, el) => go('letter', el.dataset.letter));
  on('[data-go]', (e, el) => go(el.dataset.go));
  on('[data-idea]', (e, el) => go('idea', el.dataset.idea));
};

const chev = '<svg class="ic chev" width="20" height="20" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
const plus = '<svg class="ic" width="18" height="18" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>';
const scale = (p) => (p.status === 'opened' ? 5 : p.status === 'delivered' ? 4 : p.status === 'orphan' ? 6 : p.progress);
function lights(p) {
  const s = scale(p);
  return `<div class="lights">${[0, 1, 2, 3].map((i) => `<i class="${s >= 4 && i === 3 ? 'gift' : i < s || (s >= 4) ? 'on' : ''}"></i>`).join('')}</div>`;
}

// ───── Письмо Санте ─────
SCREENS.letter = async (circleId) => {
  loading();
  const circle = await api('GET', `circle/${circleId}`);
  me ||= await api('GET', 'me');
  const key = `draft:${circleId}`;
  const card = circle.card || store.get(key) || store.get('draft:last') || { wish: '', likes: '', avoid: '', formats: [], skills: [] };
  let step = 0, dm = !!circle.card;
  const save = () => { store.set(key, card); store.set('draft:last', card); };

  const chips = (field, red) => `<div class="chips">${FORMAT_IDS.map((id, i) => `<button class="chip ${card[field].includes(id) ? 'on' : ''} ${red ? 'red' : ''}" data-f="${id}" style="animation-delay:${i * 25}ms">${icon(id)}<span><b>${esc(F[id].name)}</b><small>${esc(F[id].short)}</small></span></button>`).join('')}</div>`;

  const render = () => {
    const bars = [0, 1, 2, 3].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('');
    const title = circle.world ? T.world : circle.name;
    let body = '';
    if (step === 0) body = `<h1 class="step-title">${T.l1}</h1><p class="sub">${T.l1sub}</p>
      <label class="field"><textarea id="wish" maxlength="1200" placeholder="${esc(T.wishPh)}">${esc(card.wish)}</textarea><div class="counter" id="wc">${card.wish.length}/1200</div></label>
      <label class="field"><span>${T.likes}</span><input type="text" id="likes" maxlength="600" placeholder="${esc(T.likesPh)}" value="${esc(card.likes)}"></label>`;
    if (step === 1) body = `<h1 class="step-title">${T.l2}</h1><p class="sub" style="margin-bottom:18px">${T.l2sub}</p>${chips('formats', true)}`;
    if (step === 2) body = `<h1 class="step-title">${T.l3}</h1><p class="sub" style="margin-bottom:18px">${T.l3sub}</p>${chips('skills')}
      <label class="field"><span>${T.avoid}</span><textarea class="short" id="avoid" maxlength="400" placeholder="${esc(T.avoidPh)}">${esc(card.avoid)}</textarea></label>`;
    if (step === 3) {
      const u = me.user.username;
      body = `<h1 class="step-title">${T.l4}</h1><p class="sub">${T.l4sub}</p>
        <div class="card" style="margin-top:20px"><p class="kicker">${T.username}</p>${u ? `<div class="user">@${esc(u)}</div>` : `<p class="warn">${T.noUsername}</p>`}</div>
        <div class="check ${dm ? 'on' : ''}" id="dm"><i></i><div><b>${T.dmOpen}</b><p class="sub">${T.dmHint}</p></div></div>`;
    }
    const can = step === 0 ? card.wish.trim().length >= 20 : step === 1 ? card.formats.length : step === 2 ? card.skills.length : me.user.username && dm;
    page(`${backBtn()}<p class="kicker" style="margin-top:12px">${esc(title)}</p><div class="steps">${bars}</div>${body}`,
      `<div class="btns" style="margin:0">${step ? `<button class="btn ghost" id="prev" style="flex:0 0 56px;padding:0">←</button>` : ''}<button class="btn ${step === 3 ? 'candy' : ''}" id="next" ${can ? '' : 'disabled'}>${step === 3 ? (circle.card ? T.save : T.send) : T.next}</button></div>
       ${circle.card && step === 3 ? `<div class="center"><button class="link" id="leave">${T.leave}</button></div>` : ''}`);
    bindBack();
    const next = app.querySelector('#next');
    const refresh = () => {
      const ok = step === 0 ? card.wish.trim().length >= 20 : step === 1 ? card.formats.length : step === 2 ? card.skills.length : me.user.username && dm;
      next.disabled = !ok;
    };
    const wish = app.querySelector('#wish');
    if (wish) {
      wish.oninput = () => { card.wish = wish.value; app.querySelector('#wc').textContent = `${wish.value.length}/1200`; save(); refresh(); };
      if (!card.wish) setTimeout(() => wish.focus(), 400);
    }
    const likes = app.querySelector('#likes');
    if (likes) likes.oninput = () => { card.likes = likes.value; save(); };
    const avoid = app.querySelector('#avoid');
    if (avoid) avoid.oninput = () => { card.avoid = avoid.value; save(); };
    on('[data-f]', (e, el) => {
      const field = step === 1 ? 'formats' : 'skills', id = el.dataset.f;
      card[field] = card[field].includes(id) ? card[field].filter((x) => x !== id) : [...card[field], id];
      el.classList.toggle('on');
      haptic('soft');
      save();
      refresh();
    });
    const dmEl = app.querySelector('#dm');
    if (dmEl) dmEl.onclick = () => { dm = !dm; dmEl.classList.toggle('on'); haptic('soft'); refresh(); };
    const prev = app.querySelector('#prev');
    if (prev) prev.onclick = () => { step--; render(); };
    const leave = app.querySelector('#leave');
    if (leave) leave.onclick = async () => {
      if (!(await confirmBox(T.leaveConfirm))) return;
      await api('POST', `circle/${circleId}/leave`).catch(fail);
      me = null;
      history.length = 0;
      go('home', null, { replace: true });
    };
    next.onclick = async () => {
      haptic('light');
      if (step < 3) { step++; return render(); }
      next.disabled = true;
      try {
        await api('POST', `circle/${circleId}/card`, { card });
        haptic('success');
        go('sent', { circle, edit: !!circle.card }, { replace: true });
      } catch (e) {
        next.disabled = false;
        fail(e);
        const back = { wish_short: 0, no_formats: 1, no_skills: 2 }[e.code];
        if (back != null) { step = back; render(); }
      }
    };
  };
  render();
};

SCREENS.sent = async ({ circle, edit }) => {
  page(`<div class="envelope"><div class="body"></div><div class="paper"></div><div class="flap"></div><div class="seal"><svg class="ic" width="22" height="22" viewBox="0 0 24 24"><path d="M12 21s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 11c0 5.5-7 10-7 10z"/></svg></div></div>
    <div class="center"><h1 class="step-title">${T.sentTitle}</h1><p class="sub">${T.sentSub(date(circle.draw_at, true))}</p></div>`,
    `<button class="btn" id="home">${T.ok}</button>${circle.world ? '' : `<button class="btn ghost" id="inv" style="margin-top:8px">${T.invite}</button>`}`);
  if (!edit) setTimeout(() => haptic('success'), 1300);
  app.querySelector('#home').onclick = () => { me = null; history.length = 0; go(circle.world ? 'home' : 'circle', circle.world ? null : circle.id, { replace: true }); };
  const inv = app.querySelector('#inv');
  if (inv) inv.onclick = () => shareCircle(circle);
};

// ───── Круги ─────
function shareCircle(c) {
  const link = c.link || `https://t.me/${me?.bot}?startapp=c_${c.id}`;
  const text = lang === 'ru' ? `Тайный Санта «${c.name}»: подарки делаем своими руками. Пиши письмо до ${date(c.draw_at)}` : `Secret Santa “${c.name}”: handmade gifts only. Write your letter by ${date(c.draw_at)}`;
  if (inTelegram) tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`);
  else navigator.clipboard?.writeText(link).then(() => toast(T.copied));
}

SCREENS.circle = async (id) => {
  loading();
  me ||= await api('GET', 'me');
  const c = await api('GET', `circle/${id}`);
  const faces = c.faces.map((f) => `<span class="face"><i style="background:hsl(${f[0]},80%,55%)">${esc(f[1] || '')}</i>${esc(f[2] || '')}</span>`).join('');
  const myPair = [...me.santa, ...me.ward].filter((p) => p.circle === c.id);
  page(`${backBtn()}
    <p class="kicker" style="margin-top:12vh">${c.world ? T.worldSub : T.people(c.count)}${c.owner ? ` · ${T.owner}` : ''}</p>
    <h1 class="step-title" style="font-size:40px">${esc(c.world ? T.world : c.name)}</h1>
    <div class="card" style="margin-top:20px">
      <div class="row between"><p class="kicker">${c.status === 'open' ? T.draw : T.giftBy}</p><p class="kicker">${date(c.status === 'open' ? c.draw_at : c.gift_by, true)}</p></div>
      ${countdown(c.status === 'open' ? c.draw_at : c.gift_by)}
      ${garland(c.faces)}
      <p class="sub">${c.status === 'open' ? T.letters(c.count) : T.under(c.delivered, c.pairs)}</p>
      ${c.world ? '' : `<div class="faces">${faces}</div>`}
    </div>
    ${myPair.map((p) => `<div class="card tap ${p.role === 'santa' ? 'hot' : 'mint'}" data-pair="${p.id}"><div class="row"><div class="grow"><p class="kicker">${p.role === 'santa' ? T.youAreSanta : T.yourSanta}</p><h3>${p.role === 'santa' ? esc(p.name) : T.progressWard[scale(p)]}</h3></div>${chev}</div></div>`).join('')}
    ${c.status === 'open' ? `<div class="btns"><button class="btn ghost" id="inv">${T.invite}</button></div>` : ''}
    ${c.owner && c.status === 'open' ? `<div class="btns"><button class="btn ghost" id="draw" ${c.count < 3 ? 'disabled' : ''}>${T.drawNow}</button></div>${c.count < 3 ? `<p class="sub center" style="margin-top:8px">${T.needThree}</p>` : ''}` : ''}
  `, c.status === 'open' ? `<button class="btn ${c.card ? 'ghost' : 'candy'}" id="letter">${c.card ? T.myLetter : T.write}</button>` : '');
  bindBack();
  on('[data-pair]', (e, el) => go('pair', Number(el.dataset.pair)));
  const letter = app.querySelector('#letter');
  if (letter) letter.onclick = () => go('letter', c.id);
  const inv = app.querySelector('#inv');
  if (inv) inv.onclick = () => shareCircle(c);
  const draw = app.querySelector('#draw');
  if (draw) draw.onclick = async () => {
    if (!(await confirmBox(T.drawConfirm))) return;
    try {
      await api('POST', `circle/${c.id}/draw`);
      haptic('success');
      me = await api('GET', 'me');
      show();
    } catch (e) { fail(e); }
  };
};

SCREENS.new = async () => {
  const pad = (n) => String(n).padStart(2, '0');
  const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const draw = new Date(Date.now() + 7 * 86400e3);
  draw.setHours(20, 0, 0, 0);
  let gift = new Date(new Date().getFullYear(), 11, 30, 20, 0);
  if (gift - draw < 3 * 86400e3) gift = new Date(draw.getTime() + 7 * 86400e3);
  page(`${backBtn()}
    <h1 class="step-title" style="margin-top:12vh">${T.newCircle}</h1><p class="sub">${T.circlesSub}</p>
    <label class="field"><span>${T.circleName}</span><input type="text" id="name" maxlength="48" placeholder="${esc(T.circleNamePh)}"></label>
    <label class="field"><span>${T.drawAt}</span><input type="datetime-local" id="draw" value="${local(draw)}"></label>
    <label class="field"><span>${T.giftAt}</span><input type="datetime-local" id="gift" value="${local(gift)}"></label>
  `, `<button class="btn candy" id="create">${T.create}</button>`);
  bindBack();
  app.querySelector('#name').focus();
  app.querySelector('#create').onclick = async (e) => {
    e.target.disabled = true;
    try {
      const { id } = await api('POST', 'circle', {
        name: app.querySelector('#name').value,
        draw_at: new Date(app.querySelector('#draw').value).getTime(),
        gift_by: new Date(app.querySelector('#gift').value).getTime(),
      });
      haptic('success');
      me = null;
      go('letter', id, { replace: true });
    } catch (err) {
      e.target.disabled = false;
      fail(err);
    }
  };
};

// ───── Пара: мастерская Санты и ожидание подопечного ─────
SCREENS.pair = async (id) => {
  loading();
  const p = await api('GET', `pair/${id}`);
  (p.role === 'santa' ? santaView : wardView)(p);
  // Пока экран открыт, подтягиваем новые сообщения
  let seen = p.messages.length, status = p.status;
  poller = setInterval(async () => {
    if (document.hidden || current.name !== 'pair' || current.arg !== id) return;
    const fresh = await api('GET', `pair/${id}`).catch(() => null);
    if (!fresh) return;
    if (fresh.status !== status) { status = fresh.status; return show(); }
    if (fresh.messages.length !== seen) {
      seen = fresh.messages.length;
      haptic('soft');
      const chat = app.querySelector('.chat');
      if (chat) chat.outerHTML = chatHtml(fresh);
    }
  }, 6000);
};

function chatHtml(p) {
  const mine = p.role === 'santa' ? 's' : 'w';
  const rows = p.messages.map((m) => `<div class="msg ${m.role === mine ? 'me' : 'them'}">${esc(m.text)}<small>${m.role === mine ? T.youLabel : m.role === 's' ? T.santaLabel : esc(p.name)} · ${new Date(m.at).toLocaleTimeString(T.dateFmt, { hour: '2-digit', minute: '2-digit' })}</small></div>`).join('');
  return `<div class="chat">${rows || `<p class="sub">${p.role === 'santa' ? T.chatEmptyS : T.chatEmptyW}</p>`}</div>`;
}
function chatBlock(p) {
  if (p.status === 'orphan') return '';
  return `<div class="card"><p class="kicker">${T.chat}</p>${chatHtml(p)}<div class="composer"><textarea id="say" rows="1" maxlength="1500" placeholder="${esc(T.chatPh)}"></textarea><button id="send" aria-label="send"><svg class="ic" width="20" height="20" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button></div></div>`;
}
function bindChat(p) {
  const say = app.querySelector('#say');
  if (!say) return;
  say.oninput = () => { say.style.height = 'auto'; say.style.height = Math.min(140, say.scrollHeight) + 'px'; };
  app.querySelector('#send').onclick = async () => {
    const text = say.value.trim();
    if (!text) return;
    say.value = '';
    try {
      const fresh = await api('POST', `pair/${p.id}/msg`, { text });
      haptic('light');
      app.querySelector('.chat').outerHTML = chatHtml(fresh);
    } catch (e) { say.value = text; fail(e); }
  };
}

const itemIcon = { note: 'letter', link: 'quest', media: 'video' };
const mediaIcon = { video: 'video', video_note: 'video', animation: 'animation', audio: 'song', voice: 'tale', photo: 'art', document: 'zine' };
function itemsHtml(items, removable) {
  return `<div class="items">${items.map((i) => `<div class="item">${icon(i.kind === 'media' ? mediaIcon[i.type] : itemIcon[i.kind])}<div class="grow">${i.title ? `<b>${esc(i.title)}</b>` : ''}${i.kind === 'link' ? `<p><a href="${esc(i.body)}" data-href="${esc(i.body)}">${esc(i.body)}</a></p>` : i.kind === 'media' ? `<p class="sub">${esc(i.body || i.title || i.type)}</p>` : `<p>${esc(i.body)}</p>`}</div>${removable ? `<button class="x" data-del="${i.id}">×</button>` : ''}</div>`).join('')}</div>`;
}
const bindLinks = () => on('[data-href]', (e, el) => { e.preventDefault(); openLink(el.dataset.href); });

function santaView(p) {
  const active = p.status === 'active';
  const L = p.letter || { wish: '', likes: '', avoid: '', formats: [] };
  const wants = L.formats.map((f) => `<span class="tag hit">${icon(f, 14)}${esc(F[f]?.name || f)}</span>`).join('');
  const ideas = L.formats.filter((f) => F[f]).map((f) => `<div class="idea" data-idea="${f}">${icon(f, 26)}<div><b>${esc(F[f].name)}</b><br><small>${esc(F[f].time)}</small></div></div>`).join('');
  const progress = T.progress.map((s, i) => `<button class="${i <= p.progress ? 'on' : ''}" data-p="${i}">${s}</button>`).join('');
  const reveal = p.reveal ? `<div class="card hot reveal">${orb(p.code)}<p class="kicker">${T.revealS}</p><div class="user">${esc(p.reveal.name)}</div>${p.reveal.username ? `<p class="sub">@${esc(p.reveal.username)}</p><div class="btns"><button class="btn" data-dm="${esc(p.reveal.username)}">${T.dm}</button></div>` : ''}${p.thanks ? `<p class="letter" style="margin-top:18px">«${esc(p.thanks)}»</p>` : ''}</div>` : '';

  page(`${backBtn()}
    <div class="persona">${orb(p.code)}<div><p class="kicker" style="margin:0">${T.youAreSanta}</p><h1>${esc(p.name)}</h1><p class="sub">${esc(p.circle.world ? T.world : p.circle.name)} · ${T.giftBy} ${date(p.circle.gift_by)}</p></div></div>
    ${reveal}
    <div class="card"><p class="kicker">${T.letterOf}</p><p class="letter">${esc(L.wish)}</p>
      <div class="meta">${L.likes ? `<div><b>${T.interests}</b>${esc(L.likes)}</div>` : ''}<div><b>${T.wants}</b><div class="tags">${wants}</div></div>${L.avoid ? `<div><b>${T.avoidL}</b>${esc(L.avoid)}</div>` : ''}</div>
    </div>
    ${active ? `<div class="section"><p class="kicker">${T.ideasFor}</p><div class="rail">${ideas}</div></div>` : ''}
    ${active ? `<div class="card"><p class="kicker">${T.status}</p><div class="progress">${progress}</div></div>` : ''}
    <div class="card ${active ? '' : 'mint'}"><p class="kicker">${T.gift}</p>
      ${active ? '' : `<h3>${p.status === 'opened' ? T.openedSub : T.wrapped}</h3>${p.status === 'delivered' ? `<p class="sub">${T.wrappedSub}</p>` : ''}`}
      ${p.items?.length ? itemsHtml(p.items, active) : active ? `<p class="sub">${T.giftEmpty}</p>` : ''}
      ${active ? `<div class="adder"><button data-add="note">${icon('letter')}${T.addNote}</button><button data-add="link">${icon('quest')}${T.addLink}</button><button data-add="file">${icon('video')}${T.addFile}</button></div><div id="sheet"></div>` : ''}
    </div>
    ${chatBlock(p)}
    ${active ? `<div class="center"><button class="link" id="drop">${T.drop}</button></div>` : ''}
  `, active ? `<button class="btn candy" id="wrap" ${p.items?.length ? '' : 'disabled'}>${T.wrap}</button>` : '');
  bindBack();
  bindChat(p);
  bindLinks();
  on('[data-idea]', (e, el) => go('idea', el.dataset.idea));
  on('[data-dm]', (e, el) => openLink(`https://t.me/${el.dataset.dm}`));
  on('[data-p]', async (e, el) => {
    haptic('soft');
    try { santaView(await api('POST', `pair/${p.id}/progress`, { value: Number(el.dataset.p) })); } catch (err) { fail(err); }
  });
  on('[data-del]', async (e, el) => {
    try { santaView(await api('POST', `pair/${p.id}/item/delete`, { id: Number(el.dataset.del) })); } catch (err) { fail(err); }
  });
  on('[data-add]', async (e, el) => {
    haptic('light');
    const kind = el.dataset.add, sheet = app.querySelector('#sheet');
    if (kind === 'file') {
      try {
        const r = await api('POST', `pair/${p.id}/attach`);
        sheet.innerHTML = `<div class="sheet"><p class="sub">${T.fileHint}</p><div class="btns"><button class="btn" id="bot">${T.toBot}</button></div></div>`;
        sheet.querySelector('#bot').onclick = () => openLink(`https://t.me/${r.bot}`);
      } catch (err) { fail(err); }
      return;
    }
    sheet.innerHTML = kind === 'note'
      ? `<div class="sheet"><textarea id="nb" maxlength="4000" placeholder="${esc(T.notePh)}"></textarea><div class="btns"><button class="btn" id="add">${T.save}</button></div></div>`
      : `<div class="sheet"><input type="url" id="nb" placeholder="${T.linkPh}"><label class="field"><input type="text" id="nt" maxlength="80" placeholder="${esc(T.linkTitle)}"></label><div class="btns"><button class="btn" id="add">${T.save}</button></div></div>`;
    sheet.querySelector('#nb').focus();
    sheet.querySelector('#add').onclick = async () => {
      try {
        santaView(await api('POST', `pair/${p.id}/item`, { kind, body: sheet.querySelector('#nb').value, title: sheet.querySelector('#nt')?.value || '' }));
        haptic('success');
      } catch (err) { fail(err); }
    };
  });
  const wrap = app.querySelector('#wrap');
  if (wrap) wrap.onclick = async () => {
    if (!(await confirmBox(T.wrapConfirm))) return;
    try {
      santaView(await api('POST', `pair/${p.id}/deliver`));
      haptic('success');
      celebrate();
    } catch (err) { fail(err); }
  };
  const drop = app.querySelector('#drop');
  if (drop) drop.onclick = async () => {
    if (!(await confirmBox(T.dropConfirm))) return;
    await api('POST', `pair/${p.id}/drop`).catch(fail);
    me = null;
    history.length = 0;
    go('home', null, { replace: true });
  };
}

function wardView(p) {
  const s = scale(p);
  if (p.status === 'delivered') {
    // Подарок ждёт: в центре сцены коробка, касание запускает распаковку
    scene.setMode('gift');
    page(`${backBtn()}<div class="stage" id="stage"><p>${T.tapGift}</p></div>`, `<button class="btn candy" id="unwrap">${T.unwrap}</button>`);
    bindBack();
    let busy = false;
    const open = async () => {
      if (busy) return;
      busy = true;
      haptic('heavy');
      app.querySelector('#stage p').textContent = '';
      app.querySelector('.cta')?.remove();
      const [fresh] = await Promise.all([api('POST', `pair/${p.id}/open`).catch((e) => (fail(e), null)), scene.unwrap()]);
      haptic('success');
      scene.setMode('hero');
      if (fresh) { wardView(fresh); celebrate(); } else show();
    };
    app.querySelector('#stage').onclick = open;
    app.querySelector('#unwrap').onclick = open;
    return;
  }

  const opened = p.status === 'opened';
  const reveal = opened && p.reveal ? `<div class="card hot reveal">${orb(p.code + 5)}<p class="kicker">${T.reveal}</p><div class="user">${esc(p.reveal.name)}</div>${p.reveal.username ? `<p class="sub">@${esc(p.reveal.username)}</p><div class="btns"><button class="btn" data-dm="${esc(p.reveal.username)}">${T.dm}</button></div>` : ''}</div>` : '';
  const thanks = opened ? (p.thanks ? `<div class="card"><p class="kicker">${T.thanksSent}</p><p class="letter">${esc(p.thanks)}</p></div>` : `<div class="card"><p class="kicker">${T.thanks}</p><textarea class="short" id="ty" maxlength="1500" placeholder="${esc(T.thanksPh)}"></textarea><div class="btns"><button class="btn candy" id="tyb">${T.thanks}</button></div></div>`) : '';
  const media = opened && p.items?.some((i) => i.kind === 'media') ? `<p class="sub" style="margin-top:12px">${T.files} · <button class="link" id="resend">${T.resend}</button></p>` : '';

  page(`${backBtn()}
    <div class="persona">${orb(p.code)}<div><p class="kicker" style="margin:0">${T.wardIs}</p><h1>${esc(p.name)}</h1><p class="sub">${esc(p.circle.world ? T.world : p.circle.name)}</p></div></div>
    ${reveal}
    ${opened ? `<div class="card"><p class="kicker">${T.gift}</p>${itemsHtml(p.items || [], false)}${media}</div>` : `<div class="card ${s === 6 ? '' : 'mint'}"><p class="kicker">${T.yourSanta}</p>${lights(p)}<h2>${s === 6 ? T.orphanW : T.progressWard[s]}</h2><p class="sub">${T.giftBy} ${date(p.circle.gift_by)}</p>${countdown(p.circle.gift_by)}</div>`}
    ${thanks}
    ${chatBlock(p)}
    ${opened ? `<div class="center"><button class="link" id="report">${T.report}</button></div>` : ''}
  `);
  bindBack();
  bindChat(p);
  bindLinks();
  on('[data-dm]', (e, el) => openLink(`https://t.me/${el.dataset.dm}`));
  const tyb = app.querySelector('#tyb');
  if (tyb) tyb.onclick = async () => {
    try { wardView(await api('POST', `pair/${p.id}/thanks`, { text: app.querySelector('#ty').value })); haptic('success'); } catch (e) { fail(e); }
  };
  const resend = app.querySelector('#resend');
  if (resend) resend.onclick = () => api('POST', `pair/${p.id}/files`).then(() => toast('✓'), fail);
  const report = app.querySelector('#report');
  if (report) report.onclick = async () => {
    if (!(await confirmBox(T.reportConfirm))) return;
    api('POST', `pair/${p.id}/report`).then(() => toast(T.reported), fail);
  };
}

// Конфетти из карамельных полосок поверх интерфейса
function celebrate() {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.width = innerWidth * 2;
  c.height = innerHeight * 2;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  g.scale(2, 2);
  const colors = ['#ff3d57', '#fff3e4', '#4ff0c0', '#ffd36b', '#b8a4ff'];
  const bits = Array.from({ length: 140 }, (_, i) => ({ x: innerWidth / 2, y: innerHeight * 0.45, vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 16 - 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % 5], w: 4 + Math.random() * 5 }));
  const t0 = performance.now();
  const frame = (t) => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.45;
      b.vx *= 0.99;
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.fillStyle = b.c;
      g.fillRect(-b.w / 2, -2, b.w, 11);
      g.restore();
    }
    if (t - t0 < 3500) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

// ───── Эльфы ─────
SCREENS.elves = async () => {
  loading();
  const list = await api('GET', 'orphans');
  page(`${backBtn()}
    <div class="big-ic">${icon('surprise', 30)}</div>
    <h1 class="step-title">${T.elves}</h1><p class="sub" style="margin-bottom:20px">${T.elvesLead}</p>
    <div class="stagger">${list.map((o, i) => `<div class="card" style="--i:${i}"><div class="row">${orb(o.code)}<div class="grow"><h3>${esc(o.name)}</h3><p class="sub">${esc(o.circle_name === 'world' ? T.world : o.circle_name)}</p></div></div><p class="letter" style="margin-top:12px;font-size:15px">${esc(o.wish)}…</p><div class="tags" style="margin-top:10px">${o.formats.map((f) => `<span class="tag">${icon(f, 14)}${esc(F[f]?.name || f)}</span>`).join('')}</div><div class="btns"><button class="btn" data-adopt="${o.id}">${T.adopt}</button></div></div>`).join('') || `<p class="sub">—</p>`}</div>
  `);
  bindBack();
  on('[data-adopt]', async (e, el) => {
    try {
      const p = await api('POST', `orphan/${el.dataset.adopt}/adopt`);
      haptic('success');
      toast(T.adopted);
      me = null;
      go('pair', p.id, { replace: true });
    } catch (err) { fail(err); }
  });
};

// ───── Идеи ─────
SCREENS.idea = async (id) => {
  const f = F[id] || F.surprise;
  page(`${backBtn()}
    <div class="big-ic">${icon(id, 30)}</div>
    <h1 class="step-title">${esc(f.name)}</h1><p class="sub">${esc(f.short)}</p>
    <div class="card" style="margin-top:20px"><div class="meta" style="margin:0"><div><b>${T.time}</b>${esc(f.time)}</div><div><b>${T.need}</b>${esc(f.need)}</div></div></div>
    <div class="card guide"><p class="kicker">${T.how}</p><ol>${f.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>
  `);
  bindBack();
};

// ───── Старт ─────
// Куда открыть: параметр startapp из ссылки t.me/бот?startapp=… или ?go=… из кнопки бота
const start = tg?.initDataUnsafe?.start_param || params.get('go') || location.hash.slice(1) || 'home';
const m = /^([cp])_(\w+)$/.exec(start);
if (m && m[1] === 'p') { history.push({ name: 'home' }); go('pair', Number(m[2]), { replace: true }); }
else if (m && m[1] === 'c') { history.push({ name: 'home' }); go('circle', m[2], { replace: true }); }
else if (start === 'elves' || start === 'new') { history.push({ name: 'home' }); go(start, null, { replace: true }); }
else go('home');

if (!inTelegram && !devId) {
  // Вне Telegram без dev-режима API не пустит: показываем витрину с подсказкой
  console.info('Открой из Telegram или добавь ?dev=1 для локальной разработки');
}
