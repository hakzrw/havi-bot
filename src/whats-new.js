// What this version brings, in plain words. Change it with every release: Havi sends it to the owner after the update.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';

export const NEWS = {
  version: '3.3.0',
  title: 'A new look for your dashboard',
  intro: 'The dashboard has been redesigned around a radar that shows your whole server at a glance.',
  items: [
    ['📡 Radar', 'Every channel is a dot on the Home page, grouped by category. Click one to see its status. Yellow closes by itself, orange is locked.'],
    ['🗂️ Channels', 'Full channel names with their symbols, a filter box, and a Lock button on every text channel.'],
    ['🌗 Dark and light', 'The dashboard is now dark by default. The button next to the search box switches to light.'],
    ['📬 Update messages', 'You are reading the new ones. Write `news` to me to see the latest again.'],
  ],
};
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

// Without storage, Havi can't remember what it already sent, so it looks at its own earlier messages.
export async function lastMessages(client, userId) {
  const channel = await client.users.createDM(userId);
  const list = [...(await channel.messages.fetch({ limit: 100 })).values()].filter((m) => m.author.id === client.user.id);
  return { greeted: list.some((m) => m.content.startsWith("Hi! I'm Havi")), told: list.some((m) => m.embeds.some((e) => e.author?.name === heading())), any: list.length > 0 };
}
