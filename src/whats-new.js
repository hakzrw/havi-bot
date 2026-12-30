// What this version brings, short and fun. Other people can read it, so it never says how Haki works inside.
// Change it with every release: Haki sends it to the owner after the update.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { teller } from './lang.js';
import { oldName } from './names.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const NEWS = {
  version: '3.30.0',
  // The version these public lines came with. News channels that had them don't get them twice.
  since: '3.30.0',
  title: 'The town hall is open 🗳️',
  intro: 'Haki put out chairs, a ballot box and a very big microphone.',
  items: ['🗳️ Polls and suggestions: everyone gets a say', '⭐ The best messages get a wall of fame', '🔊 Your own voice room, gone when the last guest leaves', '✉️ Write to the team in private, or apply to join it', '🎣 Fishy links go back in the sea'],
  // The same in French.
  fr: { title: 'La mairie est ouverte 🗳️', intro: 'Haki a sorti les chaises, une urne et un très gros micro.', items: ['🗳️ Sondages et suggestions : tout le monde a son mot à dire', '⭐ Les meilleurs messages ont leur mur des célébrités', '🔊 Ton propre salon vocal, qui disparaît avec le dernier invité', "✉️ Écris à l'équipe en privé, ou postule pour la rejoindre", "🎣 Les liens louches retournent à la mer"],
    owner: ['🔌 Les liens et le texte des copies de tickets ont besoin de « Message Content Intent », dans le portail développeur, sous Bot'] },
  // Only for the person who runs Haki. Never shown by /new.
  owner: ['🔌 Links, and the text in copies of tickets, need Message Content Intent, in the Developer Portal, under Bot'],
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
