// An in-memory stand-in for Discord, used by the dashboard tests.
import { ChannelType, Collection, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';

export function fakeMember(guild, id, username, { position = 1, can = true, admin = false, bot = false, created = 0 } = {}) {
  const log = []; const cache = new Collection();
  const member = {
    id, displayName: username, log, guild, permissions: new PermissionsBitField(admin ? [P.Administrator] : []), user: { id, username, bot, createdTimestamp: created, send: async (m) => log.push(['dm', m.content ?? m]) },
    roles: { cache, highest: { position }, add: async (r) => { const role = r.name ? r : guild.roles.cache.get(r); if (role) cache.set(role.id, role); log.push(['+', r.name]); }, remove: async (r) => { cache.delete(r.id ?? r); log.push(['-', r.name]); } },
    moderatable: can, kickable: can, bannable: can, communicationDisabledUntilTimestamp: null,
    timeout: async (ms) => { member.communicationDisabledUntilTimestamp = ms ? Date.now() + ms : null; log.push(['timeout', ms]); }, kick: async () => log.push(['kick']),
  };
  guild.people.set(id, member);
  return member;
}

export function fakeClient() {
  let next = 100;
  const client = { ws: { ping: 42 }, user: { id: '1', username: 'Haki', displayAvatarURL: () => '/icon.svg' }, guilds: { cache: new Collection() } };
  const guild = {
    id: '10', name: "Hakz's Haven", memberCount: 14, features: ['COMMUNITY'], iconURL: () => null, client, sent: [], fetchOwner: async () => ({ displayName: 'hakz', roles: { add: async (r) => { guild.ownerRole = r.name; } } }),
    members: { me: { id: '1', roles: { highest: { position: 100 } }, permissions: new PermissionsBitField(Object.values(P)) } },
    channels: { cache: new Collection() }, roles: { cache: new Collection() },
    verificationLevel: 0, explicitContentFilter: 0, maximumBitrate: 96_000, paused: false,
    setVerificationLevel: async (n) => { guild.verificationLevel = n; }, setExplicitContentFilter: async (n) => { guild.explicitContentFilter = n; },
    setIncidentActions: async (a) => { guild.paused = Boolean(a.invitesDisabledUntil); },
  };
  const addRole = ({ name, permissions = [], colors, ...rest }, id = String(next++), position = 1) => {
    const role = {
      id, name, position, managed: false, editable: true, hoist: false, mentionable: false, ...rest, hexColor: colors?.primaryColor || '#000000', permissions: new PermissionsBitField(permissions),
      edit: async (d) => Object.assign(role, d, d.colors ? { hexColor: d.colors.primaryColor || '#000000' } : {}, { permissions: new PermissionsBitField(d.permissions ?? role.permissions) }), setPermissions: async (p) => { role.permissions = new PermissionsBitField(p); }, delete: async () => guild.roles.cache.delete(id),
    };
    guild.roles.cache.set(id, role);
    return role;
  };
  guild.addRole = addRole;
  guild.roles.create = async (d) => addRole(d);
  guild.roles.setPositions = async (list) => { for (const { role, position } of list) guild.roles.cache.get(role).position = position; };
  guild.channels.setPositions = async (list) => { for (const { channel, position } of list) guild.channels.cache.get(channel).rawPosition = position; };
  guild.roles.everyone = addRole({ name: '@everyone' }, '10', 0);
  guild.channels.create = async ({ name, type, parent, topic, permissionOverwrites, ...rest }) => {
    const id = String(next++);
    const entry = (o) => ({ id: o.id, type: o.type ?? (o.id === '1' ? 1 : 0), allow: new PermissionsBitField(o.allow ?? []), deny: new PermissionsBitField(o.deny ?? []) });
    const copy = () => (guild.channels.cache.get(parent)?.permissionOverwrites.cache ?? new Collection()).map((o) => entry(o));
    const fill = (list) => new Collection(list.map((o) => [o.id, entry(o)]));
    const channel = {
      ...rest, id, name, type, topic, guild, parentId: parent ?? null, rawPosition: next, permissionsLocked: true,
      permissionsFor: () => new PermissionsBitField(Object.values(P)),
      permissionOverwrites: {
        cache: fill(permissionOverwrites ?? copy()),
        delete: async (who) => { channel.permissionOverwrites.cache.delete(who); },
        set: async (list) => { channel.permissionOverwrites.cache = fill(list); },
        edit: async (who, changes) => {
          const item = channel.permissionOverwrites.cache.get(who) ?? entry({ id: who });
          for (const [k, v] of Object.entries(changes)) { item.deny[v === false ? 'add' : 'remove'](P[k]); item.allow[v === true ? 'add' : 'remove'](P[k]); }
          channel.permissionOverwrites.cache.set(who, item);
        },
      },
      lockPermissions: async () => { channel.permissionOverwrites.cache = fill(copy()); },
      edit: async ({ parent: p, permissionOverwrites: list, ...rest }) => { Object.assign(channel, rest); if (list) channel.permissionOverwrites.cache = fill(list); if (p !== undefined) channel.parentId = p; },
      delete: async () => guild.channels.cache.delete(id),
      send: async (m) => { guild.sent.push([channel.name, m]); return { url: 'https://discord.com/x' }; },
    };
    guild.channels.cache.set(id, channel);
    return channel;
  };
  Object.assign(guild, { ownerId: '500000000000000001', people: new Collection(), rules: new Collection(), bans: [] });
  guild.members.cache = guild.people;
  guild.members.fetch = async (q) => { if (q === undefined) return guild.people; const id = q.user ?? q; return guild.people.get(id) ?? Promise.reject(Object.assign(new Error('Unknown Member'), { code: 10007 })); };
  guild.members.search = async ({ query }) => guild.people.filter((m) => m.user.username.startsWith(query));
  guild.members.ban = async (id) => guild.bans.push(id);
  guild.members.unban = async (id) => { guild.bans = guild.bans.filter((b) => b !== id); };
  client.dms = [];
  client.users = { send: async (id, m) => client.dms.push([id, m]), fetch: async (id) => guild.people.get(id)?.user ?? { id, username: 'stranger', bot: false } };
  const addRule = (data, creatorId = '1') => {
    const rule = { ...data, creatorId, triggerMetadata: data.triggerMetadata ?? {}, edit: async (d) => Object.assign(rule, d) };
    guild.rules.set(String(next++), rule);
  };
  guild.addRule = addRule;
  guild.autoModerationRules = { cache: guild.rules, fetch: async (id) => (id ? guild.rules.get(id) : guild.rules), create: async (d) => addRule(d) };
  client.application = { owner: { id: guild.ownerId } };
  client.guilds.cache.set(guild.id, guild);
  return { client, guild };
}
export { ChannelType };
