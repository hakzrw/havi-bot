// Posts what's new in Haki in a channel that a server chose. It is the public text, never the part for the person who runs Haki.
import { ChannelType } from 'discord.js';
import { postable } from './desk.js';
import { langOfGuild } from './lang.js';
import { oldName } from './names.js';
import { NEWS, newsMessage } from './whats-new.js';

// This word in the footer shows Haki, even after it lost its settings, where its news goes and which version it told last.
const MARK = ' · Haki News'; const MARKS = [MARK, oldName(MARK)]; const NAMES = /updates?|mises?-?à-?jour|news|nouveaut|announce|annonce/i;
const save = (settings, guild, news) => { settings.data[guild.id] = { ...settings.data[guild.id], news }; settings.save(); };
export const readNews = (settings, guild) => ({ on: false, channelId: null, told: null, ...settings.data[guild.id]?.news });

async function post(guild, channel, ctx) {
  const message = newsMessage({ lang: langOfGuild(guild), avatar: guild.client.user.displayAvatarURL({ size: 64 }) });
  message.embeds[0].setFooter({ text: `${message.embeds[0].data.footer.text}${MARK}` });
  await channel.send({ ...message, allowedMentions: { parse: [] } });
  save(ctx.settings, guild, { on: true, channelId: channel.id, told: NEWS.version });
}
const number = (v) => String(v).split('.').reduce((n, x) => n * 1000 + Number(x), 0);
const had = (told) => Boolean(told) && (told === NEWS.version || number(told) >= number(NEWS.since));
const marked = async (guild, channel) => [...((await channel.messages?.fetch({ limit: 50 }).catch(() => null))?.values() ?? [])].filter((m) => m.author?.id === guild.client.user.id && MARKS.some((x) => m.embeds?.[0]?.footer?.text?.endsWith(x))); // newest first

export async function setNews(guild, { on, channelId }, ctx) {
  const now = readNews(ctx.settings, guild);
  if (on) { const channel = postable(guild, channelId); if (!now.on || now.channelId !== channel.id) { await forget(guild, now); await post(guild, channel, ctx); } return; }
  await forget(guild, now); save(ctx.settings, guild, { on: false, channelId: now.channelId, told: now.told });
}
// Takes the mark off, so Haki doesn't start again by itself.
async function forget(guild, { channelId }) {
  const channel = guild.channels.cache.get(channelId); if (!channel) return;
  for (const m of await marked(guild, channel)) { const embed = { ...m.embeds[0].toJSON(), footer: { text: m.embeds[0].footer.text.slice(0, -MARK.length) } }; if (embed.image) embed.image = { url: `attachment://${m.attachments?.first?.()?.name ?? 'haki.png'}` }; await m.edit({ embeds: [embed] }).catch(() => {}); }
}
// After each start: tells the new version once.
export async function tellNews(client, ctx) {
  for (const guild of client.guilds.cache.values()) {
    if (!ctx.serves(guild)) continue;
    try {
      let { on, channelId, told } = readNews(ctx.settings, guild);
      if (!on && ctx.settings.data[guild.id]?.news === undefined) {
        for (const c of guild.channels.cache.filter((x) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(x.type) && NAMES.test(x.name)).values()) {
          const [found] = await marked(guild, c); if (!found) continue;
          on = true; channelId = c.id; told = found.embeds[0].footer.text.match(/\d+\.\d+\.\d+/)?.[0] ?? null; save(ctx.settings, guild, { on, channelId, told }); break;
        }
      }
      const channel = guild.channels.cache.get(channelId); if (on && channel && !had(told)) await post(guild, channel, ctx);
    } catch (e) { console.error(`Could not post the news in ${guild.name}:`, e.message); }
  }
}
