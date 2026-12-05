// Вся игра живёт в одном Durable Object с SQLite: круги, письма, пары, подарки, анонимный чат и очередь сообщений бота.
import { DurableObject } from 'cloudflare:workers';
import { CODES, cleanCard, cleanLink, cleanText, codename as codenameOf, displayName, drawRing, drawWorld, langOf, mediaOf } from './lib.js';
import { TEXT, date as dateText } from './text.js';
import { DAY, JOIN_DEBOUNCE, NEWS, PROGRESS_EVERY, WORLD_LIVE_LIMIT, digestKey, drawReminder, intro } from './news.js';
import { ADVENT_TEXT, TASK_DAYS, TEASE, adventDay, adventDue } from './advent.js';
import HTML_RU from './widget.html';
import HTML_EN from './widget.en.html';

const WIDGETS = { ru: HTML_RU, en: HTML_EN };
const SEND_PER_TICK = 25; // Telegram пропускает около 30 сообщений в секунду от бота

export async function tg(env, method, params) {
  const res = await fetch(`${env.TG_API || 'https://api.telegram.org'}/bot${env.BOT_TOKEN}${env.TEST_ENV === '1' ? '/test' : ''}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = await res.json();
  if (!json.ok) {
    const e = new Error(`${method}: ${json.description}`);
    e.code = json.error_code;
    e.retry = json.parameters?.retry_after;
    throw e;
  }
  return json.result;
}

class ApiError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}
const fail = (status, code) => { throw new ApiError(status, code); };
const parse = (s, fallback) => { try { return JSON.parse(s); } catch { return fallback; } };

// Таблицы:
//   users    id, name, username, lang, joined
//   circles  id ('world' — общий круг), name, owner, chat (группа, если круг заведён в чате), draw_at, gift_by, status (open | drawn)
//   members  circle, user, письмо (wish, likes, avoid, formats, skills), joined
//   pairs    id, circle, santa, ward, code (кодовое имя подопечного), status (active | delivered | opened | orphan), progress 0–3,
//            reminded (битовая маска напоминаний), dropped (кто отказался — ему не вернём), delivered_at, opened_at, thanks
//   items    подарок: pair, kind (note | link | media), title, body, type и file — для медиа, которые бот перешлёт от своего имени
//   messages анонимный чат пары: pair, role (s — Санта, w — подопечный), text, at
//   relay    сообщения бота с текстом из чата: ответ на них уходит в ту же пару
//   chats    сообщения с виджетом: chat, msg, circle
//   outbox   очередь сообщений бота, отправляется в такте не быстрее лимита Telegram
//   kv       прочее: ник бота, режим «следующий файл — в подарок» и т. п.
export class Santa extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    const s = (q) => this.sql.exec(q);
    s(`CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT, lang TEXT NOT NULL DEFAULT 'en', joined INTEGER NOT NULL)`);
    s(`CREATE TABLE IF NOT EXISTS circles (id TEXT PRIMARY KEY, name TEXT NOT NULL, owner INTEGER, chat INTEGER, draw_at INTEGER NOT NULL,
      gift_by INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open', created INTEGER NOT NULL)`);
    s('CREATE UNIQUE INDEX IF NOT EXISTS circles_chat ON circles (chat) WHERE chat IS NOT NULL');
    s(`CREATE TABLE IF NOT EXISTS members (circle TEXT NOT NULL, user INTEGER NOT NULL, wish TEXT NOT NULL, likes TEXT NOT NULL, avoid TEXT NOT NULL,
      formats TEXT NOT NULL, skills TEXT NOT NULL, joined INTEGER NOT NULL, PRIMARY KEY (circle, user))`);
    s('CREATE INDEX IF NOT EXISTS members_user ON members (user)');
    s(`CREATE TABLE IF NOT EXISTS pairs (id INTEGER PRIMARY KEY AUTOINCREMENT, circle TEXT NOT NULL, santa INTEGER, ward INTEGER NOT NULL, code INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active', progress INTEGER NOT NULL DEFAULT 0, reminded INTEGER NOT NULL DEFAULT 0, dropped TEXT NOT NULL DEFAULT '[]',
      delivered_at INTEGER, opened_at INTEGER, thanks TEXT, created INTEGER NOT NULL)`);
    s('CREATE INDEX IF NOT EXISTS pairs_santa ON pairs (santa)');
    s('CREATE INDEX IF NOT EXISTS pairs_ward ON pairs (ward)');
    s('CREATE INDEX IF NOT EXISTS pairs_circle ON pairs (circle, status)');
    s(`CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, pair INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', type TEXT, file TEXT, created INTEGER NOT NULL)`);
    s('CREATE INDEX IF NOT EXISTS items_pair ON items (pair)');
    s('CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, pair INTEGER NOT NULL, role TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL)');
    s('CREATE INDEX IF NOT EXISTS messages_pair ON messages (pair)');
    s('CREATE TABLE IF NOT EXISTS relay (chat INTEGER NOT NULL, msg INTEGER NOT NULL, pair INTEGER NOT NULL, role TEXT NOT NULL, PRIMARY KEY (chat, msg))');
    s('CREATE TABLE IF NOT EXISTS chats (chat INTEGER NOT NULL, msg INTEGER NOT NULL, circle TEXT NOT NULL, lang TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (chat, msg))');
    s('CREATE TABLE IF NOT EXISTS outbox (id INTEGER PRIMARY KEY AUTOINCREMENT, method TEXT NOT NULL, params TEXT NOT NULL, relay TEXT, tries INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)');
    s('CREATE TABLE IF NOT EXISTS reports (pair INTEGER NOT NULL, by INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (pair, by))');
    s('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)');
    // Очередь на новую жеребьёвку: кто ждёт нового подопечного в круге
    s('CREATE TABLE IF NOT EXISTS queue (circle TEXT NOT NULL, user INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (circle, user))');
    // Адвент-календарь: фото участников по дням (одно на человека в день) и их сердечки/жалобы
    s('CREATE TABLE IF NOT EXISTS snaps (id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER NOT NULL, user INTEGER NOT NULL, key TEXT NOT NULL UNIQUE, file TEXT NOT NULL, kind TEXT NOT NULL DEFAULT \'photo\', w INTEGER, h INTEGER, caption TEXT, at INTEGER NOT NULL, hearts INTEGER NOT NULL DEFAULT 0, reports INTEGER NOT NULL DEFAULT 0, UNIQUE (day, user))');
    s('CREATE TABLE IF NOT EXISTS marks (snap INTEGER NOT NULL, user INTEGER NOT NULL, kind TEXT NOT NULL, PRIMARY KEY (snap, user, kind))');
    // Новые колонки: аватарка, анкета «о себе», подписал ли Санта подарок своим именем
    for (const q of ['ALTER TABLE users ADD COLUMN photo TEXT', "ALTER TABLE members ADD COLUMN about TEXT NOT NULL DEFAULT '{}'", 'ALTER TABLE pairs ADD COLUMN signed INTEGER NOT NULL DEFAULT 0',
      // announced = 0: о новичке ещё не рассказали остальным; muted = 1: человек выключил общие рассылки
      'ALTER TABLE members ADD COLUMN announced INTEGER NOT NULL DEFAULT 1', 'ALTER TABLE users ADD COLUMN muted INTEGER NOT NULL DEFAULT 0']) {
      try { s(q); } catch {}
    }
  }

  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  get(k) { return this.one('SELECT v FROM kv WHERE k = ?', k)?.v; }
  set(k, v) { v == null ? this.sql.exec('DELETE FROM kv WHERE k = ?', k) : this.sql.exec('INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v', k, String(v)); }

  async bot() {
    let name = this.get('bot');
    if (!name) {
      name = this.env.BOT_USERNAME || (await tg(this.env, 'getMe')).username;
      this.set('bot', name);
    }
    return name;
  }
  appLink(bot, start) { return `https://t.me/${bot}?startapp=${start}`; }

  // ───── Люди и круги ─────

  seen(u) {
    if (!u || u.is_bot) return null;
    this.sql.exec(
      `INSERT INTO users (id, name, username, lang, joined, photo) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, username = excluded.username, lang = excluded.lang, photo = COALESCE(excluded.photo, photo)`,
      u.id, displayName(u), u.username || null, langOf(u), Date.now(), u.photo_url || null,
    );
    return this.one('SELECT * FROM users WHERE id = ?', u.id);
  }

  // Общий круг создаётся сам, сроки берутся из настроек воркера
  world() {
    let c = this.one("SELECT * FROM circles WHERE id = 'world'");
    if (!c) {
      const draw = Date.parse(this.env.WORLD_DRAW) || Date.now() + 14 * DAY;
      const gift = Date.parse(this.env.WORLD_GIFT_BY) || draw + 14 * DAY;
      this.sql.exec("INSERT INTO circles (id, name, draw_at, gift_by, created) VALUES ('world', ?, ?, ?, ?)", 'world', draw, gift, Date.now());
      c = this.one("SELECT * FROM circles WHERE id = 'world'");
    }
    return c;
  }

  circle(id) {
    if (id === 'world') return this.world();
    return this.one('SELECT * FROM circles WHERE id = ?', id) || fail(404, 'no_circle');
  }

  circleView(c, me) {
    const count = this.one('SELECT COUNT(*) AS n FROM members WHERE circle = ?', c.id).n;
    const stat = this.one(`SELECT SUM(status IN ('delivered', 'opened')) AS d, SUM(status = 'opened') AS o, COUNT(*) AS n FROM pairs WHERE circle = ?`, c.id);
    const mine = me && this.one('SELECT * FROM members WHERE circle = ? AND user = ?', c.id, me);
    return {
      id: c.id, name: c.name, world: c.id === 'world', owner: !!me && c.owner === me, draw_at: c.draw_at, gift_by: c.gift_by, status: c.status,
      count, pairs: stat.n || 0, delivered: stat.d || 0, opened: stat.o || 0,
      queued: !!me && !!this.one('SELECT 1 FROM queue WHERE circle = ? AND user = ?', c.id, me),
      santa_active: !!me && !!this.one("SELECT 1 FROM pairs WHERE circle = ? AND santa = ? AND status = 'active'", c.id, me),
      card: mine ? { wish: mine.wish, likes: mine.likes, avoid: mine.avoid, formats: parse(mine.formats, []), skills: parse(mine.skills, []), about: parse(mine.about, {}) } : null,
    };
  }

  // Участники круга для гирлянды: только цвет и первая буква. В общем круге — ни имён, ни букв
  faces(c) {
    const rows = this.all('SELECT u.id, u.name FROM members m JOIN users u ON u.id = m.user WHERE m.circle = ? ORDER BY m.joined LIMIT 60', c.id);
    return rows.map((r) => (c.id === 'world' ? [r.id % 360] : [r.id % 360, [...r.name][0]?.toUpperCase() || '?', r.name]));
  }

  pairOf(id, me) {
    const p = this.one('SELECT * FROM pairs WHERE id = ?', id) || fail(404, 'no_pair');
    const role = p.santa === me ? 'santa' : p.ward === me ? 'ward' : fail(403, 'not_yours');
    return { p, role };
  }

  pairView(p, role, lang) {
    const c = this.circle(p.circle);
    const opened = p.status === 'opened';
    // Санта знает, кому дарит: имя, ник, аватарку и всю анкету. Подопечный Санту не знает — только если тот подписал подарок
    const view = {
      id: p.id, role, status: p.status, progress: p.progress, code: p.code, name: role === 'santa' ? this.wardName(p) : '', signed: !!p.signed,
      circle: { id: c.id, name: c.name, world: c.id === 'world', gift_by: c.gift_by },
      delivered_at: p.delivered_at, opened_at: p.opened_at, thanks: p.thanks,
      messages: this.all('SELECT id, role, text, at FROM messages WHERE pair = ? ORDER BY id', p.id),
    };
    if (role === 'santa') {
      const w = this.one('SELECT * FROM members WHERE circle = ? AND user = ?', p.circle, p.ward);
      view.letter = w && { wish: w.wish, likes: w.likes, avoid: w.avoid, formats: parse(w.formats, []), about: parse(w.about, {}) };
      const u = this.one('SELECT name, username, photo FROM users WHERE id = ?', p.ward);
      view.ward = u && { name: u.name, username: u.username, photo: u.photo };
    }
    if (role === 'santa' || opened) {
      view.items = this.all('SELECT id, kind, title, body, type FROM items WHERE pair = ? ORDER BY id', p.id);
    }
    if (opened && role === 'ward' && p.signed) {
      const other = this.one('SELECT name, username FROM users WHERE id = ?', p.santa);
      view.reveal = other && { name: other.name, username: other.username };
    }
    return view;
  }

  // ───── API мини-аппа ─────

  // Сегодняшний день адвента; в локальной разработке можно подменить (ADVENT_TODAY в .dev.vars)
  adventToday() {
    return this.env.DEV === '1' && this.env.ADVENT_TODAY ? Number(this.env.ADVENT_TODAY) : adventDay(Date.now());
  }

  // Кладёт снимок или кружок на стену дня; у человека на стене одна работа в день — новая заменяет прежнюю
  putSnap(me, day, kind, file, w, h, caption) {
    const key = [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const old = this.one('SELECT id FROM snaps WHERE day = ? AND user = ?', day, me);
    if (old) { this.sql.exec('DELETE FROM marks WHERE snap = ?', old.id); this.sql.exec('DELETE FROM snaps WHERE id = ?', old.id); }
    this.sql.exec('INSERT INTO snaps (day, user, key, file, kind, w, h, caption, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', day, me, key, file, kind, w || 0, h || 0, cleanText(caption || '', 200), Date.now());
    return key;
  }

  // Фото со стены адвента — по секретному ключу, без авторизации (их показывают обычные <img>). Файл берём у Telegram
  async snapPhoto(key) {
    const s = this.one('SELECT file, kind FROM snaps WHERE key = ?', String(key));
    if (!s) return null;
    const f = await tg(this.env, 'getFile', { file_id: s.file }).catch(() => null);
    if (!f?.file_path) return null;
    const res = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/file/bot${this.env.BOT_TOKEN}/${f.file_path}`);
    return res.ok ? { bytes: await res.arrayBuffer(), type: s.kind === 'photo' ? 'image/jpeg' : 'video/mp4' } : null;
  }

  async api(tgUser, method, path, body) {
    try {
      const user = this.seen(tgUser);
      const data = await this.route(user, method, path.split('/').filter(Boolean), body || {});
      return { status: 200, data };
    } catch (e) {
      if (e instanceof ApiError) return { status: e.status, data: { error: e.message } };
      console.error(e);
      return { status: 500, data: { error: 'server' } };
    }
  }

  async route(user, method, [a, b, c, d], body) {
    const me = user.id, t = TEXT[user.lang];
    await this.wake(5000);

    // ───── Адвент-календарь: задание дня и общая стена ─────
    // Сегодня фото можно прислать; стена дня открывается назавтра (по Москве). Чужие фото — только на открытой стене
    if (a === 'advent') {
      const day = Number(b), today = this.adventToday();
      if (!(day >= 5 && day <= 31) || day > today) fail(404, 'closed');
      if (method === 'GET' && !c) {
        const mine = this.one('SELECT key, kind, caption, w, h FROM snaps WHERE day = ? AND user = ?', day, me);
        const count = this.one('SELECT COUNT(*) AS n FROM snaps WHERE day = ? AND reports < 3', day).n;
        const open = day < today;
        const wall = open ? this.all(
          `SELECT s.id, s.key, s.kind, s.w, s.h, s.caption, s.hearts, s.user, u.name, m.about,
             EXISTS (SELECT 1 FROM marks k WHERE k.snap = s.id AND k.user = ? AND k.kind = 'heart') AS hearted
           FROM snaps s JOIN users u ON u.id = s.user LEFT JOIN members m ON m.user = s.user AND m.circle = 'world'
           WHERE s.day = ? AND (s.reports < 3 OR s.user = ?) AND NOT EXISTS (SELECT 1 FROM marks k WHERE k.snap = s.id AND k.user = ? AND k.kind = 'report')
           ORDER BY s.user = ? DESC, s.hearts DESC, s.at DESC LIMIT 300`, me, day, me, me, me,
        ).map((r) => {
          const about = parse(r.about, {}) || {};
          return { id: r.id, key: r.key, kind: r.kind, w: r.w, h: r.h, caption: r.caption || '', hearts: r.hearts, hearted: !!r.hearted, mine: r.user === me, name: (about.name || r.name || '').trim(), city: (about.city || '').trim() };
        }) : null;
        const task = TASK_DAYS.includes(day);
        return { day, today, task, canSend: task && day === today, open: task && open, count, mine, wall: task ? wall : null };
      }
      if (method === 'POST' && c === 'snap') {
        if (day !== today || !TASK_DAYS.includes(day)) fail(409, 'closed');
        const bytes = body.bytes;
        if (!bytes || bytes.byteLength < 1000 || bytes.byteLength > 8_000_000) fail(400, 'bad_photo');
        const caption = cleanText(body.caption || '', 200);
        const form = new FormData();
        form.append('chat_id', String(me));
        form.append('photo', new Blob([bytes], { type: 'image/jpeg' }), 'snap.jpg');
        form.append('caption', (ADVENT_TEXT[user.lang] || ADVENT_TEXT.ru).sent(day));
        const res = await fetch(`${this.env.TG_API || 'https://api.telegram.org'}/bot${this.env.BOT_TOKEN}/sendPhoto`, { method: 'POST', body: form }).then((r) => r.json()).catch(() => null);
        if (!res?.ok) fail(res?.error_code === 403 ? 403 : 502, res?.error_code === 403 ? 'bot_blocked' : 'server');
        const size = res.result.photo.at(-1);
        return { ok: true, key: this.putSnap(me, day, 'photo', size.file_id, size.width, size.height, caption) };
      }
      // «Записать кружок»: бот ждёт кружок, фото или видео в чате и кладёт его на стену дня
      if (method === 'POST' && c === 'await') {
        if (day !== today || !TASK_DAYS.includes(day)) fail(409, 'closed');
        this.set(`wall:${me}`, `${day}:${Date.now()}`);
        await tg(this.env, 'sendMessage', { chat_id: me, text: (ADVENT_TEXT[user.lang] || ADVENT_TEXT.ru).ask(day), parse_mode: 'HTML' }).catch(() => fail(403, 'bot_blocked'));
        return { ok: true, bot: await this.bot() };
      }
      if (method === 'POST' && c === 'delete') {
        const s = this.one('SELECT id FROM snaps WHERE day = ? AND user = ?', day, me);
        if (s) { this.sql.exec('DELETE FROM marks WHERE snap = ?', s.id); this.sql.exec('DELETE FROM snaps WHERE id = ?', s.id); }
        return { ok: true };
      }
      fail(404, 'not_found');
    }
    if (a === 'snap' && method === 'POST') {
      const s = this.one('SELECT * FROM snaps WHERE id = ?', Number(b));
      if (!s) fail(404, 'not_found');
      if (c === 'heart') {
        if (s.user === me) fail(400, 'own');
        const had = this.one("SELECT 1 FROM marks WHERE snap = ? AND user = ? AND kind = 'heart'", s.id, me);
        if (had) this.sql.exec("DELETE FROM marks WHERE snap = ? AND user = ? AND kind = 'heart'", s.id, me);
        else this.sql.exec("INSERT INTO marks (snap, user, kind) VALUES (?, ?, 'heart')", s.id, me);
        this.sql.exec("UPDATE snaps SET hearts = (SELECT COUNT(*) FROM marks WHERE snap = ? AND kind = 'heart') WHERE id = ?", s.id, s.id);
        return { hearts: this.one('SELECT hearts FROM snaps WHERE id = ?', s.id).hearts, hearted: !had };
      }
      // Жалоба прячет фото у пожаловавшегося сразу, а после трёх жалоб — у всех
      if (c === 'report') {
        if (this.sql.exec("INSERT OR IGNORE INTO marks (snap, user, kind) VALUES (?, ?, 'report')", s.id, me).rowsWritten) {
          this.sql.exec('UPDATE snaps SET reports = reports + 1 WHERE id = ?', s.id);
        }
        return { ok: true };
      }
      fail(404, 'not_found');
    }

    if (method === 'GET' && a === 'me') {
      const world = this.world();
      const circles = this.all('SELECT c.* FROM circles c JOIN members m ON m.circle = c.id WHERE m.user = ? AND c.id != ? ORDER BY m.joined DESC', me, 'world');
      const asSanta = this.all("SELECT * FROM pairs WHERE santa = ? AND status != 'orphan' ORDER BY id DESC", me);
      const asWard = this.all('SELECT * FROM pairs WHERE ward = ? ORDER BY id DESC', me);
      const name = (id) => this.one('SELECT name FROM circles WHERE id = ?', id)?.name;
      const brief = (p, role) => ({ id: p.id, role, circle: p.circle, circle_name: name(p.circle), code: p.code, name: role === 'santa' ? this.wardName(p) : '', status: p.status, progress: p.progress });
      return {
        user: { id: me, name: user.name, username: user.username, lang: user.lang },
        bot: await this.bot(),
        world: this.circleView(world, me),
        circles: circles.map((x) => this.circleView(x, me)),
        santa: asSanta.map((p) => brief(p, 'santa')),
        ward: asWard.map((p) => brief(p, 'ward')),
        orphans: this.orphansFor(me).length,
        now: Date.now(),
      };
    }

    if (a === 'circle') {
      if (method === 'POST' && !b) {
        const name = cleanText(body.name, 48);
        if (name.length < 2) fail(400, 'name');
        if (this.one('SELECT COUNT(*) AS n FROM circles WHERE owner = ?', me).n >= 10) fail(429, 'too_many');
        const draw = Number(body.draw_at), gift = Number(body.gift_by);
        if (!(draw > Date.now() - 60_000 && draw < Date.now() + 120 * DAY)) fail(400, 'draw_at');
        if (!(gift > draw + DAY / 2 && gift < draw + 120 * DAY)) fail(400, 'gift_by');
        const id = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
        this.sql.exec('INSERT INTO circles (id, name, owner, draw_at, gift_by, created) VALUES (?, ?, ?, ?, ?, ?)', id, name, me, draw, gift, Date.now());
        return { id };
      }
      const circle = this.circle(b);
      if (method === 'GET' && !c) {
        return { ...this.circleView(circle, me), faces: this.faces(circle), link: this.appLink(await this.bot(), `c_${circle.id}`) };
      }
      const member = this.one('SELECT 1 FROM members WHERE circle = ? AND user = ?', circle.id, me);
      if (method === 'POST' && (c === 'join' || c === 'card')) {
        if (circle.status !== 'open') fail(409, 'closed');
        if (!user.username) fail(400, 'no_username');
        const { card, error } = cleanCard(body.card);
        if (error) fail(400, error);
        const f = JSON.stringify(card.formats), s = JSON.stringify(card.skills), ab = JSON.stringify(card.about);
        const first = !this.one('SELECT 1 FROM members WHERE circle = ? AND user = ?', circle.id, me);
        this.sql.exec(
          `INSERT INTO members (circle, user, wish, likes, avoid, formats, skills, about, joined, announced) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
           ON CONFLICT (circle, user) DO UPDATE SET wish = excluded.wish, likes = excluded.likes, avoid = excluded.avoid, formats = excluded.formats, skills = excluded.skills, about = excluded.about`,
          circle.id, me, card.wish, card.likes, card.avoid, f, s, ab, Date.now(),
        );
        if (first) this.welcome(circle, user);
        this.dirty(circle.id);
        return this.circleView(circle, me);
      }
      // Готовое сообщение-приглашение: картинка, подпись с форматированием и кнопка «Участвовать».
      // Telegram хранит его, а мини-апп открывает выбор чата (WebApp.shareMessage) — сообщение уходит от человека
      if (method === 'POST' && c === 'share') {
        if (circle.status !== 'open') fail(409, 'closed');
        const T = TEXT[user.lang];
        const text = cleanText(body.text, 600) || '';
        const count = this.one('SELECT COUNT(*) AS n FROM members WHERE circle = ?', circle.id).n;
        const photo = new URL('invite.jpg', this.env.WEB_URL).href;
        const res = await tg(this.env, 'savePreparedInlineMessage', {
          user_id: me,
          result: {
            type: 'photo', id: crypto.randomUUID().replace(/-/g, '').slice(0, 32), photo_url: photo, thumbnail_url: photo,
            caption: T.inviteCaption(circle, count, text, dateText(circle.draw_at, user.lang), dateText(circle.gift_by, user.lang)), parse_mode: 'HTML',
            reply_markup: { inline_keyboard: [[{ text: T.join, url: this.appLink(await this.bot(), `c_${circle.id}`) }]] },
          },
          allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
        });
        return { id: res.id };
      }

      // Очередь на новую жеребьёвку: для участника круга без подопечного после жеребьёвки
      if (method === 'POST' && (c === 'queue' || c === 'unqueue')) {
        if (circle.status !== 'drawn') fail(409, 'not_drawn');
        if (!member) fail(403, 'not_member');
        if (c === 'unqueue') this.sql.exec('DELETE FROM queue WHERE circle = ? AND user = ?', circle.id, me);
        else {
          if (this.one("SELECT 1 FROM pairs WHERE circle = ? AND santa = ? AND status = 'active'", circle.id, me)) fail(409, 'has_ward');
          this.sql.exec('INSERT OR IGNORE INTO queue (circle, user, at) VALUES (?, ?, ?)', circle.id, me, Date.now());
          this.matchQueue();
        }
        return this.circleView(this.circle(circle.id), me);
      }

      if (method === 'POST' && c === 'leave') {
        if (circle.status !== 'open') fail(409, 'closed');
        this.sql.exec('DELETE FROM members WHERE circle = ? AND user = ?', circle.id, me);
        this.dirty(circle.id);
        return { ok: true };
      }
      if (method === 'POST' && c === 'draw') {
        if (circle.owner !== me) fail(403, 'not_owner');
        if (circle.status !== 'open') fail(409, 'closed');
        if (!this.drawCircle(circle)) fail(409, 'few');
        return this.circleView(this.circle(circle.id), me);
      }
      if (method === 'POST' && c === 'edit') {
        if (circle.owner !== me) fail(403, 'not_owner');
        const name = cleanText(body.name || circle.name, 48);
        const gift = Number(body.gift_by) || circle.gift_by;
        const draw = circle.status === 'open' ? Number(body.draw_at) || circle.draw_at : circle.draw_at;
        if (gift < draw + DAY / 2) fail(400, 'gift_by');
        this.sql.exec('UPDATE circles SET name = ?, draw_at = ?, gift_by = ? WHERE id = ?', name, draw, gift, circle.id);
        this.dirty(circle.id);
        return this.circleView(this.circle(circle.id), me);
      }
      return fail(404, 'route');
    }

    if (a === 'orphans' && method === 'GET') {
      return this.orphansFor(me).map((p) => {
        const w = this.one('SELECT wish, formats FROM members WHERE circle = ? AND user = ?', p.circle, p.ward);
        return { id: p.id, code: p.code, name: this.code(p, user.lang), circle_name: this.circle(p.circle).name, wish: w?.wish.slice(0, 220), formats: parse(w?.formats, []) };
      });
    }
    if (a === 'orphan' && method === 'POST' && c === 'adopt') {
      const p = this.orphansFor(me).find((x) => x.id === Number(b)) || fail(409, 'taken');
      this.sql.exec("UPDATE pairs SET santa = ?, status = 'active', progress = 0, reminded = 0 WHERE id = ? AND status = 'orphan'", me, p.id);
      this.notify(p.ward, TEXT[this.langOfUser(p.ward)].adopted(TEXT[this.langOfUser(p.ward)].where(this.circle(p.circle))), this.openButton(p.ward, `p_${p.id}`));
      return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), 'santa', user.lang);
    }

    if (a === 'pair') {
      const { p, role } = this.pairOf(Number(b), me);
      const circle = this.circle(p.circle);
      const other = role === 'santa' ? p.ward : p.santa;
      const santaOnly = () => role === 'santa' || fail(403, 'santa_only');
      const editable = () => (santaOnly(), p.status === 'active' || fail(409, 'wrapped'));

      if (method === 'GET' && !c) return this.pairView(p, role, user.lang);

      if (method === 'POST' && c === 'progress') {
        editable();
        const value = Math.max(0, Math.min(3, Math.round(Number(body.value) || 0)));
        this.sql.exec('UPDATE pairs SET progress = ? WHERE id = ?', value, p.id);
        // Подопечному сообщаем один раз — когда Санта взялся за дело
        if (value > 0 && !(p.reminded & 8)) {
          this.sql.exec('UPDATE pairs SET reminded = reminded | 8 WHERE id = ?', p.id);
          this.notify(p.ward, TEXT[this.langOfUser(p.ward)].started(TEXT[this.langOfUser(p.ward)].where(circle)));
        }
        this.personal(p.ward);
        this.personal(me);
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }

      if (method === 'POST' && c === 'item' && !d) {
        editable();
        if (this.one('SELECT COUNT(*) AS n FROM items WHERE pair = ?', p.id).n >= 20) fail(429, 'too_many');
        if (body.kind === 'note') {
          const text = cleanText(body.body, 4000);
          if (!text) fail(400, 'empty');
          this.sql.exec("INSERT INTO items (pair, kind, title, body, created) VALUES (?, 'note', ?, ?, ?)", p.id, cleanText(body.title, 80), text, Date.now());
        } else if (body.kind === 'link') {
          const link = cleanLink(body.body) || fail(400, 'link');
          this.sql.exec("INSERT INTO items (pair, kind, title, body, created) VALUES (?, 'link', ?, ?, ?)", p.id, cleanText(body.title, 80), link, Date.now());
        } else fail(400, 'kind');
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }
      if (method === 'POST' && c === 'item' && d === 'delete') {
        editable();
        this.sql.exec('DELETE FROM items WHERE id = ? AND pair = ?', Number(body.id), p.id);
        return this.pairView(p, role, user.lang);
      }

      // Следующий файл, присланный боту, ляжет в этот подарок. Бот сам пишет в чат, что ждёт файл
      if (method === 'POST' && c === 'attach') {
        editable();
        this.set(`attach:${me}`, `${p.id}:${Date.now()}`);
        await tg(this.env, 'sendMessage', { chat_id: me, text: t.attachAsk(this.wardName(p)), parse_mode: 'HTML' }).catch(() => {});
        return { ok: true, bot: await this.bot() };
      }

      if (method === 'POST' && c === 'deliver') {
        editable();
        if (!this.one('SELECT COUNT(*) AS n FROM items WHERE pair = ?', p.id).n) fail(400, 'empty_gift');
        this.sql.exec("UPDATE pairs SET status = 'delivered', progress = 3, delivered_at = ?, signed = ? WHERE id = ?", Date.now(), body.sign ? 1 : 0, p.id);
        this.notify(p.ward, TEXT[this.langOfUser(p.ward)].delivered(TEXT[this.langOfUser(p.ward)].where(circle)), this.openButton(p.ward, `p_${p.id}`, 'openGift'));
        this.personal(p.ward);
        this.personal(me);
        this.dirty(circle.id);
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }

      // Распаковка: файлы из подарка бот присылает подопечному от своего имени. Санта остаётся тайным, если не подписал подарок
      if (method === 'POST' && c === 'open') {
        if (role !== 'ward') fail(403, 'ward_only');
        if (p.status === 'delivered') {
          this.sql.exec("UPDATE pairs SET status = 'opened', opened_at = ? WHERE id = ?", Date.now(), p.id);
          await this.sendFiles(p, me);
          const santa = this.one('SELECT * FROM users WHERE id = ?', p.santa);
          this.notify(p.santa, TEXT[santa.lang].opened(user.name, !!p.signed), this.openButton(p.santa, `p_${p.id}`));
          this.personal(p.santa);
          this.personal(me);
          this.dirty(circle.id);
        } else if (p.status !== 'opened') fail(409, 'not_delivered');
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }
      if (method === 'POST' && c === 'files') {
        if (role !== 'ward' || p.status !== 'opened') fail(409, 'not_opened');
        await this.sendFiles(p, me);
        return { ok: true };
      }

      if (method === 'POST' && c === 'thanks') {
        if (role !== 'ward' || p.status !== 'opened') fail(409, 'not_opened');
        const text = cleanText(body.text, 1500) || fail(400, 'empty');
        if (p.thanks) fail(409, 'already');
        this.sql.exec('UPDATE pairs SET thanks = ? WHERE id = ?', text, p.id);
        this.notify(p.santa, TEXT[this.langOfUser(p.santa)].thanks(user.name, text));
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }

      if (method === 'POST' && c === 'msg') {
        if (p.status === 'orphan' || !other) fail(409, 'no_partner');
        const text = cleanText(body.text, 1500) || fail(400, 'empty');
        const recent = this.one('SELECT COUNT(*) AS n FROM messages WHERE pair = ? AND role = ? AND at > ?', p.id, role[0], Date.now() - 3600_000).n;
        if (recent >= 30) fail(429, 'slow_down');
        this.say(p, role[0], text);
        return this.pairView(this.one('SELECT * FROM pairs WHERE id = ?', p.id), role, user.lang);
      }

      // Санта не успевает: подопечный уходит эльфам, а этот Санта ему больше не достанется
      // Смена пары. Санта: подопечный молчит — освобождаем его и ставим Санту в очередь за новым.
      // Подопечный: Санта молчит — освобождаем пару, нового Санту найдёт очередь или эльфы
      if (method === 'POST' && c === 'rematch') {
        if (p.status !== 'active' || !p.santa) fail(409, 'wrapped');
        const used = Number(this.get(`rematch:${me}:${circle.id}`) || 0);
        if (used >= 2) fail(429, 'too_many');
        this.set(`rematch:${me}:${circle.id}`, used + 1);
        this.orphan(p, false);
        if (role === 'santa') {
          this.notify(p.ward, TEXT[this.langOfUser(p.ward)].santaChanged(TEXT[this.langOfUser(p.ward)].where(circle)));
          this.sql.exec('INSERT OR IGNORE INTO queue (circle, user, at) VALUES (?, ?, ?)', circle.id, me, Date.now());
        } else {
          const lang = this.langOfUser(p.santa);
          this.notify(p.santa, TEXT[lang].wardRematched(TEXT[lang].where(circle)), this.openButton(p.santa, `c_${circle.id}`, 'open'));
        }
        this.matchQueue();
        return { ok: true, queued: role === 'santa' };
      }

      if (method === 'POST' && c === 'drop') {
        editable();
        this.orphan(p, false);
        return { ok: true };
      }

      if (method === 'POST' && c === 'report') {
        this.sql.exec('INSERT INTO reports (pair, by, at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING', p.id, me, Date.now());
        if (this.env.OWNER_ID) {
          const items = this.all('SELECT kind, title, body FROM items WHERE pair = ?', p.id).map((i) => `${i.kind}: ${i.title} ${i.body}`.slice(0, 300)).join('\n');
          const last = this.all('SELECT role, text FROM messages WHERE pair = ? ORDER BY id DESC LIMIT 5', p.id).map((m) => `${m.role}: ${m.text}`.slice(0, 200)).join('\n');
          this.notify(Number(this.env.OWNER_ID), `Жалоба на пару #${p.id} (круг ${circle.id}) от ${role}\nСанта ${p.santa}, подопечный ${p.ward}\n\n${items}\n\n${last}`, undefined, false);
        }
        return { ok: true };
      }
    }
    return fail(404, 'route');
  }

  langOfUser(id) { return this.one('SELECT lang FROM users WHERE id = ?', id)?.lang || 'en'; }
  code(p, lang) { return codenameOf(p.code, lang); }
  // Как Санта видит подопечного: по имени из анкеты, иначе по имени из Telegram
  wardName(p) {
    const about = parse(this.one('SELECT about FROM members WHERE circle = ? AND user = ?', p.circle, p.ward)?.about, {});
    return about.name || this.one('SELECT name FROM users WHERE id = ?', p.ward)?.name || '?';
  }

  // Подопечные без Санты, которых может взять этот человек: в его кругах, не он сам и не от него отказались
  orphansFor(me) {
    return this.all(
      `SELECT p.* FROM pairs p JOIN members m ON m.circle = p.circle AND m.user = ?
       WHERE p.status = 'orphan' AND p.ward != ? ORDER BY p.id LIMIT 30`, me, me,
    ).filter((p) => !parse(p.dropped, []).includes(me));
  }

  // Сводит очередь с подопечными без Санты: в том же круге, не сам себе и не тот, кто от этой пары уже отказался.
  // Первым получает тот, кто ждёт дольше
  matchQueue() {
    for (const p of this.all("SELECT * FROM pairs WHERE status = 'orphan' ORDER BY id")) {
      const dropped = parse(p.dropped, []);
      const q = this.all('SELECT user FROM queue WHERE circle = ? ORDER BY at', p.circle)
        .find((r) => r.user !== p.ward && !dropped.includes(r.user) && !this.one("SELECT 1 FROM pairs WHERE circle = ? AND santa = ? AND status = 'active'", p.circle, r.user));
      if (!q) continue;
      this.ctx.storage.transactionSync(() => {
        this.sql.exec("UPDATE pairs SET santa = ?, status = 'active', progress = 0, reminded = 0 WHERE id = ? AND status = 'orphan'", q.user, p.id);
        this.sql.exec('DELETE FROM queue WHERE circle = ? AND user = ?', p.circle, q.user);
      });
      const circle = this.circle(p.circle), fresh = this.one('SELECT * FROM pairs WHERE id = ?', p.id);
      const ls = this.langOfUser(q.user), lw = this.langOfUser(p.ward);
      this.notify(q.user, TEXT[ls].rematched(TEXT[ls].where(circle), this.wardName(fresh)), this.openButton(q.user, `p_${p.id}`, 'openLetter'));
      this.notify(p.ward, TEXT[lw].adopted(TEXT[lw].where(circle)), this.openButton(p.ward, `p_${p.id}`));
      this.personal(q.user);
      this.personal(p.ward);
    }
  }

  orphan(p, expired) {
    const dropped = JSON.stringify([...parse(p.dropped, []), p.santa]);
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("UPDATE pairs SET status = 'orphan', santa = NULL, progress = 0, dropped = ? WHERE id = ?", dropped, p.id);
      this.sql.exec('DELETE FROM items WHERE pair = ?', p.id);
      this.sql.exec('DELETE FROM messages WHERE pair = ?', p.id);
    });
    if (expired) this.notify(p.santa, TEXT[this.langOfUser(p.santa)].expired(this.wardName(p)));
    // Зовём эльфов: тех из круга, кто свой подарок уже отправил
    const circle = this.circle(p.circle);
    const elves = this.all(
      `SELECT DISTINCT santa AS id FROM pairs WHERE circle = ? AND status IN ('delivered', 'opened') AND santa IS NOT NULL AND santa != ? LIMIT 40`,
      p.circle, p.ward,
    ).filter((e) => !parse(dropped, []).includes(e.id));
    for (const e of elves) this.notify(e.id, TEXT[this.langOfUser(e.id)].orphanCall(TEXT[this.langOfUser(e.id)].where(circle)), this.openButton(e.id, 'elves'));
    this.personal(p.ward);
  }

  // Сообщение в анонимный чат: сохраняем и пересылаем второй стороне через бота
  say(p, role, text) {
    this.sql.exec('INSERT INTO messages (pair, role, text, at) VALUES (?, ?, ?, ?)', p.id, role, text, Date.now());
    const to = role === 's' ? p.ward : p.santa;
    const lang = this.langOfUser(to), T = TEXT[lang];
    const body = role === 's' ? T.fromSanta(text) : T.fromWard(this.wardName(p), text);
    this.notify(to, body, this.openButton(to, `p_${p.id}`, 'reply'), true, JSON.stringify({ pair: p.id, role: role === 's' ? 'w' : 's' }));
  }

  async sendFiles(p, to) {
    const files = this.all("SELECT * FROM items WHERE pair = ? AND kind = 'media' ORDER BY id", p.id);
    const method = { video: 'sendVideo', audio: 'sendAudio', voice: 'sendVoice', video_note: 'sendVideoNote', animation: 'sendAnimation', document: 'sendDocument', photo: 'sendPhoto' };
    for (const f of files) {
      const params = { chat_id: to, [f.type]: f.file };
      if (f.body && f.type !== 'video_note') params.caption = f.body.slice(0, 1000);
      this.queue(method[f.type], params);
    }
    await this.wake(200);
  }

  // ───── Жеребьёвка ─────

  drawCircle(circle) {
    const members = this.all('SELECT m.user AS id, m.formats, m.skills, u.lang FROM members m JOIN users u ON u.id = m.user WHERE m.circle = ?', circle.id)
      .map((m) => ({ id: m.id, lang: m.lang, formats: parse(m.formats, []), skills: parse(m.skills, []) }));
    const pairs = circle.id === 'world' ? drawWorld(members) : drawRing(members);
    if (!pairs || !pairs.length) return false;
    // Кодовые имена без повторов внутри круга, пока их хватает
    const codes = [...Array(CODES).keys()].sort(() => Math.random() - 0.5);
    const now = Date.now();
    this.ctx.storage.transactionSync(() => {
      this.sql.exec("UPDATE circles SET status = 'drawn' WHERE id = ?", circle.id);
      pairs.forEach(([santa, ward], i) => {
        this.sql.exec('INSERT INTO pairs (circle, santa, ward, code, created) VALUES (?, ?, ?, ?, ?)', circle.id, santa, ward, codes[i % CODES], now);
      });
    });
    for (const p of this.all('SELECT * FROM pairs WHERE circle = ?', circle.id)) {
      const ls = this.langOfUser(p.santa), lw = this.langOfUser(p.ward);
      this.notify(p.santa, TEXT[ls].drawn(TEXT[ls].where(circle), this.wardName(p)), this.openButton(p.santa, `p_${p.id}`, 'openLetter'));
      this.notify(p.ward, TEXT[lw].drawnWard(TEXT[lw].where(circle)));
      this.personal(p.santa);
    }
    this.dirty(circle.id);
    return true;
  }

  // ───── Бот ─────

  async message(msg) {
    const user = this.seen(msg.from);
    if (!user) return;
    const t = TEXT[user.lang], chat = msg.chat;
    const text = msg.text || '';
    const [, command, arg = ''] = /^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/.exec(text) || [];

    if (chat.type !== 'private') {
      if (command === 'santa' || command === 'start') return this.groupCircle(chat, user);
      return;
    }

    if (command === 'mute') {
      const muted = user.muted ? 0 : 1;
      this.sql.exec('UPDATE users SET muted = ? WHERE id = ?', muted, user.id);
      return tg(this.env, 'sendMessage', { chat_id: chat.id, text: NEWS[user.lang][muted ? 'muted' : 'unmuted'] });
    }

    if (command === 'start' || command === 'santa') {
      // Виджет — приятное дополнение: если Telegram его не принял, приветствие и кнопка всё равно уходят
      await this.sendWidget(chat.id, 'world', user.lang).catch((e) => console.error(e.message));
      if (command === 'start') {
        await tg(this.env, 'sendMessage', { chat_id: chat.id, text: t.hello(user.name), parse_mode: 'HTML', ...this.openButton(chat.id, arg || 'home', 'write') });
      }
      return;
    }

    // Ответ на пересланное ботом сообщение уходит в тот же анонимный чат
    const replyTo = msg.reply_to_message?.message_id;
    if (replyTo && text && !command) {
      const r = this.one('SELECT * FROM relay WHERE chat = ? AND msg = ?', chat.id, replyTo);
      const p = r && this.one('SELECT * FROM pairs WHERE id = ?', r.pair);
      const mine = p && ((r.role === 's' && p.santa === user.id) || (r.role === 'w' && p.ward === user.id));
      if (!mine || p.status === 'orphan') return tg(this.env, 'sendMessage', { chat_id: chat.id, text: t.noReplyTarget });
      this.say(p, r.role, cleanText(text, 1500));
      await this.wake(100);
      return tg(this.env, 'sendMessage', { chat_id: chat.id, text: t.sent, reply_parameters: { message_id: msg.message_id } });
    }

    const media = mediaOf(msg);
    if (media && (await this.toWall(user, msg, media))) return;
    if (media) return this.attach(user, media, msg.caption || '');

    if (text && !command) {
      await tg(this.env, 'sendMessage', { chat_id: chat.id, text: t.hello(user.name), parse_mode: 'HTML', ...this.openButton(chat.id, 'home', 'open') });
    }
  }

  // Кружок, фото или видео на стену адвента: если человек нажал «Записать кружок» в календаре (в течение часа),
  // или если прислал кружок просто так и не добавляет сейчас файл в подарок
  async toWall(user, msg, media) {
    const day = this.adventToday();
    if (!TASK_DAYS.includes(day)) return false;
    const [wd, wat] = (this.get(`wall:${user.id}`) || '').split(':').map(Number);
    const [, gat] = (this.get(`attach:${user.id}`) || '').split(':').map(Number);
    const asked = wd === day && Date.now() - wat < 3600_000;
    const gifting = Date.now() - (gat || 0) < 3600_000;
    // Без подопечного файлы боту больше некуда класть — значит, это на стену
    const noGift = !this.one("SELECT 1 FROM pairs WHERE santa = ? AND status = 'active'", user.id);
    if (!asked && !(media.type === 'video_note' && !gifting) && !noGift) return false;
    if (!['photo', 'video_note', 'video'].includes(media.type)) return false;
    const A = ADVENT_TEXT[user.lang] || ADVENT_TEXT.ru;
    const src = media.type === 'photo' ? msg.photo.at(-1) : msg[media.type];
    if ((src.file_size || 0) > 19_000_000) {
      await tg(this.env, 'sendMessage', { chat_id: user.id, text: A.tooBig });
      return true;
    }
    const w = media.type === 'video_note' ? src.length : src.width, h = media.type === 'video_note' ? src.length : src.height;
    this.putSnap(user.id, day, media.type === 'photo' ? 'photo' : media.type, media.file, w, h, msg.caption || '');
    this.set(`wall:${user.id}`, null);
    await tg(this.env, 'sendMessage', {
      chat_id: user.id, text: A.onWall(day, media.type), reply_parameters: { message_id: msg.message_id },
      reply_markup: { inline_keyboard: [[{ text: A.open, web_app: { url: `${this.env.WEB_URL}?go=advent_${day}` } }]] },
    });
    return true;
  }

  // Файл в подарок. Если Санта перед этим нажал «добавить файл», кладём туда; если подопечный один — к нему; иначе спрашиваем
  async attach(user, media, caption, pairId) {
    const t = TEXT[user.lang];
    const active = this.all("SELECT * FROM pairs WHERE santa = ? AND status = 'active' ORDER BY id", user.id);
    const [mode, at] = (this.get(`attach:${user.id}`) || '').split(':').map(Number);
    let p = active.find((x) => x.id === (pairId || (Date.now() - at < 3600_000 ? mode : 0)));
    if (!p && active.length === 1) p = active[0];
    if (!p && !active.length) return tg(this.env, 'sendMessage', { chat_id: user.id, text: t.attachNone });
    if (!p) {
      this.set(`file:${user.id}`, JSON.stringify({ media, caption }));
      return tg(this.env, 'sendMessage', {
        chat_id: user.id, text: t.attachWhich,
        reply_markup: { inline_keyboard: active.map((x) => [{ text: this.wardName(x), callback_data: `att:${x.id}` }]) },
      });
    }
    if (this.one('SELECT COUNT(*) AS n FROM items WHERE pair = ?', p.id).n >= 20) return;
    this.sql.exec("INSERT INTO items (pair, kind, title, body, type, file, created) VALUES (?, 'media', ?, ?, ?, ?, ?)",
      p.id, cleanText(media.name, 80), cleanText(caption, 1000), media.type, media.file, Date.now());
    return tg(this.env, 'sendMessage', { chat_id: user.id, text: t.attached(this.wardName(p)), parse_mode: 'HTML', ...this.openButton(user.id, `p_${p.id}`, 'open') });
  }

  async callback(q) {
    const user = this.seen(q.from);
    await tg(this.env, 'answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
    const m = /^att:(\d+)$/.exec(q.data || '');
    const saved = parse(this.get(`file:${user.id}`), null);
    if (!m || !saved) return;
    this.set(`file:${user.id}`, null);
    await this.attach(user, saved.media, saved.caption, Number(m[1]));
  }

  // Круг группы: один на чат, создаётся по /santa. Виджет в группе показывает его гирлянду
  async groupCircle(chat, user) {
    let c = this.one('SELECT * FROM circles WHERE chat = ?', chat.id);
    if (!c) {
      const id = crypto.randomUUID().replace(/-/g, '').slice(0, 10);
      const draw = Date.now() + 7 * DAY;
      const giftBy = Math.max(draw + 7 * DAY, Date.parse(this.env.WORLD_GIFT_BY) || 0);
      this.sql.exec('INSERT INTO circles (id, name, owner, chat, draw_at, gift_by, created) VALUES (?, ?, ?, ?, ?, ?, ?)',
        id, cleanText(chat.title, 48) || 'Чат', user.id, chat.id, draw, giftBy, Date.now());
      c = this.one('SELECT * FROM circles WHERE id = ?', id);
    }
    const bot = await this.bot();
    const button = { reply_markup: { inline_keyboard: [[{ text: TEXT[user.lang].write, url: this.appLink(bot, `c_${c.id}`) }]] } };
    try {
      await this.sendWidget(chat.id, c.id, user.lang, button);
    } catch {
      // Виджеты в группах Telegram пока показывает не везде: тогда обычное сообщение с кнопкой
      await tg(this.env, 'sendMessage', { chat_id: chat.id, text: TEXT[user.lang].groupCircle(c.name), parse_mode: 'HTML', ...button });
    }
  }

  openButton(chat, start, key = 'open') {
    const lang = this.langOfUser(chat);
    const url = `${this.env.WEB_URL}?go=${start}`;
    return { reply_markup: { inline_keyboard: [[{ text: TEXT[lang][key], web_app: { url } }]] } };
  }

  // ───── Виджет ─────

  widgetPublic(circleId) {
    const c = this.circle(circleId);
    const v = this.circleView(c);
    return JSON.stringify({
      i: c.id, t: c.id === 'world' ? '' : c.name, n: v.count, o: v.opened, p: v.delivered,
      d: Math.floor(c.draw_at / 1000), g: Math.floor(c.gift_by / 1000), s: c.status === 'open' ? 0 : 1,
      h: this.faces(c).slice(0, 40).map((f) => f[0]), u: this.get('bot') || '', k: Math.floor(Date.now() / 1000),
    });
  }

  // Личная строка виджета в личке: как дела у моего подопечного и у моего Санты.
  // Шкала одна: -1 нет пары, 0–3 прогресс, 4 упакован, 5 открыт, 6 ждёт эльфа
  widgetPersonal(userId, circleId) {
    const scale = (p) => (!p ? -1 : p.status === 'opened' ? 5 : p.status === 'delivered' ? 4 : p.status === 'orphan' ? 6 : p.progress);
    const s = this.one("SELECT * FROM pairs WHERE santa = ? AND circle = ? AND status != 'orphan' ORDER BY id DESC LIMIT 1", userId, circleId);
    const w = this.one('SELECT * FROM pairs WHERE ward = ? AND circle = ? ORDER BY id DESC LIMIT 1', userId, circleId);
    const lang = this.langOfUser(userId);
    return JSON.stringify({
      j: this.one('SELECT 1 FROM members WHERE circle = ? AND user = ?', circleId, userId) ? 1 : 0,
      a: scale(s), b: scale(w), w: s ? this.wardName(s).split(' ')[0] : '', x: s?.id || 0, y: w?.id || 0,
    });
  }

  async sendWidget(chatId, circleId, lang, extra = {}) {
    await this.bot();
    const priv = chatId > 0;
    const msg = await tg(this.env, 'sendWidget', {
      chat_id: chatId, html: WIDGETS[lang] || WIDGETS.en, public_data: this.widgetPublic(circleId), allow_queries: true,
      ...(priv ? { chat_data: this.widgetPersonal(chatId, circleId) } : {}), ...extra,
    });
    // В каждом чате держим только последний виджет круга
    this.sql.exec('DELETE FROM chats WHERE chat = ? AND circle = ?', chatId, circleId);
    this.sql.exec('INSERT INTO chats (chat, msg, circle, lang, at) VALUES (?, ?, ?, ?, ?)', chatId, msg.message_id, circleId, lang, Date.now());
  }

  // Запросы из виджета: «s» — свежие данные круга (виджет в личке сам опрашивает раз в несколько секунд)
  async widgetQuery(q) {
    this.seen(q.from);
    const answer = (data) => tg(this.env, 'answerWidgetQuery', { widget_query_id: q.id, data }).catch((e) => console.error(e.message));
    const m = /^s:(\w+)$/.exec(q.data || '');
    if (!m) return answer();
    const circle = this.one('SELECT id FROM circles WHERE id = ?', m[1]);
    if (!circle) return answer();
    const pub = this.widgetPublic(circle.id);
    return answer(pub.slice(0, -1) + ',"m":' + this.widgetPersonal(q.from.id, circle.id) + '}');
  }

  // Изменились данные круга: виджеты обновим в ближайшем такте, а не на каждое событие
  dirty(circleId) {
    this.sql.exec("INSERT INTO kv (k, v) VALUES (?, '1') ON CONFLICT (k) DO NOTHING", `dirty:${circleId}`);
  }
  personal(userId) {
    if (userId) this.sql.exec("INSERT INTO kv (k, v) VALUES (?, '1') ON CONFLICT (k) DO NOTHING", `me:${userId}`);
  }

  flushWidgets() {
    for (const row of this.all("SELECT k FROM kv WHERE k LIKE 'dirty:%'")) {
      const circle = row.k.slice(6);
      this.set(row.k, null);
      const pub = this.widgetPublic(circle);
      for (const w of this.all('SELECT chat, msg FROM chats WHERE circle = ? ORDER BY at DESC LIMIT 500', circle)) {
        this.queue('editMessageWidgetData', { chat_id: w.chat, message_id: w.msg, public_data: pub, ...(w.chat > 0 ? { chat_data: this.widgetPersonal(w.chat, circle) } : {}) });
        this.set(`me:${w.chat}`, null);
      }
    }
    for (const row of this.all("SELECT k FROM kv WHERE k LIKE 'me:%'")) {
      const userId = Number(row.k.slice(3));
      this.set(row.k, null);
      for (const w of this.all('SELECT msg, circle FROM chats WHERE chat = ?', userId)) {
        this.queue('editMessageWidgetData', { chat_id: userId, message_id: w.msg, chat_data: this.widgetPersonal(userId, w.circle) });
      }
    }
  }

  // ───── Очередь сообщений и такт ─────

  queue(method, params, relay = null) {
    this.sql.exec('INSERT INTO outbox (method, params, relay, at) VALUES (?, ?, ?, ?)', method, JSON.stringify(params), relay, Date.now());
  }

  notify(chat, text, extra = {}, html = true, relay = null) {
    if (!chat) return;
    this.queue('sendMessage', { chat_id: chat, text, ...(html ? { parse_mode: 'HTML' } : {}), link_preview_options: { is_disabled: true }, ...extra }, relay);
    this.ctx.waitUntil(this.wake(300));
  }

  async drain() {
    const rows = this.all('SELECT * FROM outbox ORDER BY id LIMIT ?', SEND_PER_TICK);
    await Promise.all(rows.map(async (r) => {
      try {
        const res = await tg(this.env, r.method, JSON.parse(r.params));
        this.sql.exec('DELETE FROM outbox WHERE id = ?', r.id);
        if (r.relay && res?.message_id) {
          const { pair, role } = JSON.parse(r.relay);
          this.sql.exec('INSERT OR REPLACE INTO relay (chat, msg, pair, role) VALUES (?, ?, ?, ?)', res.chat.id, res.message_id, pair, role);
        }
      } catch (e) {
        const gone = /not found|blocked|deactivated|kicked|can't be edited|chat not found|message is not modified/i.test(e.message);
        if (gone && r.method === 'editMessageWidgetData') {
          const p = JSON.parse(r.params);
          if (!/not modified/.test(e.message)) this.sql.exec('DELETE FROM chats WHERE chat = ? AND msg = ?', p.chat_id, p.message_id);
        }
        if (gone || r.tries >= 4 || e.code === 400) this.sql.exec('DELETE FROM outbox WHERE id = ?', r.id);
        else this.sql.exec('UPDATE outbox SET tries = tries + 1 WHERE id = ?', r.id);
        if (!gone) console.error(e.message);
      }
    }));
    return this.one('SELECT COUNT(*) AS n FROM outbox').n;
  }

  async wake(inMs) {
    const at = Date.now() + inMs, alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm > at) await this.ctx.storage.setAlarm(at);
  }

  // ───── Рассылки ─────

  // true только при первом вызове с этим ключом: каждое напоминание уходит один раз
  once(key) {
    return this.sql.exec('INSERT OR IGNORE INTO kv (k, v) VALUES (?, ?)', key, String(Date.now())).rowsWritten > 0;
  }

  // Участники круга, которым можно слать общие рассылки
  audience(circleId, except = []) {
    return this.all('SELECT u.id, u.lang FROM members m JOIN users u ON u.id = m.user WHERE m.circle = ? AND u.muted = 0', circleId)
      .filter((u) => !except.includes(u.id));
  }

  shareButton(lang, circle) {
    const bot = this.get('bot') || this.env.BOT_USERNAME;
    const link = `https://t.me/${bot}?startapp=${circle.id === 'world' ? 'home' : `c_${circle.id}`}`;
    return { inline_keyboard: [[{ text: NEWS[lang].invite, url: `https://t.me/share/url?url=${encodeURIComponent(link)}` }]] };
  }

  // Подтверждение новичку: письмо принято, когда жеребьёвка, позвать друзей
  welcome(circle, user) {
    const T = TEXT[user.lang], N = NEWS[user.lang];
    const when = new Date(circle.draw_at).toLocaleString(user.lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });
    this.notify(user.id, N.welcome(T.where(circle), when), { reply_markup: this.shareButton(user.lang, circle) });
  }

  news(now) {
    // 1. Новички. В компании — через минуту-полторы одним сообщением всем остальным; в общей игре — вечерней сводкой
    for (const c of this.all("SELECT * FROM circles WHERE status = 'open'")) {
      // «Большая» общая игра — со сводкой раз в сутки; пока людей немного, она ведёт себя как компания
      const world = c.id === 'world' && this.one('SELECT COUNT(*) AS n FROM members WHERE circle = ?', c.id).n > WORLD_LIVE_LIMIT;
      // Ждём, пока самый свежий новичок провисит паузу: пришедшие по одной ссылке попадут в одно сообщение
      const fresh = this.all(
        `SELECT m.user, m.about, m.likes, m.joined, u.name FROM members m JOIN users u ON u.id = m.user
         WHERE m.circle = ? AND m.announced = 0 ORDER BY m.joined`, c.id,
      );
      if (!fresh.length || (!world && now - fresh[fresh.length - 1].joined < JOIN_DEBOUNCE)) continue;
      if (world) {
        const key = digestKey(now);
        if (!key || !this.once(key)) continue;
      }
      const total = this.one('SELECT COUNT(*) AS n FROM members WHERE circle = ?', c.id).n;
      const ids = fresh.map((f) => f.user);
      // Каждому — список новичков без него самого: основатель узнает о пришедших, пришедшие — друг о друге
      for (const u of this.audience(c.id)) {
        const list = fresh.filter((f) => f.user !== u.id).map((f) => intro(parse(f.about, {}), f.likes, f.name));
        if (!list.length) continue;
        const N = NEWS[u.lang];
        const text = world ? N.digest(list, total, Math.max(1, Math.ceil((c.draw_at - now) / DAY))) : N.joined(TEXT[u.lang].where(c), list, total);
        this.notify(u.id, text, { reply_markup: this.shareButton(u.lang, c) });
      }
      this.sql.exec(`UPDATE members SET announced = 1 WHERE circle = ? AND user IN (${ids.map(() => '?').join(',')})`, c.id, ...ids);
    }

    // 2. Перед жеребьёвкой: за 3 дня и за день — проверить анкету; за час — только компаниям
    for (const c of this.all("SELECT * FROM circles WHERE status = 'open'")) {
      const world = c.id === 'world', left = c.draw_at - now;
      const kind = drawReminder(left, world);
      // Только что созданной компании не напоминаем: её участники ещё собираются
      const age = now - c.created;
      if (!kind || (kind === 'days' && age < DAY) || (kind === 'day' && age < 6 * 3600_000)) continue;
      if (!this.once(`draw:${kind}:${c.id}`)) continue;
      for (const u of this.audience(c.id)) {
        const N = NEWS[u.lang], where = TEXT[u.lang].where(c);
        const text = kind === 'hour' ? N.drawHour(where) : kind === 'day' ? N.drawTomorrow(where) : N.drawSoon(where, Math.max(2, Math.round(left / DAY)));
        this.notify(u.id, text, kind === 'hour' ? {} : this.openButton(u.id, `c_${c.id}`, 'open'));
      }
      // Тем, кто открывал бота, но письма в общую игру так и не написал — что сбор закрывается
      if (world && kind !== 'hour') {
        const idle = this.all("SELECT id, lang FROM users WHERE muted = 0 AND id NOT IN (SELECT user FROM members WHERE circle = 'world') LIMIT 5000");
        for (const u of idle) this.notify(u.id, NEWS[u.lang].lettersClosing(Math.max(1, Math.round(left / DAY))), this.openButton(u.id, 'c_world', 'write'));
      }
    }

    // 3. Мастерская: за неделю до срока — тем, кто так и не начал (но не раньше чем через сутки после жеребьёвки)
    for (const p of this.all("SELECT p.*, c.gift_by FROM pairs p JOIN circles c ON c.id = p.circle WHERE p.status = 'active' AND p.progress = 0 AND c.gift_by - ? < ? AND p.created < ?", now, 7 * DAY, now - DAY)) {
      if (p.gift_by - now < 3 * DAY || !this.once(`start:${p.id}`)) continue;
      const lang = this.langOfUser(p.santa);
      this.notify(p.santa, NEWS[lang].startNudge(this.wardName(p), Math.ceil((p.gift_by - now) / DAY)), this.openButton(p.santa, `p_${p.id}`));
    }

    // 4. «Под ёлкой уже N подарков» — тем, кто ещё не упаковал, когда число выросло и прошло достаточно времени
    for (const c of this.all("SELECT * FROM circles WHERE status = 'drawn'")) {
      const st = this.one("SELECT COUNT(*) AS n, SUM(status IN ('delivered', 'opened')) AS d FROM pairs WHERE circle = ?", c.id);
      const [lastD, lastAt] = (this.get(`progress:${c.id}`) || '0:0').split(':').map(Number);
      const every = c.id === 'world' ? PROGRESS_EVERY.world : PROGRESS_EVERY.group;
      if (!st.d || st.d <= lastD || now - lastAt < every || st.d >= st.n) continue;
      this.set(`progress:${c.id}`, `${st.d}:${now}`);
      for (const p of this.all("SELECT p.* FROM pairs p JOIN users u ON u.id = p.santa WHERE p.circle = ? AND p.status = 'active' AND u.muted = 0", c.id)) {
        const lang = this.langOfUser(p.santa);
        this.notify(p.santa, NEWS[lang].underTree(st.d, st.n, this.wardName(p)), this.openButton(p.santa, `p_${p.id}`));
      }
    }

    // 5. Подарок лежит неоткрытым сутки — напоминаем подопечному
    for (const p of this.all("SELECT * FROM pairs WHERE status = 'delivered' AND delivered_at < ?", now - DAY)) {
      if (!this.once(`unopened:${p.id}`)) continue;
      this.notify(p.ward, NEWS[this.langOfUser(p.ward)].giftWaiting(), this.openButton(p.ward, `p_${p.id}`, 'openGift'));
    }

    // 7. В назначенный день (FILL_REMINDER, по умолчанию 1 декабря) — тем, кто заходил, но не заполнил ни одной анкеты:
    // сколько осталось до жеребьёвки общей игры. Один раз; пропущенный такт догоняет в течение двух суток
    const fillAt = Date.parse(this.env.FILL_REMINDER || '');
    const w = this.world();
    if (fillAt && now >= fillAt && now - fillAt < 2 * DAY && w.status === 'open' && w.draw_at > now && this.once(`fill:${fillAt}`)) {
      const left = Math.max(1, Math.round((w.draw_at - now) / DAY));
      const idle = this.all('SELECT id, lang FROM users WHERE muted = 0 AND id NOT IN (SELECT user FROM members) LIMIT 10000');
      for (const u of idle) this.notify(u.id, NEWS[u.lang].fillReminder(left, dateText(w.draw_at, u.lang)), this.openButton(u.id, 'c_world', 'write'));
    }

    // 9. Ещё одна волна (LAST_CALL, 5 декабря 18:00 по Москве): кто не заполнил анкету — сколько дней осталось;
    // кто заполнил — Санта гордится и просит позвать самых близких. Один раз; пропущенный такт догоняет в течение суток
    const lastAt = Date.parse(this.env.LAST_CALL || '');
    if (lastAt && now >= lastAt && now - lastAt < DAY && w.status === 'open' && w.draw_at > now && this.once(`last:${lastAt}`)) {
      const left = Math.max(1, Math.round((w.draw_at - now) / DAY));
      for (const u of this.all('SELECT id, lang FROM users WHERE muted = 0 AND id NOT IN (SELECT user FROM members) LIMIT 10000'))
        this.notify(u.id, NEWS[u.lang].lastCall(left, dateText(w.draw_at, u.lang)) + (ADVENT_TEXT[u.lang] || ADVENT_TEXT.ru).ps, this.openButton(u.id, 'c_world', 'write'));
      // Зовём туда, где человек участвует: общая игра в приоритете, иначе его компания (пока она не разыграна)
      const filled = this.all(
        `SELECT u.id, u.lang, COALESCE(MAX(CASE WHEN m.circle = 'world' THEN 'world' END), MIN(m.circle)) AS circle
         FROM users u JOIN members m ON m.user = u.id WHERE u.muted = 0 GROUP BY u.id LIMIT 10000`,
      );
      for (const u of filled) {
        const c = this.circle(u.circle) || w;
        const N = NEWS[u.lang];
        const kb = this.shareButton(u.lang, c);
        kb.inline_keyboard[0][0].text = N.inviteClose;
        this.notify(u.id, N.proud(c.status === 'open' ? Math.max(1, Math.round((c.draw_at - now) / DAY)) : left) + (ADVENT_TEXT[u.lang] || ADVENT_TEXT.ru).ps, { reply_markup: kb });
      }
    }

    // 10. Адвент-календарь: каждое утро в 10:00 по Москве — задание дня и приглашение на вчерашнюю стену
    const day = adventDue(now);
    if (day && this.once(`advent:${day}`)) {
      const prev = TASK_DAYS.includes(day - 1) ? this.one('SELECT COUNT(*) AS n FROM snaps WHERE day = ? AND reports < 3', day - 1).n : 0;
      for (const u of this.all('SELECT id, lang FROM users WHERE muted = 0 LIMIT 10000')) {
        const A = ADVENT_TEXT[u.lang] || ADVENT_TEXT.ru;
        const kb = [[{ text: A.open, web_app: { url: `${this.env.WEB_URL}?go=advent_${day}` } }]];
        if (prev) kb.push([{ text: A.wall, web_app: { url: `${this.env.WEB_URL}?go=advent_${day - 1}` } }]);
        this.notify(u.id, A.note(day, (TEASE[u.lang] || TEASE.ru)[day], prev, TASK_DAYS.includes(day)), { reply_markup: { inline_keyboard: kb } });
      }
    }

    // 8. Очередь на новую жеребьёвку — на случай, если подопечные освободились без участия очереди (срок, «не успеваю»)
    this.matchQueue();

    // 6. Все подарки круга открыты — общее спасибо
    for (const c of this.all("SELECT * FROM circles WHERE status = 'drawn'")) {
      const st = this.one("SELECT COUNT(*) AS n, SUM(status = 'opened') AS o FROM pairs WHERE circle = ?", c.id);
      if (!st.n || st.o < st.n || !this.once(`done:${c.id}`)) continue;
      for (const u of this.audience(c.id)) this.notify(u.id, NEWS[u.lang].allOpened(TEXT[u.lang].where(c), st.n));
    }
  }

  async alarm() {
    const now = Date.now();
    this.world();
    // Жеребьёвки, срок которых настал. Если людей меньше трёх — переносим на сутки
    for (const c of this.all("SELECT * FROM circles WHERE status = 'open' AND draw_at <= ?", now)) {
      if (!this.drawCircle(c)) {
        const next = now + DAY;
        this.sql.exec('UPDATE circles SET draw_at = ?, gift_by = MAX(gift_by, ?) WHERE id = ?', next, next + 3 * DAY, c.id);
        if (c.owner) this.notify(c.owner, TEXT[this.langOfUser(c.owner)].postponed(c.name, next, this.langOfUser(c.owner)));
      }
    }
    // Напоминания Сантам за три дня и за день; после срока подопечный уходит эльфам
    for (const p of this.all("SELECT p.*, c.gift_by FROM pairs p JOIN circles c ON c.id = p.circle WHERE p.status = 'active' AND c.status = 'drawn'")) {
      const left = p.gift_by - now;
      const lang = this.langOfUser(p.santa);
      if (left <= 0) this.orphan(p, true);
      else if (left < DAY && !(p.reminded & 2)) {
        this.sql.exec('UPDATE pairs SET reminded = reminded | 3 WHERE id = ?', p.id);
        this.notify(p.santa, TEXT[lang].remind(this.wardName(p), 1), this.openButton(p.santa, `p_${p.id}`));
      } else if (left < 3 * DAY && left >= DAY && !(p.reminded & 1)) {
        this.sql.exec('UPDATE pairs SET reminded = reminded | 1 WHERE id = ?', p.id);
        this.notify(p.santa, TEXT[lang].remind(this.wardName(p), 3), this.openButton(p.santa, `p_${p.id}`));
      }
    }
    this.news(now);
    this.flushWidgets();
    const left = await this.drain();

    // Следующий такт: очередь не пуста — через секунду; иначе к ближайшей жеребьёвке или сроку, но не реже раза в час
    const next = [now + 3600_000];
    if (left) next.push(now + 1100);
    const draw = this.one("SELECT MIN(draw_at) AS t FROM circles WHERE status = 'open'").t;
    if (draw) next.push(draw);
    const due = this.one("SELECT MIN(c.gift_by) AS t FROM pairs p JOIN circles c ON c.id = p.circle WHERE p.status = 'active'").t;
    if (due) next.push(due, due - DAY, due - 3 * DAY);
    // Новички в компаниях ждут объявления — проснёмся, когда пройдёт пауза на сбор
    const fresh = this.one("SELECT MAX(m.joined) AS t FROM members m JOIN circles c ON c.id = m.circle WHERE m.announced = 0").t;
    if (fresh) next.push(fresh + JOIN_DEBOUNCE + 1000);
    const fillAt = Date.parse(this.env.FILL_REMINDER || '');
    if (fillAt > now) next.push(fillAt);
    const lastAt = Date.parse(this.env.LAST_CALL || '');
    if (lastAt > now) next.push(lastAt);
    // Утреннее окошко адвент-календаря: следующие 07:00 UTC (10:00 по Москве)
    const morning = new Date(now); morning.setUTCHours(7, 0, 5, 0);
    if (morning.getTime() <= now) morning.setUTCDate(morning.getUTCDate() + 1);
    next.push(morning.getTime());
    await this.ctx.storage.setAlarm(Math.max(now + 1000, Math.min(...next.filter((x) => x > now))));
  }
}

