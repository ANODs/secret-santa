// Один запуск: ник бота в настройки, деплой воркера, секреты, вебхук и профиль бота.
//   BOT_TOKEN=токен_от_BotFather npm run setup
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyProfile } from './profile.mjs';

const token = process.env.BOT_TOKEN;
if (!token) {
  console.error('Запусти так: BOT_TOKEN=токен_от_BotFather npm run setup');
  process.exit(1);
}

const tomlUrl = new URL('../wrangler.toml', import.meta.url);
let toml = readFileSync(tomlUrl, 'utf8');
const test = /^TEST_ENV\s*=\s*"1"/m.test(toml);
const web = /^WEB_URL\s*=\s*"([^"]+)"/m.exec(toml)[1];
const apiHost = /pattern\s*=\s*"([^"]+)"/.exec(toml)[1];

const api = async (method, params) => {
  const res = await fetch(`https://api.telegram.org/bot${token}${test ? '/test' : ''}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params || {}),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(`${method}: ${json.description}`);
  return json.result;
};

const me = await api('getMe');
console.log(`Бот: @${me.username}`);
toml = toml.replace(/^BOT_USERNAME\s*=.*$/m, `BOT_USERNAME = "${me.username}"`);
writeFileSync(tomlUrl, toml);

execFileSync('npx', ['wrangler', 'deploy'], { stdio: 'inherit' });

// Секреты уходят в Cloudflare через временный файл, который сразу удаляется
const secret = randomBytes(24).toString('hex');
const dir = mkdtempSync(join(tmpdir(), 'santa-'));
const file = join(dir, 'secrets.json');
writeFileSync(file, JSON.stringify({ BOT_TOKEN: token, WEBHOOK_SECRET: secret }), { mode: 0o600 });
try {
  execFileSync('npx', ['wrangler', 'secret', 'bulk', file], { stdio: 'inherit' });
} finally {
  rmSync(dir, { recursive: true });
}

await api('setWebhook', { url: `https://${apiHost}/tg`, secret_token: secret, allowed_updates: ['message', 'callback_query', 'widget_query', 'shared_widget_query'] });
await applyProfile(token, web, test);
console.log(`Готово: https://t.me/${me.username}`);
console.log('Ссылки вида t.me/бот?startapp=… заработают, когда в BotFather включишь Main Mini App с адресом ' + web);
