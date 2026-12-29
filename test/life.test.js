import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Collection, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { actions } from '../src/actions.js';
import { handleDesk, handleMenu, readDesk } from '../src/desk.js';
import { JsonFile } from '../src/json-file.js';
import { describeLife, fromWall, handleGiveaway, invited, lifeOf, memberCommand, nextTime, tickLife, uninvited, wall } from '../src/life.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const A = '500000000000000002'; const B = '500000000000000003'; const C = '500000000000000004';
function person(guild, id, name) {
  const m = fakeMember(guild, id, name); m.roles.cache = new Collection(); m.roles.highest = { position: 99 };
  m.roles.add = async (r) => { m.roles.cache.set(r.id, r); }; m.roles.remove = async (r) => { m.roles.cache.delete(r.id); };
  return m;
}
async function setup() {
  const { client, guild } = fakeClient(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'life-'));
  const [owner, a, b, c] = [[OWNER, 'hakz'], [A, 'ann'], [B, 'ben'], [C, 'cat']].map(([id, n]) => person(guild, id, n));
  const channel = await guild.channels.create({ name: 'general', type: ChannelType.GuildText });
  const ctx = { settings: new JsonFile(path.join(dir, 's.json'), { _home: '10' }), life: new JsonFile(path.join(dir, 'l.json'), {}), by: { id: OWNER, name: 'hakz', member: owner }, serves: () => true };
  return { client, guild, ctx, owner, a, b, c, channel };
}
function press(guild, member, customId, { channel = null, fields = {}, message, power = false, options, command } = {}) {
  const out = []; const say = (kind) => async (m) => { i.replied = true; out.push([kind, typeof m === 'string' ? { content: m } : m]); };
  const i = {
    customId, guild, member, user: member.user, channel, message, locale: 'en-US', commandName: command, options, memberPermissions: new PermissionsBitField(power ? [P.ManageChannels] : []), isChatInputCommand: () => Boolean(command),
    fields: { getTextInputValue: (k) => fields[k] ?? '' }, deferReply: async () => { i.deferred = true; }, deferUpdate: async () => { i.deferred = true; }, reply: say('reply'), editReply: say('edit'), update: say('update'), followUp: say('follow'), showModal: say('modal'),
  };
  return { i, out, last: () => out.at(-1)[1].content };
}
const sees = (c, id) => Boolean(c.permissionOverwrites.cache.get(id)?.allow.has(P.ViewChannel));

test('a member opens a ticket that only they and the team see', async () => {
  const { client, guild, ctx, a, b, c, channel } = await setup(); const team = guild.addRole({ name: 'Support' }); b.roles.cache.set(team.id, team);
  await actions.desk(guild, { on: true, channelId: channel.id, roleIds: [team.id], text: '' }, ctx);
  assert.equal(guild.sent.at(-1)[1].components[0].toJSON().components[0].custom_id, 'tkt:open');
  let p = press(guild, a, 'tkt:open'); await handleDesk(p.i, ctx); assert.equal(p.out[0][0], 'modal'); assert.ok(p.out[0][1].toJSON().components.length === 2);
  p = press(guild, a, 'tkt:new', { fields: { subject: 'Lost role', text: 'My role is gone' } }); await handleDesk(p.i, ctx); assert.match(p.last(), /Your ticket is open/);
  const ticket = guild.channels.cache.find((x) => x.name.includes('ticket-1')); assert.match(ticket.name, /^├・🎫・ticket-1$/);
  assert.ok(sees(ticket, A) && sees(ticket, team.id) && !sees(ticket, C)); assert.ok(ticket.permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel));
  assert.ok(guild.channels.cache.get(ticket.parentId).permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel));
  // One at a time
  p = press(guild, a, 'tkt:open'); await handleDesk(p.i, ctx); assert.match(p.last(), /already have a ticket/);
  p = press(guild, a, 'tkt:new', { fields: { subject: 'x', text: 'y' } }); await handleDesk(p.i, ctx); assert.match(p.last(), /Wait a minute/);
  // Only the team takes, opens again and deletes
  for (const step of ['take', 'again', 'delete', 'gone']) { p = press(guild, a, `tkt:${step}`, { channel: ticket }); await handleDesk(p.i, ctx); assert.match(p.last(), /Only the team/); }
  p = press(guild, c, 'tkt:end', { channel: ticket }); await handleDesk(p.i, ctx); assert.match(p.last(), /Only the team/);
  p = press(guild, b, 'tkt:take', { channel: ticket }); await handleDesk(p.i, ctx); assert.match(p.last(), /takes care/); assert.equal(readDesk(ctx.settings, guild).list[0].taken, 'ben');
  p = press(guild, b, 'tkt:end', { channel: ticket, fields: { note: 'Fixed!' } }); await handleDesk(p.i, ctx); assert.ok(!sees(ticket, A)); assert.match(JSON.stringify(client.dms.at(-1)), /Fixed!/); assert.equal(readDesk(ctx.settings, guild).list[0].open, false);
  p = press(guild, b, 'tkt:again', { channel: ticket }); await handleDesk(p.i, ctx); assert.ok(sees(ticket, A));
  p = press(guild, b, 'tkt:gone', { channel: ticket }); await handleDesk(p.i, ctx); assert.ok(!guild.channels.cache.has(ticket.id));
  // These buttons do nothing in another channel.
  p = press(guild, b, 'tkt:gone', { channel, power: true }); await handleDesk(p.i, ctx); assert.ok(guild.channels.cache.has(channel.id));
});

