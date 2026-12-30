// The server logs: what happens in a server, in one private channel. Most of it comes from Discord's own audit log, which also says who did it.
import { AuditLogEvent as A, ChannelType, EmbedBuilder, escapeMarkdown, PermissionFlagsBits as P } from 'discord.js';
import { ownerName, readGroups } from './groups.js';
import { planAccess } from './build.js';
import { createChannel, styleOf } from './handlers.js';
import { inGuild, langOfGuild } from './lang.js';
import { setLogChannel } from './moderation.js';
import { UserError } from './names.js';
import { isOff } from './switches.js';

export const LOG_KINDS = ['messages', 'members', 'voice', 'server'];
const COLORS = { messages: 0xf0a35e, members: 0x5ec28a, voice: 0x6ea8fe, server: 0x9b7bff, mod: 0xff6b78 };
const WAIT = 1500;
const MOST = 60; // lines that may wait for one server

export function readLogs(settings, guild) {
  const saved = settings.data[guild.id]?.logs ?? {}; const channelId = settings.data[guild.id]?.logChannelId ?? null;
  return { on: saved.on === true, kinds: Object.fromEntries(LOG_KINDS.map((k) => [k, saved.kinds?.[k] !== false])), channelId, broken: saved.on === true && !guild.channels.cache.get(channelId)?.send };
}

// Makes a private channel that only the team of the server sees, unless there is one already.
export async function logRoom(guild, ctx) {
  const saved = guild.channels.cache.get(ctx.settings.data[guild.id]?.logChannelId); if (saved?.send) return saved;
  const groups = readGroups(guild, ctx.settings, await ownerName(guild));
  const roles = [...new Set([...groups.owner, ...groups.admin, ...groups.moderator])];
  const channel = await createChannel(guild, { emoji: '🧾', name: langOfGuild(guild) === 'fr' ? 'journal-serveur' : 'server-logs', type: ChannelType.GuildText, isPrivate: true, reason: inGuild(guild)`Server logs`, style: styleOf(guild, ctx.settings) });
  if (roles.length) await channel.permissionOverwrites.set(planAccess(channel, 'private', roles), inGuild(guild)`Server logs`);
  await setLogChannel(guild, channel.id, ctx).catch((e) => { if (ctx.settings.data[guild.id]?.logChannelId !== channel.id) throw e; }); // AutoMod may refuse, the channel still counts
  return channel;
}

export async function setLogs(guild, body, ctx) {
  const { settings } = ctx; const now = readLogs(settings, guild); const on = typeof body.on === 'boolean' ? body.on : now.on;
  const kinds = { ...now.kinds }; for (const k of LOG_KINDS) if (typeof body.kinds?.[k] === 'boolean') kinds[k] = body.kinds[k];
  if (body.channelId) {
    if (guild.channels.cache.get(String(body.channelId))?.type !== ChannelType.GuildText) throw new UserError('Pick a text channel.', 'pick_channel');
    await setLogChannel(guild, String(body.channelId), ctx);
  }
  const channel = on ? await logRoom(guild, ctx) : null;
  settings.data[guild.id] = { ...settings.data[guild.id], logs: { on, kinds } }; settings.save();
  if (on && !now.on) add(guild, 'server', inGuild(guild)`🧾 The server logs are on. ${ctx.by.name} turned them on.`, ctx);
  return { channelId: channel?.id ?? null, name: channel?.name ?? null };
}

// Lines wait a moment and go out together, so building a server doesn't fill the channel.
const waiting = new Map();
export function add(guild, kind, text, ctx) {
  if (isOff('logs')) return;
  const now = readLogs(ctx.settings, guild); if (!now.on || (kind !== 'mod' && !now.kinds[kind])) return;
  const box = waiting.get(guild.id) ?? { lines: [], more: 0, timer: null }; waiting.set(guild.id, box);
  if (box.lines.length >= MOST) box.more += 1; else box.lines.push({ kind, text: text.slice(0, 1800), at: Date.now() });
  box.timer ??= setTimeout(() => flush(guild, ctx).catch((e) => console.error('Could not write the server logs:', e.message)), WAIT);
}
export async function flush(guild, ctx) {
  const box = waiting.get(guild.id); if (!box) return; clearTimeout(box.timer); waiting.delete(guild.id);
  const channel = guild.channels.cache.get(readLogs(ctx.settings, guild).channelId); if (!channel?.send) return;
  const lines = box.more ? [...box.lines, { kind: 'server', text: inGuild(guild)`… and ${box.more} more changes.`, at: Date.now() }] : box.lines;
  // Lines of the same kind share a box.
  const boxes = [];
  for (const x of lines) {
    const last = boxes.at(-1); const line = `${x.text}\n-# <t:${Math.floor(x.at / 1000)}:T>`;
    if (last?.kind === x.kind && last.text.length + line.length < 3500) last.text += `\n${line}`; else boxes.push({ kind: x.kind, text: line });
  }
  // One message holds at most 6000 characters.
  let pack = []; let size = 0;
  const send = async () => { if (pack.length) await channel.send({ embeds: pack.map((b) => new EmbedBuilder().setColor(COLORS[b.kind]).setDescription(b.text)), allowedMentions: { parse: [] } }); pack = []; size = 0; };
  for (const b of boxes) { if (pack.length === 10 || size + b.text.length > 5800) await send(); pack.push(b); size += b.text.length; }
  await send();
}

