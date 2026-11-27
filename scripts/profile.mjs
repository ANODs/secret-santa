// Профиль бота на двух языках: имя, описания, команды, кнопка мини-аппа и аватар (art/avatar.jpg, если есть).
//   BOT_TOKEN=токен node scripts/profile.mjs   — применить отдельно; npm run setup делает это сам.
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PROFILE = {
  ru: {
    name: 'Санта от души',
    short: 'Тайный Санта, где подарки делают своими руками. Видео с друзьями, песня, квест — вместо покупок.',
    description: `Тайный Санта, где дарят не вещи, а тепло 🎄

✉️ Расскажи о себе: что любишь, что слушаешь, каким был твой год
🎲 После жеребьёвки получишь подопечного и всю его анкету
🛠 Сделай подарок своими руками: видео с друзьями, трек, квест-сайт, комикс
🤫 Ты знаешь, кому даришь, а он тебя — нет
🎁 В назначенный день подарок ждёт под ёлкой

Играть можно со всеми или своей компанией.`,
    commands: [['start', 'Открыть Санту'], ['santa', 'Гирлянда с участниками'], ['mute', 'Выключить или включить рассылки']],
    button: 'Санта',
  },
  en: {
    name: 'Heartmade Santa',
    short: 'A Secret Santa where gifts are handmade. A video with friends, a song, a quest — instead of shopping.',
    description: `A Secret Santa where you give warmth, not things 🎄

✉️ Tell about yourself: what you love, listen to, how your year went
🎲 After the draw you get a giftee and their whole profile
🛠 Make a gift by hand: a video with friends, a song, a quest website, a comic
🤫 You know who you give to; they don’t know you
🎁 On the day, the gift waits under the tree

Play with everyone or with your own group.`,
    commands: [['start', 'Open Santa'], ['santa', 'Garland of members'], ['mute', 'Turn broadcasts off or on']],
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
