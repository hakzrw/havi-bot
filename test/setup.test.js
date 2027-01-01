import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { readAccess } from '../src/build.js';
import { makeSignIn, sees } from '../src/discord-sign-in.js';
import { handleDirectMessage } from '../src/dm.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { formatName, parseName } from '../src/names.js';
import { onJoin, readGuard } from '../src/protect.js';
import { TempStore } from '../src/store.js';
import { levelOf, PERM_GROUPS, PRESETS, ROLE_PERMS, TEMPLATES } from '../src/templates.js';
import * as words from '../web/text.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'set-'));
  const { client, guild } = fakeClient();
  const ctx = { store: new TempStore(path.join(dir, 't')), cases: new JsonFile(path.join(dir, 'c'), []), settings: new JsonFile(path.join(dir, 's'), {}), assistant: {}, serves: () => true, online: true };
  ctx.managers = new Managers(client, ctx);
  ctx.by = { id: guild.ownerId, name: 'hakz', member: null };
  const run = (action, body = {}, by = ctx.by) => actions[action](guild, body, { ...ctx, by });
  return { client, guild, ctx, run };
}

test('only the owner and admins manage a server', async () => {
  const { client, guild, ctx } = setup();
  fakeMember(guild, '500000000000000002', 'admin', { admin: true });
  fakeMember(guild, '500000000000000003', 'member');
  assert.ok(await ctx.managers.get(guild, guild.ownerId));
  assert.ok(await ctx.managers.get(guild, '500000000000000002'));
  assert.equal(await ctx.managers.get(guild, '500000000000000003'), null);
  assert.equal(await ctx.managers.get(guild, '500000000000000009'), null);
  assert.ok(ctx.managers.isOperator(guild.ownerId));
  assert.ok(!ctx.managers.isOperator('500000000000000002'));
  // An admin may give orders by DM, but never reaches the AI key of the operator.
  ctx.assistant = { ready: true, reply: async () => assert.fail('the AI must not answer') };
  const sent = [];
  const say = (content, id) => handleDirectMessage({ guildId: null, content, author: { id, username: 'x', bot: false }, channel: { send: async (m) => sent.push(m.content), sendTyping: async () => {} } }, client, ctx);
  await say('create 🎬 films', '500000000000000002');
  assert.equal(guild.channels.cache.size, 1);
  await say('create 🎬 more', '500000000000000003');
  assert.equal(guild.channels.cache.size, 1);
});

test('each server has its own name style', async () => {
  const { guild, ctx, run } = setup();
  assert.equal(formatName('🎬', 'Movie Night', 'simple'), '🎬・movie-night');
  assert.equal(formatName('', '🎬・Movie Night', 'plain'), 'movie-night');
  assert.equal(formatName('🔊', 'Movie Night', 'simple', true), '🔊・Movie Night');
  assert.equal((await run('create', { name: 'a', emoji: '🎬', type: 'text' })).name, '🎬・a');
  ctx.settings.data._home = guild.id;
  assert.equal((await run('create', { name: 'b', emoji: '🎬', type: 'forum' })).name, '├・🎬・b');
  await run('style', { style: 'plain' });
  assert.equal((await run('create', { name: 'c', emoji: '', type: 'stage' })).name, 'c');
});

test('a server can write its own name format', async () => {
  const { client, guild, ctx, run } = setup();
  const own = { before: '「', between: '」', after: ' ✦', emoji: true };
  assert.equal(formatName('🎬', 'Movie Night', own), '「🎬」movie-night-✦');
  assert.equal(formatName('🔊', 'Movie Night', own, true), '「🔊」Movie Night ✦');
  for (const style of [own, { before: 'VIP | ', between: '', after: '', emoji: true }, { before: '✦ ', between: '', after: '', emoji: false }, { before: '', between: '', after: '', emoji: false }, { before: '', between: '', after: '!', emoji: true }]) {
    for (const voice of [false, true]) for (const e of ['❤️', '1️⃣', '🇷🇼']) {
      const full = formatName(e, 'movie night', style, voice);
      const back = parseName(full, style);
      assert.equal(back.emoji, style.emoji ? e : null);
      assert.equal(formatName(back.emoji ?? '', back.name, style, voice), full);
    }
  }
  assert.deepEqual(parseName('├・🎂・bday', own), { emoji: '🎂', name: 'bday' }); // made before the change
  await run('style', { style: own });
  const { channelId } = await run('create', { name: 'films', emoji: '🎬', type: 'text' });
  const c = guild.channels.cache.get(channelId);
  await run('edit', { channelId, name: 'cinema', emoji: '🍿' });
  assert.equal(c.name, '「🍿」cinema-✦');
  const send = async (content) => handleDirectMessage({ guildId: null, content, author: { id: guild.ownerId, username: 'x', bot: false }, channel: { send: async () => {} } }, client, ctx);
  await send('rename cinema > 🎬 films');
  assert.equal(c.name, '「🎬」films-✦');
  await run('template', { template: 'gaming', lang: 'en' });
  assert.deepEqual(await run('template', { template: 'gaming', lang: 'en' }), { roles: 0, categories: 0, channels: 0 });
  for (const style of ['nope', null, {}, { ...own, before: 'x'.repeat(21) }, { ...own, after: '\n' }, { ...own, emoji: 'yes' }]) await assert.rejects(run('style', { style }), { name: 'Error' });
  assert.deepEqual(ctx.settings.data[guild.id].style, own);
});