test('role menus give only harmless roles, one or many', async () => {
  const { guild, ctx, a, channel } = await setup(); const [red, blue] = ['Red', 'Blue'].map((name) => guild.addRole({ name })); const boss = guild.addRole({ name: 'Boss', permissions: [P.BanMembers] });
  await assert.rejects(actions.menusave(guild, { channelId: channel.id, title: 'x', roles: [{ id: boss.id }] }, ctx), { code: 'role_power' });
  await assert.rejects(actions.menusave(guild, { channelId: channel.id, title: 'x', roles: [] }, ctx), { code: 'menu_roles' });
  await actions.menusave(guild, { channelId: channel.id, title: 'Colors', one: true, roles: [{ id: red.id, emoji: '🔴' }, { id: blue.id }] }, ctx);
  const message = { components: guild.sent.at(-1)[1].components.map((r) => r.toJSON()).map((r) => ({ components: r.components.map((c) => ({ customId: c.custom_id })) })) };
  const hit = async (role, one = 1) => { const p = press(guild, a, `rm:${one}:${role.id}`, { message }); await handleMenu(p.i); return p.last(); };
  await hit(red); assert.deepEqual([...a.roles.cache.keys()], [red.id]); await hit(blue); assert.deepEqual([...a.roles.cache.keys()], [blue.id]); await hit(blue); assert.equal(a.roles.cache.size, 0);
  await hit(red, 0); await hit(blue, 0); assert.equal(a.roles.cache.size, 2);
  red.permissions.add(P.Administrator); a.roles.cache.clear(); assert.match(await hit(red), /isn't available/); assert.equal(a.roles.cache.size, 0);
  await actions.menudelete(guild, { id: ctx.settings.data[guild.id].menus[0].id }, ctx); assert.equal(ctx.settings.data[guild.id].menus.length, 0);
});

test('clock times stay right when summer time starts, and at the end of a month', () => {
  const paris = 'Europe/Paris'; const nine = fromWall({ y: 2027, m: 3, d: 27, h: 9, min: 0 }, paris);
  const next = nextTime(nine, 'daily', paris, nine); assert.deepEqual([wall(next, paris).d, wall(next, paris).h, (next - nine) / 3_600_000], [28, 9, 23]);
  const jan = fromWall({ y: 2027, m: 1, d: 31, h: 8, min: 30 }, 'UTC'); const feb = nextTime(jan, 'monthly', 'UTC', jan, jan); assert.equal(wall(feb, 'UTC').d, 28); assert.equal(wall(nextTime(feb, 'monthly', 'UTC', feb, jan), 'UTC').d, 31);
  assert.equal(nextTime(jan, 'weekly', 'UTC', jan) - jan, 7 * 86_400_000);
});

test('birthdays are celebrated once, at the right hour, and the role goes away', async () => {
  const { client, guild, ctx, a, channel } = await setup(); const role = guild.addRole({ name: 'Birthday' });
  await actions.birthdays(guild, { on: true, channelId: channel.id, roleId: role.id, hour: 9, zone: 'Africa/Johannesburg', text: 'Yay {user}' }, ctx);
  await actions.birthdayadd(guild, { userId: A, day: 29, month: 2 }, ctx); await assert.rejects(actions.birthdayadd(guild, { userId: A, day: 31, month: 4 }, ctx), { code: 'bad_date' });
  const at = (d, h) => fromWall({ y: 2027, m: 2, d, h, min: 0 }, 'Africa/Johannesburg');
  await tickLife(client, ctx, at(28, 8)); assert.equal(guild.sent.length, 0);
  await tickLife(client, ctx, at(28, 9)); await tickLife(client, ctx, at(28, 10)); assert.deepEqual(guild.sent.map((x) => x[1].content), [`Yay <@${A}>`]); assert.ok(a.roles.cache.has(role.id));
  await tickLife(client, ctx, fromWall({ y: 2027, m: 3, d: 1, h: 0, min: 1 }, 'Africa/Johannesburg')); assert.ok(!a.roles.cache.has(role.id));
  const opt = (o) => ({ getSubcommand: () => o.sub, getInteger: (k) => o[k], getUser: () => null });
  let p = press(guild, a, '', { command: 'birthday', options: opt({ sub: 'set', day: 30, month: 12 }) }); await memberCommand(p.i, ctx); assert.match(p.last(), /December 30/);
  p = press(guild, a, '', { command: 'birthday', options: opt({ sub: 'list' }) }); await memberCommand(p.i, ctx); assert.match(p.last(), /December 30: <@/);
  p = press(guild, a, '', { command: 'birthday', options: opt({ sub: 'set', day: 31, month: 2 }) }); await memberCommand(p.i, ctx); assert.match(p.last(), /does not exist/);
  await actions.birthdayremove(guild, { userId: A }, ctx); assert.equal(describeLife(guild, ctx).birthday.list.length, 0);
});

test('giveaways draw fairly, only people who are still here', async () => {
  const { client, guild, ctx, a, b, c, channel } = await setup();
  await actions.giveaway(guild, { channelId: channel.id, prize: 'Nitro', winners: 1, endsAt: Date.now() + 60_000 }, ctx); const g = lifeOf(ctx, guild).giveaways[0];
  for (const m of [a, b, c, c]) { const p = press(guild, m, `gw:${g.id}`); await handleGiveaway(p.i, ctx); }
  assert.deepEqual(g.entries, [A, B]); guild.people.delete(B);
  await tickLife(client, ctx, Date.now() + 61_000); await tickLife(client, ctx, Date.now() + 62_000);
  assert.deepEqual(g.won, [A]); assert.equal(guild.sent.filter((x) => /Congratulations/.test(x[1].content)).length, 1);
  await assert.rejects(actions.giveawayredraw(guild, { id: g.id }, ctx), { code: 'nobody_left' });
  const p = press(guild, c, `gw:${g.id}`); await handleGiveaway(p.i, ctx); assert.match(p.last(), /over/);
  const old = press(guild, c, 'gw:unknown'); await handleGiveaway(old.i, ctx); assert.match(old.last(), /over/);
});

test('scheduled messages are posted once and repeat', async () => {
  const { client, guild, ctx, channel } = await setup(); const at = Date.now() + 60_000; const body = { channelId: channel.id, at, zone: 'UTC' };
  await actions.schedule(guild, { ...body, text: 'Once' }, ctx); await actions.schedule(guild, { ...body, text: 'Daily @everyone', repeat: 'daily' }, ctx);
  await assert.rejects(actions.schedule(guild, { ...body, at: Date.now() - 1, text: 'x' }, ctx), { code: 'bad_moment' });
  await tickLife(client, ctx, at + 1000); await tickLife(client, ctx, at + 2000); assert.deepEqual(guild.sent.map((x) => x[1].content), ['Once', 'Daily @everyone']); assert.deepEqual(guild.sent[1][1].allowedMentions, { parse: [] });
  const { scheduled } = lifeOf(ctx, guild); assert.equal(scheduled.length, 1); assert.equal(scheduled[0].at - at, 86_400_000);
  // Three days offline: the old one is skipped and it goes on.
  await tickLife(client, ctx, at + 3.7 * 86_400_000); assert.equal(guild.sent.length, 2); assert.equal(scheduled[0].at - at, 4 * 86_400_000);
  await actions.scheduledelete(guild, { id: scheduled[0].id }, ctx); assert.equal(lifeOf(ctx, guild).scheduled.length, 0);
});

test('invites are counted for the person who invited, and taken back when someone leaves', async () => {
  const { guild, ctx, b, c, channel } = await setup(); const list = new Collection([['aa', { code: 'aa', uses: 1, maxUses: 0, inviter: { id: A, username: 'ann' } }], ['bb', { code: 'bb', uses: 0, maxUses: 1, inviter: { id: A, username: 'ann' } }]]);
  guild.invites = { fetch: async () => new Collection([...list].map(([k, x]) => [k, { ...x }])) };
  await actions.invites(guild, { on: true, channelId: channel.id }, ctx);
  list.get('aa').uses = 2; await invited(b, ctx); assert.match(guild.sent.at(-1)[1].content, /invited by <@500000000000000002> \(invites: 1\)/);
  list.delete('bb'); await invited(c, ctx); assert.equal(lifeOf(ctx, guild).invited[A].in, 2); // a single-use invite disappears
  await uninvited(c, ctx); const [top] = describeLife(guild, ctx).invites.top; assert.deepEqual([top.in, top.out], [2, 1]);
  await invited(c, ctx); assert.match(guild.sent.at(-1)[1].content, /couldn't see/);
  assert.equal((await actions.invitelist(guild, {}, ctx)).invites[0].url, 'https://discord.gg/aa');
});
