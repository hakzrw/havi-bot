// A copy of a whole conversation, as one file that opens in any browser.
import { PermissionFlagsBits as P } from 'discord.js';
import { readAccess } from './build.js';
import { inGuild, langOfGuild } from './lang.js';
import { logRoom } from './logs.js';
import { UserError } from './names.js';

const MOST = 3000; // messages in one file
const safe = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };

export const readTranscripts = (settings, guild) => {
  const x = { on: false, channelId: null, toMember: false, ...settings.data[guild.id]?.transcripts };
  return { ...x, broken: x.on && !guild.channels.cache.has(x.channelId) };
};
// Conversations with the team are private, so their copies are too.
export function privateRoom(guild, id) {
  const channel = guild.channels.cache.get(String(id)); if (channel?.type !== 0) throw new UserError('Pick a text channel.', 'pick_channel');
  if (readAccess(channel).mode !== 'private') throw new UserError('Everyone can see that channel. Pick a private one.', 'public_room');
  return channel;
}
export async function setTranscripts(guild, body, ctx) {
  const on = body.on === true; const channel = !on ? null : body.channelId ? privateRoom(guild, body.channelId) : await logRoom(guild, ctx);
  set(ctx.settings, guild, { transcripts: { on, toMember: body.toMember === true, channelId: channel?.id ?? readTranscripts(ctx.settings, guild).channelId } });
}

async function allOf(channel) {
  const out = []; let before;
  while (out.length < MOST) {
    const page = [...(await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) })).values()]; if (!page.length) break;
    out.push(...page); before = page.at(-1).id; if (page.length < 100) break;
  }
  return out.reverse();
}
export async function writeTranscript(channel, title, ctx) {
  const { guild } = channel; const t = inGuild(guild); const lang = langOfGuild(guild); const list = await allOf(channel); const names = new Map();
  for (const m of list) names.set(m.author.id, m.member?.displayName ?? m.author.displayName ?? m.author.username);
  const zone = ctx.settings.data[guild.id]?.birthday?.zone ?? ctx.settings.data._zone ?? 'UTC'; const time = new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short', timeZone: zone });
  const words = (text) => safe(text).replace(/&#60;@!?(\d{15,22})&#62;/g, (_, id) => `<b>@${safe(names.get(id) ?? guild.members.cache.get(id)?.displayName ?? id)}</b>`).replace(/&#60;#(\d{15,22})&#62;/g, (_, id) => `<b>#${safe(guild.channels.cache.get(id)?.name ?? id)}</b>`).replace(/&#60;@&#38;(\d{15,22})&#62;/g, (_, id) => `<b>@${safe(guild.roles.cache.get(id)?.name ?? id)}</b>`);
  const one = (m) => {
    const hidden = !m.content && !m.embeds.length && !m.attachments.size && !m.stickers?.size && !m.author.bot;
    const parts = [m.content && `<p>${words(m.content)}</p>`, ...m.embeds.map((e) => `<blockquote>${e.title ? `<b>${words(e.title)}</b><br>` : ''}${words(e.description ?? '')}${(e.fields ?? []).map((f) => `<br><b>${words(f.name)}</b> ${words(f.value)}`).join('')}</blockquote>`),
      ...[...m.attachments.values()].map((f) => `<p>📎 ${safe(f.name)}</p>`), hidden && `<p><i>${safe(t`Haki can't read this message yet.`)}</i></p>`].filter(Boolean);
    return `<article><b>${safe(names.get(m.author.id))}</b> <time>${safe(time.format(m.createdTimestamp))}</time>${parts.join('')}</article>`;
  };
  const html = `<!DOCTYPE html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${safe(title)}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px;background:#12121c;color:#eee}article{padding:12px 0;border-bottom:1px solid #2c2c3d}time,i{color:#9a9ab0;font-size:13px}p{margin:4px 0;white-space:pre-wrap;overflow-wrap:anywhere}blockquote{margin:6px 0;padding:8px 14px;border-left:3px solid #ffd27a;background:#1d1d2b;white-space:pre-wrap}</style>
<h1>${safe(title)}</h1><p>${safe(guild.name)} · ${safe(t`${list.length} messages`)}</p>${list.map(one).join('\n')}</html>`;
  return { count: list.length, file: { attachment: Buffer.from(html), name: `${channel.name.normalize('NFKD').replace(/[^\w-]+/g, '') || 'ticket'}.html` } };
}
// Keeps the copy for the team. Called before a ticket is deleted: if it fails, nothing is deleted.
export async function keepTranscript(channel, title, ctx, by) {
  const { on, channelId } = readTranscripts(ctx.settings, channel.guild); if (!on) return false; const { guild } = channel;
  const room = guild.channels.cache.get(channelId); if (!room?.send) throw new UserError('The channel for copies is gone. Choose another one on the dashboard first.', 'no_copies');
  const { file, count } = await writeTranscript(channel, title, ctx);
  await room.send({ content: inGuild(guild)`📄 **${title}** · ${count} messages, deleted by ${by}.`, files: [file], allowedMentions: { parse: [] } }); return true;
}
export const canManage = (i) => i.memberPermissions?.has(P.ManageChannels);
