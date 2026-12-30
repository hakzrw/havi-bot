import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { startDashboard } from '../src/dashboard.js';
import { Assistant } from '../src/assistant.js';
import { Managers } from '../src/managers.js';
import { JsonFile } from '../src/json-file.js';
import { TempStore } from '../src/store.js';
import { ChannelType, fakeClient } from './fake-client.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-'));
const { client, guild } = fakeClient();
const store = new TempStore(path.join(dir, 't.json'));
const ctx = { store, cases: new JsonFile(path.join(dir, 'c.json'), []), settings: new JsonFile(path.join(dir, 's.json'), {}), assistant: new Assistant(), serves: () => true };
let origin; let cookie; let link;

ctx.managers = new Managers(client, ctx);
ctx.settings.data._home = guild.id;

before(async () => {
  link = await startDashboard({ client, ctx, invite: () => 'https://discord.com/invite', saveKey: () => {}, updates: { version: '1.0.0', on: true, check: async () => null }, dataDir: dir, port: 0 });
  origin = new URL(link).origin;
  cookie = (await fetch(link, { redirect: 'manual' })).headers.get('set-cookie').split(';')[0];
});
after(() => startDashboard.server.close());

const post = (action, body, headers = {}) => fetch(`${origin}/api/guilds/10/${action}`, {
  method: 'POST', body: JSON.stringify(body), headers: { cookie, origin, 'content-type': 'application/json', ...headers },
});
const named = (name) => guild.channels.cache.find((c) => c.name === name);

test('strangers are kept out', async () => {
  assert.equal((await fetch(`${origin}/`)).status, 401);
  assert.equal((await fetch(`${origin}/api/state`)).status, 401);
  assert.equal((await fetch(`${origin}/?key=${'0'.repeat(48)}`)).status, 401);
  assert.equal((await post('category', { name: 'x' }, { cookie: '' })).status, 401);
  assert.equal((await post('category', { name: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('category', { name: 'x' }, { 'content-type': 'text/plain' })).status, 403);
  const status = await new Promise((resolve) => {
    http.get(`${origin}/api/state`, { headers: { cookie, host: 'evil.example' } }, (r) => { r.resume(); resolve(r.statusCode); });
  });
  assert.equal(status, 403);
  assert.equal(guild.channels.cache.size, 0);
  assert.equal(startDashboard.server.address().address, '127.0.0.1');
});

test('every file the page asks for is there', async () => {
  const page = await (await fetch(`${origin}/`, { headers: { cookie } })).text(); const files = [...page.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(files.includes('/app.css')); for (const f of files) assert.equal((await fetch(`${origin}${f}`, { headers: { cookie } })).status, 200, f);
});

test('channels can be created, edited, locked and deleted', async () => {
  await post('category', { name: 'Fun' });
  const categoryId = named('Fun').id;
  assert.equal((await post('create', { name: 'Movie Night', emoji: '🎬', type: 'text', categoryId, private: true })).status, 200);
  const c = named('├・🎬・movie-night');
  assert.equal(c.parentId, categoryId);
  await post('lock', { channelId: c.id });
  let state = await (await fetch(`${origin}/api/state`, { headers: { cookie } })).json();
  assert.deepEqual([state.guilds[0].channels[0].locked, state.guilds[0].channels[0].private], [true, true]);
  await post('unlock', { channelId: c.id });
  await post('edit', { channelId: c.id, name: 'cinema', emoji: '🍿', topic: 'Films', categoryId: '' });
  assert.deepEqual([c.name, c.topic, c.parentId], ['├・🍿・cinema', 'Films', null]);
  await post('delete', { channelId: c.id });
  state = await (await fetch(`${origin}/api/state`, { headers: { cookie } })).json();
  assert.equal(state.guilds[0].channels.length, 0);
});

test('an old name is only reformatted when it is changed', async () => {
  const c = await guild.channels.create({ name: 'general', type: ChannelType.GuildText });
  assert.equal((await post('edit', { channelId: c.id, name: 'general', emoji: '', topic: 'Hi', categoryId: '' })).status, 200);
  assert.deepEqual([c.name, c.topic], ['general', 'Hi']);
  const bad = await post('edit', { channelId: c.id, name: 'general chat', emoji: '', topic: 'Hi', categoryId: '' });
  assert.equal((await bad.json()).code, 'one_emoji');
});

test('timers and announcements', async () => {
  const past = await post('create', { name: 'x', emoji: '🎂', expiresAt: Date.now() - 1 });
  assert.equal((await past.json()).code, 'bad_time');
  await post('create', { name: 'bday', emoji: '🎂', expiresAt: Date.now() + 1e6, ending: 'delete' });
  const c = named('├・🎂・bday');
  assert.equal(store.get(c.id).action, 'delete');
  await post('keep', { channelId: c.id });
  assert.equal(store.get(c.id), undefined);
  assert.equal((await (await post('timer', { channelId: c.id, expiresAt: Date.now() - 1 })).json()).code, 'bad_time');
  const at = Date.now() + 1e6;
  assert.equal((await post('timer', { channelId: c.id, expiresAt: at, ending: 'lock' })).status, 200);
  assert.deepEqual(store.get(c.id), { expiresAt: at, action: 'lock' });
  await post('keep', { channelId: c.id });
  await post('announce', { channelId: c.id, text: 'Hello', ping: 'everyone' });
  assert.deepEqual(guild.sent.at(-1), [c.name, { content: '@everyone\nHello', allowedMentions: { parse: ['everyone'] } }]);
  assert.equal((await (await post('announce', { channelId: c.id, text: ' ' })).json()).code, 'empty_text');
  assert.equal((await post('announce', { channelId: c.id, text: 'x'.repeat(1981) })).status, 400);
});

test('the key page refuses strangers and nonsense', async () => {
  const send = (body, headers) => fetch(`${origin}/api/key`, { method: 'POST', body: JSON.stringify(body), headers: { cookie, origin, 'content-type': 'application/json', ...headers } });
  assert.equal((await send({ key: 'x' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await (await send({ key: 'sk-ant-a\nDISCORD_TOKEN=x' })).json()).code, 'bad_key');
});

test('hidden channels are marked and safety data loads', async () => {
  const c = await guild.channels.create({ name: 'secret', type: ChannelType.GuildText });
  c.permissionsFor = () => ({ has: () => false });
  const state = await (await fetch(`${origin}/api/state`, { headers: { cookie } })).json();
  assert.equal(state.guilds[0].channels.find((x) => x.name === 'secret').hidden, true);
  const safety = await (await fetch(`${origin}/api/guilds/10/safety`, { headers: { cookie } })).json();
  assert.equal(safety.automod.features.spam.on, false);
});

test('the pictures of the cards are only for people who are signed in', async () => {
  const card = (kind, headers) => fetch(`${origin}/api/guilds/10/card/${kind}`, { headers });
  assert.equal((await card('level', {})).status, 401);
  for (const kind of ['level', 'welcome']) { const res = await card(kind, { cookie }); assert.equal(res.status, 200); assert.equal(res.headers.get('content-type'), 'image/png'); }
  assert.equal((await card('other', { cookie })).status, 404);
});
