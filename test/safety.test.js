import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { readDoor } from '../src/door.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { KEEP_DAYS, sortRemoved } from '../src/removed.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { ChannelType as T, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const DAY = 86_400_000;
function setup(seesJoins = true) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'safe-')); const { client, guild } = fakeClient(); const file = (n, d) => new JsonFile(path.join(dir, n), d);
  const owner = fakeMember(guild, OWNER, 'hakz'); const old = fakeMember(guild, '500000000000000002', 'old'); guild.roles.everyone.permissions.add(P.ViewChannel);
  const settings = file('s.json', {});
  const ctx = { store: new TempStore(path.join(dir, 't.json')), settings, life: file('l.json', {}), cases: file('c.json', []), tiktok: file('k.json', {}), backups: new Backups(path.join(dir, 'b'), settings), by: { id: OWNER, name: 'hakz', member: owner }, seesJoins, keepsData: true, serves: () => true };
  const run = (action, body = {}) => actions[action](guild, body, ctx);
  const idle = async () => { while (ctx.backups.running(guild.id)) await new Promise((r) => { setTimeout(r, 5); }); return ctx.backups.job(guild.id).result; };
  return { dir, client, guild, old, ctx, run, idle };
}
const until = async (f) => { for (let i = 0; i < 200 && !f(); i += 1) await new Promise((r) => { setTimeout(r, 5); }); assert.ok(f()); };

test('the entrance never closes on members Haki cannot see', async () => {
  const { guild, ctx, run } = setup(false); const everyone = guild.roles.everyone; const before = guild.channels.cache.size;
  await assert.rejects(run('door', { captcha: true }), { code: 'door_everyone' });
  assert.ok(everyone.permissions.has(P.ViewChannel)); assert.equal(readDoor(ctx.settings, guild).on, false); assert.equal(guild.channels.cache.size, before);
  // The rest of a setup is still made.
  assert.equal((await run('template', { template: 'friends', lang: 'en', door: true })).doorFailed, true); assert.ok(everyone.permissions.has(P.ViewChannel));
  // With nobody but the owner and Haki, there is nobody to lock out.
  guild.memberCount = 2; await run('door', { captcha: true }); assert.equal(everyone.permissions.has(P.ViewChannel), false);
});

test('a backup brings every setting back, also for channels that were made again', async () => {
  const { guild, old, ctx, run, idle } = setup();
  const make = (name) => guild.channels.create({ name, type: T.GuildText });
  const [hello, help, pick] = [await make('hello'), await make('help'), await make('pick')]; const red = guild.addRole({ name: 'Red' }); const mod = guild.addRole({ name: 'Helper' });
  await run('door', { captcha: true }); await until(() => !readDoor(ctx.settings, guild).adding);
  await run('welcome', { on: true, channelId: hello.id, text: 'Hi {user}' }); await run('desk', { on: true, channelId: help.id, text: '', roleIds: [mod.id] });
  await run('menusave', { channelId: pick.id, title: 'Colors', text: '', one: true, roles: [{ id: red.id, emoji: '' }] });
  ctx.settings.data[guild.id].levels = { on: true, rewards: [{ level: 5, roleId: red.id }] }; ctx.settings.data[guild.id].greeted = true;
  await run('backup'); const [{ id }] = ctx.backups.list(guild.id); assert.equal('greeted' in ctx.backups.get(guild.id, id).data.havi, false);
  // Everything goes, and the entrance with it.
  await run('door', { captcha: false, accept: false }); for (const c of [...guild.channels.cache.values()]) await c.delete(); await red.delete();
  ctx.settings.data[guild.id] = {}; old.roles.cache.clear(); guild.sent.length = 0;
  await run('restore', { id }); const result = await idle(); assert.equal(result.failed, 0, result.names?.join());
  const own = ctx.settings.data[guild.id]; const named = (name) => guild.channels.cache.find((c) => c.name === name).id; const newRed = guild.roles.cache.find((r) => r.name === 'Red').id;
  assert.notEqual(named('hello'), hello.id);
  assert.deepEqual([own.welcome.channelId, own.welcome.text, own.desk.channelId, own.desk.on, own.menus[0].channelId, own.menus[0].roles[0].id], [named('hello'), 'Hi {user}', named('help'), true, named('pick'), newRed]);
  assert.deepEqual(own.levels, { on: true, rewards: [{ level: 5, roleId: newRed }] });
  for (const name of ['help', 'pick']) assert.ok(guild.sent.some(([channel]) => channel === name), `the buttons are back in ${name}`);
  // Whoever is here gets the role before the entrance closes again.
  await until(() => !readDoor(ctx.settings, guild).adding); const door = readDoor(ctx.settings, guild);
  assert.deepEqual([door.on, door.broken], [true, false]); assert.ok(old.roles.cache.has(door.roleId));
});

test('a restore leaves the server open when the entrance would lock people out', async () => {
  const { guild, ctx, run, idle } = setup();
  await run('door', { captcha: true }); await until(() => !readDoor(ctx.settings, guild).adding); await run('backup'); const [{ id }] = ctx.backups.list(guild.id);
  await run('door', { captcha: false, accept: false }); ctx.seesJoins = false;
  await run('restore', { id }); assert.deepEqual((await idle()).names, ['The entrance']);
  assert.ok(guild.roles.everyone.permissions.has(P.ViewChannel)); assert.equal(readDoor(ctx.settings, guild).on, false);
});

