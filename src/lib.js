// Чистые функции без хранилища: подпись initData, жеребьёвка, кодовые имена, проверка писем.
const enc = new TextEncoder();

// ───── Форматы подарков ─────
// Одни и те же id описывают и то, что человек хочет получить, и то, что Санта умеет делать.
// По пересечению жеребьёвка подбирает пары, а приложение показывает Санте подходящие инструкции.
export const FORMATS = ['video', 'song', 'quest', 'letter', 'poem', 'art', 'comic', 'playlist', 'tale', 'game', 'zine', 'animation', 'map', 'surprise',
  'stickers', 'podcast', 'film', 'advent', 'future', 'wallpaper', 'pixel', 'puzzle', 'lesson', 'bot', 'collage', 'forecast', 'dance', 'selection'];

// ───── Кодовые имена ─────
// В переписке до вскрытия подарка подопечный для Санты — «Мятный Пряник», а не имя из Telegram.
// Индексы общие для ru и en, поэтому имя одно и то же на обоих языках.
const ADJ = {
  ru: ['Мятный', 'Карамельный', 'Имбирный', 'Ванильный', 'Хрустальный', 'Снежный', 'Коричный', 'Медовый', 'Вишнёвый', 'Звёздный', 'Пломбирный', 'Лунный', 'Шоколадный', 'Облачный', 'Ледяной', 'Апельсиновый'],
  en: ['Minty', 'Caramel', 'Ginger', 'Vanilla', 'Crystal', 'Snowy', 'Cinnamon', 'Honey', 'Cherry', 'Starry', 'Sundae', 'Lunar', 'Cocoa', 'Cloudy', 'Frosty', 'Orange'],
};
const NOUN = {
  ru: ['Пряник', 'Олень', 'Филин', 'Лис', 'Енот', 'Барсук', 'Кит', 'Снегирь', 'Пингвин', 'Медведь', 'Ёжик', 'Тюлень', 'Кролик', 'Леденец', 'Бублик', 'Зефир'],
  en: ['Gingerbread', 'Reindeer', 'Owl', 'Fox', 'Raccoon', 'Badger', 'Whale', 'Bullfinch', 'Penguin', 'Bear', 'Hedgehog', 'Seal', 'Bunny', 'Lollipop', 'Bagel', 'Marshmallow'],
};
export const CODES = ADJ.ru.length * NOUN.ru.length;
export const codename = (code, lang) => {
  const l = lang === 'ru' ? 'ru' : 'en';
  return `${ADJ[l][code % 16]} ${NOUN[l][Math.floor(code / 16) % 16]}`;
};

export const langOf = (user) => (/^(ru|uk|be|kk)/.test(user?.language_code || '') ? 'ru' : 'en');
export const displayName = (u) => [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 64) || 'Аноним';

// ───── initData мини-аппа ─────
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return crypto.subtle.sign('HMAC', k, typeof data === 'string' ? enc.encode(data) : data);
}
const same = (a, b) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export async function signInitData(fields, token) {
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('\n');
  return hex(await hmac(await hmac(enc.encode('WebAppData'), token), check));
}

// Пользователь из initData или null, если подпись чужая или ей больше суток
export async function verifyInitData(initData, token, now = Date.now() / 1000, maxAge = 86400) {
  if (!initData || !token) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;
  const fields = {};
  for (const [k, v] of params) if (k !== 'hash') fields[k] = v;
  if (!same(await signInitData(fields, token), hash)) return null;
  if (!Number(fields.auth_date) || now - Number(fields.auth_date) > maxAge) return null;
  try {
    const user = JSON.parse(fields.user);
    return user && Number.isSafeInteger(user.id) ? user : null;
  } catch {
    return null;
  }
}

// ───── Письмо Санте ─────
const text = (v, max) => String(v ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const pick = (list) => [...new Set((Array.isArray(list) ? list : []).filter((f) => FORMATS.includes(f)))];

// Возвращает очищенное письмо или код ошибки
export function cleanCard(input) {
  const card = {
    wish: text(input?.wish, 1200),
    likes: text(input?.likes, 600),
    avoid: text(input?.avoid, 400),
    formats: pick(input?.formats),
    skills: pick(input?.skills),
    about: cleanAbout(input?.about),
  };
  if (card.wish.length < 20) return { error: 'wish_short' };
  if (!card.formats.length) return { error: 'no_formats' };
  if (!card.skills.length) return { error: 'no_skills' };
  return { card };
}

export const cleanText = text;

// Анкета «о себе»: всё, что поможет Санте придумать подарок именно для этого человека. Поля необязательные
export const ABOUT = { name: 60, city: 80, work: 200, music: 400, watch: 400, joys: 400, year: 800, dream: 400, friends: 600, links: 600 };
export function cleanAbout(input) {
  const out = {};
  for (const [k, max] of Object.entries(ABOUT)) {
    const v = text(input?.[k], max);
    if (v) out[k] = v;
  }
  return out;
}

// Ссылка в подарке: только http(s), без javascript: и прочего
export function cleanLink(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    return url.href.slice(0, 500);
  } catch {
    return null;
  }
}

// ───── Жеребьёвка ─────
// Детерминированный генератор, чтобы тесты были повторяемыми; в бою сид случайный
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const shuffle = (list, rand) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Насколько Санта подходит подопечному: сколько форматов из письма он умеет делать
export const fit = (santa, ward) => santa.skills.filter((s) => ward.formats.includes(s) || ward.formats.includes('surprise')).length;

// Все участники встают в одно кольцо: каждый дарит следующему. При трёх и больше людях никто не дарит сам себе
// и не бывает пары «я тебе, ты мне», поэтому угадать Санту по своему подопечному нельзя.
// Из нескольких случайных колец берём то, где Санты лучше всего попадают в желания подопечных.
export function drawRing(members, rand = Math.random, tries = 64) {
  if (members.length < 3) return null;
  let best = null, bestScore = -1;
  for (let t = 0; t < tries; t++) {
    const ring = shuffle(members, rand);
    let score = 0;
    for (let i = 0; i < ring.length; i++) score += fit(ring[i], ring[(i + 1) % ring.length]);
    if (score > bestScore) {
      best = ring;
      bestScore = score;
    }
  }
  return best.map((m, i) => [m.id, best[(i + 1) % best.length].id]);
}

// Общий круг делится по языку письма, чтобы Санта и подопечный понимали друг друга.
// Языковая группа меньше трёх человек присоединяется к самой большой.
export function drawWorld(members, rand = Math.random) {
  const groups = {};
  for (const m of members) (groups[m.lang] ||= []).push(m);
  const keys = Object.keys(groups).sort((a, b) => groups[b].length - groups[a].length);
  for (const k of keys.slice(1)) {
    if (groups[k].length < 3) {
      groups[keys[0]].push(...groups[k]);
      delete groups[k];
    }
  }
  return Object.values(groups).flatMap((g) => drawRing(g, rand) || []);
}

// ───── Прочее ─────
export const newId = (n = 8) => {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return [...a].map((b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
};

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Медиа из сообщения боту: тип и file_id, по ним бот потом отправит файл подопечному от своего имени
export function mediaOf(msg) {
  for (const type of ['video', 'audio', 'voice', 'video_note', 'animation', 'document']) {
    if (msg[type]?.file_id) return { type, file: msg[type].file_id, name: msg[type].file_name || msg[type].title || '' };
  }
  if (msg.photo?.length) return { type: 'photo', file: msg.photo[msg.photo.length - 1].file_id, name: '' };
  return null;
}
