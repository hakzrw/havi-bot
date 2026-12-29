// Everything the dashboard and the DMs can do. Both use these same functions.
import { ChannelType } from 'discord.js';
import { applyTemplate, deleteCategory, deleteRole, editCategory, giveRole, saveRole, setAccess, setChannelPerms, VOICE } from './build.js';
import { announcement, applyNames, createChannel, layout, lockChannel, makeTemporary, placeForNew, startTimer, styleOf, TYPES, unlockChannel } from './handlers.js';
import { clearMessages, findMembers, moderate, setAutomod, setLogChannel } from './moderation.js';
import { checkStyle, formatName, parseName, placeOf, UserError } from './names.js';
import { secure, setGuard, setLevel, setPause } from './protect.js';

export const TYPE_NAMES = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v, k]));
const REASON = 'Requested in the Havi dashboard';
const MAX_TIMER = 366 * 24 * 3_600_000;

const text = (value, max) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw new UserError('That text is too long.', 'long_text');
  return value;
};

function checkTime(at) {
  if (!(Number.isFinite(at) && at > Date.now() && at < Date.now() + MAX_TIMER)) throw new UserError('Pick a closing time in the future, within a year.', 'bad_time');
}

function findCategory(guild, id) {
  if (!id) return null;
  const category = guild.channels.cache.get(id);
  if (category?.type !== ChannelType.GuildCategory) throw new UserError('That category no longer exists.', 'gone');
  return category;
}

export function findChannel(guild, id) {
  const channel = guild.channels.cache.get(id);
  if (!channel || !TYPE_NAMES[channel.type]) throw new UserError('That channel no longer exists.', 'gone');
  return channel;
}

// Settings that only some channel types have.
function extras(guild, type, body) {
  const out = {};
  const number = (value, min, max) => { if (!Number.isInteger(value) || value < min || value > max) throw new UserError(`Pick a number from ${min} to ${max}.`, 'bad_amount'); return value; };
  if (body.slowmode !== undefined && type !== ChannelType.GuildAnnouncement) out.rateLimitPerUser = number(body.slowmode, 0, 21_600);
  if (body.nsfw !== undefined) out.nsfw = body.nsfw === true;
  if (VOICE.has(type) && body.userLimit !== undefined) out.userLimit = number(body.userLimit, 0, type === ChannelType.GuildVoice ? 99 : 10_000);
  if (VOICE.has(type) && body.bitrate !== undefined) out.bitrate = number(body.bitrate, 8, Math.floor((guild.maximumBitrate ?? 96_000) / 1000)) * 1000;
  return out;
}

