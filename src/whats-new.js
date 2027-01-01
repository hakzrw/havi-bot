// What this version brings, short and fun. Other people can read it, so it never says how Haki works inside.
// Change it with every release: Haki sends it to the owner after the update.
import { teller } from './lang.js';
import { oldName } from './names.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags, SectionBuilder, SeparatorBuilder, TextDisplayBuilder, ThumbnailBuilder } from 'discord.js';

// Each item is a row of the card: an emoji and a short bold name, then one line under it.
export const NEWS = {
  version: '3.47.0',
  // The version these public lines came with. News channels that had them don't get them twice.
  since: '3.44.0',
  title: 'Haki learned to text 📱',
  intro: 'Tickets on your phone now feel like chatting with a friend.',
  items: ['💬 **Bubbles!**\nYou on one side, the team on the other. Nobody gets lost.', '⌨️ **Room to write**\nThe keyboard and your message finally get along.'],
  // The same in French.
  fr: { title: 'Haki a appris à envoyer des textos 📱', intro: 'Sur ton téléphone, un ticket ressemble maintenant à une discussion entre amis.', items: ['💬 **Des bulles !**\nToi d\'un côté, l\'équipe de l\'autre. Personne ne se perd.', '⌨️ **De la place pour écrire**\nLe clavier et ton message s\'entendent enfin.'],
    owner: ['💬 **La discussion d\'équipe a des bulles**\nDes coches pour savoir qui a lu, des réactions rapides et un fond plein de phares. Sur téléphone, garde ton doigt sur un message.'] },
  // Only for the person who runs Haki. Never shown by /new.
  owner: ['💬 **The team chat has bubbles**\nTicks that show who has read it, quick reactions and a wall full of lighthouses. On a phone, hold a message.'],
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
const heading = (lang) => teller(lang)`What's new in Haki ${NEWS.version.replace(/\.0$/, '')}`;
const VIOLET = 0x7c4dff; const YELLOW = 0xffd27a;

// The same news without Discord's layout, for the update file.
export const newsText = () => [NEWS.title, NEWS.intro, ...NEWS.items].join('\n').replaceAll('**', '');

const text = (content) => new TextDisplayBuilder().setContent(content);
const card = (color, ...parts) => {
  const box = new ContainerBuilder().setAccentColor(color);
  for (const [n, part] of parts.filter(Boolean).entries()) {
    if (n) box.addSeparatorComponents(new SeparatorBuilder());
    if (part instanceof SectionBuilder) box.addSectionComponents(part); else if (part instanceof ActionRowBuilder) box.addActionRowComponents(part); else box.addTextDisplayComponents(part);
  }
  return box;
};
// The logo sits in the corner. Discord only takes a public address for it, and a section can't go without one.
const top = (words, avatar) => (avatar?.startsWith('https:') ? new SectionBuilder().addTextDisplayComponents(text(words)).setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)) : text(words));

// mark: goes after the version in small letters at the bottom, so a news channel can find its own messages again.
export function newsMessage({ lang = 'en', avatar = null, url = null, owner = false, mark = null } = {}) {
  const t = teller(lang); const news = lang === 'fr' ? NEWS.fr : NEWS; const own = owner && news.owner.length ? news.owner : null;
  const row = url && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(t`Open the dashboard`).setURL(url));
  const box = card(VIOLET, top(`-# ${heading(lang)}\n## ${news.title}\n${news.intro}`, avatar), ...news.items.map(text),
    own && text([`**${t`Just for you`}**`, ...own].join('\n')), row, mark && text(`-# ${t`Version ${NEWS.version}`}${mark}`));
  return { components: [box], flags: MessageFlags.IsComponentsV2 };
}

// The answer to /new: the latest changes first, then everything Haki can do.
export function featuresMessage({ lang = 'en', avatar = null, url = null } = {}) {
  const news = newsMessage({ lang, avatar, url }); const t = teller(lang);
  return { ...news, components: [...news.components, card(YELLOW, text(`## ${t`Meet Haki`}\n${FEATURES[lang].join('\n')}`), text(`-# ${t`Version ${NEWS.version}`}`))] };
}

// Every text in a message made of components, in order.
export const textsOf = (message) => { const out = []; const walk = (c) => { if (typeof c.content === 'string') out.push(c.content); for (const x of c.components ?? []) walk(x); }; for (const c of message.components ?? []) walk(c.toJSON?.() ?? c); return out; };

// Without storage, Haki can't remember what it already sent, so it looks at its own earlier messages.
export async function lastMessages(client, userId) {
  const channel = await client.users.createDM(userId);
  const list = [...(await channel.messages.fetch({ limit: 100 })).values()].filter((m) => m.author.id === client.user.id);
  return { greeted: list.some((m) => Object.values(GREETING).some((x) => m.content.startsWith(x) || m.content.startsWith(oldName(x)))), told: list.some((m) => textsOf(m).some((x) => [heading('en'), heading('fr')].some((h) => x.startsWith(`-# ${h}\n`)))), any: list.length > 0 };
}
