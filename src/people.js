// The members of a server and their roles: a list to look through, the roles of one person, and the order of all roles.
import { PermissionFlagsBits as P } from 'discord.js';
import { checkRole } from './build.js';
import { readGroups, saveGroup } from './groups.js';
import { inGuild } from './lang.js';
import { UserError } from './names.js';

const PAGE = 50;
const AGAIN = 10 * 60_000;
const asked = new Map(); // server -> when Haki last asked Discord for everyone

const higher = (guild, m, by) => m.id === guild.ownerId || (Boolean(by.member) && by.id !== guild.ownerId && m.roles.highest.position >= by.member.roles.highest.position);
const describe = (guild, m, by, cases) => ({
  id: m.id, name: m.displayName, username: m.user.username, bot: m.user.bot === true, owner: m.id === guild.ownerId, me: m.id === by.id,
  avatar: m.displayAvatarURL?.({ size: 64, extension: 'png' }) ?? null, joined: m.joinedTimestamp ?? null,
  timeoutUntil: m.communicationDisabledUntilTimestamp > Date.now() ? m.communicationDisabledUntilTimestamp : null,
  roles: [...m.roles.cache.values()].filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position).map((r) => r.id), cases: cases.get(m.id) ?? 0,
  // What can be done to this person from here
  can: { warn: !higher(guild, m, by) && !m.user.bot && m.id !== by.id, timeout: !higher(guild, m, by) && m.moderatable === true && m.id !== by.id, kick: !higher(guild, m, by) && m.kickable === true && m.id !== by.id, ban: !higher(guild, m, by) && m.bannable === true && m.id !== by.id },
});

// Discord only shows everyone to bots with the "Server Members Intent". Without it, people can still be found by name.
export async function listMembers(guild, { query, roleId, page = 0 }, { by, seesJoins, cases }) {
  const q = String(query ?? '').trim().replace(/^@/, '').toLowerCase().slice(0, 100);
  let all;
  if (seesJoins) {
    if (guild.members.cache.size < guild.memberCount && (asked.get(guild.id) ?? 0) < Date.now() - AGAIN) {
      asked.set(guild.id, Date.now());
      await guild.members.fetch().catch((e) => { asked.delete(guild.id); throw e; });
    }
    all = [...guild.members.cache.values()].filter((m) => !q || m.id === q || [m.displayName, m.user.username, m.user.globalName].some((x) => x?.toLowerCase().includes(q)));
  } else if (!q) return { all: false, list: [], total: 0, pages: 0, page: 0 };
  else all = /^\d{15,22}$/.test(q) ? [await guild.members.fetch(q).catch(() => null)].filter(Boolean) : [...(await guild.members.search({ query: q, limit: 100 })).values()];
  // How many there are of each kind, for the card beside the list.
  const counts = seesJoins && !q ? { all: all.length, bots: all.filter((m) => m.user.bot).length, timeout: all.filter((m) => m.communicationDisabledUntilTimestamp > Date.now()).length, ...Object.fromEntries([...guild.roles.cache.values()].filter((r) => r.id !== guild.id).map((r) => [r.id, all.filter((m) => m.roles.cache.has(r.id)).length])) } : null;
  if (roleId === 'bots') all = all.filter((m) => m.user.bot);
  else if (roleId === 'timeout') all = all.filter((m) => m.communicationDisabledUntilTimestamp > Date.now());
  else if (roleId) all = all.filter((m) => m.roles.cache.has(String(roleId)));
  // The owner first, then by the highest role, then by name.
  all.sort((a, b) => (b.id === guild.ownerId) - (a.id === guild.ownerId) || b.roles.highest.position - a.roles.highest.position || a.displayName.localeCompare(b.displayName));
  const pages = Math.ceil(all.length / PAGE); const at = Math.max(0, Math.min(pages - 1, Number.isInteger(page) ? page : 0));
  const count = new Map(); for (const c of cases.data) if (c.guildId === guild.id) count.set(c.userId, (count.get(c.userId) ?? 0) + 1);
  return { all: seesJoins === true, counts, list: all.slice(at * PAGE, (at + 1) * PAGE).map((m) => describe(guild, m, by, count)), total: all.length, pages, page: at };
}

