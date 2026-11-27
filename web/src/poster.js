// Съёмка оформления бота из настоящей сцены: аватарка (крупный план подарка) и стартовая анимация
// для экрана «Что умеет этот бот» (остров делает полный оборот, слева название). Кадры уходят на локальный
// приёмник scripts/capture.mjs, он собирает GIF и MP4 через ffmpeg.
//   poster.html?mode=avatar&sink=5199   или   ?mode=start&sink=5199
import { createScene } from './scene.js';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') || 'start';
const sink = `http://localhost:${q.get('sink') || 5199}`;
const log = (t) => (document.getElementById('log').textContent = t);

const SKY = ['#d7e6f7', '#e9f0f8', '#fbf3ea'];
const sky = (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  SKY.forEach((c, i) => grad.addColorStop(i / 2, c));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
};
const vignette = (g, w, h) => {
  const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(42,34,48,0)');
  v.addColorStop(1, 'rgba(42,34,48,0.14)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
};
const send = (path, body) => fetch(`${sink}/${path}`, { method: 'POST', body });

await document.fonts.load('italic 600 40px "Playfair Display"');
await document.fonts.load('800 20px Nunito');
await document.fonts.ready;

const gl = document.getElementById('gl'), out = document.getElementById('out'), g = out.getContext('2d');

if (mode === 'avatar') {
  // Квадрат 1024: подарок крупно, по центру, на небе. Telegram обрежет кругом — главное в центре
  const S = 1024;
  out.width = out.height = S;
  const scene = createScene(gl, { manual: true, width: S, height: S, period: 8 });
  scene.shot('avatar', false);
  scene.snap();
  for (let i = 0; i < 30; i++) scene.step(1 / 30);
  sky(g, S, S);
  g.drawImage(gl, 0, 0, S, S);
  vignette(g, S, S);
  await send('frame/avatar/0', out.toDataURL('image/png'));
  await send('done/avatar', '');
  log('avatar done');
} else {
  // 640×360, 12.5 кадра в секунду, ровно один оборот острова — петля без шва
  const W = 640, H = 360, SC = 2, FPS = 12.5, PERIOD = 8, N = PERIOD * FPS;
  out.width = W;
  out.height = H;
  const scene = createScene(gl, { manual: true, width: W * SC, height: H * SC, period: PERIOD });
  scene.shot('poster', false);
  scene.snap();
  for (let i = 0; i < N; i++) {
    scene.step(1 / FPS);
    sky(g, W, H);
    g.drawImage(gl, 150, 0, W, H);
    vignette(g, W, H);
    g.fillStyle = 'rgba(42,34,48,0.56)';
    g.font = '800 11px Nunito';
    g.letterSpacing = '3px';
    g.fillText('ТАЙНЫЙ САНТА', 36, 128);
    g.letterSpacing = '0px';
    g.fillStyle = '#2a2230';
    g.font = 'italic 600 50px "Playfair Display"';
    g.fillText('Санта', 34, 180);
    g.fillStyle = '#e5484d';
    g.font = '600 46px "Playfair Display"';
    g.fillText('от души', 34, 226);
    g.fillStyle = 'rgba(42,34,48,0.66)';
    g.font = '700 15px Nunito';
    g.fillText('Подарки, которые делают,', 36, 262);
    g.fillText('а не покупают', 36, 282);
    await send(`frame/start/${i}`, out.toDataURL('image/png'));
    log(`start ${i + 1}/${N}`);
  }
  await send('done/start', '');
  log('start done');
}
