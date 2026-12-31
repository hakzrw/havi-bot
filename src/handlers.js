import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, MessageFlags, ModalBuilder,
  PermissionFlagsBits as P, RateLimitError, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { ACTIONS, clearMessages, moderate } from './moderation.js';
import { suggestEmojis } from './emojis.js';
import { formatName, parseName, placeOf, planNames, UserError, usesEmoji, withNew } from './names.js';
import { inGuild, inInteraction, localeOf, teller, translate } from './lang.js';
import { featuresMessage } from './whats-new.js';
import { noteDone } from './done.js';

export const TYPES = { text: ChannelType.GuildText, voice: ChannelType.GuildVoice, announcement: ChannelType.GuildAnnouncement, forum: ChannelType.GuildForum, stage: ChannelType.GuildStageVoice };
const VOICE = new Set([ChannelType.GuildVoice, ChannelType.GuildStageVoice]);
// The home server uses ├・emoji・name. Other servers start with emoji・name and can choose.
export const styleOf = (guild, settings) => settings?.data[guild.id]?.style ?? (!settings || settings.data._home === guild.id ? 'haven' : 'simple');
const KIND = Object.fromEntries(Object.entries(TYPES).map(([name, type]) => [type, name]));

// The channels in the order Discord shows them.
export const layout = (guild) => [...guild.channels.cache.values()].filter((c) => KIND[c.type])
  .map((c) => ({ id: c.id, name: c.name, voice: VOICE.has(c.type), kind: KIND[c.type], parentId: c.parentId ?? null, at: c.rawPosition }))
  .sort((a, b) => a.voice - b.voice || a.at - b.at || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
export const placeForNew = (guild, type, parentId, id = 'new') => {
  const item = { id, voice: VOICE.has(type), parentId: parentId ?? null };
  return placeOf(withNew(layout(guild), item), item);
};
const suggest = (name, c) => suggestEmojis(name, c.kind)[0];
export const namePlan = (guild, style, all = false) => planNames(layout(guild), style, all ? suggest : null);

// Renames only what the person saw and agreed to, and only if it is still right.
export async function applyNames(guild, style, approved, reason, all = false) {
  if (!Array.isArray(approved) || approved.length > 500) throw new UserError('Bad request.');
  const result = { renamed: 0, failed: 0 };
  for (const item of namePlan(guild, style, all)) {
    if (!approved.some((a) => a?.id === item.id && a.from === item.from && a.to === item.to)) continue;
    try { await guild.channels.cache.get(item.id).edit({ name: item.to, reason }); result.renamed += 1; } catch (error) {
      result.failed += 1;
      if (!(error instanceof RateLimitError)) console.error(`Could not rename ${item.from}:`, error.message);
    }
  }
  return result;
}
const LOCKED = { SendMessages: false, SendMessagesInThreads: false, CreatePublicThreads: false };
const UNLOCKED = { SendMessages: null, SendMessagesInThreads: null, CreatePublicThreads: null };
const stamp = (ms, style = 'F') => `<t:${Math.floor(ms / 1000)}:${style}>`;

export async function lockChannel(channel) {
  const me = channel.guild.members.me;
  // The bot keeps its own access first, so it does not lock itself out.
  await channel.permissionOverwrites.edit(me.id, { ViewChannel: true, SendMessages: true });
  await channel.permissionOverwrites.edit(channel.guild.roles.everyone.id, LOCKED);
}

function requireAccess(i, channel, permission = P.ManageChannels) {
  if (!channel.permissionsFor(i.member)?.has([P.ViewChannel, permission])) {
    throw new UserError(`You don't have permission to do that in ${channel}.`);
  }
}

// Shared by the slash commands and the dashboard.
export async function createChannel(guild, { emoji, name, type, category, topic, isPrivate, creatorId, reason, style = 'haven', place = placeForNew(guild, type, category?.id), extra = {} }) {
  const options = { ...extra, name: formatName(emoji || suggestEmojis(name, KIND[type])[0], name, style, VOICE.has(type), place), type, parent: category?.id, reason };
  if (topic && !VOICE.has(type)) options.topic = topic;
  if (isPrivate) {
    options.permissionOverwrites = [
      { id: guild.roles.everyone.id, deny: [P.ViewChannel] },
      { id: guild.client.user.id, allow: [P.ViewChannel, P.SendMessages] },
    ];
    if (creatorId) options.permissionOverwrites.push({ id: creatorId, allow: [P.ViewChannel] });
  }
  const channel = await guild.channels.create(options);
  // A channel made inside a hidden category must be hidden too.
  if (category && !isPrivate && channel.permissionsLocked === false) {
    try {
      await channel.lockPermissions();
    } catch (error) {
      await channel.delete(inGuild(guild)`Could not copy the category permissions`);
      throw error;
    }
  }
  return channel;
}

export async function unlockChannel(channel) {
  await channel.permissionOverwrites.edit(channel.guild.roles.everyone.id, UNLOCKED);
}

export async function startTimer(channel, store, expiresAt, action) {
  store.set(channel.id, { expiresAt, action });
  if (!channel.send) return; // forums have no messages of their own
  await channel.send(inGuild(channel.guild)`⏳ This channel is open until ${stamp(expiresAt)} (${stamp(expiresAt, 'R')}).`)
    .catch((e) => console.error('Could not post the closing time:', e.message));
}

// Gives a channel that already exists a closing time, or changes the one it has.
export async function makeTemporary(channel, store, expiresAt, action) {
  if (action === 'lock' && VOICE.has(channel.type)) throw new UserError('A voice channel can only be deleted when the time is up, not locked.', 'voice_lock');
  if (channel.manageable === false) throw new UserError("I can't manage that channel, so I couldn't close it. Give my role access to it first.", 'no_access');
  // Discord never lets these two be deleted, so the timer would fail at the end.
  if (action === 'delete' && [channel.guild.rulesChannelId, channel.guild.publicUpdatesChannelId].includes(channel.id)) {
    throw new UserError('Discord needs that channel for your Community server, so it cannot be deleted.', 'needed_channel');
  }
  await startTimer(channel, store, expiresAt, action);
}

function createFromCommand(i, type, ctx) {
  const category = i.options.getChannel('category');
  if (category) requireAccess(i, category);
  return createChannel(i.guild, {
    emoji: i.options.getString('emoji'),
    name: i.options.getString('name', true),
    topic: i.options.getString('topic'),
    isPrivate: i.options.getBoolean('private') ?? false,
    type, category, style: styleOf(i.guild, ctx?.settings), creatorId: i.user.id, reason: inGuild(i.guild)`Requested by ${i.user.tag}`,
  });
}

// Neighbours are never renamed without asking, so say where to do it.
export function symbolNote(guild, ctx, lang = 'en') {
  const count = namePlan(guild, styleOf(guild, ctx?.settings)).length;
  const t = teller(lang);
  return !count ? '' : count === 1 ? t` One channel now has the wrong symbol for its place. You can fix that in the dashboard, under All channels.` : t` ${count} channels now have the wrong symbol for their place. You can fix that in the dashboard, under All channels.`;
}

const channelActions = {
  async create(i, store, ctx) {
    const channel = await createFromCommand(i, TYPES[i.options.getString('type') ?? 'text'], ctx);
    await i.editReply(inInteraction(i)`Created ${channel}.` + symbolNote(i.guild, ctx, localeOf(i)));
  },
  async rename(i, store, ctx) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    const style = styleOf(i.guild, ctx?.settings);
    const name = i.options.getString('name', true);
    const emoji = i.options.getString('emoji') ?? parseName(channel.name, style).emoji ?? (usesEmoji(style) ? suggestEmojis(name, KIND[channel.type])[0] : '');
    await channel.setName(formatName(emoji, name, style, VOICE.has(channel.type), placeOf(layout(i.guild), channel)));
    await i.editReply(inInteraction(i)`Renamed it to ${channel}.`);
  },
  async topic(i) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    await channel.setTopic(i.options.getString('topic', true));
    await i.editReply(inInteraction(i)`Updated the topic of ${channel}.`);
  },
  async move(i) {
    const channel = i.options.getChannel('channel', true);
    const category = i.options.getChannel('category', true);
    requireAccess(i, channel);
    requireAccess(i, category);
    await channel.setParent(category.id, { lockPermissions: false });
    await i.editReply(inInteraction(i)`Moved ${channel} to **${category.name}**. Who can see it has not changed.`);
  },
  async lock(i) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    await lockChannel(channel);
    await i.editReply(inInteraction(i)`Locked ${channel}. Members can read it but not post.`);
  },
  async unlock(i) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    await unlockChannel(channel);
    await i.editReply(inInteraction(i)`Unlocked ${channel}.`);
  },
  async delete(i) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    const label = `#${channel.name}`; const t = inInteraction(i);
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('yes').setLabel(t`Delete it`).setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('no').setLabel(t`Cancel`).setStyle(ButtonStyle.Secondary),
    );
    const message = await i.editReply({ content: t`Delete **${label}** and every message in it? This can't be undone.`, components: [row] });
    let click;
    try {
      click = await message.awaitMessageComponent({ filter: (c) => c.user.id === i.user.id, time: 30_000 });
    } catch {
      await i.editReply({ content: t`No answer in 30 seconds, so nothing was deleted.`, components: [] });
      return;
    }
    await click.deferUpdate();
    if (click.customId !== 'yes') {
      await i.editReply({ content: t`Cancelled. Nothing was deleted.`, components: [] });
      return;
    }
    await channel.delete(inGuild(i.guild)`Requested by ${i.user.tag}`);
    // The reply is gone too if the command was used in the deleted channel.
    await i.editReply({ content: t`Deleted **${label}**.`, components: [] }).catch(() => {});
  },
};

