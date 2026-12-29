// Groups of roles, such as staff or moderators, so that access can be given to all of them at once.
import { OverwriteType, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { inGuild } from './lang.js';
import { UserError } from './names.js';
import { GROUPS, pick } from './templates.js';

const plain = (name) => name.toLowerCase().normalize('NFD').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const clean = (name) => plain(name).replace(/\p{M}/gu, '');
const names = Object.fromEntries(Object.entries(GROUPS).map(([key, g]) => [key, new Set([...g.name.split('|'), ...g.also].map(clean))]));

export const ownerName = async (guild) => { try { return (await guild.fetchOwner()).displayName; } catch { return null; } };

// The owner of the server decides what is in a group. Until then, Haki goes by the names of the roles.
export function readGroups(guild, settings, owner = null) {
  const saved = settings.data[guild.id]?.groups ?? {};
  const roles = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id && !r.managed);
  return Object.fromEntries(Object.keys(GROUPS).map((key) => [key, saved[key]
    ? saved[key].filter((id) => guild.roles.cache.has(id))
    : roles.filter((r) => names[key].has(clean(r.name).replace(/s$/, '')) || names[key].has(clean(r.name)) || (key === 'owner' && owner && r.name === owner)).map((r) => r.id)]));
}

const checkGroup = (key) => { if (!Object.hasOwn(GROUPS, String(key))) throw new UserError('Unknown group.'); return key; };

export function saveGroup(guild, { group, roleIds }, { settings }) {
  checkGroup(group);
  if (!Array.isArray(roleIds) || roleIds.length > 50) throw new UserError('Pick roles from the list.');
  for (const id of roleIds) if (id === guild.id || !guild.roles.cache.has(String(id))) throw new UserError('That role no longer exists.', 'gone');
  const own = settings.data[guild.id] ?? {};
  settings.data[guild.id] = { ...own, groups: { ...own.groups, [group]: roleIds.map(String) } };
  settings.save();
}

// Makes a role for each chosen group that has none. New roles go to the bottom of the list, so the highest is made first.
export async function defaultRoles(guild, { groups, lang }, { settings, by }) {
  if (!Array.isArray(groups)) throw new UserError('Pick at least one group.');
  groups.forEach(checkGroup);
  if (by.support && groups.some((key) => new PermissionsBitField(GROUPS[key].permissions).has(P.Administrator))) throw new UserError('Support cannot create or change admin roles.', 'support_no');
  const owner = await ownerName(guild);
  const now = readGroups(guild, settings, owner);
  let made = 0; let given = true;
  for (const [key, g] of Object.entries(GROUPS)) {
    if (!groups.includes(key) || now[key].length) continue;
    const name = key === 'owner' && owner?.trim() ? owner.trim().slice(0, 100) : pick(g.name, lang);
    const role = await guild.roles.create({ name, colors: { primaryColor: g.color }, hoist: key !== 'member', permissions: g.permissions, reason: inGuild(guild)`Default roles added by ${by.name}` });
    saveGroup(guild, { group: key, roleIds: [role.id] }, { settings });
    made += 1;
    if (key === 'owner') given = await guild.fetchOwner().then((m) => m.roles.add(role, inGuild(guild)`The role of the server owner`)).then(() => true, (e) => { console.error('Could not give the owner role:', e.message); return false; });
  }
  return { made, given };
}

// The overwrites of a channel after changing some permissions of several roles. Everything else stays as it is.
export function planPerms(channel, roleIds, changes) {
  const map = new Map([...channel.permissionOverwrites.cache.values()].map((o) => [o.id, { id: o.id, type: o.type, allow: o.allow.bitfield, deny: o.deny.bitfield }]));
  const of = (value) => new PermissionsBitField(Object.keys(changes).filter((p) => changes[p] === value).map((p) => P[p])).bitfield;
  const allow = of(true); const deny = of(false); const touched = allow | deny | of(null);
  for (const id of roleIds) {
    const o = map.get(id) ?? { id, type: OverwriteType.Role, allow: 0n, deny: 0n };
    map.set(id, { ...o, allow: (o.allow & ~touched) | allow, deny: (o.deny & ~touched) | deny });
  }
  return [...map.values()].filter((o) => o.allow || o.deny);
}
