// Профиль бота на двух языках: имя, описания, команды, кнопка мини-аппа и аватар (art/avatar.jpg, если есть).
//   BOT_TOKEN=токен node scripts/profile.mjs   — применить отдельно; npm run setup делает это сам.
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PROFILE = {
  ru: {
    name: 'Санта от души',
    short: 'Тайный Санта, где подарки делают, а не покупают: видео с друзьями, трек, квест-сайт.',
    description: 'Тайный Санта, где подарки делают своими руками.\n\n✉️ Напиши письмо: что тебя радует и какой подарок ты хочешь\n🎲 После жеребьёвки получишь подопечного\n🎬 Сделай ему подарок: видео с друзьями, трек, квест-сайт, комикс\n🤫 Всё анонимно, вопросы — через бота\n🎁 Открыл подарок — узнал Санту и получил его Telegram\n\nНичего не покупаем. Вкладываем время.',
    commands: [['start', 'Открыть Санту'], ['santa', 'Виджет с гирляндой']],
    button: 'Санта',
  },
  en: {
    name: 'Heartmade Santa',
    short: 'A Secret Santa where gifts are made, not bought: a video with friends, a song, a quest site.',
    description: 'A Secret Santa where gifts are handmade.\n\n✉️ Write a letter: what makes you happy and what gift you would love\n🎲 After the draw you get a giftee\n🎬 Make them a gift: a video with friends, a song, a quest site, a comic\n🤫 Fully anonymous, questions go through the bot\n🎁 Open your gift to meet your Santa and get their Telegram\n\nNothing is bought. Time is what we give.',
    commands: [['start', 'Open Santa'], ['santa', 'Garland widget']],
    button: 'Santa',
  },
};

export async function applyProfile(token, webUrl, test) {
  const call = async (method, body) => {
    const res = await fetch(`https://api.telegram.org/bot${token}${test ? '/test' : ''}/${method}`, body instanceof FormData
      ? { method: 'POST', body }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const json = await res.json();
    console.log(method, body.language_code || '', json.ok ? 'ok' : json.description);
  };
  for (const [lang, p] of Object.entries(PROFILE)) {
    const language_code = lang === 'en' ? undefined : lang;
    await call('setMyName', { name: p.name, language_code });
    await call('setMyShortDescription', { short_description: p.short, language_code });
    await call('setMyDescription', { description: p.description, language_code });
    await call('setMyCommands', { commands: p.commands.map(([command, description]) => ({ command, description })), language_code });
  }
  // Кнопка слева от поля ввода открывает мини-апп
  await call('setChatMenuButton', { menu_button: { type: 'web_app', text: PROFILE.ru.button, web_app: { url: webUrl } } });
  const photo = new URL('../art/avatar.jpg', import.meta.url);
  if (existsSync(photo)) {
    const form = new FormData();
    form.append('photo', JSON.stringify({ type: 'static', photo: 'attach://file' }));
    form.append('file', new Blob([readFileSync(photo)], { type: 'image/jpeg' }), 'avatar.jpg');
    await call('setMyProfilePhoto', form);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.BOT_TOKEN) throw new Error('Запусти так: BOT_TOKEN=токен node scripts/profile.mjs');
  await applyProfile(process.env.BOT_TOKEN, 'https://santa.timoshkin.dev/', false);
}
