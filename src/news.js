// Рассылки бота: анонсы новичков, напоминания по срокам и сводки. Здесь только тексты и правила «когда пора» —
// чистые функции без хранилища, поэтому их легко проверить тестами. Отправляет их такт в santa.js.
import { esc } from './lib.js';

export const DAY = 86400_000, HOUR = 3600_000;
// Новичков в компании объявляем не сразу: ждём, пока соберутся пришедшие по одной ссылке, и шлём одним сообщением
export const JOIN_DEBOUNCE = 90_000;
// Общая игра большая: о новичках там — вечерняя сводка раз в сутки (18:00 по Москве)
export const WORLD_DIGEST_UTC_HOUR = 15;
// Пока в общей игре немного людей, о новичках рассказываем сразу, как в компаниях; сводка — только когда станет многолюдно
export const WORLD_LIVE_LIMIT = 200;
// Сводка «под ёлкой уже N подарков» не чаще: в компании раз в 6 часов, в общей игре раз в сутки
export const PROGRESS_EVERY = { group: 6 * HOUR, world: DAY };

// Короткая визитка новичка для анонса: имя, город и пара увлечений. Всю анкету видит только его Санта
export function intro(about, likes, fallbackName) {
  // Имя и город с заглавной: люди часто пишут их строчными
  const cap = (x) => x.charAt(0).toLocaleUpperCase('ru') + x.slice(1);
  const name = cap((about?.name || fallbackName || '').trim()) || '?';
  const city = cap((about?.city || '').trim());
  const loves = String(likes || about?.likes || '')
    .split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).slice(0, 2);
  return { name, city, loves };
}

const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};
const people = (n, lang) => (lang === 'ru' ? `${n} ${plural(n, 'человек', 'человека', 'человек')}` : `${n} ${n === 1 ? 'person' : 'people'}`);
const days = (n, lang) => (lang === 'ru' ? `${n} ${plural(n, 'день', 'дня', 'дней')}` : `${n} ${n === 1 ? 'day' : 'days'}`);

// Визитка без падежей — город и увлечения пишут люди, склонять их надёжно нельзя: «Максим · Казань · горы, плёнка»
function card(p) {
  return [`<b>${esc(p.name)}</b>`, p.city && esc(p.city), p.loves.length && p.loves.map(esc).join(', ')].filter(Boolean).join(' · ');
}
const details = (p) => [p.city && esc(p.city), p.loves.length && p.loves.map(esc).join(', ')].filter(Boolean).join(' · ');

