// Общее для мини-аппа и бота: в какие дни задание (фото или кружок на стену) и одна строка про каждое окошко —
// её бот присылает утром. Само содержимое окошек — в advent.js
export const TASK_DAYS = [5, 8, 11, 14, 17, 20, 23, 26, 29, 31];

export const TEASE = {
  ru: {
    5: 'покажи свою ёлку (или гирлянду, или городскую)', 6: 'густое какао — такое, что ложка стоит', 7: 'мультик из детства на двадцать минут улыбки',
    8: 'вид из твоего окна прямо сейчас', 9: 'плейлист, под который наряжали ёлку наши родители', 10: 'топ-10 причин улыбнуться прямо сейчас',
    11: 'самая старая ёлочная игрушка в доме', 12: 'имбирные пряники, которые можно повесить на ёлку', 13: 'каток уже залили: как найти ближайший и не замёрзнуть',
    14: 'твоё детское фото с утренника', 15: 'сегодня жеребьёвка! И плейлист, чтобы ждать было веселее', 16: 'тайник в ёлке: вкусняшки для близкого человека каждый день',
    17: 'твой зверь в новогоднем настроении', 18: 'глинтвейн, который можно всем', 19: 'мультфильм про то, как одно доброе дело запускает другое',
    20: 'твой город в огнях', 21: 'самая длинная ночь в году и маленький ритуал при свечах', 22: 'музыка без слов для мастерской Санты',
    23: 'мастерская: как идёт работа над подарком (без спойлеров)', 24: 'сочельник и самый уютный фильм про важные слова', 25: 'как красиво упаковать подарок тем, что есть дома',
    26: 'новогодний свитер — чем нелепее, тем лучше', 27: 'новогодний крокодил: слова, от которых все падают со смеху', 28: 'апельсиновая гирлянда, которая светится, как витраж',
    29: 'лучший кадр твоего 2026 года', 30: 'оливье, как у бабушки, — с двумя секретами', 31: 'последний кадр 2026 года. С Новым годом!',
  },
  en: {
    5: 'show your tree (or your lights, or the town tree)', 6: 'thick cocoa — the spoon nearly stands', 7: 'a childhood cartoon: twenty minutes of smiling',
    8: 'the view from your window right now', 9: 'the songs our parents decorated the tree to', 10: 'top 10 reasons to smile right now',
    11: 'the oldest tree ornament at home', 12: 'gingerbread cookies you can hang on the tree', 13: 'the ice rinks are open: find one nearby and stay warm',
    14: 'a childhood holiday photo of you', 15: 'draw day! And a playlist to make the wait more fun', 16: 'treats in the tree: a sweet for someone close every day',
    17: 'your pet in holiday mood', 18: 'mulled wine for everyone', 19: 'a film about how one kindness sparks another',
    20: 'your town in lights', 21: 'the longest night of the year and a little candlelight ritual', 22: 'wordless music for Santa’s workshop',
    23: 'the workshop: how the gift is going (no spoilers)', 24: 'Christmas Eve and the cosiest film about saying important things', 25: 'beautiful wrapping with what you have at home',
    26: 'holiday sweater — the sillier the better', 27: 'holiday charades: words that make everyone cry laughing', 28: 'an orange garland that glows like stained glass',
    29: 'the best shot of your 2026', 30: 'the New Year’s Eve salad, with two secrets', 31: 'the last shot of 2026. Happy New Year!',
  },
};