const tempActions = {
  async create(i, store, ctx) {
    const channel = await createFromCommand(i, ChannelType.GuildText, ctx);
    const action = i.options.getString('ending') ?? 'lock';
    const expiresAt = Date.now() + i.options.getInteger('hours', true) * 3_600_000;
    await startTimer(channel, store, expiresAt, action);
    const t = inInteraction(i);
    await i.editReply(action === 'delete' ? t`Created ${channel}. It will be deleted with its messages ${stamp(expiresAt)}.` : t`Created ${channel}. It will be locked, and its messages will stay ${stamp(expiresAt)}.`);
  },
  async convert(i, store) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    const action = i.options.getString('ending') ?? 'lock';
    const expiresAt = Date.now() + i.options.getInteger('hours', true) * 3_600_000;
    await makeTemporary(channel, store, expiresAt, action);
    const t = inInteraction(i);
    await i.editReply(action === 'delete' ? t`${channel} is now temporary. It will be deleted with **all** its messages, old ones too, ${stamp(expiresAt)}. To cancel, use \`/temp keep\`.` : t`${channel} is now temporary. It will be locked, and its messages will stay, ${stamp(expiresAt)}. To cancel, use \`/temp keep\`.`);
  },
  async keep(i, store) {
    const channel = i.options.getChannel('channel', true);
    requireAccess(i, channel);
    await i.editReply(store.remove(channel.id) ? inInteraction(i)`${channel} will stay open.` : inInteraction(i)`${channel} has no timer.`);
  },
};