test('a server that removed Haki is kept for 30 days, and comes back as it was', async () => {
  const { guild, ctx, run } = setup(); const here = (yes) => () => yes; const now = Date.now();
  await run('style', { style: 'plain' }); await run('backup'); ctx.settings.data[guild.id].greeted = true; ctx.life.data[guild.id] = { people: { 1: { xp: 5 } } }; ctx.cases.data = [{ id: 1, guildId: guild.id }, { id: 1, guildId: '77' }]; ctx.tiktok.data[guild.id] = { access: 'x' };
  assert.deepEqual(sortRemoved(ctx, here(false), now), []);
  assert.deepEqual([ctx.settings.data[guild.id].style, ctx.settings.data[guild.id].greeted, ctx.cases.data.length, ctx.backups.list(guild.id).length], ['plain', undefined, 2, 1]);
  assert.equal(ctx.tiktok.data[guild.id], undefined, 'keys to other accounts go at once');
  sortRemoved(ctx, here(false), now + (KEEP_DAYS - 1) * DAY); assert.ok(ctx.life.data[guild.id]);
  // Coming back starts the count again.
  sortRemoved(ctx, here(true), now + (KEEP_DAYS - 1) * DAY); assert.deepEqual(ctx.settings.data._removed, {});
  sortRemoved(ctx, here(false), now + KEEP_DAYS * DAY); assert.ok(ctx.life.data[guild.id]);
  assert.deepEqual(sortRemoved(ctx, here(false), now + 2 * KEEP_DAYS * DAY).sort(), [guild.id, '77'].sort());
  assert.deepEqual([ctx.settings.data[guild.id], ctx.life.data[guild.id], ctx.cases.data, ctx.backups.saved()], [undefined, undefined, [], []]);
});

test('a damaged file does not stop Haki', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'json-')); const file = path.join(dir, 'a.json'); const quiet = console.error; const said = []; console.error = (m) => said.push(m);
  try {
    const one = new JsonFile(file, {}); one.data.a = 1; one.save(); one.data.a = 2; one.save();
    for (const bad of ['{"a":', '', 'null', '[]']) { fs.writeFileSync(file, bad); assert.deepEqual(new JsonFile(file, {}).data, { a: 2 }, bad); }
    assert.ok(fs.existsSync(`${file}.broken`)); assert.match(said[0], /a\.json was damaged/);
    fs.writeFileSync(file, 'x'); fs.writeFileSync(`${file}.copy`, 'x'); assert.throws(() => new JsonFile(file, {}, { strict: true }), /can't be read/);
    assert.deepEqual(new JsonFile(file, {}).data, {}); assert.deepEqual(new JsonFile(path.join(dir, 'new.json'), []).data, []);
    const store = new TempStore(path.join(dir, 't.json')); store.set('1', { expiresAt: 5 }); fs.writeFileSync(store.file, '{'); assert.equal(new TempStore(store.file).due(6).length, 1);
  } finally { console.error = quiet; }
});

test('unknown addresses get a friendly page, and shared links a picture', async () => {
  const { dir, client, ctx } = setup(); Object.assign(ctx, { online: true, publicUrl: 'https://havi.example', assistant: new Assistant(), sessions: new Sessions(new JsonFile(path.join(dir, 'ss.json'), {})) }); ctx.managers = new Managers(client, ctx);
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  const { server } = startDashboard; const { port } = server.address();
  const ask = (url, method = 'GET', cookie = '') => new Promise((resolve, reject) => { http.request({ port, method, path: url, headers: { host: 'havi.example', cookie } }, (res) => { const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => resolve([res.statusCode, Buffer.concat(parts), res.headers['content-type']])); }).on('error', reject).end(); });
  try {
    const signedIn = `__Host-havi=${ctx.sessions.create(OWNER)}`;
    for (const cookie of ['', signedIn]) { const [status, body, type] = await ask('/nope', 'GET', cookie); assert.equal(status, 404); assert.match(type, /html/); assert.match(String(body), /Lost at sea/); }
    for (const url of ['/api/nope', '/app.js', '/auth/nope']) assert.equal((await ask(url))[0], 401, url);
    assert.deepEqual([(await ask('/', 'HEAD'))[0], (await ask('/', 'HEAD'))[1].length, (await ask('/api/state', 'HEAD'))[0]], [200, 0, 401]);
    const home = String((await ask('/'))[1]); assert.match(home, /og:image" content="https:\/\/havi\.example\/share\.png"/); assert.ok(!home.includes('{address}'));
    const [status, picture, type] = await ask('/share.png'); assert.deepEqual([status, type, picture.subarray(1, 4).toString()], [200, 'image/png', 'PNG']);
    assert.match(String((await ask('/robots.txt'))[1]), /Disallow: \/api\//); assert.equal((await ask('/favicon.ico'))[0], 303);
  } finally { server.close(); for (const w of ctx.backups.waiting.values()) clearTimeout(w.timer); }
});
