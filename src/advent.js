// Утреннее напоминание адвент-календаря: в 10:00 по Москве с 6 по 31 декабря — одна строка о том, что за новым окошком.
// Само содержимое окошек — в мини-аппе (web/src/advent.js)
export const ADVENT_FIRST = 6, ADVENT_LAST = 31, ADVENT_MONTH = 11;

export const TEASE = {
  ru: {
    6: 'густое какао с зефиром — такое, что ложка стоит',
    7: 'мультик из детства на двадцать минут улыбки',
    8: 'плейлист, под который наряжали ёлку наши родители',
    9: 'год на одной странице: шесть тёплых вопросов',
    10: 'вечерняя прогулка за огоньками',
    11: 'мультфильм про то, как одно доброе дело запускает другое',
    12: 'имбирные пряники, которые можно повесить на ёлку',
    13: 'бумажные снежинки, как в школе',
    14: '«Что такое лето?» — мультик, который поют до сих пор',
    15: 'сегодня жеребьёвка! И плейлист, чтобы ждать было веселее',
    16: 'новогодний крокодил: слова, от которых все падают со смеху',
    17: 'четыре зимние книги под плед',
    18: 'глинтвейн, который можно всем',
    19: 'кино, которое каждый декабрь смотрят миллионы',
    20: 'мультик про снеговика, который нёс письмо Деду Морозу',
    21: 'самая длинная ночь в году и маленький ритуал при свечах',
    22: 'музыка без слов для мастерской Санты',
    23: 'пять тайных добрых дел',
    24: 'сочельник и самый уютный фильм про важные слова',
    25: 'неделя до Нового года: как закончить подарок',
    26: 'печёные яблоки с мёдом и корицей',
    27: 'новогодняя сказка про НИИ волшебства',
    28: 'апельсиновая гирлянда, которая светится, как витраж',
    29: '26 радостей 2026 года',
    30: 'оливье, как у бабушки, — с парой секретов',
    31: 'последнее окошко. С Новым годом!',
  },
  en: {
    6: 'thick cocoa with marshmallows — the spoon nearly stands',
    7: 'a childhood cartoon: twenty minutes of smiling',
    8: 'the songs our parents decorated the tree to',
    9: 'the year on one page: six warm questions',
    10: 'an evening walk for the lights',
    11: 'a film about how one kindness sparks another',
    12: 'gingerbread cookies you can hang on the tree',
    13: 'paper snowflakes, just like at school',
    14: 'a jazzy Christmas classic from 1965',
    15: 'draw day! And a playlist to make the wait more fun',
    16: 'holiday charades: words that make everyone cry with laughter',
    17: 'four winter books for under a blanket',
    18: 'mulled wine for everyone',
    19: 'the film millions watch every December',
    20: 'the grumpy green classic about where Christmas comes from',
    21: 'the longest night of the year and a little candlelight ritual',
    22: 'wordless music for Santa’s workshop',
    23: 'five secret kindnesses',
    24: 'Christmas Eve and the cosiest film about saying important things',
    25: 'a week to New Year: how to finish your gift',
    26: 'baked apples with honey and cinnamon',
    27: 'a magical train to the North Pole',
    28: 'an orange garland that glows like stained glass',
    29: '26 joys of 2026',
    30: 'the classic New Year’s Eve salad, with a couple of secrets',
    31: 'the last window. Happy New Year!',
  },
};

export const ADVENT_TEXT = {
  ru: { note: (d, t) => `🎄 <b>Окошко №${d} открыто</b>\n\nСегодня в адвент-календаре — ${t}.`, open: 'Открыть окошко', ps: '\n\nP.S. На острове появился пряничный домик — это адвент-календарь. Каждый день до Нового года в нём открывается новое окошко.' },
  en: { note: (d, t) => `🎄 <b>Window ${d} is open</b>\n\nToday in the advent calendar: ${t}.`, open: 'Open the window', ps: '\n\nP.S. A gingerbread house has appeared on the island — it’s an advent calendar. A new window opens every day until New Year.' },
};

// Какое окошко пора объявить: день декабря 2026 по Москве, если там уже 10 утра; иначе null
export function adventDue(now) {
  const msk = new Date(now + 3 * 3600_000);
  if (msk.getUTCFullYear() !== 2026 || msk.getUTCMonth() !== ADVENT_MONTH || msk.getUTCHours() < 10) return null;
  const d = msk.getUTCDate();
  return d >= ADVENT_FIRST && d <= ADVENT_LAST ? d : null;
}
