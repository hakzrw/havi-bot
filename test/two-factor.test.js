import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { handleDirectMessage } from '../src/dm.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { codeAt, toBase32, TwoFactor } from '../src/two-factor.js';
import { fakeClient, fakeMember } from './fake-client.js';

const DEVELOPER = '500000000000000077'; const OWNER = '500000000000000001'; const NEW = '500000000000000055';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'two-'));
const { client, guild } = fakeClient(); client.application = { id: '1', owner: { id: DEVELOPER } };
client.users = { send: async () => {}, fetch: async (id) => ({ id, username: 'someone' }) };
const settings = new JsonFile(path.join(dir, 's.json'), {}); const told = [];
const ctx = {
  store: new TempStore(path.join(dir, 't.json')), cases: new JsonFile(path.join(dir, 'c.json'), []), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example', keepsData: true, dataDir: dir,
  sessions: new Sessions(new JsonFile(path.join(dir, 'ss.json'), {})), backups: new Backups(path.join(dir, 'b'), settings),
};
ctx.managers = new Managers(client, ctx);
ctx.twoFactor = new TwoFactor(new JsonFile(path.join(dir, '2.json'), {}), { keepsData: true, tell: async (id, key) => told.push([id, key]) });
ctx.support = new Support(new JsonFile(path.join(dir, 'su.json'), {}), client, ctx);
let port;
before(async () => {
  fakeMember(guild, OWNER, 'hakz');
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, signIn: async (code) => (code === 'good' ? NEW : code === 'owner' ? OWNER : null), port: 0 });
  port = startDashboard.server.address().port;
});
after(() => startDashboard.server.close());
const ask = (method, url, { cookie, body, origin = ctx.publicUrl } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', ...(cookie ? { cookie } : {}), ...(body ? { origin, 'content-type': 'application/json' } : {}) } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* plain */ } resolve({ status: res.statusCode, headers: res.headers, json, cookie: res.headers['set-cookie']?.[0].split(';')[0] }); });
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const link = (id) => ask('POST', '/api/login', { body: { token: ctx.sessions.createLink(id) } });
const discord = async (code) => {
  const start = await ask('GET', '/auth/start'); const state = new URL(start.headers.location).searchParams.get('state');
  return ask('GET', `/auth/callback?code=${code}&state=${state}`, { cookie: start.cookie });
};
const now = () => Math.floor(Date.now() / 30_000);

test('codes match the published examples', () => {
  const secret = toBase32(Buffer.from('12345678901234567890'));
  for (const [seconds, code] of [[59, '287082'], [1111111109, '081804'], [1234567890, '005924'], [20000000000, '353130']]) assert.equal(codeAt(secret, Math.floor(seconds / 30)), code);
});

test('anyone can make an account with Discord, and sees no server that is not theirs', async () => {
  const r = await discord('good');
  assert.equal(r.headers.location, '/');
  const state = (await ask('GET', '/api/state', { cookie: r.cookie })).json;
  assert.deepEqual([state.guilds, state.selected, state.operator, state.address], [[], null, false, null]);
  assert.equal((await ask('POST', `/api/guilds/${guild.id}/category`, { cookie: r.cookie, body: { name: 'x' } })).status, 404);
  assert.equal((await discord('bad')).headers.location, '/login?failed=1');
  assert.equal((await ask('GET', '/auth/callback?code=good&state=wrong', { cookie: '__Host-havi-state=other' })).headers.location, '/login?failed=1');
});

let secret; let codes;
test('with two-factor on, neither way in works without the second code', async () => {
  const first = await link(OWNER); const old = await link(OWNER);
  assert.equal(first.json.second, false);
  secret = (await ask('POST', '/api/two/start', { cookie: first.cookie, body: {} })).json.secret;
  assert.equal((await ask('POST', '/api/two/finish', { cookie: first.cookie, body: { code: '12' } })).json.code, 'wrong_code');
  assert.equal(ctx.twoFactor.on(OWNER), false);
  const done = await ask('POST', '/api/two/finish', { cookie: first.cookie, body: { code: codeAt(secret, now() - 1) } });
  codes = done.json.codes;
  assert.equal(new Set(codes).size, 10);
  assert.ok(!fs.readFileSync(ctx.twoFactor.file.file, 'utf8').includes(codes[0].replaceAll('-', '')));
  assert.equal((await ask('GET', '/api/state', { cookie: old.cookie })).status, 401); // other devices are signed out
  assert.equal((await ask('GET', '/api/state', { cookie: done.cookie })).json.two.on, true);

  for (const way of [await link(OWNER), await discord('owner')]) {
    assert.ok(way.json?.second || way.headers.location === '/login?second=1');
    for (const url of ['/api/state', '/api/support', '/app.js']) assert.equal((await ask('GET', url, { cookie: way.cookie })).status, 401);
    for (const url of [`/api/guilds/${guild.id}/category`, '/api/two/off', '/api/two/keep']) assert.equal((await ask('POST', url, { cookie: way.cookie, body: { name: 'x' } })).status, 401);
  }
  const way = await link(OWNER); const code = codeAt(secret, now());
  assert.equal((await ask('POST', '/api/second', { cookie: way.cookie, body: { code }, origin: 'https://evil.example' })).status, 403);
  assert.equal((await ask('POST', '/api/second', { cookie: way.cookie, body: { code: '000000' } })).json.code, 'wrong_code');
  const inside = await ask('POST', '/api/second', { cookie: way.cookie, body: { code } });
  assert.equal((await ask('GET', '/api/state', { cookie: inside.cookie })).status, 200);
  assert.equal((await ask('POST', '/api/second', { cookie: way.cookie, body: { code } })).status, 401); // the pending session is gone
  const again = await link(OWNER);
  assert.equal((await ask('POST', '/api/second', { cookie: again.cookie, body: { code } })).json.code, 'wrong_code'); // used before
  const recovery = await ask('POST', '/api/second', { cookie: again.cookie, body: { code: codes[0].toLowerCase() } });
  assert.equal(recovery.status, 200);
  assert.deepEqual(told.map(([, k]) => k), ['on', 'recovery']);
  const third = await link(OWNER);
  assert.equal((await ask('POST', '/api/second', { cookie: third.cookie, body: { code: codes[0] } })).json.code, 'wrong_code');
});

test('guessing stops after a few tries', async () => {
  const way = await link(OWNER); let last;
  for (let n = 0; n < 9; n += 1) last = await ask('POST', '/api/second', { cookie: way.cookie, body: { code: 'nope' } });
  assert.equal(last.json.code, 'too_many_codes');
  assert.equal((await ask('POST', '/api/second', { cookie: way.cookie, body: { code: codes[1] } })).json.code, 'too_many_codes');
  ctx.twoFactor.wrong.clear();
});

test('a lost phone takes three days, and can be stopped', async () => {
  const say = async (content) => { const sent = []; await handleDirectMessage({ guildId: null, content, author: { id: OWNER, bot: false, username: 'x' }, channel: { send: async (m) => sent.push(m.content) } }, client, ctx); return sent[0]; };
  assert.match(await say('lost phone'), /three days/);
  assert.equal(ctx.twoFactor.on(OWNER), true);
  assert.match(await say('keep phone'), /stays on/);
  await say('lost phone');
  const way = await link(OWNER);
  await ask('POST', '/api/second', { cookie: way.cookie, body: { code: codes[2] } });
  assert.equal(ctx.twoFactor.status(OWNER).resetAt, null); // signing in stops it too
  await say('lost phone'); ctx.twoFactor.get(OWNER).resetAt = Date.now() - 1;
  assert.equal((await link(OWNER)).json.second, false);
});

test('the portal opens only with two-factor, unless Haki has no storage', async () => {
  const { cookie } = await link(DEVELOPER);
  const closed = (await ask('GET', '/api/support', { cookie })).json;
  assert.deepEqual([closed.locked, closed.servers, closed.health], [true, null, null]);
  assert.equal((await ask('POST', '/api/support/ask', { cookie, body: { guildId: guild.id, reason: 'x' } })).json.code, 'gone');
  const s = (await ask('POST', '/api/two/start', { cookie, body: {} })).json.secret;
  const done = await ask('POST', '/api/two/finish', { cookie, body: { code: codeAt(s, now()) } });
  const open = (await ask('GET', '/api/support', { cookie: done.cookie })).json;
  assert.equal(open.locked, false); assert.equal(open.servers.length, 1);
  const none = new TwoFactor(new JsonFile(path.join(dir, 'none.json'), {}), { keepsData: false });
  assert.equal(none.opensPortal(DEVELOPER), true);
  assert.throws(() => none.start(DEVELOPER, 'x'), { code: 'no_storage' });
});
