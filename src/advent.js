// Утреннее напоминание адвент-календаря: в 10:00 по Москве с 6 по 31 декабря — одна строка о том, что за новым окошком.
// Само содержимое окошек — в мини-аппе (web/src/advent.js)
export const ADVENT_FIRST = 6, ADVENT_LAST = 31, ADVENT_MONTH = 11;

import { TASKS } from '../web/src/tasks.js';
export const TEASE = Object.fromEntries(Object.entries(TASKS).map(([l, days]) => [l, Object.fromEntries(Object.entries(days).map(([d, t]) => [d, t.tease]))]));

const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};
export const ADVENT_TEXT = {
  ru: {
    note: (d, t, prev) => `🎄 <b>Окошко №${d}</b>\n\nЗадание дня — ${t}. Пришли фото или запиши кружок до полуночи, а завтра утром все снимки откроются на общей стене.${prev ? `\n\n📸 А ещё открылась вчерашняя стена: ${prev} ${plural(prev, 'фото', 'фото', 'фото')} от участников. Загляни — там очень тепло.` : ''}`,
    open: 'Открыть окошко', wall: 'Смотреть вчерашнюю стену',
    ps: '\n\nP.S. На острове появился пряничный домик — это адвент-календарь. Сегодняшнее задание: покажи свою ёлку. Нет ёлки — гирлянду, нет и её — городскую ёлку. Можно фото, а можно кружок — прямо сюда, в чат. Завтра все ёлки откроются на общей стене 🎄',
    sent: (d) => `📸 Фото легло на стену окошка №${d}. Завтра утром стена откроется — увидишь, что прислали все.`,
    ask: (d) => `🎥 <b>Окошко №${d}</b>\n\nЗапиши кружок прямо сюда, в этот чат — или пришли фото или видео. Всё, что придёт в ближайший час, ляжет на стену дня.\n\nПодпись к фото тоже попадёт на стену.`,
    onWall: (d, type) => `${type === 'photo' ? '📸 Фото' : type === 'video' ? '🎬 Видео' : '🎥 Кружок'} на стене окошка №${d}! Завтра утром стена откроется — увидишь всех. Прислать другое — просто отправь ещё раз, оно заменит это.`,
    tooBig: 'Файл великоват: Telegram даёт боту только до 20 МБ. Попробуй кружок или видео покороче.',
  },
  en: {
    note: (d, t, prev) => `🎄 <b>Window ${d}</b>\n\nToday’s task: ${t}. Send a photo or a video message before midnight — tomorrow morning all the shots open on a shared wall.${prev ? `\n\n📸 Yesterday’s wall is open too: ${prev} ${prev === 1 ? 'photo' : 'photos'} from everyone. Take a look — it’s very warm in there.` : ''}`,
    open: 'Open the window', wall: 'See yesterday’s wall',
    ps: '\n\nP.S. A gingerbread house has appeared on the island — it’s an advent calendar. Today’s task: show your tree. No tree — your fairy lights, no lights — the town tree. A photo or a video message right here in the chat. Tomorrow all the trees open on a shared wall 🎄',
    sent: (d) => `📸 Your photo is on the wall of window ${d}. The wall opens tomorrow morning — you’ll see what everyone sent.`,
    ask: (d) => `🎥 <b>Window ${d}</b>\n\nRecord a video message right here in this chat — or send a photo or video. Anything that arrives within the hour goes on the day’s wall.\n\nA photo caption goes on the wall too.`,
    onWall: (d, type) => `${type === 'photo' ? '📸 Photo' : type === 'video' ? '🎬 Video' : '🎥 Video message'} is on the wall of window ${d}! It opens tomorrow morning — you’ll see everyone. Want to swap it? Just send another.`,
    tooBig: 'That file is a bit big: Telegram only gives bots up to 20 MB. Try a shorter video.',
  },
};

// День декабря 2026 по Москве: 0 — ещё не декабрь 2026, 32 — уже после
export function adventDay(now) {
  const msk = new Date(now + 3 * 3600_000);
  const y = msk.getUTCFullYear(), m = msk.getUTCMonth();
  if (y < 2026 || (y === 2026 && m < ADVENT_MONTH)) return 0;
  if (y > 2026) return 32;
  return msk.getUTCDate();
}

// Какое окошко пора объявить: день декабря 2026 по Москве, если там уже 10 утра; иначе null
export function adventDue(now) {
  const msk = new Date(now + 3 * 3600_000);
  if (msk.getUTCFullYear() !== 2026 || msk.getUTCMonth() !== ADVENT_MONTH || msk.getUTCHours() < 10) return null;
  const d = msk.getUTCDate();
  return d >= ADVENT_FIRST && d <= ADVENT_LAST ? d : null;
}
