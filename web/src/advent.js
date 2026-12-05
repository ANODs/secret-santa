// Адвент-календарь: с 5 по 31 декабря каждый день открывается одно окошко пряничного домика.
// За окошком — маленький повод для праздничного настроения: рецепт, мультик из детства, плейлист, идея на вечер.
// Окошко дня открывается в полночь по Москве; открытые раньше остаются доступными до конца праздников.

export const ADVENT = { year: 2026, first: 5, last: 31 };

// Сегодняшний день декабря по Москве (0 — ещё не декабрь, 32 — уже после 31-го)
export function adventToday(now = Date.now()) {
  const msk = new Date(now + 3 * 3600_000);
  const y = msk.getUTCFullYear(), m = msk.getUTCMonth(), d = msk.getUTCDate();
  if (y < ADVENT.year || (y === ADVENT.year && m < 11)) return 0;
  if (y > ADVENT.year) return 32;
  return d;
}

const ym = (q) => `https://music.yandex.ru/search?text=${encodeURIComponent(q)}`;
const sp = (q) => `https://open.spotify.com/search/${encodeURIComponent(q)}`;
const yv = (q) => `https://yandex.ru/video/search?text=${encodeURIComponent(q)}`;
const yt = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
const kp = (q) => `https://www.kinopoisk.ru/index.php?kp_query=${encodeURIComponent(q)}`;
const jw = (q) => `https://www.justwatch.com/us/search?q=${encodeURIComponent(q)}`;

export const KINDS = {
  ru: { ritual: 'Ритуал', recipe: 'Рецепт', cartoon: 'Мультик из детства', playlist: 'Плейлист', film: 'Кино на вечер', craft: 'Своими руками', idea: 'Идея на вечер', game: 'Игра', books: 'Книги под плед', walk: 'Прогулка', kind: 'Доброе дело', santa: 'Мастерская Санты' },
  en: { ritual: 'Ritual', recipe: 'Recipe', cartoon: 'Childhood cartoon', playlist: 'Playlist', film: 'Movie night', craft: 'Handmade', idea: 'Idea for tonight', game: 'Game', books: 'Books under a blanket', walk: 'Walk', kind: 'Kindness', santa: 'Santa’s workshop' },
};

