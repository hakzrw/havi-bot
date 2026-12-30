// What members use themselves in a server: tickets for its team, and menus to pick their own roles.
// The buttons carry what they need and tickets live in their channel, so both still work if Haki loses its settings.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits as P, TextInputBuilder, TextInputStyle } from 'discord.js';
import { checkRole, findRoles, planAccess } from './build.js';
import { DANGER } from './door.js';
import { createChannel, explain, styleOf } from './handlers.js';
import { inGuild, inInteraction, localeOf } from './lang.js';
import { lifeOf } from './life.js';
import { checkEmoji, UserError } from './names.js';
import { keepTranscript, readTranscripts, writeTranscript } from './transcript.js';

const GOLD = 0xffd27a;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };
export const clean = (v, max) => { const x = String(v ?? '').trim(); if (x.length > max) throw new UserError('That text is too long.', 'long_text'); return x; };
export function postable(guild, id) {
  const channel = guild.channels.cache.get(String(id));
  if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel?.type)) throw new UserError('Pick a text channel.', 'pick_channel');
  return channel;
}
const drop = async (guild, at) => { const c = guild.channels.cache.get(at?.channelId); await c?.messages?.fetch(at.messageId).then((m) => m.delete()).catch(() => {}); };

// Tickets
const MARK = /^🎫 <@(\d{15,22})>(?: · ([\s\S]*))?$/;
export const isTicket = (channel) => MARK.test(channel.topic ?? '');
const sees = (channel, id) => Boolean(channel.permissionOverwrites.cache.get(id)?.allow.has(P.ViewChannel));
export function readDesk(settings, guild) {
  const saved = settings.data[guild.id]?.desk ?? {}; const t = inGuild(guild);
  const list = [...guild.channels.cache.values()].filter((c) => c.type === ChannelType.GuildText && MARK.test(c.topic ?? '')).map((c) => {
    const [, userId, subject] = c.topic.match(MARK);
    return { channelId: c.id, name: c.name, userId, who: guild.members.cache?.get(userId)?.displayName ?? null, subject: subject ?? '', open: sees(c, userId), taken: lifeSafe(settings, guild)[c.id] ?? null, at: c.createdTimestamp ?? null };
  });
  return {
    on: false, channelId: null, roleIds: [], ...saved, text: saved.text || t`Need help? Press the button. Only you and the team will see your ticket.`, list,
    broken: Boolean(saved.on) && !guild.channels.cache.has(saved.channelId),
  };
}
const lifeSafe = (settings, guild) => settings.data[guild.id]?.taken ?? {};

export async function setDesk(guild, body, ctx) {
  const { settings, by } = ctx; const now = readDesk(settings, guild); const t = inGuild(guild);
  const on = body.on === true; const text = clean(body.text, 1500); const roleIds = findRoles(guild, body.roleIds ?? []);
  const channel = on ? postable(guild, body.channelId) : null;
  await drop(guild, now);
  const saved = { on, text, roleIds, channelId: channel?.id ?? now.channelId, categoryId: now.categoryId ?? null, messageId: null };
  if (on) {
    const category = await ticketCategory(guild, saved.categoryId, roleIds, t`Changed by ${by.name}`); saved.categoryId = category.id;
    const button = new ButtonBuilder().setCustomId('tkt:open').setLabel(t`Open a ticket`).setEmoji('🎫').setStyle(ButtonStyle.Primary);
    saved.messageId = (await channel.send({ embeds: [new EmbedBuilder().setColor(GOLD).setTitle(t`🎫 Contact the team`).setDescription(text || now.text)], components: [new ActionRowBuilder().addComponents(button)], allowedMentions: { parse: [] } })).id;
  }
  set(settings, guild, { desk: saved });
}
export async function ticketCategory(guild, id, roleIds, reason) {
  const t = inGuild(guild); const all = guild.channels.cache.filter((c) => c.type === ChannelType.GuildCategory);
  let category = all.get(id) ?? all.find((c) => ['Tickets', '🎫 Tickets'].includes(c.name));
  category ??= await guild.channels.create({ name: 'Tickets', type: ChannelType.GuildCategory, permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [P.ViewChannel] }], reason });
  await category.permissionOverwrites.set(planAccess(category, 'private', roleIds.filter((r) => guild.roles.cache.has(r))), t`Tickets are private`);
  return category;
}

