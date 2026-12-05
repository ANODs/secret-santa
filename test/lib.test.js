import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCard, cleanLink, codename, drawRing, drawWorld, rng, signInitData, verifyInitData } from '../src/lib.js';

const people = (n, lang = 'ru') => Array.from({ length: n }, (_, i) => ({ id: i + 1, lang, formats: ['video'], skills: ['song'] }));

test('кольцо: каждый дарит ровно одному и получает ровно от одного, себе никто', () => {
  for (const n of [3, 4, 7, 50]) {
    const pairs = drawRing(people(n), rng(n));
    assert.equal(pairs.length, n);
    assert.equal(new Set(pairs.map((p) => p[0])).size, n);
    assert.equal(new Set(pairs.map((p) => p[1])).size, n);
    for (const [s, w] of pairs) assert.notEqual(s, w);
    // Нет пар «я тебе, ты мне»
    const set = new Set(pairs.map(([s, w]) => `${s}>${w}`));
    for (const [s, w] of pairs) assert.ok(!set.has(`${w}>${s}`));
  }
  assert.equal(drawRing(people(2)), null);
});

test('кольцо старается свести Санту с тем, кто хочет то, что он умеет', () => {
  const m = [
    { id: 1, formats: ['song'], skills: ['video'] },
    { id: 2, formats: ['video'], skills: ['quest'] },
    { id: 3, formats: ['quest'], skills: ['poem'] },
    { id: 4, formats: ['poem'], skills: ['song'] },
  ];
  const pairs = drawRing(m, rng(7), 200);
  const by = Object.fromEntries(m.map((x) => [x.id, x]));
  const score = pairs.filter(([s, w]) => by[w].formats.includes(by[s].skills[0])).length;
  assert.equal(score, 4);
});

test('общий круг делит по языку, маленькая группа присоединяется к большой', () => {
  const m = [...people(5, 'ru'), ...people(4, 'en').map((p) => ({ ...p, id: p.id + 100 })), { id: 900, lang: 'de', formats: [], skills: [] }];
  const pairs = drawWorld(m, rng(3));
  assert.equal(pairs.length, 10);
  const lang = Object.fromEntries(m.map((x) => [x.id, x.lang]));
  for (const [s, w] of pairs) if (lang[s] === 'en') assert.equal(lang[w], 'en');
});

test('письмо: короткое и без форматов не принимаем', () => {
  assert.equal(cleanCard({ wish: 'коротко', formats: ['video'], skills: ['song'] }).error, 'wish_short');
  assert.equal(cleanCard({ wish: 'x'.repeat(30), formats: ['nope'], skills: ['song'] }).error, 'no_formats');
  const { card } = cleanCard({ wish: '  хочу   песню про мой город\n\n\n\nи кота  ', formats: ['song', 'song', 'bad'], skills: ['video'] });
  assert.equal(card.wish, 'хочу песню про мой город\n\nи кота');
  assert.deepEqual(card.formats, ['song']);
});

test('ссылки только http(s)', () => {
  assert.equal(cleanLink('javascript:alert(1)'), null);
  assert.equal(cleanLink('https://quest.example/a'), 'https://quest.example/a');
  assert.equal(cleanLink('просто текст'), null);
});

test('кодовые имена одинаковы по смыслу на двух языках', () => {
  assert.equal(codename(0, 'ru'), 'Мятный Пряник');
  assert.equal(codename(0, 'en'), 'Minty Gingerbread');
  assert.equal(codename(17, 'ru'), 'Карамельный Олень');
});

test('initData: своя подпись проходит, чужая и старая — нет', async () => {
  const fields = { auth_date: '1000', user: JSON.stringify({ id: 42, first_name: 'A' }) };
  const hash = await signInitData(fields, 'token');
  const data = new URLSearchParams({ ...fields, hash }).toString();
  assert.equal((await verifyInitData(data, 'token', 1100)).id, 42);
  assert.equal(await verifyInitData(data, 'other', 1100), null);
  assert.equal(await verifyInitData(data, 'token', 1000 + 90000), null);
});

import { DAY, HOUR, NEWS, digestKey, drawReminder, intro } from '../src/news.js';

test('визитка новичка: имя, город и два увлечения, без склонений', () => {
  const p = intro({ name: 'Максим', city: 'Казань' }, 'горы, плёнка, настолки', 'Max B');
  assert.deepEqual(p, { name: 'Максим', city: 'Казань', loves: ['горы', 'плёнка'] });
  assert.equal(NEWS.ru.joined('в компании «Офис»', [p], 12), '🎄 <b>Максим</b> теперь с нами в компании «Офис».\nКазань · горы, плёнка\n\nВсего уже 12 человек.');
  assert.match(NEWS.ru.joined('в общей игре', [p, p], 3), /• <b>Максим<\/b> · Казань · горы, плёнка/);
  assert.equal(intro({}, '', 'Max B').name, 'Max B');
  assert.deepEqual(intro({ name: 'антон', city: 'тверь' }, 'гольф, бадминтон', ''), { name: 'Антон', city: 'Тверь', loves: ['гольф', 'бадминтон'] });
});

test('напоминания о жеребьёвке: за 3 дня, за день и за час, в общей игре без часового', () => {
  assert.equal(drawReminder(5 * DAY, false), null);
  assert.equal(drawReminder(2.5 * DAY, false), 'days');
  assert.equal(drawReminder(20 * HOUR, false), 'day');
  assert.equal(drawReminder(30 * 60_000, false), 'hour');
  assert.equal(drawReminder(30 * 60_000, true), null);
  assert.equal(drawReminder(-1, false), null);
});

test('вечерняя сводка общей игры — раз в сутки после 15:00 UTC', () => {
  assert.equal(digestKey(Date.UTC(2026, 11, 3, 14, 59)), null);
  assert.equal(digestKey(Date.UTC(2026, 11, 3, 15, 1)), 'digest:world:2026-12-03');
});

import { TEASE, adventDue } from '../src/advent.js';

test('адвент: окошко объявляем в 10:00 по Москве с 6 по 31 декабря', () => {
  assert.equal(adventDue(Date.UTC(2026, 11, 6, 6, 59)), null);
  assert.equal(adventDue(Date.UTC(2026, 11, 6, 7, 0)), 6);
  assert.equal(adventDue(Date.UTC(2026, 11, 5, 12, 0)), null);
  assert.equal(adventDue(Date.UTC(2026, 11, 31, 20, 59)), 31);
  assert.equal(adventDue(Date.UTC(2026, 11, 31, 21, 0)), null);
  for (let d = 6; d <= 31; d++) assert.ok(TEASE.ru[d] && TEASE.en[d], `тизер ${d}`);
});
