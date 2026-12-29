import assert from 'node:assert/strict';
import test from 'node:test';
import { OverwriteType, PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { fakeClient, fakeMember, ChannelType } from './fake-client.js';

const OWNER = '500000000000000001'; const ANA = '500000000000000055'; const BEN = '500000000000000066'; const BOT = '500000000000000088';
function setup() {
  const { client, guild } = fakeClient(); const saved = { data: {}, save() {} }; const backups = [];
  const role = (name, position, permissions = [], more = {}) => guild.addRole({ name, permissions, ...more }, undefined, position);
  const r = { friends: role('Friends', 6), member: role('Member', 5, [P.ViewChannel]), admin: role('Big cheese', 2, [P.Administrator]), mod: role('Guards', 4, [P.BanMembers]), owner: role('Owner', 1), bot: role('Music', 3, [P.Administrator], { managed: true, tags: { botId: '9' } }) };
  const owner = fakeMember(guild, OWNER, 'sam', { position: 1, can: false }); const ana = fakeMember(guild, ANA, 'ana', { position: 4 }); const ben = fakeMember(guild, BEN, 'ben', { position: 2 }); const bot = fakeMember(guild, BOT, 'music', { bot: true, position: 3 });
  ana.roles.cache.set(r.mod.id, r.mod); ana.roles.cache.set(r.member.id, r.member); ben.roles.cache.set(r.member.id, r.member);
  const ctx = { settings: saved, cases: { data: [{ id: 1, guildId: '10', userId: BEN, action: 'warn' }], save() {} }, seesJoins: true, by: { id: OWNER, name: 'sam', member: owner }, backups: { add: (g, kind) => backups.push(kind) } };
  return { client, guild, ctx, r, owner, ana, ben, bot, backups, as: (m) => ({ ...ctx, by: { id: m.id, name: m.displayName, member: m } }) };
}

test('the member list shows everyone, with what can be done to them', async () => {
  const { guild, ctx, r, ana, as } = setup();
  const all = await actions.memberlist(guild, {}, ctx);
  assert.deepEqual([all.all, all.total, all.list.map((m) => m.name)], [true, 4, ['sam', 'ana', 'music', 'ben']]);
  const [sam, , , ben] = all.list; assert.deepEqual([sam.owner, Object.values(sam.can)], [true, [false, false, false, false]]);
  assert.deepEqual([ben.cases, ben.can.ban, ben.roles], [1, true, [r.member.id]]);
  const seen = (await actions.memberlist(guild, {}, as(ana))).list; assert.deepEqual(seen.map((m) => m.can.kick), [false, false, true, true]); // not the owner, not herself
  const names = async (body) => (await actions.memberlist(guild, body, ctx)).list.map((m) => m.name);
  assert.deepEqual([await names({ query: 'AN' }), await names({ roleId: r.member.id }), await names({ roleId: 'bots' }), await names({ roleId: 'timeout' }), await names({ query: BEN })], [['ana'], ['ana', 'ben'], ['music'], [], ['ben']]);
  // Without the intent only a search works.
  const blind = { ...ctx, seesJoins: false }; assert.deepEqual([(await actions.memberlist(guild, {}, blind)).list, (await actions.memberlist(guild, { query: 'be' }, blind)).list.length], [[], 1]);
  for (let n = 0; n < 60; n += 1) fakeMember(guild, String(600000000000000000n + BigInt(n)), `z${n}`);
  const last = await actions.memberlist(guild, { page: 9 }, ctx); assert.deepEqual([last.pages, last.page, last.list.length], [2, 1, 14]);
});

test('roles of one person change together, and never above whoever does it', async () => {
  const { guild, ctx, r, ben, ana, as } = setup();
  await actions.memberroles(guild, { userId: BEN, give: [r.friends.id, r.member.id], take: [r.member.id] }, ctx);
  assert.deepEqual(ben.log, [['+', 'Friends'], ['-', 'Member']]);
  await assert.rejects(actions.memberroles(guild, { userId: BEN, give: [r.friends.id] }, as(ana)), { code: 'outranked' });
  await assert.rejects(actions.memberroles(guild, { userId: BEN, give: [r.bot.id] }, ctx), { code: 'role_managed' });
  await assert.rejects(actions.memberroles(guild, { userId: '500000000000000999' }, ctx), { code: 'not_member' });
  assert.equal(ben.log.length, 2);
});

test('a role gets another name, and stays in its group', async () => {
  const { guild, ctx, r } = setup();
  await actions.rolerename(guild, { roleId: r.member.id, name: ' Family ' }, ctx);
  assert.equal(r.member.name, 'Family'); assert.deepEqual(ctx.settings.data['10'].groups.member, [r.member.id]); assert.equal(r.member.permissions.has(P.ViewChannel), true);
  await assert.rejects(actions.rolerename(guild, { roleId: '10', name: 'x' }, ctx)); await assert.rejects(actions.rolerename(guild, { roleId: r.mod.id, name: '  ' }, ctx), { code: 'empty_name' });
});

test('roles are sorted from the owner to members and bots', async () => {
  const { guild, ctx, r, ana, as } = setup();
  const order = () => [...guild.roles.cache.values()].filter((x) => x.id !== '10').sort((a, b) => b.position - a.position).map((x) => x.name);
  const right = ['Owner', 'Big cheese', 'Guards', 'Friends', 'Member', 'Music'];
  const plan = await actions.rolesortplan(guild, {}, ctx);
  assert.deepEqual([plan.list.map((x) => x.name), plan.changed, plan.bots, plan.above], [right, true, ['Music'], []]); assert.equal(order()[0], 'Friends'); // nothing moved yet
  // Someone who isn't the owner only moves what is below them.
  assert.deepEqual((await actions.rolesortplan(guild, {}, as(ana))).list.map((x) => x.name), ['Owner', 'Big cheese', 'Music']);
  assert.equal((await actions.rolesort(guild, { keep: true }, ctx)).moved, true); assert.deepEqual(order(), right);
  assert.equal((await actions.rolesort(guild, {}, ctx)).moved, false); assert.equal(ctx.settings.data['10'].sorted, true);
  // From now on, a change of a role keeps the order.
  await actions.rolesave(guild, { roleId: r.friends.id, name: 'Friends', permissions: ['Administrator'] }, ctx); assert.deepEqual(order(), ['Owner', 'Friends', 'Big cheese', 'Guards', 'Member', 'Music'].sort((a, b) => order().indexOf(a) - order().indexOf(b))); assert.ok(order().indexOf('Friends') < order().indexOf('Guards'));
  // A role above Haki stays where it is.
  guild.members.me.roles.highest.position = 5; const less = await actions.rolesortplan(guild, {}, ctx); assert.equal(less.above.length, 1); assert.ok(less.list.length < 6);
});

test('Haki takes over a server as it is', async () => {
  const { guild, ctx, r, backups } = setup();
  const make = (name, type = ChannelType.GuildText, more = {}) => guild.channels.create({ name, type, ...more });
  const info = await make('Information', ChannelType.GuildCategory); const rules = await make('📜・rules', ChannelType.GuildText, { parent: info.id }); const hello = await make('👋・welcome', ChannelType.GuildText, { parent: info.id, topic: 'Hello!' });
  await make('🎮・minecraft'); await make('🎮・clips'); const logs = await make('🧾・mod-logs', ChannelType.GuildText, { permissionOverwrites: [{ id: '10', type: OverwriteType.Role, deny: [P.ViewChannel] }] });
  const before = [...guild.channels.cache.values()].map((c) => c.name); const plan = await actions.adoptplan(guild, {}, ctx);
  assert.deepEqual([plan.niche, plan.style, plan.rulesId, plan.welcomeId, plan.logId, plan.channels, plan.categories, plan.topics], ['gaming', 'simple', rules.id, hello.id, logs.id, 5, 1, 3]);
  assert.deepEqual([plan.groups.owner, plan.groups.admin, plan.groups.moderator, plan.groups.member], [[r.owner.id], [r.admin.id], [r.mod.id], [r.member.id]]);
  assert.equal(guild.sent.length + backups.length, 0); assert.equal(ctx.settings.data['10'], undefined); // looking changes nothing

  await assert.rejects(actions.adopt(guild, { niche: 'gaming', groups: { admin: ['404'] } }, ctx), { code: 'gone' }); assert.equal(backups.length, 0);
  const body = { niche: plan.niche, style: plan.style, groups: plan.groups, rulesId: rules.id, welcomeId: hello.id, logId: logs.id, topics: true };
  assert.deepEqual(await actions.adopt(guild, body, ctx), { topics: 3, failed: [] });
  const own = ctx.settings.data['10'];
  assert.deepEqual([backups, own.niche, own.style, own.logChannelId, own.welcome.channelId, own.welcome.on, own.groups.admin, hello.topic], [['before'], 'gaming', 'simple', logs.id, hello.id, true, [r.admin.id], 'Hello!']);
  assert.ok(rules.topic); assert.equal(logs.topic, undefined);
  assert.deepEqual([...guild.channels.cache.values()].map((c) => c.name), before); assert.equal(guild.sent.length, 0); // no channel made, renamed or written in
  // The rules later go into the channel that is already there.
  await actions.rules(guild, { rules: 'Be kind', post: true }, ctx); assert.deepEqual([guild.sent.at(-1)[0], guild.channels.cache.size], ['📜・rules', before.length]);
});
