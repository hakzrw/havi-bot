// What this version brings, short and fun. Other people can read it, so it never says how Haki works inside.
// Change it with every release: Haki sends it to the owner after the update.
import { teller } from './lang.js';
import { oldName } from './names.js';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MessageFlags, SectionBuilder, SeparatorBuilder, TextDisplayBuilder, ThumbnailBuilder } from 'discord.js';

// Each item is a row of the card: an emoji and a short bold name, then one line under it.
export const NEWS = {
  version: '3.57.1',
  // The version these public lines came with. News channels that had them don't get them twice.
  since: '3.57.0',
  title: 'Mind the ladder 🪜',
  intro: 'The Levels window got a good tidy.',
  items: ['🧗 **Roles by level, step by step**\nSee who gets what, from the first step to the top. Press plus or minus to move a role.', '➕ **Only what you use**\nYour other roles wait behind one button.'],
  // The same in French.
  fr: { title: 'Attention à l\'échelle 🪜', intro: 'La fenêtre Niveaux a été bien rangée.', items: ['🧗 **Les rôles par niveau, marche par marche**\nVois qui reçoit quoi, de la première marche jusqu\'en haut. Plus ou moins, et le rôle se déplace.', '➕ **Seulement ce qui te sert**\nTes autres rôles attendent derrière un seul bouton.'],
    owner: ['⚡ **Actions rapides, tout en haut**\nElles ont doublé toute la file. Nouveau salon, annonce : c\'est la première chose que tu vois.'] },
  // Only for the person who runs Haki. Never shown by /new.
  owner: ['⚡ **Quick actions, right on top**\nThey skipped the whole queue. New channel, announcement: the first thing you see.'],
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
