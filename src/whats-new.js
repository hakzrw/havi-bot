// What this version brings, short and fun. Other people can read it, so it never says how Havi works inside.
// Change it with every release: Havi sends it to the owner after the update.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const NEWS = {
  version: '3.16.0',
  title: 'Pocket size 📱',
  intro: 'Havi now feels at home on your phone.',
  items: ['📱 A real phone layout, with a menu that slides in', '🌊 The lighthouse sails smoothly on phones too', '👋 A clear way in for newcomers'],
  // The same for the dashboard in French.
  fr: { title: 'Format poche 📱', intro: 'Havi se sent enfin chez lui sur ton téléphone.', items: ['📱 Une vraie version téléphone, avec un menu qui glisse', '🌊 Le phare bouge en douceur, même sur téléphone', '👋 Une entrée claire pour les nouveaux'] },
  // Only for the person who runs Havi. Never shown by /new.
  owner: ['🧰 Your Dev portal got the same phone layout'],
};
// What Havi does, for /new. One fun line each.
const FEATURES = [
  '🏗️ Builds your server while you get a snack',
  '💬 Does what you ask, in normal sentences',
  '⏳ Cleans up channels when the party is over',
  '👥 Knows who may enter which room',
  '🛡️ Guards the door, day and night',
  '💾 Remembers everything, in case of oops',
  '📢 Gets your news out',
  '🎫 Has a real person behind it, under **Support**',
];
const PICTURE = new URL('../docs/home.png', import.meta.url);
const heading = () => `What's new in Havi ${NEWS.version.replace(/\.0$/, '')}`;

// The same news without Discord's layout, for the update file.
export const newsText = () => [NEWS.title, NEWS.intro, ...NEWS.items].join('\n');

export function newsMessage({ avatar = null, url = null, picture = true, owner = false } = {}) {
  const embed = new EmbedBuilder().setColor(0xffd27a).setAuthor({ name: heading(), ...(avatar?.startsWith('https:') ? { iconURL: avatar } : {}) })
    .setTitle(NEWS.title).setDescription([NEWS.intro, '', ...NEWS.items, ...(owner && NEWS.owner ? ['', '**Just for you**', ...NEWS.owner] : [])].join('\n')).setFooter({ text: `Version ${NEWS.version}` });
  // The picture travels with the message, so it needs no public address.
  const files = picture && fs.existsSync(PICTURE) ? [{ attachment: fileURLToPath(PICTURE), name: 'havi.png' }] : [];
  if (files.length) embed.setImage('attachment://havi.png');
  const row = url && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open the dashboard').setURL(url));
  return { embeds: [embed], components: row ? [row] : [], files };
}

// The answer to /new: the latest changes first, then everything Havi can do.
export function featuresMessage({ avatar = null, url = null } = {}) {
  const { embeds: [news], components } = newsMessage({ avatar, url, picture: false });
  news.setFooter(null);
  const all = new EmbedBuilder().setColor(0x7c4dff).setTitle('Meet Havi').setDescription(FEATURES.join('\n')).setFooter({ text: `Version ${NEWS.version}` });
  return { embeds: [news, all], components };
}

// Without storage, Havi can't remember what it already sent, so it looks at its own earlier messages.
export async function lastMessages(client, userId) {
  const channel = await client.users.createDM(userId);
  const list = [...(await channel.messages.fetch({ limit: 100 })).values()].filter((m) => m.author.id === client.user.id);
  return { greeted: list.some((m) => m.content.startsWith("Hi! I'm Havi")), told: list.some((m) => m.embeds.some((e) => e.author?.name === heading())), any: list.length > 0 };
}
