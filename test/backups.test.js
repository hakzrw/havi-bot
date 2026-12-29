import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { Backups, checkFile, preview, take } from '../src/backups.js';
import { readGroups } from '../src/groups.js';
import { JsonFile } from '../src/json-file.js';
import { TempStore } from '../src/store.js';
import { ChannelType as T, fakeClient } from './fake-client.js';

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bak-'));
  const { client, guild } = fakeClient();
  const settings = new JsonFile(path.join(dir, 's'), {});
  const ctx = { store: new TempStore(path.join(dir, 't')), settings, backups: new Backups(path.join(dir, 'b'), settings), by: { id: guild.ownerId, name: 'hakz' }, keepsData: true };
  const run = (action, body = {}, by = ctx.by) => actions[action](guild, body, { ...ctx, by });
  const idle = async () => { while (ctx.backups.running(guild.id)) await new Promise((r) => { setTimeout(r, 5); }); return ctx.backups.job(guild.id).result; };
  return { dir, client, guild, ctx, run, idle };
}
const shape = (snap) => { // ignores ids and places
  const name = new Map([...snap.roles, ...snap.channels].map((x) => [x.id, x.name]));
  return [snap.channels.map((c) => [c.name, c.type, name.get(c.parentId) ?? null, c.topic, c.slowmode, c.nsfw, c.access.map((o) => [name.get(o.id) ?? o.id, o.allow, o.deny]).sort()]).sort(), snap.roles.map((r) => [r.name, r.color, r.permissions, r.hoist]).sort()];
};

test('a restore brings back deleted and changed channels, roles and permissions', async () => {
  const { guild, ctx, run, idle } = setup();
  await run('template', { template: 'community', lang: 'en' });
  const c = guild.channels.cache.find((x) => x.name.includes('general')); const mod = guild.roles.cache.find((r) => r.name === 'Moderator');
  await run('access', { channelId: c.id, mode: 'private', roleIds: [mod.id] });
  await run('groups', { group: 'staff', roleIds: [mod.id] });
  await run('backup');
  const [{ id }] = ctx.backups.list(guild.id);
  const before = take(guild, ctx.settings);
  await run('roledelete', { roleId: mod.id });
  for (const x of [...guild.channels.cache.values()].slice(0, 6)) await x.delete();
  const left = guild.channels.cache.first(); await left.edit({ name: 'spoiled', permissionOverwrites: [] });
  await guild.channels.create({ name: 'later', type: T.GuildText });
  const plan = await run('backupplan', { id });
  assert.equal(plan.newRoles, 1); assert.equal(plan.extra, 1); assert.ok(plan.newChannels >= 5 && plan.changed >= 1);
  await assert.rejects(run('restore', { id }, { id: '5', name: 'admin' }), { code: 'only_owner' });
  await run('restore', { id });
  await assert.rejects(run('restore', { id }), { code: 'busy' });
  assert.equal((await idle()).failed, 0);
  assert.ok(guild.channels.cache.some((x) => x.name === 'later'));
  await guild.channels.cache.find((x) => x.name === 'later').delete();
  const after = take(guild, ctx.settings);
  assert.deepEqual(shape(after), shape(before));
  assert.deepEqual(after.havi.groups.staff, [guild.roles.cache.find((r) => r.name === 'Moderator').id]);
  // Restoring the old one again finds everything by name and changes nothing.
  assert.deepEqual(preview(guild, before), { newChannels: 0, newRoles: 0, changed: 0, extra: 0 });
  assert.deepEqual(ctx.backups.list(guild.id).map((b) => b.kind), ['auto', 'before', 'hand']);
});

test('automatic backups are made only when something changed, and old ones go', async () => {
  const { dir, guild, ctx, run } = setup();
  const { backups } = ctx;
  assert.ok(backups.check(guild)); assert.equal(backups.check(guild), null);
  await run('create', { name: 'films', emoji: '🎬', type: 'text' });
  const { change } = backups.check(guild);
  assert.deepEqual(change.channels.added, { n: 1, names: [guild.channels.cache.first().name] }); assert.equal(change.settings, false);
  await run('style', { style: 'plain' }); assert.equal(backups.check(guild).change.settings, true);
  await run('backup');
  for (let i = 0; i < 60; i += 1) { guild.name = `n${i}`; backups.check(guild); }
  const kinds = backups.list(guild.id).map((b) => b.kind);
  assert.equal(kinds.filter((k) => k === 'auto').length, 40); assert.equal(kinds.filter((k) => k === 'hand').length, 1);
  const again = new Backups(path.join(dir, 'b'), ctx.settings);
  assert.equal(again.list(guild.id).length, 41); assert.deepEqual(again.saved(), [guild.id]);
  again.forget(guild.id); assert.deepEqual(again.saved(), []);
});

