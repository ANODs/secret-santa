// Тексты бота. Каждое сообщение — короткое и с одним действием.
import { esc } from './lib.js';

const date = (ms, lang) => new Date(ms).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' });

export const TEXT = {
  ru: {
    open: 'Открыть',
    openLetter: 'Открыть письмо',
    openGift: 'Открыть подарок',
    reply: 'Ответить',
    write: 'Написать письмо',
    hello: (name) => `<b>${esc(name)}, это Тайный Санта, где подарки делают, а не покупают.</b>

Напиши письмо: что тебя радует и какой подарок ты бы хотел. После жеребьёвки получишь подопечного и сделаешь подарок ему: видео с друзьями, трек, квест-сайт, комикс. Вложенный вечер вместо денег.

Всё анонимно, пока подарок не откроют. Потом вы получите контакты друг друга.`,
    // where — «в общей игре» или «в компании «Офис»», уже экранировано
    where: (c) => (c.id === 'world' ? 'в общей игре' : `в компании «${esc(c.name)}»`),
    drawn: (where, code) => `🎲 <b>Жеребьёвка ${where} прошла.</b>

Ты Санта для подопечного под именем <b>${esc(code)}</b>. Его письмо уже ждёт тебя. Задавай вопросы в анонимном чате: он не узнает, кто спрашивает.`,
    drawnWard: (where) => `У тебя появился Санта ${where}. Он прочитал твоё письмо и уже думает. Если захочет что-то уточнить, вопрос придёт сюда.`,
    postponed: (circle, at, lang) => `В компании «${esc(circle)}» пока меньше трёх человек, жеребьёвку перенёс на ${date(at, lang)}. Позови ещё друзей.`,
    fromSanta: (code, text) => `✉️ <b>Санта пишет тебе</b> (${esc(code)})\n\n${esc(text)}\n\n<i>Ответь на это сообщение: ответ уйдёт анонимно.</i>`,
    fromWard: (code, text) => `✉️ <b>${esc(code)} отвечает</b>\n\n${esc(text)}\n\n<i>Ответь на это сообщение: ответ уйдёт анонимно.</i>`,
    sent: 'Отправил анонимно.',
    started: (where) => `🛠 Твой Санта ${where} начал делать подарок.`,
    delivered: (where) => `🎁 <b>Под ёлкой подарок для тебя</b> ${where}.\n\nРаспакуй его, и ты узнаешь, кто твой Санта.`,
    opened: (code, name, user) => `🎉 <b>${esc(code)} открыл твой подарок.</b>\n\nЭто был ${esc(name)}${user ? ` — @${esc(user)}` : ''}. Напиши ему, если хочется.`,
    thanks: (name, text) => `💌 <b>${esc(name)} говорит спасибо</b>\n\n${esc(text)}`,
    revealWard: (name, user) => `Твоим Сантой был ${esc(name)}${user ? ` — @${esc(user)}` : ''}.`,
    remind: (code, days) => `⏳ До конца срока ${days === 1 ? 'остался день' : `осталось ${days} дня`}. ${esc(code)} ждёт подарок. Если не успеваешь, отдай подопечного эльфам в приложении — так ему точно что-то достанется.`,
    expired: (code) => `Срок вышел, подарок для «${esc(code)}» так и не был отправлен. Подопечного забрали эльфы.`,
    orphanCall: (where) => `🧝 ${where[0].toUpperCase() + where.slice(1)} есть подопечный без подарка. Станешь эльфом и сделаешь ему что-нибудь маленькое?`,
    adopted: (where) => `🧝 У тебя новый Санта-эльф ${where}. Прошлый не успел, этот взялся сам.`,
    attachAsk: (code) => `Пришли сюда видео, трек, голосовое, картинку или файл. Положу в подарок для «${esc(code)}».`,
    attached: (code) => `Положил в подарок для «${esc(code)}». Когда всё готово, открой приложение и упакуй подарок.`,
    attachWhich: 'Для кого этот файл?',
    attachNone: 'Сейчас у тебя нет подопечного, которому можно положить файл в подарок.',
    gotFile: 'Файл из подарка 👆',
    noReplyTarget: 'Не понял, кому это. Переписка идёт в приложении.',
    groupCircle: (title) => `<b>Компания «${esc(title)}»</b>\n\nТайный Санта этого чата: пишем письма, получаем подопечных и делаем подарки своими руками. Анонимно до самого вскрытия.`,
    reported: 'Жалоба ушла модератору. Спасибо.',
    failed: 'Не получилось: ',
  },
  en: {
    open: 'Open',
    openLetter: 'Read the letter',
    openGift: 'Open the gift',
    reply: 'Reply',
    write: 'Write a letter',
    hello: (name) => `<b>${esc(name)}, this is a Secret Santa where gifts are made, not bought.</b>

Write a letter: what makes you happy and what gift you would love. After the draw you get a giftee and make something for them: a video with friends, a song, a quest website, a comic. An evening of your time instead of money.

It stays anonymous until the gift is opened. Then you both get each other's contacts.`,
    where: (c) => (c.id === 'world' ? 'in the open game' : `in the “${esc(c.name)}” group`),
    drawn: (where, code) => `🎲 <b>The draw ${where} is done.</b>

You are the Santa for <b>${esc(code)}</b>. Their letter is waiting. Ask questions in the anonymous chat: they won't know who's asking.`,
    drawnWard: (where) => `You now have a Santa ${where}. They have read your letter and are thinking. If they want to ask something, the question arrives here.`,
    postponed: (circle, at, lang) => `“${esc(circle)}” has fewer than three people, so the draw moved to ${date(at, lang)}. Invite a few more friends.`,
    fromSanta: (code, text) => `✉️ <b>Your Santa writes</b> (${esc(code)})\n\n${esc(text)}\n\n<i>Reply to this message: your answer stays anonymous.</i>`,
    fromWard: (code, text) => `✉️ <b>${esc(code)} replies</b>\n\n${esc(text)}\n\n<i>Reply to this message: your answer stays anonymous.</i>`,
    sent: 'Sent anonymously.',
    started: (where) => `🛠 Your Santa ${where} has started on your gift.`,
    delivered: (where) => `🎁 <b>There's a gift under the tree for you</b> ${where}.\n\nUnwrap it to find out who your Santa is.`,
    opened: (code, name, user) => `🎉 <b>${esc(code)} opened your gift.</b>\n\nIt was ${esc(name)}${user ? ` — @${esc(user)}` : ''}. Say hi if you like.`,
    thanks: (name, text) => `💌 <b>${esc(name)} says thank you</b>\n\n${esc(text)}`,
    revealWard: (name, user) => `Your Santa was ${esc(name)}${user ? ` — @${esc(user)}` : ''}.`,
    remind: (code, days) => `⏳ ${days === 1 ? 'One day' : `${days} days`} left. ${esc(code)} is waiting for a gift. If you can't make it, hand them to the elves in the app so they still get something.`,
    expired: (code) => `Time is up and the gift for “${esc(code)}” was never sent. The elves took over.`,
    orphanCall: (where) => `🧝 Someone ${where} has no gift yet. Want to be an elf and make them something small?`,
    adopted: (where) => `🧝 An elf Santa picked you up ${where}. The previous one ran out of time; this one volunteered.`,
    attachAsk: (code) => `Send a video, a song, a voice note, a picture or a file here. I'll put it in the gift for “${esc(code)}”.`,
    attached: (code) => `Added to the gift for “${esc(code)}”. When everything is ready, open the app and wrap it.`,
    attachWhich: 'Who is this file for?',
    attachNone: "You don't have a giftee to add a file for right now.",
    gotFile: 'A file from your gift 👆',
    noReplyTarget: 'Not sure who this is for. Chats live in the app.',
    groupCircle: (title) => `<b>“${esc(title)}” group</b>\n\nThis chat's Secret Santa: write letters, get giftees, make gifts by hand. Anonymous until unwrapped.`,
    reported: 'Report sent to a moderator. Thanks.',
    failed: 'Failed: ',
  },
};