function announceModal(i) {
  const channel = i.options.getChannel('channel', true);
  requireAccess(i, channel, P.SendMessages);
  const ping = i.options.getString('ping') ?? 'none';
  if (ping !== 'none') requireAccess(i, channel, P.MentionEveryone);
  const input = new TextInputBuilder().setCustomId('text').setLabel(inInteraction(i)`Announcement`).setStyle(TextInputStyle.Paragraph)
    .setPlaceholder(inInteraction(i)`# Title\n\nYour message`).setMaxLength(1980).setRequired(true);
  return new ModalBuilder().setCustomId(`announce:${channel.id}:${ping}`).setTitle(inInteraction(i)`New announcement`)
    .addComponents(new ActionRowBuilder().addComponents(input));
}

export function announcement(text, ping) {
  if (ping === 'none') return { content: text, allowedMentions: { parse: [] } };
  const tag = `@${ping}`;
  // Only the chosen ping may notify people, whatever else the text contains.
  const other = ping === 'everyone' ? /@here/g : /@everyone/g;
  const safe = text.replace(other, (m) => `@\u200b${m.slice(1)}`);
  return { content: safe.includes(tag) ? safe : `${tag}\n${safe}`, allowedMentions: { parse: ['everyone'] } };
}

async function submitAnnouncement(i) {
  const [, channelId, ping] = i.customId.split(':');
  const channel = await i.guild.channels.fetch(channelId);
  if (!channel) throw new UserError('That channel no longer exists.');
  requireAccess(i, channel, P.SendMessages);
  if (ping !== 'none') requireAccess(i, channel, P.MentionEveryone);
  const message = await channel.send(announcement(i.fields.getTextInputValue('text'), ping));
  await i.editReply(inInteraction(i)`Posted: ${message.url}`);
}

async function moderationCommand(i, ctx) {
  const name = i.commandName;
  const by = { id: i.user.id, name: i.user.username, member: i.member };
  if (name === 'clear') {
    requireAccess(i, i.channel, P.ManageMessages);
    const count = await clearMessages(i.guild, i.channel, { amount: i.options.getInteger('amount', true), userId: i.options.getUser('member')?.id }, by, ctx);
    await i.editReply(count ? inInteraction(i)`Deleted ${count} messages.` : inInteraction(i)`Nothing to delete. Pinned messages and messages older than 14 days are kept.`);
    return;
  }
  const user = i.options.getUser('member', true); const t = inInteraction(i);
  if (name === 'cases') {
    const list = ctx.cases.data.filter((c) => c.guildId === i.guild.id && c.userId === user.id).slice(-10).reverse();
    await i.editReply({ content: (list.map((c) => t`**${c.id}** · ${translate(c.action, localeOf(i))} · ${stamp(c.at, 'd')} by ${c.by}: ${c.reason}`).join('\n') || t`${user.username} has a clean history.`).slice(0, 2000), allowedMentions: { parse: [] } });
    return;
  }
  const { entry, told, past } = await moderate(i.guild, {
    action: name, userId: user.id, reason: i.options.getString('reason'), minutes: i.options.getInteger('minutes'), deleteHours: i.options.getInteger('delete_hours'),
  }, by, ctx);
  const note = ['warn', 'timeout', 'kick', 'ban'].includes(name) && !told ? t` I could not send them a DM about it.` : '';
  await i.editReply(t`${user.username} ${translate(`was ${past}`, localeOf(i))}. Case ${entry.id}.` + note);
}