// Дни: kind — рубрика, emoji — что видно в открытом окошке, steps — по шагам, list — [название, подпись, ссылка]
export const DAYS = {
  ru: {
    5: {
      kind: 'idea', emoji: '📸', title: 'Как снять огоньки красиво',
      lead: 'Гирлянды на телефон обычно выходят пятнами. Пять приёмов, после которых ёлка на фото будет как в кино.',
      steps: [
        'Снимай в сумерках или выключи верхний свет: пусть светят только огоньки.',
        'Протри объектив — жирный палец превращает огни в мутные лучи.',
        'Нажми на экране на самый яркий огонёк и потяни яркость вниз: цвета станут глубже.',
        'Поставь гирлянду на передний план, а ёлку — подальше: размытые огоньки дадут боке.',
        'Портретный режим и пара шагов назад — и задний план сам станет волшебным.',
      ],
      tip: 'Добавь в кадр руку с кружкой или кота — живое фото всегда теплее идеального.',
    },
    6: {
      kind: 'recipe', emoji: '☕', title: 'Густое какао с зефиром',
      lead: 'Не из пакетика, а настоящее — такое, что ложка почти стоит. Пятнадцать минут — и вечер спасён.',
      steps: [
        'В ковшике смешай 2 ст. л. какао-порошка, 1–2 ст. л. сахара и щепотку соли.',
        'Влей немного молока и разотри в гладкую пасту — так не будет комочков.',
        'Добавь остальное молоко (300 мл на кружку) и грей на среднем огне, помешивая. Не кипяти.',
        'Брось 20 г тёмного шоколада и дай ему растаять. Капля ванили — по желанию.',
        'Налей в любимую кружку, сверху — зефирки. Можно подпалить их зажигалкой, как у костра.',
      ],
      tip: 'Щепотка корицы и кайенского перца превращают его в мексиканский горячий шоколад.',
    },
    7: {
      kind: 'cartoon', emoji: '📺', title: '«Зима в Простоквашино»',
      lead: 'Двадцать минут, после которых невозможно не улыбаться. Матроскин, Шарик, Печкин, деревенский Новый год и ёлка из леса.',
      steps: [
        'Укройся пледом и сделай какао по вчерашнему рецепту.',
        'Посмотри вместе с кем-то, кто тоже вырос на этом мультике, — и цитируйте наперебой.',
      ],
      tip: 'Песню «Кабы не было зимы» потом будешь напевать до вечера. Это нормально.',
      link: ['Найти мультик', yv('Зима в Простоквашино мультфильм 1984')],
    },
    8: {
      kind: 'playlist', emoji: '🎶', title: 'Снег за окном',
      lead: 'Песни, под которые наряжали ёлку наши родители. Включи, пока делаешь что-нибудь по дому, — и квартира сама станет праздничнее.',
      list: [
        ['Три белых коня', 'Лариса Долина', ym('Три белых коня Долина')],
        ['Кабы не было зимы', 'из «Зимы в Простоквашино»', ym('Кабы не было зимы')],
        ['Звенит январская вьюга', 'Нина Бродская', ym('Звенит январская вьюга')],
        ['Пять минут', 'Людмила Гурченко', ym('Пять минут Гурченко')],
        ['Лесной олень', 'Аида Ведищева', ym('Лесной олень Ведищева')],
        ['Снег кружится', 'ВИА «Пламя»', ym('Снег кружится Пламя')],
        ['Мне нравится, что вы больны не мной', 'Алла Пугачёва', ym('Мне нравится что вы больны не мной Пугачёва')],
        ['Зимний сон', 'Алсу', ym('Зимний сон Алсу')],
        ['Новогодняя', 'Дискотека Авария', ym('Новогодняя Дискотека Авария')],
      ],
    },
    9: {
      kind: 'idea', emoji: '📝', title: 'Год на одной странице',
      lead: 'Пока год не закончился, его стоит прожить ещё раз — коротко и честно. Возьми бумагу (именно бумагу) и ответь:',
      steps: [
        'Три лучших момента этого года.',
        'Что я сделал(а) впервые?',
        'Кто был рядом, когда было трудно?',
        'Чему я научился(лась) — пусть даже мелочи?',
        'Что я отпускаю и не беру с собой в новый год?',
        'Одно слово, которым я назову этот год.',
      ],
      tip: 'Сложи листок и спрячь до следующего декабря. Через год будет очень интересно.',
    },
    10: {
      kind: 'walk', emoji: '🏮', title: 'Прогулка за огоньками',
      lead: 'Сегодня вечером — выйти из дома не по делам, а просто посмотреть на город в гирляндах.',
      steps: [
        'Налей в термос чай с лимоном и мёдом (или какао из 6-го окошка).',
        'Выбери улицу, где больше всего огней, — центральная площадь, ярмарка, нарядный двор.',
        'Сфотографируй три самых красивых окна, которые увидишь по дороге.',
        'Возьми с собой кого-нибудь. Или позвони кому-нибудь, пока идёшь.',
      ],
      tip: 'Если мороз — тем лучше. Щёки, пар изо рта, хруст снега: декабрь как он есть.',
    },
    11: {
      kind: 'film', emoji: '🎬', title: '«Клаус»',
      lead: 'Мультфильм 2019 года о почтальоне, который попал на край света, и о том, как одно маленькое доброе дело запускает другое. Очень красивый, очень тёплый — и прямо про то, зачем мы дарим подарки своими руками.',
      steps: ['Посмотри его, когда будешь думать, что подарить своему подопечному. Вдохновение гарантировано.'],
      tip: 'Возьми платочки. На всякий случай.',
      link: ['Найти фильм', kp('Клаус 2019')],
    },
    12: {
      kind: 'recipe', emoji: '🍪', title: 'Имбирные пряники',
      lead: 'Запах, по которому сразу понятно: скоро Новый год. Тесто простое, а украшать можно всей компанией.',
      steps: [
        'Растопи 100 г сливочного масла со 100 г мёда и 100 г сахара. Сними с огня.',
        'Добавь по 2 ч. л. молотого имбиря и корицы, щепотку гвоздики и мускатного ореха.',
        'Вбей 1 яйцо, добавь 1 ч. л. разрыхлителя и около 350 г муки. Замеси мягкое тесто.',
        'Убери его на час в холодильник, потом раскатай в 4–5 мм и вырежи ёлочки, звёзды, человечков.',
        'Выпекай 8–10 минут при 180°. Пряники должны остаться мягкими.',
        'Глазурь: белок + 150 г сахарной пудры + капля лимонного сока. Рисуй из пакетика с отрезанным уголком.',
      ],
      tip: 'Сделай в пряниках дырочку трубочкой до выпечки — и повесь их на ёлку.',
    },
    13: {
      kind: 'craft', emoji: '❄️', title: 'Бумажные снежинки',
      lead: 'Помнишь, как вырезали их в школе и клеили на окна мылом? Самое время вспомнить.',
      steps: [
        'Возьми квадрат тонкой бумаги и сложи его по диагонали треугольником.',
        'Сложи ещё раз пополам, а потом — в три части, как веер (так у снежинки будет шесть лучей, как у настоящей).',
        'Срежь лишний хвостик ровно, а по краям вырезай что угодно: уголки, полукруги, ёлочки.',
        'Аккуратно разверни — каждая выходит неповторимой.',
        'Приклей на окно капелькой воды с мылом или повесь на нитку над столом.',
      ],
      tip: 'Пусть каждый в доме вырежет по одной — и подпишет на обороте желание на новый год.',
    },
    14: {
      kind: 'cartoon', emoji: '☀️', title: '«Дед Мороз и лето»',
      lead: 'Мультик 1969 года о том, как Дед Мороз узнал, что бывает лето, и отправился его искать. «Что такое лето? Это птицы и цветы…» — да, теперь она у тебя в голове.',
      steps: ['Двадцать минут чистого детства. Посмотри и вспомни, как ждал(а) Деда Мороза.'],
      tip: 'Хороший повод пересмотреть детские фото с утренников.',
      link: ['Найти мультик', yv('Дед Мороз и лето мультфильм 1969')],
    },
    15: {
      kind: 'playlist', emoji: '🎄', title: 'Рождество по всему миру',
      lead: 'Сегодня жеребьёвка! Пока ждёшь, кто тебе выпадет, — песни, которые звучат в каждом торговом центре мира и всё равно не надоедают.',
      list: [
        ['Let It Snow!', 'Dean Martin', ym('Let It Snow Dean Martin')],
        ['Jingle Bell Rock', 'Bobby Helms', ym('Jingle Bell Rock Bobby Helms')],
        ['Last Christmas', 'Wham!', ym('Last Christmas Wham')],
        ['All I Want for Christmas Is You', 'Mariah Carey', ym('All I Want for Christmas Is You')],
        ['It’s Beginning to Look a Lot Like Christmas', 'Michael Bublé', ym('Beginning to Look a Lot Like Christmas Buble')],
        ['Happy New Year', 'ABBA', ym('Happy New Year ABBA')],
        ['Christmas Lights', 'Coldplay', ym('Christmas Lights Coldplay')],
        ['Underneath the Tree', 'Kelly Clarkson', ym('Underneath the Tree Kelly Clarkson')],
        ['Snowman', 'Sia', ym('Snowman Sia')],
      ],
    },
    16: {
      kind: 'game', emoji: '🎭', title: 'Новогодний крокодил',
      lead: 'Лучшая игра для компании: без подготовки, без реквизита, гарантированно до слёз. Показывай слово без слов — остальные угадывают.',
      steps: [
        'Лёгкие: снеговик, мандарин, бенгальский огонь, оливье, гирлянда, сосулька.',
        'Средние: бой курантов, Снегурочка, коньки, подарок под ёлкой, дед с бородой застрял в трубе.',
        'Сложные: «Ирония судьбы», похмелье первого января, тайный Санта, загадать желание и съесть бумажку.',
      ],
      tip: 'Можно играть и по видеосвязи с теми, кто далеко. Так даже смешнее.',
    },
    17: {
      kind: 'books', emoji: '📖', title: 'Четыре книги под плед',
      lead: 'Короткие, зимние, такие, что хочется читать вслух. Каждую можно осилить за пару вечеров.',
      list: [
        ['Рождественская песнь в прозе', 'Чарльз Диккенс — о том, как скряга за одну ночь научился радоваться', null],
        ['Щелкунчик и Мышиный король', 'Э. Т. А. Гофман — та самая сказка, без которой нет балета', null],
        ['Волшебная зима', 'Туве Янссон — Муми-тролль впервые не уснул на всю зиму', null],
        ['Тёплый хлеб', 'Константин Паустовский — коротко, по-зимнему и очень по-доброму', null],
      ],
      tip: 'Почитай вслух кому-нибудь перед сном. Взрослым тоже нравится.',
    },
    18: {
      kind: 'recipe', emoji: '🍷', title: 'Глинтвейн, который можно всем',
      lead: 'Безалкогольный — на вишнёвом соке, но пахнет так же, как на рождественской ярмарке. Если хочется классики — замени сок на сухое красное.',
      steps: [
        'В кастрюлю — 1 л вишнёвого или виноградного сока.',
        'Добавь палочку корицы, 4–5 бутонов гвоздики, 2 звёздочки бадьяна, пару кусочков имбиря.',
        'Нарежь кружками апельсин и половинку яблока — туда же.',
        'Грей на маленьком огне 15 минут, не доводя до кипения. Мёд — по вкусу.',
        'Разлей по кружкам и выйди с одной на балкон.',
      ],
      tip: 'Остатки специй не выбрасывай — положи в блюдце, в комнате будет пахнуть Рождеством.',
    },
    19: {
      kind: 'film', emoji: '🏠', title: '«Один дома»',
      lead: 'Кевин, ловушки, мокрые бандиты, суп «Ешь, Кевин»… Фильм 1990 года, который каждый декабрь смотрят миллионы — и каждый раз смеются в тех же местах.',
      steps: ['Собери тех, с кем смотрел(а) его в детстве. Попкорн обязателен.'],
      tip: 'Попробуй вспомнить, сколько ловушек было у Кевина, — а потом посчитай во время просмотра.',
      link: ['Найти фильм', kp('Один дома 1990')],
    },
    20: {
      kind: 'cartoon', emoji: '⛄', title: '«Снеговик-почтовик»',
      lead: 'Мультфильм 1955 года: дети лепят снеговика и отправляют его с письмом к Деду Морозу. Самый правильный мультик для тех, кто тоже пишет письма Санте.',
      steps: ['Посмотри — и напиши кому-нибудь настоящее письмо. Хотя бы в мессенджере, но длинное и от руки по смыслу.'],
      link: ['Найти мультик', yv('Снеговик-почтовик мультфильм 1955')],
    },
    21: {
      kind: 'ritual', emoji: '🕯', title: 'Самая длинная ночь',
      lead: 'Сегодня зимнее солнцестояние: самая длинная ночь в году. С завтрашнего дня свет начинает возвращаться — по минуте в день. Это стоит отметить.',
      steps: [
        'Когда стемнеет, выключи весь свет и все экраны.',
        'Зажги свечи — сколько найдёшь.',
        'Назови три вещи, которые были тёмными в этом году, и три, которые были светлыми.',
        'Загадай, что хочешь вырастить в себе вместе с прибывающим днём.',
      ],
      tip: 'В старину в эту ночь не спали до рассвета. Можно не так радикально — но хотя бы без телефона до полуночи.',
    },
    22: {
      kind: 'playlist', emoji: '🎹', title: 'Музыка для мастерской',
      lead: 'Подарок своими руками сам себя не сделает. Вот музыка без слов, под которую хорошо монтировать, рисовать, клеить и писать.',
      list: [
        ['Christmas Time Is Here', 'Vince Guaraldi Trio', ym('Christmas Time Is Here Vince Guaraldi')],
        ['Linus and Lucy', 'Vince Guaraldi Trio', ym('Linus and Lucy Vince Guaraldi')],
        ['Вальс цветов', 'П. И. Чайковский, «Щелкунчик»', ym('Чайковский Вальс цветов')],
        ['Танец Феи Драже', 'П. И. Чайковский, «Щелкунчик»', ym('Танец Феи Драже')],
        ['Вальс из «Метели»', 'Георгий Свиридов', ym('Свиридов Метель вальс')],
        ['Somewhere in My Memory', 'Джон Уильямс, «Один дома»', ym('Somewhere in My Memory John Williams')],
      ],
      tip: 'Поставь таймер на 50 минут работы и 10 минут какао. Так подарок будет готов быстрее, чем кажется.',
    },
    23: {
      kind: 'kind', emoji: '💌', title: 'Пять тайных добрых дел',
      lead: 'Тайный Санта — это ведь не только про один подарок. Сегодня попробуй побыть им для всех вокруг, не подписываясь.',
      steps: [
        'Оставь записку с добрыми словами коллеге или соседу.',
        'Заплати за кофе человеку, который стоит за тобой.',
        'Напиши старому учителю или наставнику, чем он тебе помог.',
        'Покорми птиц: семечки, несолёное сало, овёс.',
        'Позвони бабушке или дедушке. Просто так, без повода.',
      ],
      tip: 'Самое приятное — никому не рассказывать. Ну, кроме Санты.',
    },
    24: {
      kind: 'film', emoji: '💝', title: '«Реальная любовь»',
      lead: 'Сочельник — и самый уютный фильм про то, как в Рождество все вдруг говорят друг другу важное. Десять историй, одна большая теплота.',
      steps: ['Пока смотришь, подумай: кому ты давно хочешь сказать что-то важное? Может, сегодня?'],
      tip: 'Сцена с табличками у двери — лучший пример подарка, сделанного своими руками.',
      link: ['Найти фильм', kp('Реальная любовь 2003')],
    },
    25: {
      kind: 'santa', emoji: '🎁', title: 'Неделя до Нового года',
      lead: 'Подарок для подопечного — главное окошко этого месяца. Если он ещё не готов, сегодня — идеальный день его закончить.',
      steps: [
        'Открой анкету подопечного ещё раз — вдруг там деталь, которую ты пропустил(а).',
        'Закончи «черновой вариант», даже неидеальный. Улучшать проще, чем начинать.',
        'Добавь личное: имя, внутреннюю шутку, отсылку к тому, что он любит.',
        'Загрузи подарок в мини-апп заранее — потом будет некогда.',
      ],
      tip: 'Застрял(а)? Задай вопрос подопечному в анонимном чате — он не узнает, кто ты.',
    },
    26: {
      kind: 'recipe', emoji: '🍎', title: 'Печёные яблоки с мёдом',
      lead: 'Самый уютный десерт: пять минут работы, а пахнет на весь дом.',
      steps: [
        'Возьми кислые яблоки и аккуратно вырежи сердцевину, не прорезая донышко.',
        'Положи внутрь ложку мёда, щепотку корицы, горсть орехов и изюма.',
        'Сверху — кусочек сливочного масла.',
        'Запекай 25–30 минут при 180°, пока кожура не начнёт трескаться.',
        'Подавай тёплыми, с шариком мороженого или ложкой сметаны.',
      ],
      tip: 'Пока яблоки в духовке, включи плейлист из 8-го окошка.',
    },
    27: {
      kind: 'film', emoji: '🪄', title: '«Чародеи»',
      lead: 'Новогодняя сказка 1982 года: НИИ волшебства, заколдованная невеста, «Три белых коня» и «Главное — видеть цель, верить в себя и не замечать препятствий». Если давно не смотрел(а) — она стала только лучше.',
      steps: ['Устрой «вечер советской новогодней сказки» с мандаринами и чаем из самовара (или чайника).'],
      link: ['Найти фильм', kp('Чародеи 1982')],
    },
    28: {
      kind: 'craft', emoji: '🍊', title: 'Апельсиновая гирлянда',
      lead: 'Самое простое и самое красивое украшение: сушёные апельсины светятся на окне, как витражи, и пахнут праздником.',
      steps: [
        'Нарежь 2–3 апельсина кружками толщиной 5 мм.',
        'Промокни салфеткой и разложи на пергаменте.',
        'Суши в духовке при 90–100° около трёх часов, переворачивая раз в час.',
        'Нанижи на нитку вместе с палочками корицы и шишками.',
        'Повесь на окно — на просвет будет очень красиво.',
      ],
      tip: 'Пара кружков в подарочной упаковке — и подарок выглядит как из европейской лавки.',
    },
    29: {
      kind: 'idea', emoji: '🌟', title: '26 радостей 2026 года',
      lead: 'Год назывался 2026 — значит, в нём было как минимум 26 хороших вещей. Сегодня найди их все.',
      steps: [
        'Открой галерею в телефоне и пролистай год с января.',
        'Выписывай всё, что радовало: большое и совсем маленькое — вкусный завтрак тоже считается.',
        'Когда дойдёшь до 26 — отправь список тем, кто в нём упомянут.',
      ],
      tip: 'Скорее всего, ты дойдёшь до 26 гораздо быстрее, чем думаешь. И это лучшее открытие декабря.',
    },
    30: {
      kind: 'recipe', emoji: '🥗', title: 'Оливье, как у бабушки',
      lead: 'Тридцатое декабря — день, когда вся страна режет кубиками. Классика без экспериментов — но с парой секретов.',
      steps: [
        'Отвари 4 картофелины, 2 моркови и 5 яиц. Остуди полностью — это главный секрет.',
        'Нарежь всё мелким кубиком, одинаковым, как в детстве: картофель, морковь, яйца, 4 солёных огурца, 300 г варёной колбасы или курицы.',
        'Добавь банку зелёного горошка и мелко нарезанный зелёный лук.',
        'Заправляй майонезом только перед подачей — так салат не «поплывёт».',
        'Соль и перец — в самом конце, после того как попробуешь.',
      ],
      tip: 'Резать вдвоём под «Иронию судьбы» на фоне — это тоже часть рецепта.',
    },
    31: {
      kind: 'ritual', emoji: '🥂', title: 'С Новым годом!',
      lead: 'Последнее окошко. Сегодня всё самое главное: близкие, ёлка, куранты. И подарок от твоего Санты.',
      steps: [
        'Утром загляни в мини-апп: подарок от тайного Санты может уже ждать тебя под ёлкой.',
        'Днём — «Ирония судьбы» фоном, пока готовишь стол.',
        'Перед курантами напиши желание на бумажке.',
        'Под бой курантов — сожги, брось пепел в бокал и выпей до последнего удара. Успеешь — сбудется.',
        'Поблагодари своего Санту. Он делал подарок своими руками — для тебя.',
      ],
      tip: 'Спасибо, что был(а) с нами этот декабрь. С Новым годом! 🎄',
      link: ['«Ирония судьбы»', kp('Ирония судьбы или С легким паром 1975')],
    },
  },
  en: {
    5: {
      kind: 'idea', emoji: '📸', title: 'How to shoot the lights',
      lead: 'Fairy lights usually come out as blobs on a phone. Five tricks to make your tree look cinematic.',
      steps: [
        'Shoot at dusk or turn off the main light: let only the lights glow.',
        'Wipe the lens — a greasy fingerprint turns lights into hazy streaks.',
        'Tap the brightest light on screen and drag the exposure down: colours get deeper.',
        'Put lights in the foreground and the tree further back: the blurred lights make bokeh.',
        'Portrait mode and a couple of steps back — the background turns magical by itself.',
      ],
      tip: 'Add a hand with a mug or a cat to the frame — a living photo is always warmer than a perfect one.',
    },
    6: {
      kind: 'recipe', emoji: '☕', title: 'Thick cocoa with marshmallows',
      lead: 'Not from a packet — the real thing, so thick the spoon nearly stands. Fifteen minutes and the evening is saved.',
      steps: [
        'In a small pan mix 2 tbsp cocoa powder, 1–2 tbsp sugar and a pinch of salt.',
        'Add a splash of milk and stir into a smooth paste — no lumps.',
        'Pour in the rest of the milk (300 ml per mug) and warm over medium heat, stirring. Don’t boil.',
        'Drop in 20 g dark chocolate and let it melt. A drop of vanilla if you like.',
        'Pour into your favourite mug and top with marshmallows. Toast them with a lighter, campfire-style.',
      ],
      tip: 'A pinch of cinnamon and cayenne turns it into Mexican hot chocolate.',
    },
    7: {
      kind: 'cartoon', emoji: '📺', title: '“The Snowman”',
      lead: 'The 1982 short about a boy whose snowman comes alive one winter night. Almost no words — just music, snow and flying over the sleeping town.',
      steps: ['Wrap up in a blanket, make yesterday’s cocoa and watch it with someone who grew up on it too.'],
      tip: '“Walking in the Air” will stay with you for the rest of the evening. That’s fine.',
      link: ['Find it', yt('The Snowman 1982 Raymond Briggs')],
    },
    8: {
      kind: 'playlist', emoji: '🎶', title: 'Snow outside',
      lead: 'The songs our parents decorated the tree to. Put them on while you potter around the house — it will feel more festive by itself.',
      list: [
        ['White Christmas', 'Bing Crosby', sp('White Christmas Bing Crosby')],
        ['Have Yourself a Merry Little Christmas', 'Judy Garland', sp('Have Yourself a Merry Little Christmas Judy Garland')],
        ['The Christmas Song', 'Nat King Cole', sp('The Christmas Song Nat King Cole')],
        ['Sleigh Ride', 'The Ronettes', sp('Sleigh Ride Ronettes')],
        ['Rockin’ Around the Christmas Tree', 'Brenda Lee', sp('Rockin Around the Christmas Tree Brenda Lee')],
        ['Santa Baby', 'Eartha Kitt', sp('Santa Baby Eartha Kitt')],
        ['Winter Wonderland', 'Ella Fitzgerald', sp('Winter Wonderland Ella Fitzgerald')],
        ['Blue Christmas', 'Elvis Presley', sp('Blue Christmas Elvis Presley')],
      ],
    },
    9: {
      kind: 'idea', emoji: '📝', title: 'The year on one page',
      lead: 'Before the year ends, live it once more — briefly and honestly. Take paper (real paper) and answer:',
      steps: [
        'Three best moments of this year.',
        'What did I do for the first time?',
        'Who was there when it was hard?',
        'What did I learn — even something small?',
        'What am I letting go of and not taking into the new year?',
        'One word to name this year.',
      ],
      tip: 'Fold the page and hide it until next December. It will be fascinating to read.',
    },
    10: {
      kind: 'walk', emoji: '🏮', title: 'A walk for the lights',
      lead: 'Tonight, go out not on an errand but simply to see the town in lights.',
      steps: [
        'Fill a thermos with tea, lemon and honey (or cocoa from window 6).',
        'Pick the street with the most lights — the main square, a market, a decorated yard.',
        'Photograph the three most beautiful windows you pass.',
        'Take someone along. Or call someone while you walk.',
      ],
      tip: 'If it’s frosty, even better. Red cheeks, breath clouds, crunching snow: December as it is.',
    },
    11: {
      kind: 'film', emoji: '🎬', title: '“Klaus”',
      lead: 'A 2019 animated film about a postman sent to the edge of the world, and how one small kindness sparks another. Beautiful, warm — and exactly about why we make gifts by hand.',
      steps: ['Watch it while you’re thinking about your giftee. Inspiration guaranteed.'],
      tip: 'Keep tissues nearby. Just in case.',
      link: ['Find it', jw('Klaus')],
    },
    12: {
      kind: 'recipe', emoji: '🍪', title: 'Gingerbread cookies',
      lead: 'The smell that tells you New Year is near. The dough is simple, and decorating is a group activity.',
      steps: [
        'Melt 100 g butter with 100 g honey and 100 g sugar. Take off the heat.',
        'Add 2 tsp each of ground ginger and cinnamon, a pinch of cloves and nutmeg.',
        'Beat in 1 egg, add 1 tsp baking powder and about 350 g flour. Knead a soft dough.',
        'Chill for an hour, roll out to 4–5 mm and cut out trees, stars and little people.',
        'Bake 8–10 minutes at 180°C. They should stay soft.',
        'Icing: 1 egg white + 150 g icing sugar + a drop of lemon juice. Pipe from a bag with the corner cut off.',
      ],
      tip: 'Poke a hole with a straw before baking — and hang them on the tree.',
    },
    13: {
      kind: 'craft', emoji: '❄️', title: 'Paper snowflakes',
      lead: 'Remember cutting them out at school and sticking them on the windows? Time to remember.',
      steps: [
        'Take a square of thin paper and fold it diagonally into a triangle.',
        'Fold in half again, then in three like a fan — that gives six points, like a real snowflake.',
        'Trim the tail straight and cut anything along the edges: notches, half-moons, little trees.',
        'Unfold carefully — every one is unique.',
        'Stick it to the window with a drop of soapy water or hang it on a thread.',
      ],
      tip: 'Let everyone at home cut one and write a wish for the new year on the back.',
    },
    14: {
      kind: 'cartoon', emoji: '🎹', title: '“A Charlie Brown Christmas”',
      lead: 'The 1965 special where Charlie Brown looks for the meaning of Christmas and finds the saddest little tree. Jazz piano, snow and a lot of heart.',
      steps: ['Twenty-five minutes of pure childhood. Watch and remember how you waited for Christmas.'],
      tip: 'A good excuse to dig out old photos of childhood holidays.',
      link: ['Find it', jw('A Charlie Brown Christmas')],
    },
    15: {
      kind: 'playlist', emoji: '🎄', title: 'Christmas around the world',
      lead: 'Draw day! While you wait to find out who you got — the songs that play in every mall on Earth and still never get old.',
      list: [
        ['Let It Snow!', 'Dean Martin', sp('Let It Snow Dean Martin')],
        ['Jingle Bell Rock', 'Bobby Helms', sp('Jingle Bell Rock Bobby Helms')],
        ['Last Christmas', 'Wham!', sp('Last Christmas Wham')],
        ['All I Want for Christmas Is You', 'Mariah Carey', sp('All I Want for Christmas Is You')],
        ['It’s Beginning to Look a Lot Like Christmas', 'Michael Bublé', sp('Beginning to Look a Lot Like Christmas Buble')],
        ['Happy New Year', 'ABBA', sp('Happy New Year ABBA')],
        ['Christmas Lights', 'Coldplay', sp('Christmas Lights Coldplay')],
        ['Underneath the Tree', 'Kelly Clarkson', sp('Underneath the Tree Kelly Clarkson')],
        ['Snowman', 'Sia', sp('Snowman Sia')],
      ],
    },
    16: {
      kind: 'game', emoji: '🎭', title: 'Holiday charades',
      lead: 'The best party game: no prep, no props, tears of laughter guaranteed. Act out the word without speaking — the others guess.',
      steps: [
        'Easy: snowman, tangerine, sparkler, fairy lights, icicle, reindeer.',
        'Medium: the midnight countdown, ice skating, a present under the tree, Santa stuck in the chimney.',
        'Hard: “Home Alone”, January 1st hangover, Secret Santa, making a wish at midnight.',
      ],
      tip: 'Works on a video call with people far away too. It’s even funnier.',
    },
    17: {
      kind: 'books', emoji: '📖', title: 'Four books for under a blanket',
      lead: 'Short, wintry, made for reading aloud. Each one takes a couple of evenings.',
      list: [
        ['A Christmas Carol', 'Charles Dickens — a miser learns joy in one night', null],
        ['The Nutcracker and the Mouse King', 'E. T. A. Hoffmann — the fairy tale behind the ballet', null],
        ['Moominland Midwinter', 'Tove Jansson — Moomintroll wakes up in the middle of winter', null],
        ['The Polar Express', 'Chris Van Allsburg — a train ride to the North Pole', null],
      ],
      tip: 'Read one aloud to someone before bed. Grown-ups like it too.',
    },
    18: {
      kind: 'recipe', emoji: '🍷', title: 'Mulled wine for everyone',
      lead: 'Alcohol-free — made with cherry juice, but it smells exactly like a Christmas market. For the classic, swap the juice for dry red wine.',
      steps: [
        'Pour 1 litre of cherry or grape juice into a pan.',
        'Add a cinnamon stick, 4–5 cloves, 2 star anise and a few slices of ginger.',
        'Slice an orange and half an apple into rounds — in they go.',
        'Warm on low heat for 15 minutes without boiling. Honey to taste.',
        'Pour into mugs and take one out onto the balcony.',
      ],
      tip: 'Don’t throw away the spices — put them in a saucer and the room will smell of Christmas.',
    },
    19: {
      kind: 'film', emoji: '🏠', title: '“Home Alone”',
      lead: 'Kevin, the traps, the Wet Bandits… The 1990 film millions watch every December, laughing at the same moments every time.',
      steps: ['Gather the people you watched it with as a kid. Popcorn is mandatory.'],
      tip: 'Guess how many traps Kevin set — then count them while you watch.',
      link: ['Find it', jw('Home Alone')],
    },
    20: {
      kind: 'cartoon', emoji: '🎅', title: '“How the Grinch Stole Christmas!”',
      lead: 'The 1966 classic: a grumpy green creature tries to steal Christmas and learns it doesn’t come from a store. The perfect cartoon for people making gifts by hand.',
      steps: ['Watch it — then write someone a real letter. Long, honest, just because.'],
      link: ['Find it', jw('How the Grinch Stole Christmas 1966')],
    },
    21: {
      kind: 'ritual', emoji: '🕯', title: 'The longest night',
      lead: 'Today is the winter solstice: the longest night of the year. From tomorrow the light starts coming back, a minute a day. Worth celebrating.',
      steps: [
        'When it gets dark, turn off all the lights and all the screens.',
        'Light candles — as many as you can find.',
        'Name three dark things from this year, and three bright ones.',
        'Wish for something you want to grow in yourself as the days get longer.',
      ],
      tip: 'In the old days people stayed up until dawn tonight. No need to go that far — but maybe no phone until midnight.',
    },
    22: {
      kind: 'playlist', emoji: '🎹', title: 'Music for the workshop',
      lead: 'A handmade gift won’t make itself. Here is music without words — good for editing, drawing, gluing and writing.',
      list: [
        ['Christmas Time Is Here', 'Vince Guaraldi Trio', sp('Christmas Time Is Here Vince Guaraldi')],
        ['Linus and Lucy', 'Vince Guaraldi Trio', sp('Linus and Lucy Vince Guaraldi')],
        ['Waltz of the Flowers', 'Tchaikovsky, The Nutcracker', sp('Tchaikovsky Waltz of the Flowers')],
        ['Dance of the Sugar Plum Fairy', 'Tchaikovsky, The Nutcracker', sp('Dance of the Sugar Plum Fairy')],
        ['The Snowstorm: Waltz', 'Georgy Sviridov', sp('Sviridov Snowstorm Waltz')],
        ['Somewhere in My Memory', 'John Williams, Home Alone', sp('Somewhere in My Memory John Williams')],
      ],
      tip: 'Set a timer: 50 minutes of work, 10 minutes of cocoa. The gift will be ready sooner than you think.',
    },
    23: {
      kind: 'kind', emoji: '💌', title: 'Five secret kindnesses',
      lead: 'Secret Santa isn’t just about one gift. Today, try being one for everyone around you — without signing your name.',
      steps: [
        'Leave a note with kind words for a colleague or neighbour.',
        'Pay for the coffee of the person behind you.',
        'Write to an old teacher or mentor about how they helped you.',
        'Feed the birds: seeds, unsalted fat, oats.',
        'Call a grandparent. Just because.',
      ],
      tip: 'The best part is telling no one. Except Santa.',
    },
    24: {
      kind: 'film', emoji: '💝', title: '“Love Actually”',
      lead: 'Christmas Eve — and the cosiest film about how at Christmas everyone suddenly says the important things. Ten stories, one big warmth.',
      steps: ['While you watch, think: who have you long wanted to tell something important? Maybe tonight?'],
      tip: 'The cue-card scene at the door is the best example of a handmade gift ever filmed.',
      link: ['Find it', jw('Love Actually')],
    },
    25: {
      kind: 'santa', emoji: '🎁', title: 'A week to New Year',
      lead: 'The gift for your giftee is the main window of this month. If it isn’t ready yet, today is the perfect day to finish it.',
      steps: [
        'Read your giftee’s profile once more — there may be a detail you missed.',
        'Finish a rough version, even an imperfect one. Improving is easier than starting.',
        'Add something personal: their name, an inside joke, a nod to what they love.',
        'Upload the gift to the app early — later you’ll be busy.',
      ],
      tip: 'Stuck? Ask your giftee in the anonymous chat — they won’t know it’s you.',
    },
    26: {
      kind: 'recipe', emoji: '🍎', title: 'Baked apples with honey',
      lead: 'The cosiest dessert: five minutes of work, and the whole house smells wonderful.',
      steps: [
        'Take tart apples and carefully core them without cutting through the bottom.',
        'Fill with a spoon of honey, a pinch of cinnamon, a handful of nuts and raisins.',
        'Top with a knob of butter.',
        'Bake 25–30 minutes at 180°C until the skin starts to crack.',
        'Serve warm with a scoop of ice cream or a spoon of cream.',
      ],
      tip: 'While they bake, put on the playlist from window 8.',
    },
    27: {
      kind: 'film', emoji: '🪄', title: '“The Polar Express”',
      lead: 'A boy who has stopped believing boards a mysterious train to the North Pole on Christmas Eve. Hot chocolate, snow, a silver bell — pure magic.',
      steps: ['Make it a proper film night: blankets, cocoa, lights off.'],
      link: ['Find it', jw('The Polar Express')],
    },
    28: {
      kind: 'craft', emoji: '🍊', title: 'Orange garland',
      lead: 'The simplest and most beautiful decoration: dried oranges glow in the window like stained glass and smell of the holidays.',
      steps: [
        'Slice 2–3 oranges into 5 mm rounds.',
        'Pat dry and lay out on baking paper.',
        'Dry in the oven at 90–100°C for about three hours, turning every hour.',
        'Thread them on a string with cinnamon sticks and pine cones.',
        'Hang in the window — against the light they are gorgeous.',
      ],
      tip: 'A couple of slices on a gift wrap — and it looks like it came from a little European shop.',
    },
    29: {
      kind: 'idea', emoji: '🌟', title: '26 joys of 2026',
      lead: 'The year was called 2026 — so it held at least 26 good things. Today, find them all.',
      steps: [
        'Open your phone’s photo gallery and scroll the year from January.',
        'Write down everything that made you happy: big and tiny — a good breakfast counts.',
        'When you reach 26, send the list to the people who appear in it.',
      ],
      tip: 'You’ll probably reach 26 much sooner than you think. That’s the best discovery of December.',
    },
    30: {
      kind: 'recipe', emoji: '🥗', title: 'Olivier salad',
      lead: 'The New Year’s Eve salad of a whole part of the world. Classic, no experiments — but with a couple of secrets.',
      steps: [
        'Boil 4 potatoes, 2 carrots and 5 eggs. Let them cool completely — that’s the main secret.',
        'Dice everything small and even: potatoes, carrots, eggs, 4 pickles, 300 g cooked ham or chicken.',
        'Add a tin of green peas and finely chopped spring onion.',
        'Dress with mayonnaise only just before serving, so it stays fresh.',
        'Salt and pepper at the very end, after tasting.',
      ],
      tip: 'Chopping together with a holiday film in the background is part of the recipe.',
    },
    31: {
      kind: 'ritual', emoji: '🥂', title: 'Happy New Year!',
      lead: 'The last window. Today is about what matters most: your people, the tree, the countdown. And a gift from your Santa.',
      steps: [
        'In the morning, open the app: your Secret Santa’s gift may already be waiting under the tree.',
        'Write a wish on a slip of paper before midnight.',
        'As the clock strikes — make your wish, hug your people, and let the new year in.',
        'Thank your Santa. They made a gift by hand — for you.',
      ],
      tip: 'Thank you for spending this December with us. Happy New Year! 🎄',
    },
  },
};
