// Тексты бота. Каждое сообщение — короткое и с одним действием.
import { esc } from './lib.js';

export const date = (ms, lang) => new Date(ms).toLocaleDateString(lang === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' });

export const TEXT = {
  ru: {
    open: 'Открыть',
    openLetter: 'Открыть письмо',
    openGift: 'Открыть подарок',
    reply: 'Ответить',
    write: 'Написать письмо',
    hello: (name) => `<b>${esc(name)}, это Тайный Санта, где подарки делают, а не покупают.</b>

Напиши письмо: что тебя радует и какой подарок ты бы хотел. После жеребьёвки получишь подопечного и сделаешь подарок ему: видео с друзьями, трек, квест-сайт, комикс. Вложенный вечер вместо денег.

Санта узнает о тебе всё из анкеты, а ты его — нет. Тайный Санта остаётся тайным.`,
    // where — «в общей игре» или «в компании «Офис»», уже экранировано
    where: (c) => (c.id === 'world' ? 'в общей игре' : `в компании «${esc(c.name)}»`),
    drawn: (where, name) => `🎲 <b>Жеребьёвка ${where} прошла.</b>

Ты Санта для <b>${esc(name)}</b>. Анкета уже ждёт: что любит, что слушает, каким был год, о чём мечтает.

Ты знаешь, кому даришь, а он тебя — нет. Не пиши ему напрямую: вопросы задавай в анонимном чате, ответы придут сюда.`,
    drawnWard: (where) => `У тебя появился тайный Санта ${where}. Он прочитал твою анкету и уже думает над подарком. Кто он — ты не узнаешь, но его вопросы будут приходить сюда.`,
    postponed: (circle, at, lang) => `В компании «${esc(circle)}» пока меньше трёх человек, жеребьёвку перенёс на ${date(at, lang)}. Позови ещё друзей.`,
    fromSanta: (text) => `✉️ <b>Тебе пишет твой тайный Санта</b>\n\n${esc(text)}\n\n<i>Ответь на это сообщение: ответ уйдёт анонимно.</i>`,
    fromWard: (name, text) => `✉️ <b>${esc(name)} отвечает</b>\n\n${esc(text)}\n\n<i>Ответь на это сообщение: ответ уйдёт от тайного Санты.</i>`,
    sent: 'Отправил анонимно.',
    started: (where) => `🛠 Твой Санта ${where} начал делать подарок.`,
    delivered: (where) => `🎁 <b>Под ёлкой подарок для тебя</b> ${where}.\n\nРаспакуй его, и ты узнаешь, кто твой Санта.`,
    opened: (name, signed) => `🎉 <b>${esc(name)} открыл твой подарок.</b>\n\n${signed ? 'Ты подписал подарок, так что теперь он знает, что это был ты.' : 'Ты остался тайным Сантой. Если придёт спасибо, я перешлю.'}`,
    thanks: (name, text) => `💌 <b>${esc(name)} говорит спасибо</b>\n\n${esc(text)}`,
    revealWard: (name, user) => `Твоим Сантой был ${esc(name)}${user ? ` — @${esc(user)}` : ''}.`,
    remind: (name, days) => `⏳ До конца срока ${days === 1 ? 'остался день' : `осталось ${days} дня`}. ${esc(name)} ждёт подарок. Если не успеваешь, отдай подопечного эльфам в приложении — так ему точно что-то достанется.`,
    expired: (name) => `Срок вышел, подарок для ${esc(name)} так и не был отправлен. Подопечного забрали эльфы.`,
    orphanCall: (where) => `🧝 ${where[0].toUpperCase() + where.slice(1)} есть подопечный без подарка. Станешь эльфом и сделаешь ему что-нибудь маленькое?`,
    adopted: (where) => `🎅 У тебя новый тайный Санта ${where}. Он уже читает твою анкету — жди вопросов здесь.`,
    attachAsk: (name) => `Пришли сюда видео, трек, голосовое, картинку или файл. Положу в подарок для ${esc(name)}.`,
    attached: (name) => `Положил в подарок для ${esc(name)}. Когда всё готово, открой приложение и упакуй подарок.`,
    attachWhich: 'Для кого этот файл?',
    attachNone: 'Сейчас у тебя нет подопечного, которому можно положить файл в подарок.',
    gotFile: 'Файл из подарка 👆',
    noReplyTarget: 'Не понял, кому это. Переписка идёт в приложении.',
    groupCircle: () => `<b>Тайный Санта от души</b>

Один общий список на всех: пишешь письмо Санте, 15 декабря жеребьёвка — и ты делаешь подарок своими руками для кого-то из участников. Анонимно, пока он сам не узнает.`,
    reported: 'Жалоба ушла модератору. Спасибо.',
    // Приглашение: подпись к картинке, которую человек отправляет друзьям из мини-аппа
    join: '🎅 Участвовать',
    santaChanged: (where) => `🔄 Твой Санта ${where} поменяется — так бывает. Новый уже ищется, бот напишет, когда он появится.`,
    wardRematched: (where) => `🔄 Подопечный ${where} попросил другого Санту — видимо, не сложилось. Хочешь подарить кому-то ещё? Встань в очередь на новую жеребьёвку, и бот подберёт тебе нового подопечного.`,
    rematched: (where, name) => `🎲 <b>Новая жеребьёвка ${where}.</b>\n\nТеперь ты Санта для <b>${esc(name)}</b>. Анкета уже ждёт — загляни и задай вопрос в анонимном чате, если что-то неясно.`,
    inviteCaption: (c, count, text, draw, gift) => `<b>🎄 Тайный Санта · ${c.id === 'world' ? 'общая игра' : `«${esc(c.name)}»`}</b>\n\n${esc(text)}\n\n✉️ Анкета — до <b>${draw}</b>\n🎲 Жеребьёвка решит, кто кому дарит\n🎁 Подарки — до <b>${gift}</b>\n\n<i>Уже участвуют: ${count}</i>`,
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

Your Santa learns all about you from your profile; you never learn who they are.`,
    where: (c) => (c.id === 'world' ? 'in the open game' : `in the “${esc(c.name)}” group`),
    drawn: (where, name) => `🎲 <b>The draw ${where} is done.</b>

You are Santa for <b>${esc(name)}</b>. Their profile is waiting: what they love, listen to, how their year went, what they dream of.

You know who you're giving to; they don't know you. Don't message them directly: ask in the anonymous chat, answers arrive here.`,
    drawnWard: (where) => `You now have a secret Santa ${where}. They have read your profile and are thinking. You won't find out who they are, but their questions will arrive here.`,
    postponed: (circle, at, lang) => `“${esc(circle)}” has fewer than three people, so the draw moved to ${date(at, lang)}. Invite a few more friends.`,
    fromSanta: (text) => `✉️ <b>Your secret Santa writes</b>\n\n${esc(text)}\n\n<i>Reply to this message: your answer stays anonymous.</i>`,
    fromWard: (name, text) => `✉️ <b>${esc(name)} replies</b>\n\n${esc(text)}\n\n<i>Reply to this message: your answer stays anonymous.</i>`,
    sent: 'Sent anonymously.',
    started: (where) => `🛠 Your Santa ${where} has started on your gift.`,
    delivered: (where) => `🎁 <b>There's a gift under the tree for you</b> ${where}.\n\nUnwrap it to find out who your Santa is.`,
    opened: (name, signed) => `🎉 <b>${esc(name)} opened your gift.</b>\n\n${signed ? 'You signed it, so now they know it was you.' : 'You stayed a secret Santa. If a thank-you comes, I will forward it.'}`,
    thanks: (name, text) => `💌 <b>${esc(name)} says thank you</b>\n\n${esc(text)}`,
    revealWard: (name, user) => `Your Santa was ${esc(name)}${user ? ` — @${esc(user)}` : ''}.`,
    remind: (name, days) => `⏳ ${days === 1 ? 'One day' : `${days} days`} left. ${esc(name)} is waiting for a gift. If you can't make it, hand them to the elves in the app so they still get something.`,
    expired: (name) => `Time is up and the gift for ${esc(name)} was never sent. The elves took over.`,
    orphanCall: (where) => `🧝 Someone ${where} has no gift yet. Want to be an elf and make them something small?`,
    adopted: (where) => `🎅 You have a new secret Santa ${where}. They are reading your profile now — questions will arrive here.`,
    attachAsk: (name) => `Send a video, a song, a voice note, a picture or a file here. I'll put it in the gift for ${esc(name)}.`,
    attached: (name) => `Added to the gift for ${esc(name)}. When everything is ready, open the app and wrap it.`,
    attachWhich: 'Who is this file for?',
    attachNone: "You don't have a giftee to add a file for right now.",
    gotFile: 'A file from your gift 👆',
    noReplyTarget: 'Not sure who this is for. Chats live in the app.',
    groupCircle: () => `<b>Heartmade Secret Santa</b>

One shared list for everyone: write to Santa, the draw is on December 15 — and you make a handmade gift for another player. Anonymous until they find out.`,
    reported: 'Report sent to a moderator. Thanks.',
    join: '🎅 Join',
    santaChanged: (where) => `🔄 Your Santa ${where} is changing — it happens. A new one is on the way; the bot will tell you.`,
    wardRematched: (where) => `🔄 Your giftee ${where} asked for another Santa — it didn’t click. Want to give to someone else? Join the queue for a new draw and the bot will find you a new giftee.`,
    rematched: (where, name) => `🎲 <b>New draw ${where}.</b>\n\nYou are now Santa for <b>${esc(name)}</b>. Their profile is waiting — have a look and ask in the anonymous chat if anything is unclear.`,
    inviteCaption: (c, count, text, draw, gift) => `<b>🎄 Secret Santa · ${c.id === 'world' ? 'open game' : `“${esc(c.name)}”`}</b>\n\n${esc(text)}\n\n✉️ Profile — by <b>${draw}</b>\n🎲 The draw decides who gives to whom\n🎁 Gifts — by <b>${gift}</b>\n\n<i>Already in: ${count}</i>`,
    failed: 'Failed: ',
  },
};