const row = (...buttons) => new ActionRowBuilder().addComponents(buttons);
const line = (id, label, { long = false, needed = true, max = 100, hint } = {}) => new LabelBuilder().setLabel(label).setTextInputComponent(
  new TextInputBuilder().setCustomId(id).setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setMaxLength(max).setRequired(needed).setPlaceholder(hint ?? '…'));
const opening = new Set(); const last = new Map(); // against two tickets at once, and against a flood of them

export const isTeam = (i, desk) => i.memberPermissions?.has(P.ManageChannels) || desk.roleIds.some((r) => i.member.roles.cache.has(r));
const mine = (guild, userId) => guild.channels.cache.find((c) => c.topic?.match(MARK)?.[1] === userId && sees(c, userId));
function ticketModal(t) {
  return new ModalBuilder().setCustomId('tkt:new').setTitle(t`Open a ticket`)
    .addLabelComponents(line('subject', t`What is it about?`, { max: 80 }), line('text', t`Tell the team more`, { long: true, max: 1500 }));
}
async function openTicket(i, ctx) {
  const { guild, user } = i; const t = inInteraction(i); const g = inGuild(guild); const desk = readDesk(ctx.settings, guild); const key = `${guild.id}:${user.id}`;
  if (opening.has(key) || last.get(key) > Date.now() - 60_000) { await i.editReply(t`You just opened a ticket. Wait a minute first.`); return; }
  opening.add(key);
  try {
    const life = lifeOf(ctx, guild);
    const numbers = [...guild.channels.cache.values()].map((c) => (MARK.test(c.topic ?? '') ? Number(c.name.match(/ticket-(\d+)/)?.[1] ?? 0) : 0));
    life.tickets = Math.max(life.tickets ?? 0, ...numbers) + 1; ctx.life.save();
    const subject = i.fields.getTextInputValue('subject').trim(); const text = i.fields.getTextInputValue('text').trim();
    const category = await ticketCategory(guild, desk.categoryId, desk.roleIds, g`Ticket opened by ${user.username}`);
    const channel = await createChannel(guild, { emoji: '🎫', name: `ticket-${life.tickets}`, topic: `🎫 <@${user.id}> · ${subject}`, type: ChannelType.GuildText, category, isPrivate: true, reason: g`Ticket opened by ${user.username}`, style: styleOf(guild, ctx.settings) });
    await channel.permissionOverwrites.set(planAccess(channel, 'private', desk.roleIds.filter((r) => guild.roles.cache.has(r))));
    await channel.permissionOverwrites.edit(user.id, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true });
    last.set(key, Date.now()); if (last.size > 10_000) last.clear();
    const team = desk.roleIds.filter((r) => guild.roles.cache.has(r));
    await channel.send({
      content: `<@${user.id}>${team.map((r) => ` <@&${r}>`).join('')}`, allowedMentions: { users: [user.id], roles: team },
      embeds: [new EmbedBuilder().setColor(GOLD).setTitle(subject || '🎫').setDescription(text || '…').setFooter({ text: g`Thanks! The team has your ticket and will answer here.` })],
      components: [row(new ButtonBuilder().setCustomId('tkt:take').setLabel(g`Take it`).setEmoji('🙋').setStyle(ButtonStyle.Primary), new ButtonBuilder().setCustomId('tkt:close').setLabel(g`Close`).setEmoji('🔒').setStyle(ButtonStyle.Secondary))],
    });
    await i.editReply(t`Your ticket is open: ${`<#${channel.id}>`}`);
  } finally { opening.delete(key); }
}