// Gives and takes several roles at once. Only what differs is changed, and every role is checked.
export async function setMemberRoles(guild, { userId, give = [], take = [] }, by) {
  if (!/^\d{15,22}$/.test(String(userId)) || ![give, take].every((x) => Array.isArray(x) && x.length <= 100)) throw new UserError('Pick a member and a role.');
  const member = await guild.members.fetch(String(userId)).catch((e) => { if ([10007, 10013].includes(e.code)) return null; throw e; });
  if (!member) throw new UserError('That person is not in the server.', 'not_member');
  const roles = (ids, has) => [...new Set(ids.map(String))].map((id) => { const role = checkRole(guild, id, by); if (role.id === guild.id) throw new UserError('Pick a member and a role.'); return role; }).filter((r) => member.roles.cache.has(r.id) === has);
  const more = roles(give, false); const less = roles(take, true); const reason = inGuild(guild)`Changed by ${by.name}`;
  for (const role of more) await member.roles.add(role, reason);
  for (const role of less) await member.roles.remove(role, reason);
  return { userName: member.user.username };
}

// Only the name. The rest of the role stays as it is.
export async function renameRole(guild, { roleId, name }, { by, settings }) {
  const role = checkRole(guild, roleId, by); const next = String(name ?? '').trim();
  if (role.id === guild.id) throw new UserError('That role keeps its name.');
  if (by.support && role.permissions.has(P.Administrator)) throw new UserError('Support cannot create or change admin roles.', 'support_no');
  if (!next || next.length > 100) throw new UserError('Please give the role a name.', 'empty_name');
  holdGroups(guild, role.id, settings);
  if (next !== role.name) await role.edit({ name: next, reason: inGuild(guild)`Renamed by ${by.name}` });
  return { name: next };
}
// Haki knows some groups by the names of their roles, so it writes the group down before a name changes.
export function holdGroups(guild, roleId, settings) {
  for (const [group, roleIds] of Object.entries(readGroups(guild, settings))) if (roleIds.includes(roleId) && !settings.data[guild.id]?.groups?.[group]) saveGroup(guild, { group, roleIds }, { settings });
}

// The order: owner, then by what a role can do, then plain roles, members, and bots at the end.
const POWER = [P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.BanMembers, P.KickMembers, P.ModerateMembers, P.ManageMessages, P.ManageThreads, P.MuteMembers, P.MoveMembers, P.ManageNicknames, P.MentionEveryone, P.ManageWebhooks, P.ViewAuditLog];
const power = (role) => POWER.reduce((sum, p) => sum * 2 + (role.permissions.has(p, false) ? 1 : 0), 0);
export function planOrder(guild, settings, by, owner = null) {
  const top = guild.members.me.roles.highest.position; const mine = by.member && by.id !== guild.ownerId ? by.member.roles.highest.position : Infinity;
  const groups = readGroups(guild, settings, owner);
  const place = (r) => (r.tags?.botId || (r.managed && !r.tags?.premiumSubscriberRole) ? 4 : groups.owner.includes(r.id) ? 0 : groups.member.includes(r.id) && !power(r) ? 3 : power(r) ? 1 : 2);
  const all = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id).sort((a, b) => b.position - a.position);
  const movable = all.filter((r) => r.position < top && r.position < mine);
  const next = [...movable].sort((a, b) => place(a) - place(b) || power(b) - power(a) || b.position - a.position);
  return { next, changed: next.some((r, i) => r !== movable[i]), above: all.filter((r) => r.position > top).map((r) => r.name), bots: next.filter((r) => place(r) === 4).map((r) => r.name) };
}
export async function sortRoles(guild, { preview, keep }, { by, settings }, owner = null) {
  const plan = planOrder(guild, settings, by, owner);
  if (preview) return { list: plan.next.map((r) => ({ id: r.id, name: r.name })), changed: plan.changed, above: plan.above, bots: plan.bots };
  if (keep !== undefined) { settings.data[guild.id] = { ...settings.data[guild.id], sorted: keep === true }; settings.save(); }
  if (plan.changed) await guild.roles.setPositions(plan.next.map((r, i) => ({ role: r.id, position: plan.next.length - i })));
  return { moved: plan.changed };
}
// After Haki makes or changes roles, for servers that want them sorted.
export async function keepSorted(guild, ctx, owner = null) {
  if (!ctx.settings.data[guild.id]?.sorted || ctx.by.support) return;
  await sortRoles(guild, {}, ctx, owner).catch((e) => console.error('Could not sort the roles:', e.message));
}
