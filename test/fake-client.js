// An in-memory stand-in for Discord, used by the dashboard tests.
import { ChannelType, Collection, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';

export function fakeMember(guild, id, username, { position = 1, can = true } = {}) {
  const log = [];
  const member = {
    id, displayName: username, log, user: { id, username, bot: false, send: async (m) => log.push(['dm', m.content]) }, roles: { highest: { position } },
    moderatable: can, kickable: can, bannable: can, communicationDisabledUntilTimestamp: null,
    timeout: async (ms) => { member.communicationDisabledUntilTimestamp = ms ? Date.now() + ms : null; log.push(['timeout', ms]); }, kick: async () => log.push(['kick']),
  };
  guild.people.set(id, member);
  return member;
}

export function fakeClient() {
  let next = 100;
  const client = { ws: { ping: 42 }, user: { id: '1', username: 'Havi', displayAvatarURL: () => '/icon.svg' }, guilds: { cache: new Collection() } };
  const guild = {
    id: '10', name: "Hakz's Haven", memberCount: 14, features: ['COMMUNITY'], iconURL: () => null, client, sent: [], fetchOwner: async () => ({ displayName: 'hakz' }),
    roles: { everyone: { id: '10' } }, members: { me: { id: '1', permissions: new PermissionsBitField(Object.values(P)) } },
    channels: { cache: new Collection() },
  };
  guild.channels.create = async ({ name, type, parent, topic, permissionOverwrites = [] }) => {
    const id = String(next++);
    const channel = {
      id, name, type, topic, guild, parentId: parent ?? null, rawPosition: next, permissionsLocked: true,
      permissionsFor: () => new PermissionsBitField(Object.values(P)),
      permissionOverwrites: {
        cache: new Collection(permissionOverwrites.map((o) => [o.id, { deny: new PermissionsBitField(o.deny ?? []) }])),
        edit: async (who, changes) => {
          const entry = channel.permissionOverwrites.cache.get(who) ?? { deny: new PermissionsBitField() };
          for (const [k, v] of Object.entries(changes)) entry.deny[v === false ? 'add' : 'remove'](P[k]);
          channel.permissionOverwrites.cache.set(who, entry);
        },
      },
      edit: async ({ parent: p, ...rest }) => { Object.assign(channel, rest); if (p !== undefined) channel.parentId = p; },
      delete: async () => guild.channels.cache.delete(id),
      send: async (m) => { guild.sent.push([channel.name, m]); return { url: 'https://discord.com/x' }; },
    };
    guild.channels.cache.set(id, channel);
    return channel;
  };
  Object.assign(guild, { ownerId: '500000000000000001', people: new Collection(), rules: new Collection(), bans: [] });
  guild.members.fetch = async (id) => guild.people.get(id) ?? Promise.reject(Object.assign(new Error('Unknown Member'), { code: 10007 }));
  guild.members.search = async ({ query }) => guild.people.filter((m) => m.user.username.startsWith(query));
  guild.members.ban = async (id) => guild.bans.push(id);
  guild.members.unban = async (id) => { guild.bans = guild.bans.filter((b) => b !== id); };
  client.users = { fetch: async (id) => guild.people.get(id)?.user ?? { id, username: 'stranger', bot: false } };
  const addRule = (data, creatorId = '1') => {
    const rule = { ...data, creatorId, triggerMetadata: data.triggerMetadata ?? {}, edit: async (d) => Object.assign(rule, d) };
    guild.rules.set(String(next++), rule);
  };
  guild.addRule = addRule;
  guild.autoModerationRules = { fetch: async () => guild.rules, create: async (d) => addRule(d) };
  client.guilds.cache.set(guild.id, guild);
  return { client, guild };
}
export { ChannelType };