export function explain(error, lang = 'en') {
  const t = teller(lang);
  if (error instanceof UserError) return translate(error.message, lang);
  if (error instanceof RateLimitError) {
    return t`Discord only allows a couple of name or topic changes per channel every 10 minutes. Try again ${stamp(Date.now() + error.retryAfter, 'R')}.`;
  }
  if (error.code === 50013 || error.code === 50001) {
    return t`Discord says I don't have permission for that. Check that my role has the permissions from the setup guide and that I can see the channel.`;
  }
  if (error.code === 50035) return t`Discord didn't accept that: ${error.message.slice(0, 1500)}`;
  console.error(error);
  return t`Something went wrong. The details are in the window where the bot is running.`;
}

const permissionFor = (name) => ACTIONS[name]?.permission ?? { announce: P.ManageGuild, clear: P.ManageMessages, cases: P.ModerateMembers, dashboard: P.Administrator }[name] ?? P.ManageChannels;

export async function handle(i, store, ctx = {}) {
  const isAnnounce = i.isModalSubmit() && i.customId.startsWith('announce:');
  if (!i.isChatInputCommand() && !isAnnounce) return;
  try {
    if (i.isChatInputCommand() && i.commandName === 'new') {
      const manages = i.memberPermissions?.has(P.Administrator);
      await i.reply({ ...featuresMessage({ lang: localeOf(i), avatar: i.client.user.displayAvatarURL?.({ size: 256 }), url: manages ? ctx.publicUrl : null }), flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
      return;
    }
    const needed = isAnnounce ? P.ManageGuild : permissionFor(i.commandName);
    if (!i.inCachedGuild() || !i.memberPermissions.has(needed)) throw new UserError("You don't have permission to use that command.");
    if (i.isChatInputCommand() && i.commandName === 'announce') {
      await i.showModal(announceModal(i));
      return;
    }
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    if (isAnnounce) await submitAnnouncement(i);
    else if (i.commandName === 'channel') await channelActions[i.options.getSubcommand()](i, store, ctx);
    else if (i.commandName === 'temp') await tempActions[i.options.getSubcommand()](i, store, ctx);
    else if (i.commandName === 'category') {
      const category = await i.guild.channels.create({ name: i.options.getString('name', true), type: ChannelType.GuildCategory });
      await i.editReply(inInteraction(i)`Created the category **${category.name}**.`);
    } else if (i.commandName === 'dashboard') {
      await i.editReply(ctx.publicUrl ? { content: `${inInteraction(i)`Here is your private link. It works once, for 10 minutes.`}\n${ctx.publicUrl}/login#${ctx.sessions.createLink(i.user.id)}`, flags: MessageFlags.SuppressEmbeds } : inInteraction(i)`The dashboard is open on the computer where I run.`);
    } else await moderationCommand(i, ctx);
  } catch (error) {
    const content = explain(error, localeOf(i));
    const send = i.deferred ? i.editReply({ content, components: [] }) : i.reply({ content, flags: MessageFlags.Ephemeral });
    await send.catch((e) => console.error('Could not reply:', e.message));
  }
}

export async function closeExpired(client, store, ctx = {}) {
  for (const [id, item] of store.due()) {
    try {
      const channel = await client.channels.fetch(id);
      if (item.action === 'delete') await channel.delete(inGuild(channel.guild)`Temporary channel ended`);
      else {
        await lockChannel(channel);
        await channel.send?.(inGuild(channel.guild)`🔒 This channel is now closed. Thank you, everyone!`)?.catch(() => {});
      }
      store.remove(id);
      noteDone(ctx, channel.guild, 'closed', channel.name);
    } catch (error) {
      // Someone already deleted it, or Haki is no longer in that server.
      if (error.code === 10003 || (error.code === 50001 && !client.channels.cache?.has(id))) store.remove(id);
      else console.error(`Could not close channel ${id}, will try again:`, error.message);
    }
  }
}
