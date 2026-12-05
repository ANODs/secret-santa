// «Санта от души»: воркер Cloudflare. Принимает вебхук бота и API мини-аппа, всё состояние — в Durable Object Santa.
import { verifyInitData } from './lib.js';
export { Santa } from './santa.js';

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, content-type',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-max-age': '86400',
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const santa = (env) => env.SANTA.get(env.SANTA.idFromName('santa'));

async function userOf(req, env) {
  const header = req.headers.get('authorization') || '';
  if (header.startsWith('tma ')) return verifyInitData(header.slice(4), env.BOT_TOKEN);
  // Только для локальной разработки: DEV есть в .dev.vars и никогда в бою
  if (env.DEV === '1' && header.startsWith('dev ')) {
    const id = Number(header.slice(4)) || 1;
    return { id, first_name: ['Тим', 'Аня', 'Лёва', 'Маша', 'Кирилл'][id % 5], username: `dev${id}`, language_code: 'ru' };
  }
  return null;
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });

    if (url.pathname.startsWith('/api/')) {
      const user = await userOf(req, env);
      if (!user) return json({ error: 'auth' }, 401);
      // Фото для стены адвента приходит сырыми байтами, подпись — в адресе
      const raw = req.method === 'POST' && /^\/api\/advent\/\d+\/snap$/.test(url.pathname);
      const body = raw ? { bytes: await req.arrayBuffer(), caption: url.searchParams.get('caption') || '' }
        : req.method === 'POST' ? await req.json().catch(() => ({})) : null;
      const res = await santa(env).api(user, req.method, url.pathname.slice(5), body);
      return json(res.data, res.status);
    }

    // Фото со стены адвента: долго кешируем на краю, чтобы не ходить к Telegram за каждым показом
    const snap = /^\/snap\/([0-9a-f]{24})\.(jpg|mp4)$/.exec(url.pathname);
    if (req.method === 'GET' && snap) {
      const cache = caches.default;
      const hit = await cache.match(req);
      if (hit) return hit;
      const file = await santa(env).snapPhoto(snap[1]);
      if (!file) return new Response('not found', { status: 404, headers: CORS });
      const res = new Response(file.bytes, { headers: { ...CORS, 'content-type': file.type, 'cache-control': 'public, max-age=2592000, immutable' } });
      ctx.waitUntil(cache.put(req, res.clone()));
      return res;
    }

    if (req.method === 'POST' && url.pathname === '/tg') {
      if (!env.WEBHOOK_SECRET || req.headers.get('x-telegram-bot-api-secret-token') !== env.WEBHOOK_SECRET) return new Response('forbidden', { status: 403 });
      const update = await req.json();
      const stub = santa(env);
      const job = update.message ? stub.message(update.message)
        : update.callback_query ? stub.callback(update.callback_query)
          : update.widget_query || update.shared_widget_query ? stub.widgetQuery(update.widget_query || update.shared_widget_query)
            : null;
      if (job) ctx.waitUntil(job.catch((e) => console.error(e)));
      return new Response('ok');
    }

    return new Response('Санта от души: бот работает');
  },
};
