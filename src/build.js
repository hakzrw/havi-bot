// Channel access, detailed permissions, roles and ready-made setups.
import { ChannelType, OverwriteType, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { planPerms } from './groups.js';
import { createChannel, layout, TYPES } from './handlers.js';
import { giveTop } from './door.js';
import { inGuild } from './lang.js';
import { parseName, placeOf, UserError, withNew } from './names.js';
import { topicsFor } from './niches.js';
import { CHANNEL_PERMS, LATER_PERMS, pick, PRESETS, ROLE_PERMS, TEMPLATES } from './templates.js';

export const VOICE = new Set([ChannelType.GuildVoice, ChannelType.GuildStageVoice]);
const TALK_TEXT = P.SendMessages | P.SendMessagesInThreads | P.CreatePublicThreads;
const talkOf = (channel) => (channel.type === ChannelType.GuildCategory ? TALK_TEXT | P.Speak : VOICE.has(channel.type) ? P.Speak : TALK_TEXT);

export function readAccess(channel) {
  const list = [...channel.permissionOverwrites.cache.values()];
  const everyone = list.find((o) => o.id === channel.guild.id);
  const talk = channel.type === ChannelType.GuildVoice || channel.type === ChannelType.GuildStageVoice ? P.Speak : P.SendMessages;
  const mode = everyone?.deny.has(P.ViewChannel) ? 'private' : everyone?.deny.has(talk) ? 'readonly' : 'open';
  const flag = mode === 'private' ? P.ViewChannel : talk;
  return { mode, roleIds: mode === 'open' ? [] : list.filter((o) => o.type === OverwriteType.Role && o.id !== channel.guild.id && o.allow.has(flag)).map((o) => o.id) };
}

// Works out the new overwrites. People and settings that have nothing to do with access stay as they are.
export function planAccess(channel, mode, roleIds) {
  const talk = talkOf(channel);
  const managed = P.ViewChannel | talk;
  const map = new Map([...channel.permissionOverwrites.cache.values()].map((o) => [o.id, { id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield }]));
  const entry = (id, type = OverwriteType.Role) => { if (!map.has(id)) map.set(id, { id, type, allow: 0n, deny: 0n }); return map.get(id); };
  for (const o of map.values()) if (o.type === OverwriteType.Role && o.id !== channel.guild.id) o.allow &= ~managed;
  const everyone = entry(channel.guild.id);
  // A channel that newcomers may see too (see door.js) keeps that, unless it becomes private.
  everyone.allow &= mode === 'private' ? ~managed : ~talk;
  everyone.deny = (everyone.deny & ~managed) | (mode === 'private' ? P.ViewChannel : mode === 'readonly' ? talk : 0n);
  if (mode !== 'open') {
    for (const id of roleIds) { const o = entry(id); o.allow |= managed; o.deny &= ~managed; }
    const me = entry(channel.guild.members.me.id, OverwriteType.Member); // Haki must not lock itself out
    me.allow |= P.ViewChannel | P.SendMessages; me.deny &= ~(P.ViewChannel | P.SendMessages);
  }
  return [...map.values()].filter((o) => o.allow || o.deny);
}

function findAny(guild, id) {
  const channel = guild.channels.cache.get(String(id));
  if (!channel?.permissionOverwrites) throw new UserError('That channel no longer exists.', 'gone');
  return channel;
}
export function findRoles(guild, ids) {
  if (!Array.isArray(ids) || ids.length > 50) throw new UserError('Pick roles from the list.');
  for (const id of ids) if (!guild.roles.cache.has(String(id)) || id === guild.id) throw new UserError('That role no longer exists.', 'gone');
  return ids.map(String);
}

// Channels that copy their category follow it, as they do in Discord itself.
async function withFollowers(channel, change) {
  const followers = channel.type === ChannelType.GuildCategory ? [...channel.guild.channels.cache.values()].filter((c) => c.parentId === channel.id && c.permissionsLocked) : [];
  await change();
  for (const child of followers) await child.lockPermissions();
}

export async function setAccess(guild, { channelId, mode, roleIds = [] }, by) {
  if (!['open', 'readonly', 'private'].includes(mode)) throw new UserError('Unknown choice.');
  const channel = findAny(guild, channelId);
  const roles = findRoles(guild, roleIds);
  await withFollowers(channel, () => channel.permissionOverwrites.set(planAccess(channel, mode, roles), inGuild(channel.guild)`Access changed by ${by.name}`));
}

// For one role, or for all roles of a group at once.
export async function setChannelPerms(guild, { channelId, roleIds, changes }, by) {
  const channel = findAny(guild, channelId);
  if (!Array.isArray(roleIds) || !roleIds.length || roleIds.length > 50) throw new UserError('Pick roles from the list.');
  for (const id of roleIds) if (!guild.roles.cache.has(String(id))) throw new UserError('That role no longer exists.', 'gone');
  const options = {};
  for (const [name, value] of Object.entries(changes ?? {})) {
    if (!CHANNEL_PERMS.includes(name) || ![true, false, null].includes(value)) throw new UserError('Unknown permission.');
    options[name] = value;
  }
  if (Object.keys(options).length) await withFollowers(channel, () => channel.permissionOverwrites.set(planPerms(channel, roleIds.map(String), options), inGuild(channel.guild)`Permissions changed by ${by.name}`));
}

export const readPerms = (channel) => Object.fromEntries([...channel.permissionOverwrites.cache.values()].filter((o) => o.type === OverwriteType.Role)
  .map((o) => [o.id, { allow: CHANNEL_PERMS.filter((p) => o.allow.has(P[p])), deny: CHANNEL_PERMS.filter((p) => o.deny.has(P[p])) }]));

export async function editCategory(guild, { channelId, name }, by) {
  const category = findAny(guild, channelId);
  const clean = String(name ?? '').trim();
  if (category.type !== ChannelType.GuildCategory) throw new UserError('That is not a category.');
  if (!clean || clean.length > 100) throw new UserError('Please give the category a name.', 'empty_name');
  await category.edit({ name: clean, reason: inGuild(guild)`Renamed by ${by.name}` });
}
export async function deleteCategory(guild, { channelId }, by) {
  const category = findAny(guild, channelId);
  if (category.type !== ChannelType.GuildCategory) throw new UserError('That is not a category.');
  await category.delete(inGuild(guild)`Deleted by ${by.name}`); // its channels stay
}

export const describeRoles = (guild, by) => [...guild.roles.cache.values()].sort((a, b) => b.position - a.position).map((r) => ({
  id: r.id, name: r.id === guild.id ? '@everyone' : r.name, color: r.hexColor === '#000000' ? '' : r.hexColor, hoist: r.hoist, mentionable: r.mentionable, everyone: r.id === guild.id, managed: r.managed,
  can: !r.managed && (r.id === guild.id || r.editable) && (r.id === guild.id || !by?.member || by.id === guild.ownerId || r.position < by.member.roles.highest.position),
  permissions: ROLE_PERMS.filter((p) => r.permissions.has(P[p], false)),
}));

export function checkRole(guild, id, by) {
  const role = guild.roles.cache.get(String(id));
  if (!role) throw new UserError('That role no longer exists.', 'gone');
  if (role.managed) throw new UserError('That role belongs to a bot or to Discord, so it can only be changed in Discord.', 'role_managed');
  if (role.id !== guild.id) {
    if (by.member && by.id !== guild.ownerId && role.position >= by.member.roles.highest.position) throw new UserError('That role is as high as yours or higher.', 'outranked');
    if (!role.editable) throw new UserError("That role is above mine. In Server Settings, Roles, drag my role higher.", 'role_above');
  }
  return role;
}

export async function saveRole(guild, body, by) {
  const role = body.roleId ? checkRole(guild, body.roleId, by) : null;
  const list = body.permissions;
  if (!Array.isArray(list) || !list.every((p) => ROLE_PERMS.includes(p))) throw new UserError('Unknown permission.');
  if (by.support && list.includes('Administrator')) throw new UserError('Support cannot create or change admin roles.', 'support_no');
  // Permissions the dashboard didn't show stay as they are. A page from before 3.52 shows fewer of them and doesn't say so.
  const shown = new PermissionsBitField(ROLE_PERMS.filter((p) => (Array.isArray(body.shown) ? body.shown.includes(p) : !LATER_PERMS.includes(p)))).bitfield;
  const permissions = ((role?.permissions.bitfield ?? 0n) & ~shown) | new PermissionsBitField(list).bitfield;
  const reason = inGuild(guild)`Changed by ${by.name}`;
  if (role?.id === guild.id) {
    if (list.includes('Administrator')) throw new UserError('Giving everyone Administrator would let anyone destroy the server.', 'everyone_admin');
    await role.setPermissions(permissions, reason);
    return;
  }
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 100) throw new UserError('Please give the role a name.', 'empty_name');
  if (body.color && !/^#[0-9a-f]{6}$/i.test(body.color)) throw new UserError('Unknown color.');
  const data = { name, colors: { primaryColor: body.color || 0 }, hoist: body.hoist === true, mentionable: body.mentionable === true, permissions, reason };
  if (role) await role.edit(data); else await guild.roles.create(data);
}
export async function deleteRole(guild, { roleId }, by) {
  const role = checkRole(guild, roleId, by);
  if (role.id === guild.id) throw new UserError('Everyone has that role, so it cannot be deleted.');
  await role.delete(inGuild(guild)`Deleted by ${by.name}`);
}
export async function giveRole(guild, { roleId, userId, on }, by) {
  const role = checkRole(guild, roleId, by);
  if (role.id === guild.id || !/^\d{15,22}$/.test(String(userId))) throw new UserError('Pick a member and a role.');
  const member = await guild.members.fetch(String(userId));
  await member.roles[on ? 'add' : 'remove'](role, inGuild(guild)`Changed by ${by.name}`);
}

// Adds what is missing from a ready-made setup. It never changes or deletes what is already there.
const building = new Set();
export async function applyTemplate(guild, { template, lang }, by, style) {
  const plan = Object.hasOwn(TEMPLATES, String(template)) ? TEMPLATES[template] : null;
  if (!plan) throw new UserError('Unknown setup.');
  if (building.has(guild.id)) throw new UserError('I am already setting up this server.', 'busy');
  building.add(guild.id);
  const made = { roles: 0, categories: 0, channels: 0 };
  const reason = inGuild(guild)`Server setup by ${by.name}`;
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  try {
    const staff = []; const top = [];
    for (const [names, color, preset] of plan.roles) {
      const name = pick(names, lang);
      let role = guild.roles.cache.find((r) => same(r.name, name));
      if (!role && by.support && ['top', 'admin'].includes(preset)) continue; // support never makes admin roles
      if (!role) { role = await guild.roles.create({ name, colors: { primaryColor: color }, hoist: preset !== 'member', permissions: PRESETS[preset] ?? PRESETS.member, reason }); made.roles += 1; }
      if (['top', 'admin'].includes(preset)) top.push(role.id);
      if (preset !== 'member') staff.push(role.id);
    }
    if (!by.support) await giveTop(guild, top, by, reason);
    const community = guild.features.includes('COMMUNITY');
    for (const [names, access, channels] of plan.categories) {
      const title = pick(names, lang);
      let category = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && same(c.name, title));
      if (!category) {
        category = await guild.channels.create({ name: title, type: ChannelType.GuildCategory, reason });
        made.categories += 1;
        if (access !== 'open') await category.permissionOverwrites.set(planAccess(category, access, staff), reason);
      }
      const missing = channels.map(([kind, emoji, channelNames, own], n) => ({ kind, emoji, name: pick(channelNames, lang), own, id: `new${n}` })).filter(({ name }) => !(guild.channels.cache.some((c) => c.parentId === category.id && same(parseName(c.name, style).name.replace(/\s+/g, '-'), name.replace(/\s+/g, '-')))));
      // Each symbol depends on what the category will look like in the end.
      const planned = missing.map((m) => ({ id: m.id, voice: m.kind === 'voice', parentId: category.id }));
      const final = planned.reduce(withNew, layout(guild));
      for (const [n, { kind, emoji, name, own }] of missing.entries()) {
        // Forums and announcement channels only exist in Community servers.
        const type = !community && ['forum', 'announcement'].includes(kind) ? 'text' : kind;
        const channel = await createChannel(guild, { emoji, name, type: TYPES[type], category, topic: topicsFor(name, template, lang)[0], reason, style, place: placeOf(final, planned[n]) });
        made.channels += 1;
        if (own) await channel.permissionOverwrites.set(planAccess(channel, own, staff), reason);
      }
    }
    return made;
  } finally { building.delete(guild.id); }
}