export const actions = {
  async create(guild, body, { store, settings }) {
    const { expiresAt } = body;
    const type = expiresAt ? 'text' : body.type;
    if (!Object.hasOwn(TYPES, type)) throw new UserError('Unknown channel type.');
    if (expiresAt) checkTime(expiresAt);
    const channel = await createChannel(guild, {
      emoji: text(body.emoji, 50), name: text(body.name, 100), topic: text(body.topic, 1024).trim(),
      category: findCategory(guild, body.categoryId), isPrivate: body.private === true, type: TYPES[type], reason: REASON, style: styleOf(guild, settings), extra: extras(guild, TYPES[type], body),
    });
    if (expiresAt) await startTimer(channel, store, expiresAt, body.ending === 'delete' ? 'delete' : 'lock');
    if (body.renames) await applyNames(guild, styleOf(guild, settings), body.renames, REASON);
    return { channelId: channel.id, name: channel.name };
  },
  async edit(guild, body, { settings }) {
    const channel = findChannel(guild, body.channelId);
    const changes = Object.fromEntries(Object.entries(extras(guild, channel.type, body)).filter(([k, v]) => (channel[k] ?? 0) !== v && !(v === false && !channel[k])));
    const style = styleOf(guild, settings);
    const now = parseName(channel.name, style);
    const parent = findCategory(guild, body.categoryId)?.id ?? null;
    const moved = parent !== (channel.parentId ?? null);
    const place = moved ? placeForNew(guild, channel.type, parent, channel.id) : placeOf(layout(guild), channel);
    if (body.name !== now.name || (body.emoji || null) !== now.emoji) {
      const name = formatName(text(body.emoji, 50), text(body.name, 100), style, VOICE.has(channel.type), place);
      if (name !== channel.name) changes.name = name;
    }
    const topic = text(body.topic, 1024).trim();
    if (!VOICE.has(channel.type) && topic !== (channel.topic ?? '')) changes.topic = topic;
    if (moved) Object.assign(changes, { parent, lockPermissions: false });
    // One request for everything, because Discord limits how often a channel can change.
    if (Object.keys(changes).length) await channel.edit({ ...changes, reason: REASON });
    if (body.renames) await applyNames(guild, style, body.renames, REASON);
  },
  lock: (guild, body) => lockChannel(findChannel(guild, body.channelId)),
  unlock: (guild, body) => unlockChannel(findChannel(guild, body.channelId)),
  async delete(guild, body, { store, settings }) {
    const channel = findChannel(guild, body.channelId);
    await channel.delete(REASON);
    store.remove(channel.id);
    if (body.renames) await applyNames(guild, styleOf(guild, settings), body.renames, REASON);
  },
  async timer(guild, body, { store }) {
    const channel = findChannel(guild, body.channelId);
    checkTime(body.expiresAt);
    await makeTemporary(channel, store, body.expiresAt, body.ending === 'delete' ? 'delete' : 'lock');
  },
  async keep(guild, body, { store }) { store.remove(findChannel(guild, body.channelId).id); },
  async category(guild, body) {
    const name = text(body.name, 100).trim();
    if (!name) throw new UserError('Please give the category a name.', 'empty_name');
    await guild.channels.create({ name, type: ChannelType.GuildCategory, reason: REASON });
  },
  async announce(guild, body) {
    const channel = findChannel(guild, body.channelId);
    if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) throw new UserError('Pick a text channel.');
    const content = text(body.text, 1980).trim();
    if (!content) throw new UserError('Write something first.', 'empty_text');
    const ping = ['everyone', 'here'].includes(body.ping) ? body.ping : 'none';
    const message = await channel.send(announcement(content, ping));
    return { url: message.url };
  },
  async members(guild, body) { return { members: await findMembers(guild, body.query) }; },
  async moderate(guild, body, ctx) {
    const { entry, told, past } = await moderate(guild, body, ctx.by, ctx);
    return { caseId: entry.id, told, past, userName: entry.userName };
  },
  async clear(guild, body, ctx) {
    const channel = findChannel(guild, body.channelId);
    return { deleted: await clearMessages(guild, channel, body, ctx.by, ctx) };
  },
  async automod(guild, body, ctx) { await setAutomod(guild, body, ctx.by, ctx); },
  async logchannel(guild, body, ctx) {
    if (body.channelId && findChannel(guild, body.channelId).type !== ChannelType.GuildText) throw new UserError('Pick a text channel.');
    await setLogChannel(guild, body.channelId, ctx);
  },
  access: (guild, body, { by }) => setAccess(guild, body, by),
  perms: (guild, body, { by }) => setChannelPerms(guild, body, by),
  catedit: (guild, body, { by }) => editCategory(guild, body, by),
  catdelete: (guild, body, { by }) => deleteCategory(guild, body, by),
  rolesave: (guild, body, { by }) => saveRole(guild, body, by),
  roledelete: (guild, body, { by }) => deleteRole(guild, body, by),
  rolegive: (guild, body, { by }) => giveRole(guild, body, by),
  template: (guild, body, { by, settings }) => applyTemplate(guild, body, by, styleOf(guild, settings)),
  // Gives existing channels the server's style, or corrects their symbols.
  names: (guild, body, { settings }) => applyNames(guild, styleOf(guild, settings), body.renames, REASON, true),
  async style(guild, body, { settings }) {
    settings.data[guild.id] = { ...settings.data[guild.id], style: checkStyle(body.style) };
    settings.save();
  },
  async guard(guild, body, ctx) { setGuard(guild, body, ctx); },
  level: (guild, body, { by }) => setLevel(guild, body, by),
  pause: (guild, body) => setPause(guild, body),
  secure: (guild, body, ctx) => secure(guild, ctx.by, ctx),
};