test('a rebuild needs the owner and the name, and leaves a backup', async () => {
  const { client, guild, ctx, run, idle } = setup();
  for (const n of ['a', 'b', 'rules']) await guild.channels.create({ name: n, type: T.GuildText });
  guild.rulesChannelId = guild.channels.cache.find((c) => c.name === 'rules').id;
  const body = { template: 'gaming', lang: 'en', confirm: guild.name };
  await assert.rejects(run('rebuild', body, { id: '5', name: 'admin' }), { code: 'only_owner' });
  await assert.rejects(run('rebuild', { ...body, confirm: 'x' }), { code: 'confirm_name' });
  await assert.rejects(run('rebuild', { ...body, template: 'constructor' }), /Unknown setup/);
  client.users.send = async () => { throw new Error('closed'); }; ctx.keepsData = false;
  await assert.rejects(run('rebuild', body), { code: 'no_copy' });
  assert.equal(guild.channels.cache.size, 3);
  client.users.send = async (id, m) => client.dms.push([id, m]);
  await run('rebuild', body);
  const result = await idle();
  assert.deepEqual([result.deleted, result.kept, result.names], [2, 1, ['rules']]);
  assert.ok(!guild.channels.cache.some((c) => ['a', 'b'].includes(c.name)) && result.built > 5);
  const file = JSON.parse(client.dms[0][1].files[0].attachment);
  assert.deepEqual(file.channels.map((c) => c.name), ['a', 'b', 'rules']);
  // The file works as a backup of its own.
  const { id } = await run('backupadd', { file });
  await run('restore', { id }); assert.equal((await idle()).made, 2);
  await run('rebuild', { template: 'empty', lang: 'fr', confirm: guild.name }); await idle();
  assert.equal(guild.channels.cache.size, 2);
});

test('a backup file is checked', () => {
  const { guild, ctx } = setup();
  const good = JSON.parse(JSON.stringify(take(guild, ctx.settings)));
  assert.ok(checkFile(good));
  assert.equal(checkFile({ ...good, havi: { guard: { raid: 1 } } }).havi.guard, undefined);
  const channel = { id: '5', name: 'a', type: 0, parentId: null, position: 0, topic: '', nsfw: false, slowmode: 0, access: [] };
  assert.equal(checkFile({ ...good, channels: [channel] }).channels.length, 1);
  for (const bad of [null, {}, [], { ...good, v: 2 }, { ...good, roles: 'x' }, { ...good, channels: [{ ...channel, type: 99 }] }, { ...good, channels: [{ ...channel, access: [{ id: 'x', allow: '1', deny: '0' }] }] }, { ...good, havi: { groups: { __proto__x: [] } } }]) assert.throws(() => checkFile(bad), { code: 'bad_file' });
});

test('role groups are guessed, chosen, and filled with default roles', async () => {
  const { guild, ctx, run } = setup();
  const mods = guild.addRole({ name: '🔨 Mods' }); const own = guild.addRole({ name: 'Captain' });
  assert.deepEqual(readGroups(guild, ctx.settings).moderator, [mods.id]);
  await run('groups', { group: 'moderator', roleIds: [mods.id, own.id] });
  assert.deepEqual(readGroups(guild, ctx.settings).moderator, [mods.id, own.id]);
  await assert.rejects(run('groups', { group: '__proto__', roleIds: [] }), /Unknown group/);
  const all = ['owner', 'admin', 'staff', 'event', 'moderator', 'trial', 'member'];
  assert.deepEqual(await run('defaultroles', { groups: all, lang: 'en' }), { made: 6, given: true });
  assert.equal(guild.ownerRole, 'hakz'); assert.ok(guild.roles.cache.some((r) => r.name === 'hakz' && !r.permissions.has(P.Administrator)));
  assert.equal((await run('defaultroles', { groups: all, lang: 'en' })).made, 0);
  const g = readGroups(guild, ctx.settings); assert.ok(all.every((k) => g[k].length));
  // One change reaches every role of the group.
  const { channelId } = await run('create', { name: 'plans', emoji: '📅', type: 'text', private: true, roleIds: [...g.staff, ...g.event] });
  const c = guild.channels.cache.get(channelId);
  assert.ok(c.permissionOverwrites.cache.get(g.staff[0]).allow.has(P.ViewChannel) && c.permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel));
  await run('perms', { channelId, roleIds: g.moderator, changes: { AttachFiles: false, SendMessages: true } });
  for (const id of g.moderator) assert.ok(c.permissionOverwrites.cache.get(id).deny.has(P.AttachFiles) && c.permissionOverwrites.cache.get(id).allow.has(P.SendMessages));
  assert.ok(c.permissionOverwrites.cache.get(g.event[0]).allow.has(P.ViewChannel));
});
