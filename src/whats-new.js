// What this version brings, short and fun. Other people can read it, so it never says how Haki works inside.
// Change it with every release: Haki sends it to the owner after the update.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { teller } from './lang.js';
import { oldName } from './names.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const NEWS = {
  version: '3.31.2',
  // The version these public lines came with. News channels that had them don't get them twice.
  since: '3.31.0',
  title: 'Moving day 📦',
  intro: 'Coming from another bot? Haki carries the boxes, and nobody loses their level.',
  items: ['📦 Switch bots, step by step, with a look inside every box first', '🏅 Levels and warnings can come along', '🔍 Write /mydata to see what Haki knows about you, and make it forget'],
  // The same in French.
  fr: { title: 'Jour de déménagement 📦', intro: 'Tu viens d\'un autre bot ? Haki porte les cartons, et personne ne perd son niveau.', items: ['📦 Changer de bot, étape par étape, en regardant d\'abord dans chaque carton', '🏅 Les niveaux et les avertissements peuvent suivre', '🔍 Écris /mydata pour voir ce que Haki sait sur toi, et le lui faire oublier'],
    owner: ['🐝 Hexi est prêt pour toi et ton équipe. Ouvre /hexi à l\'adresse de ton tableau de bord. L\'ancien portail Dev marche toujours', '⚖️ La politique de confidentialité et les conditions sont prêtes. Elles s\'affichent dès que LEGAL_NAME, LEGAL_EMAIL et LEGAL_COUNTRY sont dans les variables de ton hébergeur'] },
  // Only for the person who runs Haki. Never shown by /new.
  owner: ['🐝 Hexi is ready for you and your team. Open /hexi on your dashboard\'s address. The old Dev portal still works', '⚖️ The Privacy Policy and Terms are ready. They show up once LEGAL_NAME, LEGAL_EMAIL and LEGAL_COUNTRY are in the variables of your host'],
};
// How Haki's first message starts.
export const GREETING = { en: "Hi! I'm Haki", fr: "Salut ! C'est Haki" };
// What Haki does, for /new. One fun line each.
const FEATURES = {
  en: [
    '🏗️ Builds your server while you get a snack',
    '💬 Does what you ask, in normal sentences',
    '⏳ Cleans up channels when the party is over',
    '👥 Knows who may enter which room',
    '🛡️ Guards the door, day and night',
    '🎉 Throws birthdays and giveaways',
    '💾 Remembers everything, in case of oops',
    '📢 Gets your news out',
    '🎫 Has a real person behind it, under **Support**',
  ],
  fr: [
    '🏗️ Construit ton serveur pendant que tu prends un goûter',
    '💬 Fait ce que tu demandes, avec des phrases normales',
    '⏳ Range les salons quand la fête est finie',
    '👥 Sait qui peut entrer dans quelle pièce',
    '🛡️ Garde la porte, jour et nuit',
    '🎉 Organise les anniversaires et les concours',
    '💾 Se souvient de tout, en cas de gaffe',
    '📢 Fait passer tes nouvelles',
    '🎫 Cache une vraie personne, sous **Assistance**',
  ],
};
const PICTURE = { en: new URL('../docs/home.png', import.meta.url), fr: new URL('../docs/home-fr.png', import.meta.url) };
const heading = (lang) => teller(lang)`What's new in Haki ${NEWS.version.replace(/\.0$/, '')}`;

// The same news without Discord's layout, for the update file.
export const newsText = () => [NEWS.title, NEWS.intro, ...NEWS.items].join('\n');

export function newsMessage({ lang = 'en', avatar = null, url = null, picture = true, owner = false } = {}) {
  const t = teller(lang); const news = lang === 'fr' ? NEWS.fr : NEWS; const own = lang === 'fr' ? NEWS.fr.owner : NEWS.owner;
  const embed = new EmbedBuilder().setColor(0xffd27a).setAuthor({ name: heading(lang), ...(avatar?.startsWith('https:') ? { iconURL: avatar } : {}) })
    .setTitle(news.title).setDescription([news.intro, '', ...news.items, ...(owner && own?.length ? ['', `**${t`Just for you`}**`, ...own] : [])].join('\n')).setFooter({ text: t`Version ${NEWS.version}` });
  // The picture travels with the message, so it needs no public address.
  const files = picture && fs.existsSync(PICTURE[lang]) ? [{ attachment: fileURLToPath(PICTURE[lang]), name: 'haki.png' }] : [];
  if (files.length) embed.setImage('attachment://haki.png');
  const row = url && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(t`Open the dashboard`).setURL(url));
  return { embeds: [embed], components: row ? [row] : [], files };
}

// The answer to /new: the latest changes first, then everything Haki can do.
export function featuresMessage({ lang = 'en', avatar = null, url = null } = {}) {
  const { embeds: [news], components } = newsMessage({ lang, avatar, url, picture: false }); const t = teller(lang);
  news.setFooter(null);
  const all = new EmbedBuilder().setColor(0x7c4dff).setTitle(t`Meet Haki`).setDescription(FEATURES[lang].join('\n')).setFooter({ text: t`Version ${NEWS.version}` });
  return { embeds: [news, all], components };
}

// Without storage, Haki can't remember what it already sent, so it looks at its own earlier messages.
export async function lastMessages(client, userId) {
  const channel = await client.users.createDM(userId);
  const list = [...(await channel.messages.fetch({ limit: 100 })).values()].filter((m) => m.author.id === client.user.id);
  return { greeted: list.some((m) => Object.values(GREETING).some((x) => m.content.startsWith(x) || m.content.startsWith(oldName(x)))), told: list.some((m) => m.embeds.some((e) => [heading('en'), heading('fr')].includes(e.author?.name))), any: list.length > 0 };
}
