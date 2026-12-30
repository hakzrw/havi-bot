// Voice: a channel that makes a new room for whoever joins it, and points for time spent talking.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits as P, TextInputBuilder, TextInputStyle } from 'discord.js';
import { sorry } from './desk.js';
import { createChannel, styleOf } from './handlers.js';
import { inGuild, inInteraction, langOfGuild } from './lang.js';
import { award, readLevels } from './levels.js';
import { lifeOf } from './life.js';
import { UserError } from './names.js';

const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };
export const readRooms = (settings, guild) => { const x = { on: false, channelId: null, limit: 0, ...settings.data[guild.id]?.rooms }; return { ...x, broken: x.on && !guild.channels.cache.has(x.channelId) }; };
export async function setRooms(guild, body, ctx) {
  const { settings } = ctx; const now = readRooms(settings, guild); const limit = body.limit ?? 0; if (!Number.isInteger(limit) || limit < 0 || limit > 99) throw new UserError('Pick a number from 0 to 99.', 'bad_amount');
  let channel = body.channelId ? guild.channels.cache.get(String(body.channelId)) : now.broken ? null : guild.channels.cache.get(now.channelId);
  if (channel && channel.type !== ChannelType.GuildVoice) throw new UserError('Pick a voice channel.', 'pick_voice');
  if (body.on && !channel) channel = await createChannel(guild, { emoji: '➕', name: langOfGuild(guild) === 'fr' ? 'Créer un salon' : 'Create a room', type: ChannelType.GuildVoice, reason: inGuild(guild)`Changed by ${ctx.by.name}`, style: styleOf(guild, settings) });
  set(settings, guild, { rooms: { on: body.on === true, channelId: channel?.id ?? null, limit } });
}
const roomsOf = (ctx, guild) => lifeOf(ctx, guild).rooms ??= {};
// These come and go all day, so they don't make backups.
export const isRoom = (channel, ctx) => { const hub = channel.guild && readRooms(ctx.settings, channel.guild); return Boolean(hub?.on && channel.type === ChannelType.GuildVoice && channel.id !== hub.channelId && (lifeOf(ctx, channel.guild).rooms?.[channel.id] || making.has(channel.guild.id))); };
const making = new Set(); const last = new Map();
const b = (id, label, emoji) => new ButtonBuilder().setCustomId(`room:${id}`).setLabel(label).setEmoji(emoji).setStyle(ButtonStyle.Secondary);

