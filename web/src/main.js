// Мини-апп «Санта от души». Главный экран — 3D-мир на весь экран; остальные экраны — белая панель снизу,
// а камера в это время переезжает к своему предмету на острове: письмо — к почтовому ящику, круг — к гирлянде.
import './style.css';
import { createScene } from './scene.js';
import { STR } from './i18n.js';
import { FORMATS, FORMAT_IDS, GROUPS, icon } from './formats.js';
import { sfx, sound } from './sound.js';
import { renderClock } from './candyclock.js';
import { frost } from './snow.js';
import { ADVENT, DAYS, KINDS, STEPS_LABEL, adventToday, isTask } from './advent.js';

const tg = window.Telegram?.WebApp;
const params = new URLSearchParams(location.search);
const devId = params.get('dev');
const inTelegram = !!tg?.initData;
const lang = (tg?.initDataUnsafe?.user?.language_code || params.get('lang') || navigator.language || 'ru').startsWith('ru') ? 'ru' : 'en';
const T = STR[lang], F = FORMATS[lang];
const API = import.meta.env.VITE_API || '';
document.documentElement.lang = lang;

// Заставка уходит по таймеру в самом начале — даже если ниже что-то сломается, человек не останется на ней
const splash = document.getElementById('splash');
if (splash) {
  if (lang === 'en') splash.innerHTML = `<p>${T.eyebrow}</p><h1>${T.title}</h1><i></i>`;
  setTimeout(() => { splash.classList.add('gone'); setTimeout(() => splash.remove(), 900); }, 1200);
}

const app = document.getElementById('app');

// Каждое касание кнопки, чипа, таблички или карточки звучит нотой шкатулки
addEventListener('click', (e) => {
  if (e.target.closest('button, .chip, .idea, .row, .check') && !e.target.closest('.spot')) sfx('tap');
}, true);

// Кнопка звука в правом верхнем углу — видна на всех экранах, выбор запоминается
const soundBtn = document.createElement('button');
soundBtn.id = 'sound';
soundBtn.setAttribute('aria-label', 'sound');
const soundIcon = () => {
  soundBtn.innerHTML = sound.on
    ? '<svg class="ic" width="20" height="20" viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>'
    : '<svg class="ic" width="20" height="20" viewBox="0 0 24 24"><path d="M9 18V5l11-2v6"/><circle cx="6" cy="18" r="3"/><path d="M15 15l6 6M21 15l-6 6"/></svg>';
  soundBtn.classList.toggle('off', !sound.on);
};
soundBtn.onclick = (e) => { e.stopPropagation(); sound.toggle(); soundIcon(); };
soundIcon();
document.body.appendChild(soundBtn);
const scene = (() => {
  // Если 3D не поднялось (старый телефон, нет WebGL), приложение всё равно работает — просто без острова
  try { return createScene(document.getElementById('scene'), { mood: 'evening' }); } catch (e) { console.warn(e); return { shot() {}, garland() {}, hotspots() {}, onPick() {}, resetGift() {}, unwrap: () => Promise.resolve() }; }
})();

if (tg) {
  tg.ready();
  tg.expand();
  try {
    tg.setHeaderColor('#1f2650');
    tg.setBackgroundColor('#1f2650');
    tg.setBottomBarColor?.('#fffdfa');
    tg.disableVerticalSwipes?.();
  } catch {}
}

