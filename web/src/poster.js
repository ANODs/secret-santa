// Съёмка оформления бота из настоящей сцены: аватарка (крупный план подарка) и стартовая анимация
// для экрана «Что умеет этот бот» (остров делает полный оборот, слева название). Кадры уходят на локальный
// приёмник scripts/capture.mjs, он собирает GIF и MP4 через ffmpeg.
//   poster.html?mode=avatar&sink=5199   или   ?mode=start&sink=5199
import { createScene } from './scene.js';

const q = new URLSearchParams(location.search);
const mode = q.get('mode') || 'start';
const sink = `http://localhost:${q.get('sink') || 5199}`;
const log = (t) => (document.getElementById('log').textContent = t);

// Сумерки: глубокий синий сверху, сиреневый и тёплый персиковый у горизонта — фонари и огоньки на этом фоне светятся
const SKY = [[0, '#1f2650'], [0.45, '#4f5590'], [0.78, '#c98fa3'], [1, '#f5c29c']];
const sky = (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  SKY.forEach(([at, c]) => grad.addColorStop(at, c));
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
};
const vignette = (g, w, h) => {
  const v = g.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.35, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  v.addColorStop(0, 'rgba(42,34,48,0)');
  v.addColorStop(1, 'rgba(15,12,30,0.35)');
  g.fillStyle = v;
  g.fillRect(0, 0, w, h);
};
const send = (path, body) => fetch(`${sink}/${path}`, { method: 'POST', body });

await document.fonts.load('italic 600 40px "Playfair Display"');
await document.fonts.load('800 20px Nunito');
await document.fonts.ready;

const gl = document.getElementById('gl'), out = document.getElementById('out'), g = out.getContext('2d');

if (mode === 'invite') {
  // Картинка для приглашения в компанию: 1280×720, вечерний остров справа, надпись слева
  const W = 1280, H = 720;
  out.width = W;
  out.height = H;
  const scene = createScene(gl, { manual: true, width: W * 1.5, height: H * 1.5, period: 8, mood: 'evening', still: true });
  scene.shot('poster', false);
  scene.snap();
  for (let i = 0; i < 20; i++) scene.step(1 / 20);
  sky(g, W, H);
  g.drawImage(gl, 280, 0, W, H);
  vignette(g, W, H);
  g.shadowColor = 'rgba(255,190,120,0.55)';
  g.shadowBlur = 26;
  g.fillStyle = 'rgba(255,236,214,0.8)';
  g.font = '800 22px Nunito';
  g.letterSpacing = '6px';
  g.fillText('ТЕБЯ ЗОВУТ В', 72, 236);
  g.letterSpacing = '0px';
  g.fillStyle = '#fff3e4';
  g.font = 'italic 600 104px "Playfair Display"';
  g.fillText('Тайного', 66, 340);
  g.fillStyle = '#ffb27a';
  g.font = '600 96px "Playfair Display"';
  g.fillText('Санту', 66, 440);
  g.fillStyle = 'rgba(255,236,214,0.88)';
  g.font = '700 30px Nunito';
  g.fillText('Подарки, сделанные', 72, 512);
  g.fillText('своими руками', 72, 552);
  g.shadowBlur = 0;
  await send('frame/invite/0', out.toDataURL('image/png'));
  await send('done/invite', '');
  log('invite done');
} else if (mode === 'avatar') {
  // Квадрат 1024: наряженная ёлка целиком со звездой и подарками в сумерках. Telegram обрежет кругом — главное в центре
  const S = 1024;
  out.width = out.height = S;
  const scene = createScene(gl, { manual: true, width: S, height: S, period: 8, mood: 'evening' });
  scene.isolate();
  scene.shot('avatarTree', false);
  scene.snap();
  for (let i = 0; i < 30; i++) scene.step(1 / 30);
  sky(g, S, S);
  g.drawImage(gl, 0, 0, S, S);
  vignette(g, S, S);
  await send('frame/avatar/0', out.toDataURL('image/png'));
  await send('done/avatar', '');
  log('avatar done');
} else {
  // 640×360, синемаграф: остров стоит, живут снег, огоньки, фонари, звезда и облака. Петля 4 секунды без шва,
  // а неподвижный фон позволяет уложиться в лимит BotFather — 1 МБ на GIF
  const W = 640, H = 360, SC = 2, FPS = 10, PERIOD = 4, N = PERIOD * FPS;
  out.width = W;
  out.height = H;
  const scene = createScene(gl, { manual: true, width: W * SC, height: H * SC, period: PERIOD, mood: 'evening', still: true });
  scene.shot('poster', false);
  scene.snap();
  for (let i = 0; i < N; i++) {
    scene.step(1 / FPS);
    sky(g, W, H);
    g.drawImage(gl, 140, 0, W, H);
    vignette(g, W, H);
    // Тёплый текст с мягким свечением
    g.shadowColor = 'rgba(255,190,120,0.55)';
    g.shadowBlur = 14;
    g.fillStyle = 'rgba(255,236,214,0.75)';
    g.font = '800 11px Nunito';
    g.letterSpacing = '3px';
    g.fillText('ТАЙНЫЙ САНТА', 36, 128);
    g.letterSpacing = '0px';
    g.fillStyle = '#fff3e4';
    g.font = 'italic 600 50px "Playfair Display"';
    g.fillText('Санта', 34, 180);
    g.fillStyle = '#ffb27a';
    g.font = '600 46px "Playfair Display"';
    g.fillText('от души', 34, 226);
    g.fillStyle = 'rgba(255,236,214,0.85)';
    g.font = '700 15px Nunito';
    g.fillText('Подарки, которые делают,', 36, 262);
    g.fillText('а не покупают', 36, 282);
    g.shadowBlur = 0;
    await send(`frame/start/${i}`, out.toDataURL('image/png'));
    log(`start ${i + 1}/${N}`);
  }
  await send('done/start', '');
  log('start done');
}