export async function onRoom(old, now, ctx) {
  const { guild } = now; if (!ctx.serves(guild) || old.channelId === now.channelId) return; const hub = readRooms(ctx.settings, guild); const rooms = roomsOf(ctx, guild);
  if (old.channelId && rooms[old.channelId]) await leave(guild, old.channelId, now.id, ctx);
  if (!hub.on || now.channelId !== hub.channelId || !now.member || now.member.user.bot) return;
  const key = `${guild.id}:${now.id}`; if (last.get(key) > Date.now() - 10_000) return; if (last.size > 5000) last.clear(); last.set(key, Date.now());
  // Back to their own room, if they still have one.
  const own = Object.keys(rooms).find((id) => rooms[id].by === now.id && !rooms[id].gone && guild.channels.cache.has(id)); if (own) { await now.member.voice.setChannel(own); return; }
  if (Object.keys(rooms).length >= 50) return;
  const g = inGuild(guild); const home = guild.channels.cache.get(hub.channelId); making.add(guild.id); let room;
  try {
    room = await createChannel(guild, { emoji: '🔊', name: g`${/[\p{L}\p{N}]/u.test(now.member.displayName) ? now.member.displayName : now.member.user.username}'s room`.replace(/[<>@#]/g, '').slice(0, 60), type: ChannelType.GuildVoice, category: home.parent ?? guild.channels.cache.get(home.parentId), reason: g`A room for ${now.member.user.username}`, style: styleOf(guild, ctx.settings), extra: { userLimit: hub.limit } });
    rooms[room.id] = { by: now.id }; ctx.life.save();
  } finally { making.delete(guild.id); }
  try { await now.member.voice.setChannel(room); } catch { await leave(guild, room.id, now.id, ctx); return; } // they already left
  await room.send({ content: `<@${now.id}>`, allowedMentions: { users: [now.id] }, embeds: [new EmbedBuilder().setColor(0xffd27a).setTitle(g`🔊 Your own room`).setDescription(g`It disappears when everyone has left. You can change it with these buttons.`)], components: [new ActionRowBuilder().addComponents(b('name', g`Name`, '✏️'), b('limit', g`Places`, '👥'), b('lock', g`Lock or open`, '🔒'))] }).catch((e) => console.error('Could not write in a room:', e.message));
}
async function leave(guild, id, userId, ctx) {
  const channel = guild.channels.cache.get(id); const rooms = roomsOf(ctx, guild); const people = channel ? [...channel.members.values()].filter((m) => !m.user.bot && m.id !== userId) : [];
  if (!rooms[id] || rooms[id].gone) return;
  if (!people.length) { rooms[id].gone = true; if (channel) await channel.delete(inGuild(guild)`Everyone left`).catch((e) => console.error('Could not delete an empty room:', e.message)); setTimeout(() => { delete rooms[id]; ctx.life.save(); }, 3000).unref(); return; }
  if (rooms[id].by === userId) { rooms[id].by = people[0].id; ctx.life.save(); } // someone else takes the keys
}
// Rooms that became empty while Haki was away
export async function tidyRooms(guild, ctx) { for (const id of Object.keys(roomsOf(ctx, guild))) await leave(guild, id, null, ctx); }

export async function handleRoom(i, ctx) {
  const t = inInteraction(i); const { guild, channel, user } = i; const [, step] = i.customId.split(':'); const mine = roomsOf(ctx, guild)[channel.id]; const quiet = (content) => i.reply({ content, flags: MessageFlags.Ephemeral });
  try {
    if (!mine || (mine.by !== user.id && !i.memberPermissions.has(P.ManageChannels))) { await quiet(t`Only the person this room belongs to can do that.`); return; }
    const ask = (id, title, label, value, max) => i.showModal(new ModalBuilder().setCustomId(`room:${id}`).setTitle(title).addLabelComponents(new LabelBuilder().setLabel(label).setTextInputComponent(new TextInputBuilder().setCustomId('x').setStyle(TextInputStyle.Short).setMaxLength(max).setValue(value || channel.name.slice(0, max)))));
    if (step === 'name') await ask('named', t`Name`, t`The name of your room`, '', 60);
    else if (step === 'limit') await ask('limited', t`Places`, t`How many people? 0 means no limit`, String(channel.userLimit ?? 0), 2);
    else if (step === 'named') { await i.deferReply({ flags: MessageFlags.Ephemeral }); await channel.setName(i.fields.getTextInputValue('x').trim().slice(0, 60)); await i.editReply(t`Done.`); }
    else if (step === 'limited') { const n = Number(i.fields.getTextInputValue('x')); if (!Number.isInteger(n) || n < 0 || n > 99) throw new UserError('Pick a number from 0 to 99.', 'bad_amount'); await i.deferReply({ flags: MessageFlags.Ephemeral }); await channel.setUserLimit(n); await i.editReply(t`Done.`); }
    else if (step === 'lock') {
      await i.deferReply({ flags: MessageFlags.Ephemeral }); const all = guild.roles.cache.get(ctx.settings.data[guild.id]?.door?.roleId) ?? guild.roles.everyone; const shut = channel.permissionOverwrites.cache.get(all.id)?.deny.has(P.Connect);
      if (!shut) await channel.permissionOverwrites.edit(guild.client.user.id, { Connect: true, ViewChannel: true });
      await channel.permissionOverwrites.edit(all.id, { Connect: shut ? null : false }); await i.editReply(shut ? t`🔓 Everyone can come in again.` : t`🔒 Nobody new can come in.`);
    }
  } catch (e) { await sorry(i, e); }
}

// Points for talking: every minute with at least one other person, and not with the sound off.
export async function tickVoice(client, ctx) {
  for (const guild of client.guilds.cache.values()) {
    if (!ctx.serves(guild) || !guild.voiceStates) continue; const levels = readLevels(ctx.settings, guild); if (!levels.on || !levels.voice) continue;
    const rooms = new Map(); for (const s of guild.voiceStates.cache.values()) if (s.channelId && s.channelId !== guild.afkChannelId && s.member && !s.member.user.bot && !s.deaf) rooms.set(s.channelId, [...(rooms.get(s.channelId) ?? []), s.member]);
    for (const [id, people] of rooms) if (people.length > 1) for (const member of people) await award(guild, member, 6, guild.channels.cache.get(id), ctx);
  }
}