test('access is simple to set, and keeps unrelated permissions', async () => {
  const { guild, run } = setup();
  const vip = guild.addRole({ name: 'VIP' }); const other = guild.addRole({ name: 'Other' });
  await run('create', { name: 'a', emoji: '🎬', type: 'text' });
  const c = guild.channels.cache.first();
  await run('perms', { channelId: c.id, roleIds: [other.id], changes: { AttachFiles: false, ViewChannel: true } });
  await run('access', { channelId: c.id, mode: 'private', roleIds: [vip.id] });
  assert.deepEqual(readAccess(c), { mode: 'private', roleIds: [vip.id] });
  assert.ok(c.permissionOverwrites.cache.get('1').allow.has(P.ViewChannel));
  assert.ok(c.permissionOverwrites.cache.get(other.id).deny.has(P.AttachFiles));
  assert.ok(!c.permissionOverwrites.cache.get(other.id).allow.has(P.ViewChannel));
  await run('access', { channelId: c.id, mode: 'readonly', roleIds: [vip.id] });
  assert.deepEqual(readAccess(c), { mode: 'readonly', roleIds: [vip.id] });
  assert.ok(!c.permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel));
  await run('access', { channelId: c.id, mode: 'open' });
  assert.equal(readAccess(c).mode, 'open');
  await assert.rejects(run('perms', { channelId: c.id, roleIds: [vip.id], changes: { Administrator: true } }), /Unknown permission/);
  await assert.rejects(run('access', { channelId: c.id, mode: 'private', roleIds: ['999'] }), /no longer exists/);
});

test('channel settings fit the kind of channel', async () => {
  const { guild, run } = setup();
  await run('create', { name: 'v', emoji: '🔊', type: 'voice', userLimit: 5 });
  const v = guild.channels.cache.first();
  assert.equal(v.userLimit, 5);
  await run('edit', { channelId: v.id, name: 'v', emoji: '🔊', userLimit: 0, bitrate: 64, nsfw: false });
  assert.deepEqual([v.userLimit, v.bitrate], [0, 64_000]);
  await assert.rejects(run('edit', { channelId: v.id, name: 'v', emoji: '🔊', bitrate: 384 }), /Pick a number/);
});

test('roles respect rank', async () => {
  const { guild, run } = setup();
  const member = fakeMember(guild, '500000000000000002', 'admin', { admin: true, position: 3 });
  const admin = { id: member.id, name: 'admin', member };
  await run('rolesave', { name: 'VIP', color: '#ff0000', permissions: ['ViewChannel'] });
  const vip = guild.roles.cache.find((r) => r.name === 'VIP');
  assert.ok(vip.permissions.has(P.ViewChannel));
  await run('rolesave', { roleId: vip.id, name: 'VIPs', permissions: ['Speak'] }, admin);
  assert.deepEqual([vip.name, vip.permissions.toArray()], ['VIPs', ['Speak']]);
  const top = guild.addRole({ name: 'Top' }, '77', 3);
  for (const action of ['rolesave', 'roledelete', 'rolegive']) await assert.rejects(run(action, { roleId: top.id, userId: member.id, on: true, name: 'x', permissions: [] }, admin), { code: 'outranked' });
  await assert.rejects(run('rolesave', { roleId: guild.id, permissions: ['Administrator'] }), { code: 'everyone_admin' });
  await run('rolegive', { roleId: vip.id, userId: member.id, on: true });
  assert.deepEqual(member.log, [['+', 'VIPs']]);
  await run('roledelete', { roleId: vip.id });
  assert.ok(!guild.roles.cache.has(vip.id));
});

test('every ready-made setup works, twice, in both languages', async () => {
  for (const template of Object.keys(TEMPLATES)) for (const lang of ['en', 'fr']) {
    const { guild, run } = setup();
    const made = await run('template', { template, lang });
    const size = guild.channels.cache.size;
    assert.equal(made.channels + made.categories, size);
    assert.deepEqual(await run('template', { template, lang }), { roles: 0, categories: 0, channels: 0 });
    assert.equal(guild.channels.cache.size, size);
    const staff = guild.channels.cache.find((c) => ['Staff', 'Équipe'].includes(c.name));
    if (staff) for (const c of guild.channels.cache.values()) if (c.id === staff.id || c.parentId === staff.id) assert.equal(readAccess(c).mode, 'private');
  }
  const { guild, run } = setup();
  guild.features = [];
  await run('template', { template: 'community', lang: 'en' });
  assert.ok(!guild.channels.cache.some((c) => [ChannelType.GuildForum, ChannelType.GuildAnnouncement].includes(c.type)));
  await assert.rejects(run('template', { template: 'constructor', lang: 'en' }), /Unknown setup/);
});

