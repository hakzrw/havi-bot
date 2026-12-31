// Posts what's new in Haki in a channel that a server chose. It is the public text, never the part for the person who runs Haki.
import { ChannelType } from 'discord.js';
import { postable } from './desk.js';
import { langOfGuild } from './lang.js';
import { oldName } from './names.js';
import { NEWS, newsMessage, textsOf } from './whats-new.js';

// This word in the last line shows Haki, even after it lost its settings, where its news goes and which version it told last.
const MARK = ' · Haki News'; const MARKS = [MARK, oldName(MARK)]; const NAMES = /updates?|mises?-?à-?jour|news|nouveaut|announce|annonce/i;
const save = (settings, guild, news) => { settings.data[guild.id] = { ...settings.data[guild.id], news }; settings.save(); };
export const readNews = (settings, guild) => ({ on: false, channelId: null, told: null, ...settings.data[guild.id]?.news });

async function post(guild, channel, ctx) {
  const message = newsMessage({ lang: langOfGuild(guild), avatar: guild.client.user.displayAvatarURL({ size: 256 }), mark: MARK });
  await channel.send({ ...message, allowedMentions: { parse: [] } });
  save(ctx.settings, guild, { on: true, channelId: channel.id, told: NEWS.version });
}
const number = (v) => String(v).split('.').reduce((n, x) => n * 1000 + Number(x), 0);
const had = (told) => Boolean(told) && (told === NEWS.version || number(told) >= number(NEWS.since));
// The last line of a news message. Before 3.43 it was the footer of an embed.
const lastLine = (m) => m.embeds?.[0]?.footer?.text ?? textsOf(m).at(-1) ?? '';
const marked = async (guild, channel) => [...((await channel.messages?.fetch({ limit: 50 }).catch(() => null))?.values() ?? [])].filter((m) => m.author?.id === guild.client.user.id && MARKS.some((x) => lastLine(m).endsWith(x))); // newest first

export async function setNews(guild, { on, channelId }, ctx) {
  const now = readNews(ctx.settings, guild);
  if (on) { const channel = postable(guild, channelId); if (!now.on || now.channelId !== channel.id) { await forget(guild, now); await post(guild, channel, ctx); } return; }
  await forget(guild, now); save(ctx.settings, guild, { on: false, channelId: now.channelId, told: now.told });
}
// Takes the mark off, so Haki doesn't start again by itself.
async function forget(guild, { channelId }) {
  const channel = guild.channels.cache.get(channelId); if (!channel) return;
  for (const m of await marked(guild, channel)) {
    if (!m.embeds?.[0]) {
      const bare = (c) => ({ ...c, ...(typeof c.content === 'string' && c.content.endsWith(MARK) ? { content: c.content.slice(0, -MARK.length) } : {}), ...(c.components ? { components: c.components.map(bare) } : {}) });
      await m.edit({ components: m.components.map((c) => bare(c.toJSON())) }).catch(() => {}); continue;
    }
    const embed = { ...m.embeds[0].toJSON(), footer: { text: m.embeds[0].footer.text.slice(0, -MARK.length) } }; if (embed.image) embed.image = { url: `attachment://${m.attachments?.first?.()?.name ?? 'haki.png'}` }; await m.edit({ embeds: [embed] }).catch(() => {});
  }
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
          on = true; channelId = c.id; told = lastLine(found).match(/\d+\.\d+\.\d+/)?.[0] ?? null; save(ctx.settings, guild, { on, channelId, told }); break;
        }
      }
      const channel = guild.channels.cache.get(channelId); if (on && channel && !had(told)) await post(guild, channel, ctx);
    } catch (e) { console.error(`Could not post the news in ${guild.name}:`, e.message); }
  }
}
