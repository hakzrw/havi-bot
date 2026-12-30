import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Collection } from 'discord.js';
import { Assistant } from '../src/assistant.js';
import { startDashboard } from '../src/dashboard.js';
import { handleDirectMessage } from '../src/dm.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { makeServes, place } from '../src/online.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { fakeClient } from './fake-client.js';

const OWNER = '500000000000000001';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'on-'));
const { client, guild } = fakeClient();
const settings = new JsonFile(path.join(dir, 's.json'), {});
const ctx = {
  store: new TempStore(path.join(dir, 't.json')), cases: new JsonFile(path.join(dir, 'c.json'), []), settings, assistant: new Assistant(),
  sessions: new Sessions(new JsonFile(path.join(dir, 'ss.json'), {})), serves: makeServes(client, settings), online: true, publicUrl: 'https://havi.example',
};
ctx.managers = new Managers(client, ctx);
let port;
before(async () => {
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  port = startDashboard.server.address().port;
});
after(() => startDashboard.server.close());

const ask = (method, url, { headers = {}, body, host = 'havi.example' } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host, ...(body ? { origin: ctx.publicUrl, 'content-type': 'application/json' } : {}), ...headers } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, text }));
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
async function linkFromDm(userId = OWNER) {
  const sent = [];
  await handleDirectMessage({ guildId: null, content: 'dashboard', author: { id: userId, bot: false, username: 'x' }, channel: { send: async (m) => sent.push(m.content) } }, client, ctx);
  return sent[0]?.match(/https:\/\/havi\.example\/login#(\S+)/)?.[1];
}
const signIn = async (token) => (await ask('POST', '/api/login', { body: { token } })).headers['set-cookie']?.[0];

test('strangers see only the welcome and sign-in pages', async () => {
  assert.equal((await ask('GET', '/health', { host: 'healthcheck' })).text, 'ok');
  const front = await ask('GET', '/');
  assert.equal(front.status, 200); assert.match(front.text, /welcome\.js/);
  for (const url of ['/welcome.js', '/welcome-text.js', '/welcome.css', '/lighthouse.svg', '/scene.js', '/faq-text.js']) assert.equal((await ask('GET', url)).status, 200, url);
  assert.equal((await ask('GET', '/invite')).headers.location, 'x');
  const { application } = client; client.application = { ...application, botPublic: false, fetch: async () => {} }; // then only the bot's creator can add it
  assert.equal((await ask('GET', '/invite')).headers.location, '/');
  assert.equal(JSON.parse((await ask('GET', '/api/signin')).text).open, false);
  client.application = application;
  assert.equal((await ask('GET', '/login')).status, 200);
  for (const url of ['/app.js', '/api/state', `/api/guilds/${guild.id}/safety`]) assert.equal((await ask('GET', url)).status, 401);
  for (const url of [`/api/guilds/${guild.id}/create`, '/api/key', '/api/zone', '/api/signout', '/api/update']) assert.equal((await ask('POST', url, { body: {} })).status, 401);
  assert.equal((await ask('GET', '/login', { host: 'evil.example' })).status, 403);
  assert.equal(await signIn('guess'), undefined);
  assert.equal(await linkFromDm('500000000000000009'), undefined);
});

test('the owner signs in once per link, and can sign out everywhere', async () => {
  const token = await linkFromDm();
  assert.equal((await ask('POST', '/api/login', { body: { token }, headers: { origin: 'https://evil.example' } })).status, 403);
  const set = await signIn(token);
  assert.match(set, /^__Host-havi=.*HttpOnly; Secure; SameSite=Lax/);
  assert.equal(await signIn(token), undefined);
  const cookie = set.split(';')[0];
  assert.ok(!fs.readFileSync(ctx.sessions.file.file, 'utf8').includes(cookie.split('=')[1]));
  const state = JSON.parse((await ask('GET', '/api/state', { headers: { cookie } })).text);
  assert.deepEqual([state.guilds.length, state.online], [1, true]);
  assert.equal((await ask('POST', '/api/guilds/10/category', { headers: { cookie, origin: 'https://evil.example' }, body: { name: 'x' } })).status, 403);
  assert.equal((await ask('POST', '/api/guilds/10/category', { headers: { cookie }, body: { name: 'Fun' } })).status, 200);
  assert.equal((await ask('POST', '/api/zone', { headers: { cookie }, body: { zone: 'Nope/Nope' } })).status, 400);
  guild.ownerId = '500000000000000008'; // the server changes hands
  assert.equal(JSON.parse((await ask('GET', '/api/state', { headers: { cookie } })).text).guilds.length, 0);
  assert.equal((await ask('POST', '/api/guilds/10/category', { headers: { cookie }, body: { name: 'x' } })).status, 404);
  guild.ownerId = OWNER;
  await ask('POST', '/api/signout', { headers: { cookie }, body: {} });
  assert.equal((await ask('GET', '/api/state', { headers: { cookie } })).status, 401);
});

test('Haki serves everyone unless it is private', () => {
  const guilds = new Collection([['1', { id: '1', ownerId: 'a' }]]);
  const s = { data: {}, save: () => {} };
  const serves = makeServes({ guilds: { cache: guilds }, application: { owner: { id: 'a' } } }, s, { HAVI_PRIVATE: '1' });
  assert.ok(serves(guilds.get('1')));
  guilds.set('2', { id: '2', ownerId: 'b' }).set('3', { id: '3', ownerId: 'a' });
  assert.deepEqual([...guilds.values()].map(serves), [true, false, true]);
  const mine = makeServes({ guilds: { cache: guilds }, application: { owner: { id: 'b' } } }, { data: {}, save: () => {} }, {});
  assert.deepEqual([...guilds.values()].map(mine), [true, true, true]);
});

test('online data goes to the volume', () => {
  const p = place('/app', { RAILWAY_ENVIRONMENT: 'production', RAILWAY_VOLUME_MOUNT_PATH: '/data', RAILWAY_PUBLIC_DOMAIN: 'h.up.railway.app', PORT: '1' });
  assert.deepEqual([p.dataDir, p.envFile, p.publicUrl, p.keepsData], ['/data', '/data/.env', 'https://h.up.railway.app', true]);
  assert.equal(place('/app', { RAILWAY_ENVIRONMENT: 'production' }).keepsData, false);
  assert.equal(place('/app', {}).online, false);
});