test('one button protects the server', async () => {
  const { guild, ctx, run } = setup();
  guild.addRule({ name: 'Other bot', enabled: true, triggerType: 3 }, '2');
  assert.deepEqual((await run('secure')).skipped, ['spam']);
  assert.deepEqual([guild.verificationLevel, guild.explicitContentFilter], [2, 2]);
  const g = readGuard(ctx.settings, guild.id);
  assert.ok(g.raid.on && g.age.on && g.bots.on && !g.raid.kick);
  await assert.rejects(run('guard', { kind: 'raid', on: true, count: 1, seconds: 10 }), /Pick a number/);
  await assert.rejects(run('guard', { kind: '__proto__', on: true }), /Unknown/);
});

test('raids, new accounts and unwanted bots are stopped', async () => {
  const { client, guild, ctx, run } = setup();
  let n = 0;
  const join = async (options) => { n += 1; const m = fakeMember(guild, `60000000000000000${n}`, `u${n}`, options); await onJoin(m, ctx); return m; };
  assert.deepEqual((await join({ created: Date.now() })).log, []); // everything is off
  await run('guard', { kind: 'age', on: true, days: 3, kick: true });
  assert.ok((await join({ created: Date.now() })).log.some(([a]) => a === 'kick'));
  assert.deepEqual((await join()).log, []);
  await run('guard', { kind: 'age', on: false });
  await run('guard', { kind: 'raid', on: true, count: 3, seconds: 10, kick: true });
  const burst = [await join(), await join()];
  assert.equal(guild.paused, false);
  burst.push(await join(), await join());
  assert.equal(guild.paused, true);
  assert.ok(burst.every((m) => m.log.filter(([a]) => a === 'kick').length === 1));
  assert.equal(client.dms.length, 1);
  await run('guard', { kind: 'bots', on: true });
  guild.fetchAuditLogs = async () => ({ entries: { find: (f) => [{ targetId: '600000000000000008', executorId: guild.ownerId }].find(f) } });
  guild.client = client;
  const mine = await join({ bot: true }); const theirs = await join({ bot: true });
  assert.deepEqual([mine.id, mine.log, theirs.log], ['600000000000000008', [], [['kick']]]);
});

test('sign-in with Discord and the join switch', async () => {
  const calls = [];
  const signIn = makeSignIn('1', 'secret', async (url, o) => { calls.push([url, o]); return { ok: true, json: async () => ({ access_token: 'tok', id: '500000000000000001' }) }; });
  assert.equal(await signIn('code', 'https://x/auth/callback'), '500000000000000001');
  assert.equal(calls[0][1].body.get('code'), 'code');
  await assert.rejects(makeSignIn('1', 's', async () => ({ ok: false, status: 401 }))('c', 'u'), /401/);
  const flags = (f) => sees('t', async () => ({ ok: true, json: async () => ({ flags: f }) }));
  assert.deepEqual([await flags(0), await flags(1 << 13), await flags((1 << 15) | (1 << 18)), await flags(1 << 19)], [{ joins: false, messages: false, statuses: false }, { joins: false, messages: false, statuses: true }, { joins: true, messages: true, statuses: false }, { joins: false, messages: true, statuses: false }]);
  assert.equal((await sees('t', async () => { throw new Error('offline'); })).joins, false);
});

test('both languages have the same words', () => {
  assert.deepEqual(Object.keys(words.EN), Object.keys(words.FR));
});

test('the role window sorts every permission of Discord into one category', () => {
  const all = Object.keys(P).filter((p) => p !== 'ManageEmojisAndStickers').sort(); // the old name of ManageGuildExpressions
  assert.deepEqual([...ROLE_PERMS].sort(), all);
  for (const lang of ['en', 'fr']) for (const key of [...ROLE_PERMS.map((p) => `p_${p}`), ...Object.keys(PERM_GROUPS).map((g) => `pg_${g}`)]) assert.ok(words[lang.toUpperCase()][key], `${lang} ${key}`);
});

test('a level ignores what it says nothing about, but not staff permissions', () => {
  assert.deepEqual([levelOf(PRESETS.member), levelOf([...PRESETS.member, 'SendPolls']), levelOf([...PRESETS.member, 'DeafenMembers']), levelOf([...PRESETS.moderator, 'PinMessages']), levelOf(PRESETS.admin), levelOf([])], ['member', 'member', 'custom', 'moderator', 'admin', 'custom']);
});

test('a page from before the new permissions does not take them away', async () => {
  const { guild, run } = setup();
  const role = guild.addRole({ name: 'DJ', permissions: ['Speak', 'UseSoundboard'] }, '78');
  await run('rolesave', { roleId: role.id, name: 'DJ', permissions: ['Connect'] });
  assert.deepEqual(role.permissions.toArray().sort(), ['Connect', 'UseSoundboard']);
  await run('rolesave', { roleId: role.id, name: 'DJ', permissions: ['Connect', 'SendPolls'], shown: ROLE_PERMS });
  assert.deepEqual(role.permissions.toArray().sort(), ['Connect', 'SendPolls']);
});