export async function handleDesk(i, ctx) {
  const t = inInteraction(i); const { guild, channel, user } = i;
  const quiet = (content, more = {}) => ({ content, flags: MessageFlags.Ephemeral, ...more });
  try {
    const step = i.isChatInputCommand?.() ? 'open' : i.customId.split(':')[1]; const desk = readDesk(ctx.settings, guild); const g = inGuild(guild);
    if (step === 'open') {
      const old = mine(guild, user.id);
      if (i.isChatInputCommand?.() && !desk.on) await i.reply(quiet(t`This server has no tickets.`));
      else if (old) await i.reply(quiet(t`You already have a ticket: ${`<#${old.id}>`}`));
      else await i.showModal(ticketModal(t));
      return;
    }
    if (step === 'new') { await i.deferReply({ flags: MessageFlags.Ephemeral }); await openTicket(i, ctx); return; }
    const owner = channel?.topic?.match(MARK)?.[1]; const team = isTeam(i, desk);
    if (!owner || (!team && !(step === 'close' || step === 'end'))) { await i.reply(quiet(t`Only the team can do that.`)); return; }
    if (!team && user.id !== owner) { await i.reply(quiet(t`Only the team can do that.`)); return; }
    if (step === 'take') {
      set(ctx.settings, guild, { taken: { ...lifeSafe(ctx.settings, guild), [channel.id]: i.member.displayName ?? user.username } });
      await i.reply({ content: g`🙋 ${`<@${user.id}>`} takes care of this ticket.`, allowedMentions: { parse: [] } });
    } else if (step === 'close') {
      if (!sees(channel, owner)) { await i.reply(quiet(t`This ticket is already closed.`)); return; }
      await i.showModal(new ModalBuilder().setCustomId('tkt:end').setTitle(t`Close the ticket`).addLabelComponents(line('note', t`A last word? (optional)`, { long: true, needed: false, max: 1000 })));
    } else if (step === 'end') {
      await i.deferReply();
      const note = i.fields.getTextInputValue('note').trim();
      const copy = readTranscripts(ctx.settings, guild).toMember ? await writeTranscript(channel, channel.name, ctx).catch((e) => { console.error('Could not copy a ticket:', e.message); return null; }) : null;
      await channel.permissionOverwrites.delete(owner, g`Ticket closed`);
      await i.editReply({
        content: `${g`🔒 Closed by ${`<@${user.id}>`}. Only the team sees this channel now.`}${note ? `\n> ${note.replaceAll('\n', '\n> ')}` : ''}`, allowedMentions: { parse: [] },
        components: [row(new ButtonBuilder().setCustomId('tkt:again').setLabel(g`Open again`).setEmoji('🔓').setStyle(ButtonStyle.Secondary), new ButtonBuilder().setCustomId('tkt:delete').setLabel(g`Delete`).setEmoji('🗑️').setStyle(ButtonStyle.Danger))],
      });
      if (user.id !== owner || copy) await guild.client.users.send(owner, { content: `${g`🔒 Your ticket in **${guild.name}** is closed.`}${note ? `\n> ${note.replaceAll('\n', '\n> ')}` : ''}`, files: copy ? [copy.file] : [], allowedMentions: { parse: [] } }).catch(() => {}); // their DMs may be closed
    } else if (step === 'again') {
      await i.deferReply();
      await channel.permissionOverwrites.edit(owner, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true, AttachFiles: true });
      await i.editReply({ content: g`🔓 ${`<@${owner}>`}, your ticket is open again.`, allowedMentions: { users: [owner] } });
    } else if (step === 'delete') {
      await i.reply(quiet(t`Delete this ticket and all its messages?`, { components: [row(new ButtonBuilder().setCustomId('tkt:gone').setLabel(t`Delete`).setStyle(ButtonStyle.Danger))] }));
    } else if (step === 'gone') {
      await i.deferUpdate(); await keepTranscript(channel, `${channel.name}${channel.topic.match(MARK)[2] ? ` · ${channel.topic.match(MARK)[2]}` : ''}`, ctx, i.member.displayName ?? user.username); await channel.delete(g`Ticket closed`);
      const { [channel.id]: _, ...taken } = lifeSafe(ctx.settings, guild); set(ctx.settings, guild, { taken });
    }
  } catch (e) { await sorry(i, e); }
}
export async function sorry(i, e) {
  const content = explain(e, localeOf(i));
  await (i.deferred || i.replied ? i.editReply({ content }) : i.reply({ content, flags: MessageFlags.Ephemeral })).catch((x) => console.error('Could not reply:', x.message));
}

// Role menus
export const readMenus = (settings, guild) => (settings.data[guild.id]?.menus ?? []).map((m) => ({ ...m, broken: !guild.channels.cache.has(m.channelId), roles: m.roles.filter((r) => guild.roles.cache.has(r.id)) }));
export async function saveMenu(guild, body, ctx) {
  const { settings, by } = ctx; const channel = postable(guild, body.channelId);
  const title = clean(body.title, 200); if (!title) throw new UserError('Write something first.', 'empty_text');
  const picks = Array.isArray(body.roles) ? body.roles : [];
  if (!picks.length || picks.length > 20) throw new UserError('Pick 1 to 20 roles.', 'menu_roles');
  const roles = picks.map(({ id, emoji }) => {
    const role = checkRole(guild, id, by);
    // Anyone can press these buttons, so a role with power never goes on them.
    if (role.id === guild.id || role.permissions.bitfield & DANGER) throw new UserError('Members can only pick roles without power, such as colors or interests.', 'role_power');
    return { id: role.id, emoji: String(emoji ?? '').trim() ? checkEmoji(String(emoji)) : null };
  });
  const list = settings.data[guild.id]?.menus ?? []; const old = list.find((m) => m.id === body.id);
  if (!old && list.length >= 20) throw new UserError('That is the limit. Delete an old one first.', 'limit');
  const one = body.one === true; const text = clean(body.text, 1500);
  const buttons = roles.map((r) => { const b = new ButtonBuilder().setCustomId(`rm:${one ? 1 : 0}:${r.id}`).setLabel(guild.roles.cache.get(r.id).name.slice(0, 80)).setStyle(ButtonStyle.Secondary); return r.emoji ? b.setEmoji(r.emoji) : b; });
  const message = { embeds: [new EmbedBuilder().setColor(GOLD).setTitle(title).setDescription(text || (one ? inGuild(guild)`Pick one. Press it again to remove it.` : inGuild(guild)`Pick as many as you like. Press again to remove one.`))], components: Array.from({ length: Math.ceil(buttons.length / 5) }, (_, n) => row(...buttons.slice(n * 5, n * 5 + 5))) };
  const there = old?.channelId === channel.id ? await channel.messages?.fetch(old.messageId).catch(() => null) : null;
  let messageId = there?.id;
  if (there) await there.edit(message); else { messageId = (await channel.send(message)).id; if (old) await drop(guild, old); }
  const menu = { id: old?.id ?? messageId ?? String(Date.now()), channelId: channel.id, messageId, title, text, one, roles };
  set(settings, guild, { menus: old ? list.map((m) => (m === old ? menu : m)) : [...list, menu] });
}
export async function deleteMenu(guild, { id }, { settings }) {
  const list = settings.data[guild.id]?.menus ?? []; await drop(guild, list.find((m) => m.id === id));
  set(settings, guild, { menus: list.filter((m) => m.id !== id) });
}
export async function handleMenu(i) {
  const t = inInteraction(i); const [, one, roleId] = i.customId.split(':'); const { guild, member } = i;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const role = guild.roles.cache.get(roleId);
    if (!role || role.permissions.bitfield & DANGER) { await i.editReply(t`That role isn't available any more.`); return; }
    const reason = inGuild(guild)`Picked in a role menu`;
    if (member.roles.cache.has(roleId)) { await member.roles.remove(role, reason); await i.editReply(t`Removed: **${role.name}**`); return; }
    if (one === '1') {
      const others = i.message.components.flatMap((r) => r.components).map((c) => String(c.customId ?? c.data?.custom_id).split(':')[2]).filter((id) => id !== roleId && member.roles.cache.has(id));
      for (const id of others) { const other = guild.roles.cache.get(id); if (other) await member.roles.remove(other, reason); }
    }
    await member.roles.add(role, reason); await i.editReply(t`You now have **${role.name}**.`);
  } catch (e) { await sorry(i, e); }
}