const quoted = (text) => (text ? `\n> ${text.slice(0, 700).replaceAll('\n', '\n> ')}` : '');
const bold = (x) => escapeMarkdown(String(x ?? '?')).slice(0, 200);
const here = (message, ctx) => message.guild && ctx.serves(message.guild) && message.author && !message.author.bot && !message.webhookId && !message.system && message.channelId !== ctx.settings.data[message.guild.id]?.logChannelId;

export function onDelete(message, ctx) {
  if (!here(message, ctx) || message.byHaki) return;
  const t = inGuild(message.guild); const files = [...(message.attachments?.values() ?? [])].map((f) => f.name);
  add(message.guild, 'messages', `${t`🗑️ A message from <@${message.author.id}> in <#${message.channelId}> was deleted.`}${quoted(message.content)}${files.length ? `\n📎 ${bold(files.join(', '))}` : ''}`, ctx);
}
export function onEdit(old, now, ctx) {
  if (!here(now, ctx) || old.partial || old.content === now.content && old.editedTimestamp === now.editedTimestamp) return; // a link preview also counts as a change for Discord
  const t = inGuild(now.guild); const known = old.content || now.content;
  add(now.guild, 'messages', `${t`✏️ <@${now.author.id}> edited [a message](${now.url}) in <#${now.channelId}>.`}${known ? `${quoted(old.content)}\n${t`**Now:**`}${quoted(now.content)}` : ''}`, ctx);
}
export function onBulk(messages, channel, ctx) {
  if (channel.guild && ctx.serves(channel.guild)) add(channel.guild, 'messages', inGuild(channel.guild)`🧹 ${messages.size} messages in <#${channel.id}> were deleted at once.`, ctx);
}
export function onArrive(member, ctx) { add(member.guild, 'members', inGuild(member.guild)`📥 <@${member.id}> (${bold(member.user.username)}) joined. The account was made ${`<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`}.`, ctx); }
export function onLeave(member, ctx) { if (member.id !== member.guild.client.user.id) add(member.guild, 'members', inGuild(member.guild)`📤 <@${member.id}> (${bold(member.user?.username)}) left.`, ctx); }
export function onVoice(old, now, ctx) {
  const { guild } = now; if (!ctx.serves(guild) || old.channelId === now.channelId || now.member?.user.bot) return; const t = inGuild(guild);
  add(guild, 'voice', !old.channelId ? t`🔊 <@${now.id}> joined <#${now.channelId}>.` : !now.channelId ? t`🔇 <@${now.id}> left <#${old.channelId}>.` : t`🔀 <@${now.id}> moved from <#${old.channelId}> to <#${now.channelId}>.`, ctx);
}

// What the audit log says. Returns [kind, text] or null for what isn't worth a line.
export function describe(entry, guild) {
  const t = inGuild(guild); const id = entry.targetId; const by = entry.executorId ? `<@${entry.executorId}>` : t`Someone`;
  const change = (key) => entry.changes?.find((c) => c.key === key); const name = bold(entry.target?.name ?? change('name')?.new ?? change('name')?.old);
  const roles = (key) => (change(key)?.new ?? []).map((r) => bold(r.name)).join(', ');
  const old = change('name')?.old && change('name')?.new ? bold(change('name').old) : null; const self = entry.executorId === id;
  switch (entry.action) {
    case A.ChannelCreate: return ['server', t`➕ ${by} made the channel <#${id}> (${name}).`];
    case A.ChannelDelete: return ['server', t`➖ ${by} deleted the channel **${name}**.`];
    case A.ChannelUpdate: return ['server', old ? t`📝 ${by} renamed the channel **${old}** to <#${id}> (${name}).` : t`📝 ${by} changed the settings of <#${id}>.`];
    case A.ChannelOverwriteCreate: case A.ChannelOverwriteUpdate: case A.ChannelOverwriteDelete: return ['server', t`🔑 ${by} changed who can do what in <#${id}>.`];
    case A.RoleCreate: return ['server', t`➕ ${by} made the role **${name}**.`];
    case A.RoleDelete: return ['server', t`➖ ${by} deleted the role **${name}**.`];
    case A.RoleUpdate: return ['server', old ? t`📝 ${by} renamed the role **${old}** to **${name}**.` : change('permissions') ? t`🔑 ${by} changed the permissions of the role **${name}**.` : t`📝 ${by} changed the role **${name}**.`];
    case A.MemberRoleUpdate: { const plus = roles('$add'); const minus = roles('$remove'); return plus || minus ? ['members', `${plus ? t`🎭 ${by} gave <@${id}> the role **${plus}**.` : ''}${plus && minus ? '\n' : ''}${minus ? t`🎭 ${by} took the role **${minus}** from <@${id}>.` : ''}`] : null; }
    case A.MemberUpdate: {
      const nick = change('nick'); const out = change('communication_disabled_until');
      if (out) return ['mod', out.new && new Date(out.new) > new Date() ? t`⏳ ${by} timed out <@${id}> until ${`<t:${Math.floor(new Date(out.new) / 1000)}:f>`}.` : t`⌛ ${by} ended the timeout of <@${id}>.`];
      if (nick) return ['members', !nick.new ? t`🏷️ ${by} removed the nickname **${bold(nick.old)}** of <@${id}>.` : self ? t`🏷️ <@${id}> changed their nickname to **${bold(nick.new)}**.` : t`🏷️ ${by} changed the nickname of <@${id}> to **${bold(nick.new)}**.`];
      return null;
    }
    case A.MemberKick: return ['mod', t`👢 ${by} kicked <@${id}>.`];
    case A.MemberBanAdd: return ['mod', t`🔨 ${by} banned <@${id}>.`];
    case A.MemberBanRemove: return ['mod', t`🕊️ ${by} unbanned <@${id}>.`];
    case A.MemberPrune: return ['mod', t`👢 ${by} removed ${entry.extra?.removed ?? '?'} inactive members.`];
    case A.MemberDisconnect: return ['mod', t`🔇 ${by} disconnected ${entry.extra?.count ?? 1} people from voice.`];
    case A.BotAdd: return ['server', t`🤖 ${by} added the bot <@${id}>.`];
    case A.GuildUpdate: return ['server', old ? t`📝 ${by} renamed the server from **${old}** to **${name}**.` : t`📝 ${by} changed the settings of the server.`];
    case A.InviteCreate: return ['server', t`🔗 ${by} made the invite **${bold(change('code')?.new)}**.`];
    case A.InviteDelete: return ['server', t`🔗 ${by} deleted the invite **${bold(change('code')?.old)}**.`];
    case A.WebhookCreate: return ['server', t`🪝 ${by} made the webhook **${name}**.`];
    case A.WebhookDelete: return ['server', t`🪝 ${by} deleted the webhook **${name}**.`];
    case A.EmojiCreate: case A.StickerCreate: return ['server', t`😀 ${by} added the emoji or sticker **${name}**.`];
    case A.EmojiDelete: case A.StickerDelete: return ['server', t`😀 ${by} deleted the emoji or sticker **${name}**.`];
    case A.MessageDelete: return ['messages', t`🗑️ ${by} deleted ${entry.extra?.count ?? 1} message(s) from <@${id}> in <#${entry.extra?.channel?.id ?? '0'}>.`];
    case A.MessagePin: return ['messages', t`📌 ${by} pinned a message from <@${id}> in <#${entry.extra?.channel?.id ?? '0'}>.`];
    case A.AutoModerationRuleCreate: case A.AutoModerationRuleUpdate: case A.AutoModerationRuleDelete: return ['server', t`🛡️ ${by} changed the AutoMod rule **${name}**.`];
    default: return null;
  }
}
const PUNISH = new Set([A.MemberKick, A.MemberBanAdd, A.MemberBanRemove, A.MemberUpdate, A.MessageDelete]);
export function onAudit(entry, guild, ctx) {
  // Haki writes its own punishments itself, with the number of the case.
  if (!ctx.serves(guild) || (entry.executorId === guild.client.user.id && PUNISH.has(entry.action))) return;
  const line = describe(entry, guild); if (line) add(guild, line[0], `${line[1]}${entry.reason ? `\n${inGuild(guild)`Reason: ${bold(entry.reason)}`}` : ''}`, ctx);
}
export const canLog = (guild) => guild.members.me.permissions.has(P.ViewAuditLog);