// ───── Мелочи ─────
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Вибро и звук идут вместе: у важных событий свой звук, обычные касания звучат шкатулкой (см. ниже)
const SOUND_OF = { medium: 'pick', heavy: 'unwrap', success: 'success', error: 'error' };
const haptic = (kind = 'light') => {
  if (SOUND_OF[kind]) sfx(SOUND_OF[kind]);
  try { ['success', 'error', 'warning'].includes(kind) ? tg.HapticFeedback.notificationOccurred(kind) : tg.HapticFeedback.impactOccurred(kind); } catch {}
};
const hue = (n) => (n * 47) % 360;
const dot = (n, letter = '') => `<i class="dot" style="--c:hsl(${hue(n)},70%,62%)">${esc(letter)}</i>`;
const date = (ms, time) => new Date(ms).toLocaleString(T.dateFmt, { day: 'numeric', month: 'long', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) });
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const chev = '<svg class="ic chev" width="18" height="18" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
const svg = (d, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24">${d}</svg>`;

let toastTimer;
function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('on'), 2400);
}
// Окошко с полем ввода: подпись к фото. null — передумал, '' — без подписи
const promptBox = (title) => new Promise((resolve) => {
  const box = document.createElement('div');
  box.className = 'promptbox';
  box.innerHTML = `<div class="pb"><p class="eyebrow" style="text-align:left">${title}</p><textarea maxlength="200" rows="3" placeholder="${T.adventCaptionHint}"></textarea>
    <div class="btns"><button class="btn soft" data-v="skip">${T.adventNoCaption}</button><button class="btn red" data-v="ok">${T.adventSend}</button></div></div>`;
  document.body.appendChild(box);
  const done = (v) => { box.remove(); resolve(v); };
  box.querySelector('[data-v=skip]').onclick = () => done('');
  box.querySelector('[data-v=ok]').onclick = () => done(box.querySelector('textarea').value.trim());
  box.onclick = (e) => { if (e.target === box) done(null); };
});
const confirmBox = (text) => new Promise((resolve) => (inTelegram && tg.showConfirm ? tg.showConfirm(text, resolve) : resolve(window.confirm(text))));
const openLink = (url) => (inTelegram && /^https:\/\/t\.me\//.test(url) ? tg.openTelegramLink(url) : inTelegram ? tg.openLink(url) : window.open(url, '_blank'));

async function api(method, path, body) {
  const headers = { 'content-type': 'application/json' };
  if (inTelegram) headers.authorization = `tma ${tg.initData}`;
  else if (devId) headers.authorization = `dev ${devId}`;
  const res = await fetch(`${API}/api/${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({ error: 'server' }));
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error });
  return data;
}
const fail = (e) => { haptic('error'); toast(T.err[e.code] || T.err.server); };

// Отсчёт крупными цифрами: дни, часы, минуты (в последние сутки — секунды)
const countdown = (to) => `<div class="count" data-to="${to}"></div>`;
const pill = (to) => `<span class="pill" data-pill="${to}"></span>`;
function tick() {
  // Карамельные часы: дни, часы, минуты, секунды
  for (const el of document.querySelectorAll('[data-candy]')) {
    const s = Math.max(0, Math.floor((+el.dataset.candy - Date.now()) / 1000));
    const two = (v) => String(v).padStart(2, '0');
    renderClock(el, [[two(Math.floor(s / 86400)), T.d], [two(Math.floor(s / 3600) % 24), T.h], [two(Math.floor(s / 60) % 60), T.m], [two(s % 60), T.s]]);
  }
  const parts = (to) => {
    const s = Math.max(0, Math.floor((to - Date.now()) / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    return d ? [[d, T.d], [h, T.h], [m, T.m]] : [[h, T.h], [m, T.m], [s % 60, T.s]];
  };
  for (const el of document.querySelectorAll('[data-to]')) el.innerHTML = parts(+el.dataset.to).map(([v, u]) => `<div><b>${String(v).padStart(2, '0')}</b><span>${u}</span></div>`).join('');
  for (const el of document.querySelectorAll('[data-pill]')) el.innerHTML = parts(+el.dataset.pill).map(([v, u]) => `${v}<small>${u}</small>`).join('');
}
setInterval(tick, 1000);

// ───── Навигация ─────
const history = [];
let current = null, me = null, poller = null;
function go(name, arg, opts = {}) {
  if (current && !opts.replace) { history.push(current); sfx('open'); }
  current = { name, arg };
  show();
}
function back() {
  sfx('back');
  current = history.pop() || { name: 'home' };
  show();
}
const home = () => { me = null; history.length = 0; go('home', null, { replace: true }); };
if (tg?.BackButton) tg.BackButton.onClick(back);

async function show() {
  clearInterval(poller);
  if (tg?.BackButton) history.length ? tg.BackButton.show() : tg.BackButton.hide();
  window.scrollTo(0, 0);
  try {
    await (SCREENS[current.name] || SCREENS.home)(current.arg);
  } catch (e) {
    console.error(e);
    sheet('home', `<h1>${esc(T.err[e.code] || T.err.server)}</h1>`, `<button class="btn" data-home>${T.home}</button>`);
    on('[data-home]', home);
  }
  tick();
}

// Экран-панель: кадр сцены, белая панель с содержимым и кнопка внизу
function sheet(shot, html, cta = '', tall = false) {
  scene.shot(shot, true);
  const backBtn = !inTelegram && history.length ? `<button class="back" data-back>${svg('<path d="M15 18l-6-6 6-6"/>', 20)}</button>` : '';
  app.innerHTML = `${backBtn}<section class="sheet ${tall ? 'tall' : ''}">${html}</section>${cta ? `<div class="cta"><div>${cta}</div></div>` : ''}`;
  frost(app.querySelector('.sheet'), shot.length * 97 + html.length);
  on('[data-back]', back);
}
const loading = () => { app.insertAdjacentHTML('beforeend', '<div class="loader"></div>'); };
const on = (sel, fn) => app.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => fn(e, el)));
const $ = (sel) => app.querySelector(sel);

const SCREENS = {};
const scale = (p) => (p.status === 'opened' ? 5 : p.status === 'delivered' ? 4 : p.status === 'orphan' ? 6 : p.progress);
const lights = (p) => {
  const s = scale(p);
  return `<span class="lights">${[0, 1, 2, 3].map((i) => `<i class="${s >= 4 && i === 3 ? 'gift' : i < s || s >= 4 ? 'on' : ''}"></i>`).join('')}</span>`;
};

// ───── Главная: только мир, название, одна строка статуса и одна кнопка ─────
SCREENS.home = async () => {
  scene.shot('home', false);
  if (!me) loading();
  me = await api('GET', 'me');
  const w = me.world;
  scene.garland(Array.from({ length: Math.min(24, Math.max(5, w.count)) }, (_, i) => hue(i * 7 + 3)));

  // Внизу — только отсчёт до Нового года прямо на небе. Касание ведёт к главному сейчас: подарок → подопечный → письмо
  const gift = me.ward.find((p) => p.status === 'delivered');
  const santa = me.santa.find((p) => p.status === 'active') || me.santa[0];
  const target = gift ? ['pair', gift.id] : santa ? ['pair', santa.id] : w.status === 'open' && !w.card ? ['letter', 'world'] : null;
  const now = new Date();
  const holidays = now.getMonth() === 0 && now.getDate() <= 7;
  const newYear = new Date(now.getFullYear() + 1, 0, 1).getTime();
  // Пока идёт сбор писем — отсчёт до ближайшей жеребьёвки (общей игры или своей компании), потом — до Нового года
  const draws = [w, ...me.circles].filter((c) => c.status === 'open' && (c.world || c.card) && c.draw_at > Date.now()).map((c) => c.draw_at);
  const drawAt = draws.length ? Math.min(...draws) : 0;
  // Меню — сам остров: таблички над предметами, касание открывает раздел
  scene.hotspots([
    { id: 'world', label: T.navWorld },
    { id: 'ideas', label: T.navIdeas },
    { id: 'letter', label: w.card ? T.myLetter : T.navLetter },
    { id: 'circles', label: T.navCircles, badge: me.circles.length || '' },
    { id: 'how', label: T.navHow },
    ...(adventToday() >= ADVENT.first && adventToday() <= ADVENT.last + 7 ? [{ id: 'advent', label: T.navAdvent, badge: adventWaiting() || '' }] : []),
    ...(me.orphans ? [{ id: 'elves', label: T.navElves, badge: me.orphans }] : []),
  ]);

  const shareBtn = w.status === 'open' ? `<button class="corner-share" id="shareWorld" aria-label="share">${svg('<path d="M4 12v7a1 1 0 001 1h14a1 1 0 001-1v-7M16 6l-4-4-4 4M12 2v13"/>', 20)}</button>` : '';
  app.innerHTML = `${shareBtn}
    <button class="timer" ${target ? '' : 'disabled'}>
      ${holidays && !drawAt ? `<b class="ny">${T.happyNY}</b>` : `<div class="candy-clock" data-candy="${drawAt || newYear}"></div><span>${drawAt ? T.untilDraw : T.untilNY}</span>`}
      ${gift ? `<em>${T.unwrap}</em>` : ''}
    </button>`;
  on('.timer', () => target && go(...target));
  on('#shareWorld', () => go('invite', 'world'));
};

SCREENS.how = async () => {
  setTimeout(() => on('#replay', () => { history.length = 0; go('home', null, { replace: true }); setTimeout(startTour, 700); }), 0);
  sheet('how', `<button class="btn soft small" id="replay" style="float:right;margin-top:4px">${T.tourAgain}</button><h1>${T.howTitle}</h1>
    <ol class="how" style="margin-top:20px">${T.how.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ol>
    <p class="label">${T.eyebrow}</p>
    <ol class="how">${T.rules.map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ol>`);
};

// ───── Анкета ─────
// Санта узнает о человеке только то, что тот напишет здесь, поэтому анкета подробная, но каждый шаг короткий.
// Обязательны письмо, форматы и умения; остальное по желанию
const ABOUT_STEPS = () => [
  { title: T.a1, sub: T.a1sub, fields: [['name', T.fName, T.fNamePh], ['city', T.fCity, T.fCityPh], ['work', T.fWork, T.fWorkPh]] },
  { title: T.a2, sub: T.a2sub, fields: [['likes', T.fLikes, T.fLikesPh, 'card'], ['music', T.fMusic, T.fMusicPh], ['watch', T.fWatch, T.fWatchPh], ['joys', T.fJoys, T.fJoysPh]] },
  { title: T.a3, sub: T.a3sub, fields: [['year', T.fYear, T.fYearPh, 'area'], ['dream', T.fDream, T.fDreamPh, 'area']] },
  { title: T.l1, sub: T.l1sub, fields: [['wish', '', T.wishPh, 'card-area']] },
  { title: T.a5, sub: T.a5sub, fields: [['friends', T.fFriends, T.fFriendsPh, 'area'], ['links', T.fLinks, T.fLinksPh, 'area']] },
  { title: T.l2, sub: T.l2sub, chips: 'formats' },
  { title: T.l3, sub: T.l3sub, chips: 'skills', fields: [['avoid', T.avoid, T.avoidPh, 'card']] },
  { title: T.l4, consent: true },
];

SCREENS.letter = async (circleId) => {
  scene.shot('letter', true);
  loading();
  const circle = await api('GET', `circle/${circleId}`);
  me ||= await api('GET', 'me');
  const key = `draft:${circleId}`;
  const empty = { wish: '', likes: '', avoid: '', formats: [], skills: [], about: {} };
  const card = { ...empty, ...(circle.card || store.get(key) || store.get('draft:last') || {}) };
  card.about = { ...(card.about || {}) };
  if (!card.about.name) card.about.name = (tg?.initDataUnsafe?.user?.first_name || me.user.name || '').split(' ')[0];
  const steps = ABOUT_STEPS();
  let step = 0, agreed = !!circle.card;
  const save = () => { store.set(key, card); store.set('draft:last', card); };
  const get = (k) => (k in empty ? card[k] : card.about[k]) || '';
  const put = (k, v) => { if (k in empty) card[k] = v; else card.about[k] = v; save(); };
  const ok = () => {
    const st = steps[step];
    if (st.fields?.some(([k]) => k === 'wish')) return card.wish.trim().length >= 20;
    if (st.chips) return card[st.chips].length > 0;
    if (st.consent) return !!me.user.username && agreed;
    return true;
  };

  const render = () => {
    const st = steps[step];
    const bar = `<div class="progress">${steps.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>`;
    const field = ([k, label, ph, kind]) => {
      const area = kind === 'area' || kind === 'card-area';
      const max = { wish: 1200, likes: 600, avoid: 400 }[k] || (area ? 800 : 400);
      const input = area
        ? `<textarea data-k="${k}" class="${kind === 'card-area' ? '' : 'short'}" maxlength="${max}" placeholder="${esc(ph)}">${esc(get(k))}</textarea>`
        : `<input type="text" data-k="${k}" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(get(k))}">`;
      return `<label class="field">${label ? `<span>${label}</span>` : ''}${input}</label>`;
    };
    const chips = st.chips ? `<div class="chips" style="margin-top:14px">${FORMAT_IDS.map((id) => `<button class="chip ${card[st.chips].includes(id) ? 'on' : ''}" data-f="${id}">${icon(id, 18)}${esc(F[id].name)}</button>`).join('')}</div>` : '';
    const consent = st.consent ? `
      <div class="who">
        ${tg?.initDataUnsafe?.user?.photo_url ? `<img src="${esc(tg.initDataUnsafe.user.photo_url)}" alt="">` : dot(me.user.id, [...(card.about.name || '?')][0])}
        <div><b>${esc(card.about.name || me.user.name)}</b>${me.user.username ? `<span>@${esc(me.user.username)}</span>` : ''}</div>
      </div>
      ${me.user.username ? '' : `<p class="warn">${T.noUsername}</p>`}
      <ol class="how" style="margin-top:18px"><li><b>${T.c1}</b><span>${T.c1s}</span></li><li><b>${T.c2}</b><span>${T.c2s}</span></li><li><b>${T.c3}</b><span>${T.c3s}</span></li></ol>
      <div class="check ${agreed ? 'on' : ''}" id="agree"><i></i><div><b>${T.agree}</b></div></div>
      ${circle.card ? `<div class="center"><button class="link" id="leave">${T.leave}</button></div>` : ''}` : '';
    const last = step === steps.length - 1;
    const optional = !ok() ? '' : st.fields && !st.fields.some(([k]) => k === 'wish') && !st.chips && !st.fields.some(([k]) => get(k)) ? T.skip : '';
    sheet('letter', `${bar}<p class="eyebrow" style="text-align:left">${step + 1} / ${steps.length}</p><h1>${st.title}</h1>${st.sub ? `<p class="sub">${st.sub}</p>` : ''}${(st.fields || []).filter(() => !st.chips).map(field).join('')}${chips}${st.chips && st.fields ? st.fields.map(field).join('') : ''}${consent}`,
      `<div class="btns" style="margin:0">${step ? '<button class="btn soft" id="prev" style="flex:0 0 54px;padding:0">←</button>' : ''}<button class="btn ${last ? 'red' : ''}" id="next" ${ok() ? '' : 'disabled'}>${last ? (circle.card ? T.save : T.send) : optional || T.next}</button></div>`, true);
    const next = $('#next');
    const refresh = () => {
      next.disabled = !ok();
      if (!last && st.fields && !st.chips && !st.fields.some(([k]) => k === 'wish')) next.textContent = st.fields.some(([k]) => get(k)) ? T.next : T.skip;
    };
    app.querySelectorAll('[data-k]').forEach((el) => { el.oninput = () => { put(el.dataset.k, el.value); refresh(); }; });
    const firstEmpty = [...app.querySelectorAll('[data-k]')].find((el) => !el.value);
    if (firstEmpty && step < 4) setTimeout(() => firstEmpty.focus({ preventScroll: true }), 450);
    on('[data-f]', (e, el) => {
      const id = el.dataset.f, list = card[st.chips];
      card[st.chips] = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      el.classList.toggle('on');
      haptic('soft');
      save();
      refresh();
    });
    on('#agree', (e, el) => { agreed = !agreed; el.classList.toggle('on'); haptic('soft'); refresh(); });
    on('#prev', () => { step--; render(); });
    on('#leave', async () => {
      if (!(await confirmBox(T.leaveConfirm))) return;
      await api('POST', `circle/${circleId}/leave`).catch(fail);
      home();
    });
    next.onclick = async () => {
      haptic('light');
      if (!last) { step++; return render(); }
      next.disabled = true;
      try {
        await api('POST', `circle/${circleId}/card`, { card });
        haptic('success');
        sfx('send');
        go('sent', circle, { replace: true });
      } catch (e) {
        next.disabled = false;
        fail(e);
        const to = { wish_short: 3, no_formats: 5, no_skills: 6 }[e.code];
        if (to != null) { step = to; render(); }
      }
    };
  };
  render();
};

SCREENS.sent = async (circle) => {
  sheet('sent', `<h1>${T.sentTitle}</h1><p class="sub">${T.sentSub(date(circle.draw_at, true))}</p>`,
    `<div class="btns" style="margin:0"><button class="btn soft" id="inv">${circle.world ? T.share : T.invite}</button><button class="btn" id="ok">${T.ok}</button></div>`);
  setTimeout(() => haptic('success'), 600);
  on('#ok', () => (circle.world ? home() : go('circle', circle.id, { replace: true })));
  on('#inv', () => go('invite', circle.id));
};

// ───── Круги ─────
// Приглашение в компанию: тёплый текст от первого лица, как пишут другу
const inviteLink = (c) => c.link || `https://t.me/${me?.bot}?startapp=c_${c.id}`;
const inviteText = (c) => (c.world ? T.inviteWorld(date(c.draw_at)) : T.inviteText(c.name, date(c.draw_at)));
// Полноценное сообщение: бот готовит картинку с подписью и кнопкой, Telegram открывает выбор чата.
// Старые клиенты без shareMessage получают обычную ссылку с текстом
async function shareCircle(c, text = inviteText(c)) {
  if (inTelegram && tg.shareMessage && tg.isVersionAtLeast?.('8.0')) {
    try {
      const { id } = await api('POST', `circle/${c.id}/share`, { text });
      tg.shareMessage(id, (sent) => sent && (haptic('success'), toast(T.inviteSent)));
      return;
    } catch (e) { console.warn(e); }
  }
  const link = inviteLink(c);
  if (inTelegram) tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`);
  else navigator.clipboard?.writeText(`${text}\n${link}`).then(() => toast(T.copied));
}

// Сразу после создания компании: готовое приглашение, которое можно поправить и отправить друзьям
SCREENS.invite = async (id) => {
  scene.shot('circle', true);
  loading();
  me ||= await api('GET', 'me');
  const c = await api('GET', `circle/${id}`);
  sheet('circle', `<p class="eyebrow" style="text-align:left">${esc(c.world ? T.world : c.name)}</p><h1>${T.inviteTitle}</h1><p class="sub">${T.inviteSub}</p>
    <label class="field" style="margin-top:16px"><textarea id="msg" maxlength="700">${esc(inviteText(c))}</textarea></label>
    <p class="sub" style="font-size:13px;margin-top:8px">${T.inviteLinkNote}</p>
    <div class="btns"><button class="btn soft" id="copy">${T.inviteCopy}</button><button class="btn red" id="share">${T.inviteSend}</button></div>
    <div class="center" style="margin-top:6px"><button class="link" id="skip">${T.inviteNext}</button></div>`, '', true);
  on('#share', () => shareCircle(c, $('#msg').value.trim() || inviteText(c)));
  on('#copy', () => navigator.clipboard?.writeText(`${$('#msg').value.trim()}\n${inviteLink(c)}`).then(() => { toast(T.copied); haptic('success'); }, () => toast(inviteLink(c))));
  on('#skip', () => (c.card ? back() : go('letter', c.id, { replace: true })));
};

SCREENS.circles = async () => {
  me ||= await api('GET', 'me');
  const rows = [me.world, ...me.circles].filter((c) => c.card || !c.world).map((c) => `<div class="row" data-circle="${c.id}">${dot(c.world ? 3 : c.id.charCodeAt(0), c.world ? '' : [...c.name][0])}<div class="grow"><b>${esc(c.world ? T.world : c.name)}</b><span>${T.people(c.count)}${c.owner ? ` · ${T.owner}` : ''}</span></div>${chev}</div>`).join('');
  sheet('circle', `<h1>${T.circles}</h1><p class="sub">${T.circlesSub}</p><div style="margin-top:14px">${rows}</div>`, `<button class="btn red" data-go="new">${T.newCircle}</button>`);
  on('[data-circle]', (e, el) => go('circle', el.dataset.circle));
  on('[data-go]', (e, el) => go(el.dataset.go));
};

SCREENS.circle = async (id) => {
  scene.shot(id === 'world' ? 'tree' : 'circle', true);
  loading();
  me ||= await api('GET', 'me');
  const c = await api('GET', `circle/${id}`);
  scene.garland(c.faces.length ? c.faces.map((f) => f[0]) : []);
  const mine = [...me.santa, ...me.ward].filter((p) => p.circle === c.id);
  const people = c.world ? '' : c.faces.map((f) => `<div class="row" style="cursor:default">${dot(f[0], f[1])}<div class="grow"><b>${esc(f[2])}</b></div></div>`).join('');
  sheet(c.world ? 'tree' : 'circle', `
    <p class="eyebrow" style="text-align:left">${c.world ? T.world : T.people(c.count)}${c.owner ? ` · ${T.owner}` : ''}</p>
    <h1>${esc(c.world ? T.letters(c.count) : c.name)}</h1>
    ${countdown(c.status === 'open' ? c.draw_at : c.gift_by)}
    <p class="sub center">${c.status === 'open' ? `${T.untilDraw} · ${date(c.draw_at, true)}` : T.under(c.delivered, c.pairs)}</p>
    ${mine.map((p) => `<div class="row" data-pair="${p.id}">${dot(p.code)}<div class="grow"><span>${p.role === 'santa' ? T.youAreSanta : T.yourSanta}</span><b>${p.role === 'santa' ? esc(p.name) : T.progressWard[scale(p)]}</b></div>${chev}</div>`).join('')}
    ${people ? `<p class="label">${T.people(c.count)}</p>${people}` : ''}
    ${c.status === 'drawn' && c.card && !c.santa_active ? `<div class="card-q"><p class="label">${T.queueTitle}</p>${c.queued
      ? `<p class="sub">${T.queuedText}</p><div class="center"><button class="link" id="unqueue">${T.unqueue}</button></div>`
      : `<p class="sub">${T.queueText}</p><div class="btns"><button class="btn" id="queue">${T.queueJoin}</button></div>`}</div>` : ''}
    ${c.owner && c.status === 'open' ? `<div class="btns"><button class="btn soft" id="draw" ${c.count < 3 ? 'disabled' : ''}>${c.count < 3 ? T.needThree : T.drawNow}</button></div>` : ''}
  `, c.status === 'open' ? `<div class="btns" style="margin:0"><button class="btn soft" id="inv">${c.world ? T.share : T.invite}</button><button class="btn ${c.card ? 'soft' : 'red'}" id="letter">${c.card ? T.myLetter : T.write}</button></div>` : '');
  on('[data-pair]', (e, el) => go('pair', +el.dataset.pair));
  on('#letter', () => go('letter', c.id));
  on('#inv', () => go('invite', c.id));
  on('#queue', async () => { try { await api('POST', `circle/${c.id}/queue`); haptic('success'); toast(T.queuedToast); me = null; show(); } catch (e) { fail(e); } });
  on('#unqueue', async () => { try { await api('POST', `circle/${c.id}/unqueue`); me = null; show(); } catch (e) { fail(e); } });
  on('#draw', async () => {
    if (!(await confirmBox(T.drawConfirm))) return;
    try { await api('POST', `circle/${c.id}/draw`); haptic('success'); me = null; show(); } catch (e) { fail(e); }
  });
};

SCREENS.new = async () => {
  const pad = (n) => String(n).padStart(2, '0');
  const local = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const draw = new Date(Date.now() + 7 * 86400e3);
  draw.setHours(20, 0, 0, 0);
  let gift = new Date(new Date().getFullYear(), 11, 30, 20, 0);
  if (gift - draw < 3 * 86400e3) gift = new Date(draw.getTime() + 7 * 86400e3);
  sheet('circle', `<h1>${T.newCircle}</h1>
    <label class="field"><span>${T.circleName}</span><input type="text" id="name" maxlength="48" placeholder="${esc(T.circleNamePh)}"></label>
    <label class="field"><span>${T.drawAt}</span><input type="datetime-local" id="draw" value="${local(draw)}"></label>
    <label class="field"><span>${T.giftAt}</span><input type="datetime-local" id="gift" value="${local(gift)}"></label>`,
  `<button class="btn red" id="create">${T.create}</button>`);
  on('#create', async (e, el) => {
    el.disabled = true;
    try {
      const { id } = await api('POST', 'circle', { name: $('#name').value, draw_at: new Date($('#draw').value).getTime(), gift_by: new Date($('#gift').value).getTime() });
      haptic('success');
      me = null;
      go('invite', id, { replace: true });
    } catch (err) { el.disabled = false; fail(err); }
  });
};

// ───── Пара ─────
SCREENS.pair = async (id) => {
  loading();
  const p = await api('GET', `pair/${id}`);
  (p.role === 'santa' ? santaView : wardView)(p);
  let seen = p.messages.length, status = p.status;
  poller = setInterval(async () => {
    if (document.hidden || current.name !== 'pair' || current.arg !== id) return;
    const fresh = await api('GET', `pair/${id}`).catch(() => null);
    if (!fresh) return;
    if (fresh.status !== status) { status = fresh.status; return show(); }
    if (fresh.messages.length !== seen) {
      seen = fresh.messages.length;
      haptic('soft');
      const chat = $('.chat');
      if (chat) chat.outerHTML = chatHtml(fresh);
    }
  }, 6000);
};

function chatHtml(p) {
  const mine = p.role === 'santa' ? 's' : 'w';
  const rows = p.messages.map((m) => `<div class="msg ${m.role === mine ? 'me' : 'them'}">${esc(m.text)}<small>${m.role === mine ? T.youLabel : m.role === 's' ? T.santaLabel : esc(p.name)}</small></div>`).join('');
  return `<div class="chat">${rows || `<p class="sub">${T.chatEmpty}</p>`}</div>`;
}
const chatBlock = (p) => (p.status === 'orphan' ? '' : `<p class="label">${T.chat}</p>${chatHtml(p)}<div class="composer"><textarea id="say" rows="1" maxlength="1500" placeholder="${esc(T.chatPh)}"></textarea><button id="send" aria-label="send">${svg('<path d="M5 12h14M13 6l6 6-6 6"/>', 20)}</button></div>`);
function bindChat(p) {
  const say = $('#say');
  if (!say) return;
  say.oninput = () => { say.style.height = 'auto'; say.style.height = Math.min(140, say.scrollHeight) + 'px'; };
  on('#send', async () => {
    const text = say.value.trim();
    if (!text) return;
    say.value = '';
    try { const fresh = await api('POST', `pair/${p.id}/msg`, { text }); haptic('light'); $('.chat').outerHTML = chatHtml(fresh); } catch (e) { say.value = text; fail(e); }
  });
}

const kindIcon = { note: 'letter', link: 'quest' };
const mediaIcon = { video: 'video', video_note: 'video', animation: 'animation', audio: 'song', voice: 'tale', photo: 'art', document: 'zine' };
const itemsHtml = (items, removable) => `<div class="items">${items.map((i) => `<div class="item">${icon(i.kind === 'media' ? mediaIcon[i.type] : kindIcon[i.kind], 20)}<div class="grow">${i.title ? `<b>${esc(i.title)}</b>` : ''}${i.kind === 'link' ? `<p><a href="${esc(i.body)}" data-href="${esc(i.body)}">${esc(i.body)}</a></p>` : `<p${i.kind === 'media' ? ' class="sub"' : ''}>${esc(i.body || i.type)}</p>`}</div>${removable ? `<button class="x" data-del="${i.id}">×</button>` : ''}</div>`).join('')}</div>`;
const bindLinks = () => on('[data-href]', (e, el) => { e.preventDefault(); openLink(el.dataset.href); });
// Санта видит подписанного подопечного только если тот сам подписал подарок
const revealHtml = (p) => (p.reveal ? `<div class="reveal">${dot(p.code + 3, [...p.reveal.name][0])}<p class="eyebrow">${T.reveal}</p><div class="big">${esc(p.reveal.name)}</div>${p.reveal.username ? `<p class="sub">@${esc(p.reveal.username)}</p><div class="btns"><button class="btn red" data-dm="${esc(p.reveal.username)}">${T.dm}</button></div>` : ''}</div>` : `<div class="reveal">${dot(p.code + 3, '?')}<p class="eyebrow">${T.yourSanta}</p><div class="big">${T.stayedSecret}</div><p class="sub">${T.stayedSecretSub}</p></div>`);

// Анкета подопечного глазами Санты: всё, что тот рассказал о себе, кликабельные ссылки
const linkify = (text) => esc(text).replace(/(https?:\/\/[^\s<]+|t\.me\/[^\s<]+|@[A-Za-z0-9_]{4,32})/g, (m) => {
  const url = m.startsWith('@') ? `https://t.me/${m.slice(1)}` : m.startsWith('http') ? m : `https://${m}`;
  return `<a href="${url}" data-href="${url}">${m}</a>`;
});
function profileHtml(p) {
  const L = p.letter || { about: {}, formats: [] }, A = L.about || {}, w = p.ward || {};
  const rows = [['city', T.pCity], ['work', T.pWork], ['likes', T.pLikes, L.likes], ['music', T.pMusic], ['watch', T.pWatch], ['joys', T.pJoys], ['year', T.pYear], ['dream', T.pDream], ['friends', T.pFriends], ['links', T.pLinks]]
    .map(([k, label, v]) => [label, v ?? A[k]]).filter(([, v]) => v);
  return `
    <div class="who big-who">
      ${w.photo ? `<img src="${esc(w.photo)}" alt="">` : dot(p.code, [...(p.name || '?')][0])}
      <div><p class="eyebrow" style="text-align:left;margin:0 0 4px">${T.youAreSanta}</p><b>${esc(p.name)}</b>${w.username ? `<span>@${esc(w.username)}${w.name && w.name !== p.name ? ` · ${esc(w.name)}` : ''}</span>` : ''}</div>
    </div>
    <p class="hint-box">${T.secretHint}</p>
    <p class="label">${T.letterOf}</p>
    <p class="letter">${esc(L.wish)}</p>
    <div class="facts">
      <div><b>${T.wants}</b><div class="tags">${(L.formats || []).map((f) => `<span class="tag">${icon(f, 14)}${esc(F[f]?.name || f)}</span>`).join('')}</div></div>
      ${rows.map(([label, v]) => `<div><b>${label}</b>${linkify(v)}</div>`).join('')}
      ${L.avoid ? `<div><b>${T.avoidL}</b>${esc(L.avoid)}</div>` : ''}
    </div>`;
}

function santaView(p) {
  const active = p.status === 'active';
  const L = p.letter || { formats: [] };
  sheet('santa', `
    ${p.status === 'opened' ? `<div class="reveal"><p class="eyebrow">${T.openedSub}</p>${p.thanks ? `<p class="letter center">«${esc(p.thanks)}»</p>` : `<p class="sub">${p.signed ? T.openedSigned : T.openedSecret}</p>`}</div><p class="label"></p>` : ''}
    ${profileHtml(p)}
    <p class="sub" style="margin-top:14px">${esc(p.circle.world ? T.world : p.circle.name)} · ${T.giftAt.toLowerCase()} ${date(p.circle.gift_by)}</p>
    ${active ? `<p class="label">${T.ideasFor}</p><div class="ideas">${(L.formats || []).filter((f) => F[f]).map((f) => `<div class="idea" data-idea="${f}">${icon(f, 22)}<b>${esc(F[f].name)}</b><span>${esc(F[f].time)}</span></div>`).join('')}</div>
      <p class="label">${T.gift}</p><div class="steps">${T.progress.map((s, i) => `<button class="${i <= p.progress ? 'on' : ''}" data-p="${i}">${s}</button>`).join('')}</div>` : `<p class="label">${T.gift} · ${p.status === 'opened' ? T.openedSub : T.wrapped}</p>`}
    <div style="margin-top:10px">${p.items?.length ? itemsHtml(p.items, active) : active ? `<p class="sub">${T.giftEmpty}</p>` : ''}</div>
    ${active ? `<div class="adder"><button data-add="note">${icon('letter', 20)}${T.addNote}</button><button data-add="link">${icon('quest', 20)}${T.addLink}</button><button data-add="file">${icon('video', 20)}${T.addFile}</button></div><div id="drawer"></div>` : ''}
    ${chatBlock(p)}
    ${active ? `<div class="center"><button class="link" id="rematch">${T.rematchSanta}</button> · <button class="link" id="drop">${T.drop}</button></div>` : ''}
  `, active ? `<button class="btn red" id="wrap" ${p.items?.length ? '' : 'disabled'}>${T.wrap}</button>` : '', true);
  bindChat(p);
  bindLinks();
  on('[data-idea]', (e, el) => go('idea', el.dataset.idea));
  const keep = (fn) => async (...a) => { const y = scrollY; await fn(...a); window.scrollTo(0, y); };
  on('[data-p]', keep(async (e, el) => { haptic('soft'); try { santaView(await api('POST', `pair/${p.id}/progress`, { value: +el.dataset.p })); } catch (err) { fail(err); } }));
  on('[data-del]', keep(async (e, el) => { try { santaView(await api('POST', `pair/${p.id}/item/delete`, { id: +el.dataset.del })); } catch (err) { fail(err); } }));
  on('[data-add]', async (e, el) => {
    haptic('light');
    const kind = el.dataset.add, drawer = $('#drawer');
    if (kind === 'file') {
      try {
        const r = await api('POST', `pair/${p.id}/attach`);
        drawer.innerHTML = `<div class="drawer"><p class="sub">${T.fileHint}</p><div class="btns"><button class="btn soft" id="bot">${T.toBot}</button></div></div>`;
        $('#bot').onclick = () => openLink(`https://t.me/${r.bot}`);
      } catch (err) { fail(err); }
      return;
    }
    drawer.innerHTML = `<div class="drawer">${kind === 'note' ? `<textarea id="nb" maxlength="4000" placeholder="${esc(T.notePh)}"></textarea>` : `<input type="url" id="nb" placeholder="${T.linkPh}"><label class="field"><input type="text" id="nt" maxlength="80" placeholder="${esc(T.linkTitle)}"></label>`}<div class="btns"><button class="btn" id="add">${T.save}</button></div></div>`;
    $('#nb').focus();
    $('#add').onclick = keep(async () => {
      try { santaView(await api('POST', `pair/${p.id}/item`, { kind, body: $('#nb').value, title: $('#nt')?.value || '' })); haptic('success'); } catch (err) { fail(err); }
    });
  });
  // Упаковка: по умолчанию подарок анонимный; подписать — осознанный выбор Санты
  on('#wrap', () => {
    let sign = false;
    const box = app.querySelector('.cta > div');
    box.innerHTML = `<div class="check" id="sign" style="margin:0 0 10px;background:#fff"><i></i><div><b>${T.sign}</b><p class="sub" style="font-size:13px">${T.signSub(esc(p.name))}</p></div></div>
      <div class="btns" style="margin:0"><button class="btn soft" id="cancel" style="flex:0 0 54px;padding:0">×</button><button class="btn red" id="pack">${T.wrapNow}</button></div>`;
    haptic('light');
    on('#sign', (e, el) => { sign = !sign; el.classList.toggle('on'); haptic('soft'); });
    on('#cancel', () => santaView(p));
    on('#pack', async () => {
      try { santaView(await api('POST', `pair/${p.id}/deliver`, { sign })); haptic('success'); celebrate(); } catch (err) { fail(err); }
    });
  });
  on('#rematch', async () => {
    if (!(await confirmBox(T.rematchSantaConfirm))) return;
    try { await api('POST', `pair/${p.id}/rematch`); haptic('success'); toast(T.queuedToast); home(); } catch (err) { fail(err); }
  });
  on('#drop', async () => {
    if (!(await confirmBox(T.dropConfirm))) return;
    await api('POST', `pair/${p.id}/drop`).catch(fail);
    home();
  });
}

function wardView(p) {
  if (p.status === 'delivered') {
    // Подарок ждёт: панели нет, камера подъезжает к коробке, касание по миру или кнопке распаковывает
    scene.resetGift();
    scene.shot('gift', false);
    app.innerHTML = `<div class="hero"><p class="eyebrow">${esc(p.circle.world ? T.world : p.circle.name)}</p><h1 class="title">${T.giftWaits}</h1></div>
      <div class="dock"><button class="btn red" id="unwrap">${T.unwrap}</button></div>`;
    let busy = false;
    const open = async () => {
      if (busy) return;
      busy = true;
      haptic('heavy');
      app.innerHTML = '';
      const [fresh] = await Promise.all([api('POST', `pair/${p.id}/open`).catch((e) => (fail(e), null)), scene.unwrap()]);
      haptic('success');
      if (fresh) { wardView(fresh); celebrate(); } else show();
    };
    on('#unwrap', open);
    document.getElementById('scene').onclick = () => current.name === 'pair' && !busy && $('#unwrap') && open();
    return;
  }
  document.getElementById('scene').onclick = null;
  const opened = p.status === 'opened', s = scale(p);
  sheet(opened ? 'gift' : 'santa', `
    ${opened ? revealHtml(p) : `<p class="eyebrow" style="text-align:left">${T.yourSanta}</p><h1>${s === 6 ? T.orphanW : T.progressWard[s]}</h1><div style="margin:12px 0">${lights(p)}</div>${countdown(p.circle.gift_by)}<p class="sub center">${T.secretWard}</p>`}
    ${opened ? `<p class="label">${T.gift}</p>${itemsHtml(p.items || [], false)}${p.items?.some((i) => i.kind === 'media') ? `<p class="sub" style="margin-top:8px">${T.files} · <button class="link" id="resend">${T.resend}</button></p>` : ''}
      <p class="label">${p.thanks ? T.thanksSent : T.thanks}</p>${p.thanks ? `<p class="letter">${esc(p.thanks)}</p>` : `<textarea class="short" id="ty" maxlength="1500" placeholder="${esc(T.thanksPh)}"></textarea><div class="btns"><button class="btn" id="tyb">${T.thanks}</button></div>`}` : ''}
    ${chatBlock(p)}
    ${opened ? `<div class="center"><button class="link" id="report">${T.report}</button></div>` : ''}
    ${p.status === 'active' ? `<div class="center"><button class="link" id="rematch">${T.rematchWard}</button></div>` : ''}
  `, '', opened);
  bindChat(p);
  bindLinks();
  on('[data-dm]', (e, el) => openLink(`https://t.me/${el.dataset.dm}`));
  on('#tyb', async () => { try { wardView(await api('POST', `pair/${p.id}/thanks`, { text: $('#ty').value })); haptic('success'); } catch (e) { fail(e); } });
  on('#resend', () => api('POST', `pair/${p.id}/files`).then(() => toast('✓'), fail));
  on('#report', async () => { if (await confirmBox(T.reportConfirm)) api('POST', `pair/${p.id}/report`).then(() => toast(T.reported), fail); });
  on('#rematch', async () => {
    if (!(await confirmBox(T.rematchWardConfirm))) return;
    try { await api('POST', `pair/${p.id}/rematch`); haptic('success'); toast(T.newSantaToast); show(); } catch (err) { fail(err); }
  });
}

// Конфетти из ленточек поверх интерфейса
function celebrate() {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.width = innerWidth * 2;
  c.height = innerHeight * 2;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  g.scale(2, 2);
  const colors = ['#e5484d', '#8fd8c1', '#ffd27a', '#c9b8ff', '#9cc3ee'];
  const bits = Array.from({ length: 120 }, (_, i) => ({ x: innerWidth / 2, y: innerHeight * 0.4, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: colors[i % 5], w: 4 + Math.random() * 4 }));
  const t0 = performance.now();
  const frame = (t) => {
    g.clearRect(0, 0, innerWidth, innerHeight);
    for (const b of bits) {
      b.vy += 0.4; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.fillRect(-b.w / 2, -2, b.w, 10); g.restore();
    }
    if (t - t0 < 3500) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

// ───── Эльфы и идеи ─────
SCREENS.elves = async () => {
  scene.shot('elves', true);
  loading();
  const list = await api('GET', 'orphans');
  sheet('elves', `<h1>${T.elves}</h1><p class="sub">${T.elvesLead}</p>
    ${list.map((o) => `<div class="row" style="cursor:default;align-items:flex-start">${dot(o.code)}<div class="grow"><b>${esc(o.name)}</b><span>${esc(o.wish)}…</span><div class="btns" style="margin-top:10px"><button class="btn small" data-adopt="${o.id}">${T.adopt}</button></div></div></div>`).join('')}`);
  on('[data-adopt]', async (e, el) => {
    try { const p = await api('POST', `orphan/${el.dataset.adopt}/adopt`); haptic('success'); toast(T.adopted); me = null; go('pair', p.id, { replace: true }); } catch (err) { fail(err); }
  });
};

SCREENS.ideas = async () => {
  const card = (id) => `<div class="idea" data-idea="${id}">${icon(id, 22)}<b>${esc(F[id].name)}</b><span>${esc(F[id].time)}</span></div>`;
  sheet('ideas', `<h1>${T.ideas}</h1>${GROUPS[lang].map(([title, ids]) => `<p class="label">${title}</p><div class="ideas">${ids.map(card).join('')}</div>`).join('')}`, '', true);
  on('[data-idea]', (e, el) => go('idea', el.dataset.idea));
};

SCREENS.idea = async (id) => {
  const f = F[id] || F.surprise;
  sheet('ideas', `<p class="eyebrow" style="text-align:left">${esc(f.time)}</p><h1>${esc(f.name)}</h1><p class="sub">${esc(f.need)}</p>
    <ol class="how" style="margin-top:22px">${f.steps.map((s) => `<li><span style="color:var(--ink);font-size:15px">${esc(s)}</span></li>`).join('')}</ol>`);
};

// ───── Адвент-календарь ─────
// Окошки с 5 по 31 декабря. Открытые запоминаются на устройстве; не открытые, но уже доступные — бейдж на табличке
const ADV_KEY = 'advent-opened';
const advOpened = () => { try { return new Set(JSON.parse(localStorage.getItem(ADV_KEY) || '[]')); } catch { return new Set(); } };
const advMark = (d) => { try { const s = advOpened(); s.add(d); localStorage.setItem(ADV_KEY, JSON.stringify([...s])); } catch {} };
// ?advent=12 вне Telegram — посмотреть календарь так, будто сегодня 12 декабря
const advNow = () => (!inTelegram && params.get('advent') ? +params.get('advent') : adventToday());
function adventWaiting() {
  const today = Math.min(advNow(), ADVENT.last), seen = advOpened();
  let n = 0;
  for (let d = ADVENT.first; d <= today; d++) if (!seen.has(d)) n++;
  return n;
}
const ADV_COLORS = ['#e5484d', '#5fbf9f', '#f2b84b', '#7fb0e6', '#a58fef', '#ef8a6a'];

SCREENS.advent = async () => {
  const today = advNow(), seen = advOpened();
  const cell = (d) => {
    const open = d <= today, opened = open && seen.has(d), D = DAYS[lang][d];
    const cls = ['win', open ? 'on' : 'off', opened ? 'opened' : '', d === today ? 'today' : ''].join(' ');
    return `<button class="${cls}" data-day="${d}" style="--c:${ADV_COLORS[d % ADV_COLORS.length]}">
      <span class="inside">${D.emoji}</span>
      <span class="door"><b>${d}</b>${d === today && !opened ? `<small>${T.adventToday}</small>` : ''}${isTask(d) ? '<em>📸</em>' : ''}</span>
    </button>`;
  };
  const days = [];
  for (let d = ADVENT.first; d <= ADVENT.last; d++) days.push(cell(d));
  sheet('advent', `<h1>${T.advent}</h1><p class="sub">${today > ADVENT.last ? T.adventOver : T.adventLead}</p><div class="advent">${days.join('')}</div>`, '', true);
  on('[data-day]', (e, el) => {
    const d = +el.dataset.day;
    if (d > today) { haptic('error'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); toast(T.adventSoon(d)); return; }
    if (seen.has(d)) return go('day', d);

    // Первое открытие: дверца распахивается, звенит шкатулка, сыплется конфетти
    el.classList.add('opening');
    haptic('medium');
    sfx('unwrap');
    advMark(d);
    if (d === today) setTimeout(celebrate, 250);
    setTimeout(() => go('day', d), 900);
  });
};

// Тело окошка: шаги (у заданий — как снять), плейлист, совет и ссылка
function dayBodyHtml(D) {
  const label = STEPS_LABEL[lang][D.kind];
  const steps = D.steps ? `${label ? `<p class="label">${label}</p>` : ''}<ol class="how" style="margin-top:${label ? 0 : 16}px">${D.steps.map((x) => `<li><span style="color:var(--ink);font-size:15px">${esc(x)}</span></li>`).join('')}</ol>` : '';
  const list = D.list ? `<div class="tracks">${D.list.map(([t, sub, url], i) => `<div class="track" ${url ? `data-href="${esc(url)}"` : ''}><i>${i + 1}</i><div class="grow"><b>${esc(t)}</b><span>${esc(sub)}</span></div>${url ? svg('<path d="M8 5v14l11-7z" fill="currentColor"/>', 18) : ''}</div>`).join('')}</div>` : '';
  const tip = D.tip ? `<div class="tip">${esc(D.tip)}</div>` : '';
  return `${steps}${list}${tip}`;
}

const snapUrl = (s) => `${API}/snap/${s.key}.${s.kind === 'photo' ? 'jpg' : 'mp4'}`;
// Карточка на стене: фото — прямоугольником, кружок — кругом, видео — с его пропорциями. Видео крутятся без звука, касание — со звуком
function snapHtml(s, wall = true) {
  const ratio = s.kind === 'video_note' ? 1 : s.w && s.h ? s.w / s.h : 0.8;
  const media = s.kind === 'photo'
    ? `<img src="${snapUrl(s)}" loading="lazy" alt="" data-zoom>`
    : `<video src="${snapUrl(s)}" muted loop playsinline autoplay preload="metadata" data-sound></video>`;
  const who = wall ? `<div class="who"><b>${esc(s.name || '🎅')}</b>${s.city ? ` · ${esc(s.city)}` : ''}</div>` : '';
  const heart = wall ? `<button class="heart ${s.hearted ? 'on' : ''}" data-heart="${s.id}" ${s.mine ? 'disabled' : ''}>♥ <span>${s.hearts || ''}</span></button>` : '';
  const more = wall && !s.mine ? `<button class="snapmore" data-report="${s.id}" aria-label="report">⋯</button>` : '';
  return `<figure class="snap ${s.kind}" data-snap="${s.id || ''}"><div class="frame" style="aspect-ratio:${ratio}">${media}</div>
    ${s.caption ? `<figcaption>${esc(s.caption)}</figcaption>` : ''}<div class="snapfoot">${who}${heart}${more}</div></figure>`;
}

// Сжимаем фото в телефоне до 1600 px — так оно быстро грузится и в Telegram, и на стене
async function shrink(file) {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((b) => ok(b || file), 'image/jpeg', 0.86));
}
async function uploadSnap(day, file, caption) {
  const headers = { 'content-type': 'image/jpeg' };
  if (inTelegram) headers.authorization = `tma ${tg.initData}`;
  else if (devId) headers.authorization = `dev ${devId}`;
  const res = await fetch(`${API}/api/advent/${day}/snap?caption=${encodeURIComponent(caption)}`, { method: 'POST', headers, body: await shrink(file) });
  const data = await res.json().catch(() => ({ error: 'server' }));
  if (!res.ok) throw Object.assign(new Error(data.error || 'server'), { code: data.error });
  return data;
}

SCREENS.day = async (d) => {
  const local = advNow();
  if (!DAYS[lang][d] || d > local) return go('advent', null, { replace: true });
  advMark(d);
  const D = DAYS[lang][d], task = isTask(d);
  let v = null;
  if (task) { loading(); v = await api('GET', `advent/${d}`).catch(() => null); }
  const canSend = v?.canSend;

  let wall = '';
  if (canSend) {
    const mine = v.mine ? `<div class="mine">${snapHtml(v.mine, false)}<p class="sub">${T.adventMine}</p></div>` : '';
    wall = `${mine}<p class="sub wallnote">${v.count ? T.adventSentCount(v.count) : T.adventFirst} ${T.adventOpensTomorrow}</p>`;
  } else if (v?.open) {
    wall = `<p class="label">${T.adventWall(v.wall.length)}</p>${v.wall.length ? `<div class="wall">${v.wall.map((s) => snapHtml(s)).join('')}</div>` : `<p class="sub">${T.adventWallEmpty}</p>`}`;
  } else if (task && v) {
    wall = `<p class="sub wallnote">${T.adventTooLate}</p>`;
  }
  const prev = d > ADVENT.first ? `<button class="btn soft small" data-go="${d - 1}">← ${d - 1}</button>` : '<span></span>';
  const next = d < Math.min(local, ADVENT.last) ? `<button class="btn soft small" data-go="${d + 1}">${d + 1} →</button>` : '<span></span>';
  const cta = canSend
    ? `<div class="btns" style="margin:0"><button class="btn red" id="sendPhoto">📸 ${v.mine ? T.adventReplace : T.adventPhoto}</button><button class="btn" id="sendCircle">🎥 ${T.adventCircle}</button></div><input type="file" id="snapFile" accept="image/*" hidden>`
    : D.link ? `<button class="btn" id="dlink">${esc(D.link[0])}</button>` : '';
  // У задания стена идёт сразу под условием, а подсказки «как снять» — ниже; у остального — просто содержимое
  sheet('advent', `<div class="dayhead" style="--c:${ADV_COLORS[d % ADV_COLORS.length]}"><div class="dayemoji">${D.emoji}</div><p class="eyebrow">${T.adventDate(d)} · ${KINDS[lang][D.kind]}</p></div>
    <h1>${esc(D.title)}</h1><p class="sub" style="text-align:left">${esc(D.lead)}</p>${D.alt ? `<p class="alt">${esc(D.alt)}</p>` : ''}
    ${task && v?.open ? wall + dayBodyHtml(D) : dayBodyHtml(D) + wall}<div class="daynav">${prev}${next}</div>`, cta, true);
  on('#dlink', () => openLink(D.link[1]));
  bindLinks();
  on('[data-go]', (e, el) => go('day', +el.dataset.go, { replace: true }));

  // Отправка фото: выбор из галереи или камера, подпись — по желанию
  on('#sendPhoto', () => $('#snapFile').click());
  $('#snapFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const caption = await promptBox(T.adventCaption);
    e.target.value = '';
    if (caption === null) return;
    loading();
    try { await uploadSnap(d, file, caption); haptic('success'); sfx('success'); celebrate(); toast(T.adventSent); show(); }
    catch (err) { document.querySelector('.loader')?.remove(); if (err.code === 'bot_blocked') askWriteAccess(true); fail(err); }
  });
  // Кружок пишется в чате с ботом: бот ждёт его час и кладёт на стену
  on('#sendCircle', async () => {
    try { const r = await api('POST', `advent/${d}/await`); openLink(`https://t.me/${r.bot}`); }
    catch (err) { if (err.code === 'bot_blocked') askWriteAccess(true); fail(err); }
  });

  // Стена: сердечки, жалобы, звук у видео, фото во весь экран
  on('[data-heart]', async (e, el) => {
    try {
      const r = await api('POST', `snap/${el.dataset.heart}/heart`);
      el.classList.toggle('on', r.hearted); el.querySelector('span').textContent = r.hearts || '';
      haptic(r.hearted ? 'medium' : 'light'); if (r.hearted) sfx('pick');
    } catch (err) { fail(err); }
  });
  on('[data-report]', async (e, el) => {
    if (!(await confirmBox(T.adventReport))) return;
    api('POST', `snap/${el.dataset.report}/report`).then(() => { el.closest('.snap').remove(); toast(T.reported); }, fail);
  });
  on('[data-sound]', (e, el) => {
    const on = el.muted;
    app.querySelectorAll('video').forEach((x) => { x.muted = true; });
    el.muted = !on; if (on) el.play();
  });
  on('[data-zoom]', (e, el) => {
    const box = document.createElement('div');
    box.className = 'lightbox';
    box.innerHTML = `<img src="${el.src}" alt="">`;
    box.onclick = () => box.remove();
    document.body.appendChild(box);
  });
};

// Касание предмета на острове: даём ему подпрыгнуть и только потом везём камеру в раздел
scene.onPick((id) => {
  if (current?.name !== 'home') return;
  haptic('medium');
  const w = me?.world;
  const to = { advent: ['advent'], world: ['circle', 'world'], ideas: ['ideas'], circles: ['circles'], how: ['how'], elves: ['elves'], letter: w?.status === 'open' ? ['letter', 'world'] : ['circles'] }[id];
  setTimeout(() => go(...to), 420);
});

// Осмотр сцены без интерфейса для работы над островом: ?shot=letter, ?shot=home и т. п. (только вне Telegram)
if (!inTelegram && params.get('shot')) {
  scene.shot(params.get('shot'), false);
  throw new Error('shot preview');
}

// ───── Разрешение боту писать ─────
// Кто открыл мини-апп по ссылке, не нажав «Старт» у бота, не получит ни напоминаний, ни вопросов Санты.
// Просим системным окном Telegram; после отказа — не чаще раза в три дня
const WRITE_KEY = 'santa:write-asked';
function askWriteAccess(force = false) {
  if (!inTelegram || !tg.requestWriteAccess || (!force && tg.initDataUnsafe?.user?.allows_write_to_pm)) return;
  if (!tg.isVersionAtLeast?.('6.9')) return;
  const asked = store.get(WRITE_KEY);
  if (!force && asked && Date.now() - asked < 3 * 86400e3) return;
  store.set(WRITE_KEY, Date.now());
  tg.requestWriteAccess((granted) => {
    if (granted) { haptic('success'); toast(T.writeThanks); }
  });
}

// ───── Первый вход: пролёт к острову и тур ─────
const TOUR_KEY = 'santa:tour';
const markTour = () => {
  store.set(TOUR_KEY, 1);
  try { tg?.CloudStorage?.setItem(TOUR_KEY, '1'); } catch {}
};
// Был ли тур: на этом устройстве или (через облако Telegram) на другом
const tourSeen = () => new Promise((resolve) => {
  if (store.get(TOUR_KEY)) return resolve(true);
  try {
    if (!tg?.CloudStorage) return resolve(false);
    tg.CloudStorage.getItem(TOUR_KEY, (err, v) => resolve(!err && v === '1'));
    setTimeout(() => resolve(false), 1500);
  } catch { resolve(false); }
});

// Тур: камера подлетает к каждому предмету, внизу карточка с пояснением
let touring = false;
async function startTour() {
  if (touring) return;
  touring = true;
  try { me ||= await api('GET', 'me'); } catch {}
  const w = me?.world;
  const steps = [
    { shot: 'home', title: T.t1, text: T.t1s },
    { shot: 'letter', title: T.t2, text: T.t2s },
    { shot: 'home', title: T.t3, text: T.t3s(w ? date(w.draw_at) : '') },
    { shot: 'ideas', title: T.t4, text: T.t4s(w ? date(w.gift_by) : '') },
    { shot: 'circle', title: T.t5, text: T.t5s },
    { shot: 'how', title: T.t6, text: T.t6s },
    { shot: 'home', title: T.t7, text: T.t7s, last: true },
  ];
  let i = 0;
  document.body.classList.add('touring');
  scene.tour(true);
  const box = document.createElement('div');
  box.id = 'coach';
  document.body.appendChild(box);
  const end = (then) => {
    markTour();
    setTimeout(askWriteAccess, 600);
    touring = false;
    box.classList.add('gone');
    setTimeout(() => box.remove(), 500);
    document.body.classList.remove('touring');
    scene.tour(false);
    scene.shot('home', false);
    then?.();
  };
  const render = () => {
    const st = steps[i];
    scene.shot(st.shot, st.shot !== 'home');
    box.innerHTML = `<div class="dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('')}</div>
      <h2>${st.title}</h2><p>${st.text}</p>
      <div class="btns">${st.last
        ? `<button class="btn soft" id="tskip">${T.tourLook}</button><button class="btn red" id="tgo">${me?.world?.card || me?.world?.status !== 'open' ? T.tourDone : T.write}</button>`
        : `<button class="btn soft" id="tskip">${T.tourSkip}</button><button class="btn" id="tnext">${T.next}</button>`}</div>`;
    box.classList.remove('in');
    void box.offsetWidth;
    box.classList.add('in');
    frost(box, 31 + i * 7);
    box.querySelector('#tnext')?.addEventListener('click', () => { i++; render(); });
    box.querySelector('#tskip').addEventListener('click', () => end());
    box.querySelector('#tgo')?.addEventListener('click', () => end(() => {
      if (me?.world?.status === 'open' && !me.world.card) go('letter', 'world');
    }));
  };
  render();
}

// ───── Старт ─────
// startapp из ссылки t.me/бот?startapp=… или ?go=… из кнопки бота
const start = tg?.initDataUnsafe?.start_param || params.get('go') || 'home';
const m = /^([cp])_(\w+)$/.exec(start);
if (m) { history.push({ name: 'home' }); go(m[1] === 'p' ? 'pair' : 'circle', m[1] === 'p' ? +m[2] : m[2], { replace: true }); setTimeout(askWriteAccess, 1600); }
else if (/^advent(_\d+)?$/.test(start)) { history.push({ name: 'home' }); if (start === 'advent') go('advent', null, { replace: true }); else { history.push({ name: 'advent' }); go('day', +start.slice(7), { replace: true }); } }
else if (['elves', 'new', 'ideas', 'circles'].includes(start)) { history.push({ name: 'home' }); go(start, null, { replace: true }); }
else {
  go('home');
  // Первый вход: остров далеко внизу, камера подлетает к нему, затем тур
  tourSeen().then((seen) => {
    if (seen) return setTimeout(askWriteAccess, 1600);
    document.body.classList.add('touring');
    scene.intro(5600).then(() => setTimeout(startTour, 300));
  });
}
