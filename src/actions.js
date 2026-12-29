// Everything the dashboard and the DMs can do. Both use these same functions.
import { ChannelType } from 'discord.js';
import { announcement, createChannel, lockChannel, makeTemporary, startTimer, TYPES, unlockChannel } from './handlers.js';
import { clearMessages, findMembers, moderate, setAutomod, setLogChannel } from './moderation.js';
import { formatName, parseName, UserError } from './names.js';

export const TYPE_NAMES = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v, k]));
const REASON = 'Requested by the server owner';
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

export const actions = {
  async create(guild, body, { store }) {
    const { expiresAt } = body;
    const type = expiresAt ? 'text' : body.type;
    if (!Object.hasOwn(TYPES, type)) throw new UserError('Unknown channel type.');
    if (expiresAt) checkTime(expiresAt);
    const channel = await createChannel(guild, {
      emoji: text(body.emoji, 50), name: text(body.name, 100), topic: text(body.topic, 1024).trim(),
      category: findCategory(guild, body.categoryId), isPrivate: body.private === true, type: TYPES[type], reason: REASON,
    });
    if (expiresAt) await startTimer(channel, store, expiresAt, body.ending === 'delete' ? 'delete' : 'lock');
    return { channelId: channel.id, name: channel.name };
  },
  async edit(guild, body) {
    const channel = findChannel(guild, body.channelId);
    const changes = {};
    const now = parseName(channel.name);
    if (body.name !== now.name || (body.emoji || null) !== now.emoji) {
      const name = formatName(text(body.emoji, 50), text(body.name, 100));
      if (name !== channel.name) changes.name = name;
    }
    const topic = text(body.topic, 1024).trim();
    if (channel.type !== ChannelType.GuildVoice && topic !== (channel.topic ?? '')) changes.topic = topic;
    const parent = findCategory(guild, body.categoryId)?.id ?? null;
    if (parent !== (channel.parentId ?? null)) Object.assign(changes, { parent, lockPermissions: false });
    // One request for everything, because Discord limits how often a channel can change.
    if (Object.keys(changes).length) await channel.edit({ ...changes, reason: REASON });
  },
  lock: (guild, body) => lockChannel(findChannel(guild, body.channelId)),
  unlock: (guild, body) => unlockChannel(findChannel(guild, body.channelId)),
  async delete(guild, body, { store }) {
    const channel = findChannel(guild, body.channelId);
    await channel.delete(REASON);
    store.remove(channel.id);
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
    if (channel.type === ChannelType.GuildVoice) throw new UserError('Pick a text channel.');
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
    if (body.channelId && findChannel(guild, body.channelId).type === ChannelType.GuildVoice) throw new UserError('Pick a text channel.');
    await setLogChannel(guild, body.channelId, ctx);
  },
};
