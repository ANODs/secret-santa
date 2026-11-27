// Приёмник кадров для оформления бота. Запусти его, потом открой web/poster.html?mode=avatar и ?mode=start
// на dev-сервере мини-аппа: страница пришлёт кадры сюда, а скрипт соберёт art/avatar.jpg, art/start.gif и art/start.mp4.
//   node scripts/capture.mjs        (нужен ffmpeg; node scripts/capture.mjs one — выйти после первого снятого)
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const art = fileURLToPath(new URL('../art/', import.meta.url));
const frames = `${art}frames/`;
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
const done = new Set();
const ff = (...args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const [, kind, name, i] = req.url.split('/');
    if (kind === 'frame') {
      writeFileSync(`${frames}${name}-${String(i).padStart(4, '0')}.png`, Buffer.from(body.split(',')[1], 'base64'));
    } else if (kind === 'done' && name === 'avatar') {
      ff('-i', `${frames}avatar-0000.png`, '-q:v', '2', `${art}avatar.jpg`);
      execFileSync('cp', [`${frames}avatar-0000.png`, `${art}avatar.png`]);
      console.log('art/avatar.jpg');
      done.add(name);
    } else if (kind === 'done' && name === 'invite') {
      // Картинка приглашения публикуется вместе с мини-аппом: бот ссылается на неё в сообщении
      ff('-i', `${frames}invite-0000.png`, '-q:v', '2', fileURLToPath(new URL('../web/public/invite.jpg', import.meta.url)));
      console.log('web/public/invite.jpg');
      done.add(name);
    } else if (kind === 'done' && name === 'start') {
      const input = ['-framerate', '10', '-i', `${frames}start-%04d.png`];
      // Палитра под эти кадры: небо без полос и сочные подарки
      ff(...input, '-vf', 'palettegen=max_colors=64:stats_mode=full', `${frames}palette.png`);
      ff(...input, '-i', `${frames}palette.png`, '-lavfi', 'paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle', '-loop', '0', `${art}start.gif`);
      ff(...input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', `${art}start.mp4`);
      execFileSync('cp', [`${frames}start-0000.png`, `${art}start.png`]);
      console.log('art/start.gif, art/start.mp4');
      done.add(name);
    }
    res.end('ok');
    if (done.size === (process.argv[2] ? 1 : 2)) setTimeout(() => process.exit(0), 200);
  });
}).listen(5199, () => console.log('Жду кадры на :5199'));
