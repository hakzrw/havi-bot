// What this version brings, in plain words. Change it with every release: Havi sends it to the owner after the update.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const NEWS = {
  version: '3.4.0',
  title: 'Backups, role groups and a fresh start',
  intro: 'Havi now remembers how your server looked, and setting who can use a channel takes one click.',
  items: [
    ['💾 Backups', 'Havi saves your channels, roles and permissions after every change. Open **Backups** in the dashboard to restore one or download it.'],
    ['👥 Role groups', 'Pick Staff, Event team, Moderators and so on, and all their roles are selected at once. **Roles** can add default roles for every group, including one with your own name.'],
    ['🧹 Start over', 'Delete every channel and rebuild from a setup, in **Backups**. Only the owner can do it, and Havi makes a backup first.'],
    ['🆕 The /new command', 'Shows what Havi can do and the latest changes.'],
  ],
};
// Everything Havi does, for /new.
const FEATURES = [
  ['🏗️ Build', 'Ready-made setups, channels, categories, name styles and suggested emojis'],
  ['👥 Roles and access', 'Roles, role groups and permissions for each channel'],
  ['⏳ Temporary channels', 'Channels that lock or delete themselves at the time you choose'],
  ['🛡️ Protection', 'Stops raids, new accounts and unwanted bots, and filters bad messages'],
  ['🔨 Moderation', 'Warn, time out, kick, ban and clear, with a history'],
  ['💾 Backups', 'Automatic after every change, and ready to restore'],
  ['📢 Announcements', 'Write, preview and post, with or without a ping'],
  ['💬 Direct messages', 'Write `help` to Havi to manage your server from your DMs'],
];
const PICTURE = 'https://raw.githubusercontent.com/hakzrw/havi-bot/main/docs/home.png';
const heading = () => `What's new in Havi ${NEWS.version.replace(/\.0$/, '')}`;

// The same news without Discord's layout, for the update file.
export const newsText = () => [NEWS.title, NEWS.intro, ...NEWS.items.map(([name, text]) => `${name}: ${text}`)].join('\n');

export function newsMessage({ avatar = null, url = null } = {}) {
  const embed = new EmbedBuilder().setColor(0xffd27a).setAuthor({ name: heading(), ...(avatar?.startsWith('https:') ? { iconURL: avatar } : {}) })
    .setTitle(NEWS.title).setDescription(NEWS.intro).addFields(NEWS.items.map(([name, value]) => ({ name, value })))
    .setImage(PICTURE).setFooter({ text: `Version ${NEWS.version} · Installed automatically` });
  const row = url && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel('Open the dashboard').setURL(url));
  return { embeds: [embed], components: row ? [row] : [] };
}

// The answer to /new: the latest changes first, then everything Havi can do.
export function featuresMessage({ avatar = null, url = null } = {}) {
  const { embeds: [news], components } = newsMessage({ avatar, url });
  news.setImage(null).setFooter(null);
  const all = new EmbedBuilder().setColor(0x7c4dff).setTitle('Everything Havi can do').addFields(FEATURES.map(([name, value]) => ({ name, value, inline: true }))).setFooter({ text: `Version ${NEWS.version}` });
  return { embeds: [news, all], components };
}

// Without storage, Havi can't remember what it already sent, so it looks at its own earlier messages.
export async function lastMessages(client, userId) {
  const channel = await client.users.createDM(userId);
  const list = [...(await channel.messages.fetch({ limit: 100 })).values()].filter((m) => m.author.id === client.user.id);
  return { greeted: list.some((m) => m.content.startsWith("Hi! I'm Havi")), told: list.some((m) => m.embeds.some((e) => e.author?.name === heading())), any: list.length > 0 };
}