export const NEWS = {
  ru: {
    joined: (where, list, total) => {
      if (list.length === 1) return `🎄 <b>${esc(list[0].name)}</b> теперь с нами ${where}.${details(list[0]) ? `\n${details(list[0])}` : ''}\n\nВсего уже ${people(total, 'ru')}.`;
      const shown = list.slice(0, 4).map((p) => `• ${card(p)}`).join('\n');
      const more = list.length > 4 ? `\n…и ещё ${people(list.length - 4, 'ru')}` : '';
      return `🎄 <b>Пополнение ${where}</b>\n\n${shown}${more}\n\nВсего уже ${people(total, 'ru')}.`;
    },
    digest: (list, total, drawIn) => {
      const shown = list.slice(0, 5).map((p) => `• ${card(p)}`).join('\n');
      const more = list.length > 5 ? `\n…и ещё ${people(list.length - 5, 'ru')}` : '';
      return `🌙 <b>За сутки к общей игре присоединились ${people(list.length, 'ru')}</b>\n\n${shown}${more}\n\nВсего писем: ${total}. До жеребьёвки ${days(drawIn, 'ru')}.`;
    },
    welcome: (where, drawAt) => `✉️ <b>Письмо у Санты.</b> Ты участвуешь ${where}.\n\nЖеребьёвка — ${drawAt}. До неё анкету можно дополнять: чем больше деталей, тем точнее подарок.\n\nПозови друзей — вместе веселее.`,
    drawSoon: (where, n) => `⏳ <b>До жеребьёвки ${days(n, 'ru')}</b> ${where}.\n\nЗагляни в анкету: допиши, что слушаешь, каким был год и о чём мечтаешь. Санта увидит только то, что там написано.`,
    drawTomorrow: (where) => `⏳ <b>Жеребьёвка уже завтра</b> ${where}.\n\nПоследний шанс дописать анкету — после жеребьёвки она уйдёт Санте как есть.`,
    drawHour: (where) => `🎲 <b>Через час жеребьёвка</b> ${where}. Скоро узнаешь, кому даришь.`,
    fillReminder: (n, d) => `🎄 <b>Вот и декабрь!</b>\n\nДо жеребьёвки тайного Санты — ${days(n, 'ru')}, она пройдёт ${d}. Твоей анкеты пока нет, а без неё участвовать не получится.\n\nЗаполнить — пара минут: что любишь, что слушаешь, каким был год. По этому Санта и придумает подарок.`,
    lettersClosing: (n) => `✉️ Сбор писем в общей игре закрывается через ${days(n, 'ru')}.\n\nНапиши письмо Санте — и получишь подарок, сделанный своими руками: видео, трек, квест-сайт.`,
    startNudge: (name, left) => `🛠 <b>Пора браться за подарок для ${esc(name)}.</b>\n\nДо срока ${days(left, 'ru')}. Загляни в анкету и идеи: хороший подарок занимает пару вечеров. Не знаешь, с чего начать — спроси в анонимном чате.`,
    underTree: (d, n, name) => `🎁 Под ёлкой уже ${d} из ${n} подарков.\n\n${esc(name)} всё ещё ждёт твой. Если нужна помощь с идеей — загляни в раздел идей.`,
    giftWaiting: () => `🎁 Под ёлкой со вчерашнего дня лежит подарок для тебя. Распакуй, Санта старался!`,
    allOpened: (where, n) => `✨ <b>Все ${n} подарков ${where} открыты.</b>\n\nСпасибо, что дарили своё время. С наступающим!`,
    muted: 'Общие рассылки выключены: новички, сводки и напоминания про сроки. Личное — вопросы Санты и подарки — всё равно придёт. Включить снова: /mute',
    unmuted: 'Общие рассылки снова включены. Выключить: /mute',
    lastCall: (n, d) => `🕯 <b>Осталось ${days(n, 'ru')}</b>\n\nСанта уже зажёг гирлянды и раскладывает письма по полочкам. Твоего среди них пока нет — но место для него он бережёт.\n\nЖеребьёвка — ${d}. Заполни анкету вечером, с чаем: что любишь, что слушаешь, каким был этот год. Пара минут — и совсем скоро кто-то начнёт делать подарок своими руками. Для тебя.`,
    proud: (n) => `✨ <b>Санта тобой гордится</b>\n\nТвоё письмо лежит у него на столе, рядом с кружкой какао. Он перечитал его дважды — и улыбнулся.\n\nУ него к тебе одна тёплая просьба: позови самых близких. Тех, с кем смеёшься до слёз, с кем хочется встретить этот Новый год, кто давно не получал ничего от души. Пусть в этом декабре кто-то сделает подарок своими руками и для них.\n\nДо жеребьёвки ${days(n, 'ru')} 🎄`,
    inviteClose: 'Позвать близких',
    invite: 'Позвать друзей',
    fill: 'Дописать анкету',
    write: 'Написать письмо',
    open: 'Открыть',
  },
  en: {
    joined: (where, list, total) => {
      if (list.length === 1) return `🎄 <b>${esc(list[0].name)}</b> just joined ${where}.${details(list[0]) ? `\n${details(list[0])}` : ''}\n\nThat makes ${people(total, 'en')}.`;
      const shown = list.slice(0, 4).map((p) => `• ${card(p)}`).join('\n');
      const more = list.length > 4 ? `\n…and ${people(list.length - 4, 'en')} more` : '';
      return `🎄 <b>New faces ${where}</b>\n\n${shown}${more}\n\nThat makes ${people(total, 'en')}.`;
    },
    digest: (list, total, drawIn) => {
      const shown = list.slice(0, 5).map((p) => `• ${card(p)}`).join('\n');
      const more = list.length > 5 ? `\n…and ${people(list.length - 5, 'en')} more` : '';
      return `🌙 <b>${people(list.length, 'en')} joined the open game today</b>\n\n${shown}${more}\n\nLetters so far: ${total}. The draw is in ${days(drawIn, 'en')}.`;
    },
    welcome: (where, drawAt) => `✉️ <b>Santa has your letter.</b> You are in ${where.replace(/^in /, '')}.\n\nThe draw is on ${drawAt}. Until then you can add to your profile: more detail means a better gift.\n\nInvite friends — it is more fun together.`,
    drawSoon: (where, n) => `⏳ <b>The draw is in ${days(n, 'en')}</b> ${where}.\n\nHave a look at your profile: add what you listen to, how your year went, what you dream of. Santa only sees what is written there.`,
    drawTomorrow: (where) => `⏳ <b>The draw is tomorrow</b> ${where}.\n\nLast chance to add to your profile — after the draw it goes to Santa as is.`,
    drawHour: (where) => `🎲 <b>The draw is in an hour</b> ${where}. You will soon know who you are giving to.`,
    fillReminder: (n, d) => `🎄 <b>December is here!</b>\n\nThe Secret Santa draw is in ${days(n, 'en')}, on ${d}. You don’t have a profile yet, and without one you can’t take part.\n\nIt takes a couple of minutes: what you love, what you listen to, how your year went. That’s what your Santa will build the gift on.`,
    lettersClosing: (n) => `✉️ Letters for the open game close in ${days(n, 'en')}.\n\nWrite to Santa and get a handmade gift: a video, a song, a quest website.`,
    startNudge: (name, left) => `🛠 <b>Time to start on the gift for ${esc(name)}.</b>\n\n${days(left, 'en')} left. Read their profile and the ideas: a good gift takes a couple of evenings. Not sure where to start? Ask in the anonymous chat.`,
    underTree: (d, n, name) => `🎁 ${d} of ${n} gifts are already under the tree.\n\n${esc(name)} is still waiting for yours. Need an idea? Check the ideas section.`,
    giftWaiting: () => `🎁 A gift has been waiting under the tree for you since yesterday. Unwrap it — your Santa tried hard!`,
    allOpened: (where, n) => `✨ <b>All ${n} gifts ${where} are open.</b>\n\nThank you for giving your time. Happy holidays!`,
    muted: 'General broadcasts are off: newcomers, digests and deadline reminders. Personal things — Santa’s questions and gifts — still arrive. Turn back on: /mute',
    unmuted: 'General broadcasts are back on. Turn off: /mute',
    lastCall: (n, d) => `🕯 <b>${days(n, 'en')} left</b>\n\nSanta has switched on the fairy lights and is sorting letters onto the shelves. Yours isn’t there yet — but he is keeping a spot for it.\n\nThe draw is on ${d}. Fill in your profile tonight over a cup of tea: what you love, what you listen to, how your year went. A couple of minutes — and soon someone will start making a gift by hand. For you.`,
    proud: (n) => `✨ <b>Santa is proud of you</b>\n\nYour letter is on his desk, next to a mug of cocoa. He read it twice — and smiled.\n\nHe has one warm request: invite the people closest to you. The ones you laugh with until you cry, the ones you want to see the New Year in with, the ones who haven’t had something made from the heart in a long time. Let someone make a gift by hand for them too this December.\n\n${days(n, 'en')} until the draw 🎄`,
    inviteClose: 'Invite my people',
    invite: 'Invite friends',
    fill: 'Add to my profile',
    write: 'Write a letter',
    open: 'Open',
  },
};

// Какое напоминание о жеребьёвке пора слать: за 3 дня, за день, за час (час — только компаниям)
export function drawReminder(left, world) {
  if (left <= 0) return null;
  if (left <= HOUR) return world ? null : 'hour';
  if (left <= DAY) return 'day';
  if (left <= 3 * DAY) return 'days';
  return null;
}

// Пора ли вечерняя сводка общей игры: после 15:00 UTC, один раз в сутки (ключ — дата)
export function digestKey(now) {
  const d = new Date(now);
  return d.getUTCHours() >= WORLD_DIGEST_UTC_HOUR ? `digest:world:${d.toISOString().slice(0, 10)}` : null;
}
