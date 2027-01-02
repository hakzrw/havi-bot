import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { Devs, JOBS } from '../src/devs.js';
import { Feed } from '../src/feed.js';
import { JsonFile } from '../src/json-file.js';
import { Logins } from '../src/logins.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { codeAt, TwoFactor } from '../src/two-factor.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const ANA = '500000000000000055'; const LEA = '500000000000000044';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'app-')); const { client, guild } = fakeClient();
const home = fakeClient().guild; Object.assign(home, { id: '20', name: 'Home', ownerId: BOSS, client }); client.guilds.cache.set('20', home); client.application = { owner: { id: BOSS } };
const sent = []; client.users = { send: async (id, m) => { sent.push([id, JSON.stringify(m)]); }, fetch: async (id) => ({ id, username: `u${id.slice(-2)}`, bot: false }) };
const file = (n, d) => new JsonFile(path.join(dir, n), d); const settings = file('s.json', {});
const ctx = { store: new TempStore(path.join(dir, 't.json')), cases: file('c.json', []), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example', dataDir: dir, keepsData: true, sessions: new Sessions(file('sessions.json', {})), backups: new Backups(path.join(dir, 'b'), settings) };
ctx.managers = new Managers(client, ctx); ctx.twoFactor = new TwoFactor(file('two.json', {}), { keepsData: true }); ctx.devs = new Devs(file('devs.json', {}), client, ctx, { keepsData: true });
ctx.feed = new Feed(file('notices.json', {}), '1.0.0'); ctx.logins = new Logins(file('logins.json', {})); ctx.support = new Support(file('support.json', {}), client, ctx);
let port; const logins = {};
before(async () => {
  fakeMember(guild, OWNER, 'hakz'); fakeMember(home, BOSS, 'boss');
  for (const [id, n, job] of [[ANA, 'ana', 'agent'], [LEA, 'lea', 'lead']]) { fakeMember(home, id, n); await ctx.devs.add({ who: n, job, can: JOBS[job].can, level: JOBS[job].level, first: n === 'ana' ? 'Ana' : 'Lea', surname: '' }); logins[id] = ctx.logins.ensure(id, n); }
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 }); port = startDashboard.server.address().port;
});
after(() => { startDashboard.server.closeAllConnections(); startDashboard.server.close(); });
const ask = (method, url, { key, body, more = {} } = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(method === 'POST' ? { 'content-type': 'application/json' } : {}), ...more } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* a page */ } resolve({ status: res.statusCode, json, headers: res.headers }); });
  }); req.on('error', reject); req.end(method === 'POST' ? JSON.stringify(body ?? {}) : undefined);
});
const act = (key, what, body) => ask('POST', `/app/v1/${what}`, { key, body });
const signIn = async (id) => {
  const { json } = await act(null, 'code', { login: logins[id] }); const { code } = ctx.logins.waiting().findLast((x) => x.userId === id);
  return (await act(null, 'enter', { ask: json.ask, code, system: 'Windows' })).json.key;
};
// The open line, and a way to wait for what comes on it.
const line = (key) => new Promise((resolve, reject) => {
  const got = []; const waiting = []; let over = false; let rest = '';
  const req = http.request({ port, path: '/app/v1/line', headers: { host: 'havi.example', authorization: `Bearer ${key}` } }, (res) => {
    if (res.statusCode !== 200) { res.resume(); resolve({ status: res.statusCode }); return; }
    res.on('data', (d) => { rest += d; const parts = rest.split('\n\n'); rest = parts.pop(); for (const p of parts) if (p.startsWith('data: ')) { const x = JSON.parse(p.slice(6)); const w = waiting.shift(); if (w) w(x); else got.push(x); } });
    res.on('close', () => { over = true; for (const w of waiting) w(null); });
    resolve({ next: () => (got.length ? Promise.resolve(got.shift()) : over ? Promise.resolve(null) : new Promise((r) => { waiting.push(r); })), close: () => req.destroy() });
  }); req.on('error', (e) => { if (!over) reject(e); }); req.end();
});
// Changes can arrive in one message or in two.
const until = async (l, fits) => { for (;;) { const x = await l.next(); if (x === null || fits(x)) return x; } };

test('the app signs in with the code from Discord, and its key opens nothing else', async () => {
  const unknown = await act(null, 'code', { login: 'nobody' }); const known = await act(null, 'code', { login: logins[ANA] });
  assert.deepEqual([unknown.status, Object.keys(unknown.json)], [known.status, Object.keys(known.json)]);
  assert.equal((await act(null, 'enter', { ask: known.json.ask, code: '00000000x' })).json.code, 'wrong_otp');
  const key = await signIn(ANA); assert.match(key, /^[\w-]{43}$/); assert.ok(!fs.readFileSync(path.join(dir, 'sessions.json'), 'utf8').includes(key));
  // Not as a cookie, and not at the website's own addresses.
  for (const url of ['/api/state', '/api/support', '/api/sessions']) { assert.equal((await ask('GET', url, { key })).status, 401); assert.equal((await ask('GET', url, { more: { cookie: `__Host-havi=${key}` } })).status, 401); }
  const web = ctx.sessions.create(ANA); assert.equal((await ask('GET', '/app/v1/room?room=team', { key: web })).status, 401); assert.equal((await ask('GET', '/app/v1/room?room=team', { more: { cookie: `__Host-havi=${web}` } })).status, 401);
  // No website gets in, not even with a key, and no form can ask for codes.
  assert.equal((await ask('GET', '/app/v1/room?room=team', { key, more: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await ask('POST', '/app/v1/code', { body: { login: logins[ANA] }, more: { 'content-type': 'text/plain' } })).status, 403);
  assert.equal((await ask('GET', '/app/v1/room?room=team', { key, more: { host: 'evil.example' } })).status, 403);
  assert.equal((await ask('GET', '/app/v2/line', { key })).json.code, 'old_app'); assert.equal((await act(key, 'devadd', { who: 'x' })).status, 404);
  // The website lists it, and can end it.
  const on = ctx.sessions.list(ANA, web).find((x) => x.device === 'Haki app · Windows'); assert.ok(on); ctx.sessions.end(ANA, web, on.id); assert.equal((await ask('GET', '/app/v1/room?room=team', { key })).status, 401);
});

test('the authenticator app works too, and an owner of a server never gets in', async () => {
  const secret = 'A'.repeat(32); ctx.twoFactor.file.data[LEA] = { secret, codes: [], last: 0 };
  assert.equal((await act(null, 'authenticator', { login: logins[LEA], code: '000000x' })).json.code, 'wrong_app');
  const { json } = await act(null, 'authenticator', { login: logins[LEA], code: codeAt(secret, Math.floor(Date.now() / 30_000)), system: '<b>' }); assert.ok(json.key); assert.equal(ctx.sessions.list(LEA)[0].device, 'Haki app');
  assert.equal((await line(ctx.sessions.createApp(OWNER, 'Mac'))).status, 401);
});

test('the line starts with everything, then says only what changed', async () => {
  const key = ctx.sessions.createApp(ANA, 'Windows'); const l = await line(key); const all = await l.next();
  assert.equal(all.first, true); assert.deepEqual(all.tickets, []); assert.ok(all.rooms.some((x) => x.room === 'team')); assert.ok(!all.rooms.some((x) => x.room === 'ch:4')); assert.equal(all.people.length, 3); assert.ok(all.replies.length > 0);
  const { id } = await ctx.support.open({ id: OWNER, name: 'hakz' }, guild, { kind: 'problem', text: 'It broke' });
  const news = await until(l, (x) => x.tickets); assert.equal(news.first, undefined); assert.equal(news.people, undefined); const [x] = news.tickets; assert.equal(news.tickets.length, 1); assert.deepEqual([x.id, x.server, x.fresh, x.messages[0].text], [id, guild.name, true, 'It broke']);
  assert.ok(!JSON.stringify(news).includes(OWNER)); // nobody's Discord id, as on the website
  assert.equal((await act(key, 'answer', { id, text: 'On it!' })).json.ok, true); const after1 = (await until(l, (y) => y.tickets)).tickets[0]; assert.deepEqual([after1.status, after1.assignee, after1.messages.at(-1).mine], ['waiting', ANA, true]);
  // What the team says about the ticket never reaches the person who wrote it.
  await act(key, 'say', { room: `ticket:${id}`, text: 'odd one' }); const talk = await until(l, (y) => y.rooms); assert.equal(talk.rooms[0].room, `ticket:${id}`); assert.equal(talk.tickets, undefined);
  assert.equal((await ask('GET', `/app/v1/room?room=ticket:${id}`, { key })).json.messages[0].text, 'odd one'); assert.ok(!JSON.stringify(ctx.support.listFor(OWNER)).includes('odd one'));
  await act(key, 'shift', { status: 'available' }); assert.equal((await until(l, (y) => y.people)).people.find((p) => p.me).status, 'available');
  await act(key, 'status', { id, status: 'resolved' }); assert.equal((await until(l, (y) => y.tickets)).tickets[0].status, 'resolved'); assert.equal((await act(key, 'answer', { id, text: '' })).json.code, 'empty_text');
  l.close();
});

test('the same rights as on the website', async () => {
  const key = ctx.sessions.createApp(ANA, 'Windows'); ctx.team.say({ id: LEA, name: 'lea' }, { room: 'ch:4', text: 'for leads' });
  assert.equal((await ask('GET', '/app/v1/room?room=ch:4', { key })).status, 404); assert.equal((await act(key, 'say', { room: 'ch:4', text: 'x' })).status, 400);
  assert.equal((await ask('GET', `/app/v1/room?room=dm:${[BOSS, LEA].sort().join(':')}`, { key })).status, 404);
  const { id } = await ctx.support.open({ id: OWNER, name: 'hakz' }, null, { kind: 'question', text: 'Hm?' }); ctx.support.assign({ id: LEA, name: 'lea' }, { id, to: LEA });
  assert.equal((await act(key, 'assign', { id, to: ANA })).json.code, 'not_yours'); assert.equal((await act(key, 'status', { id, status: 'escalated' })).status, 400);
});

test('someone who leaves the team, or signs out, loses the line at once', async () => {
  const one = ctx.sessions.createApp(ANA, 'Windows'); const two = ctx.sessions.createApp(ANA, 'Windows'); const a = await line(one); const b = await line(two); await a.next(); await b.next();
  await act(one, 'out'); assert.equal(await until(a, () => false), null); assert.equal((await act(one, 'here')).status, 401); assert.equal((await act(two, 'here')).status, 200);
  const c = await line(ctx.sessions.createApp(ANA, 'Mac')); await c.next(); const t0 = Date.now(); ctx.sessions.end(ANA, null, ctx.sessions.list(ANA).find((x) => x.device === 'Haki app · Mac').id); assert.equal(await until(c, () => false), null); assert.ok(Date.now() - t0 < 5000); // from the website
  ctx.devs.remove({ id: ANA }); assert.equal(await until(b, () => false), null); assert.equal((await act(two, 'here')).status, 401);
});

test('30 days without the app end its key, and use keeps it', () => {
  const s = new Sessions({ data: {}, save() {}, soon() {} }); const key = s.createApp(ANA, 'Mac'); const own = Object.values(s.file.data)[0]; const DAY = 86_400_000;
  assert.ok(own.expires <= Date.now() + 30 * DAY); own.seen -= DAY; own.expires -= 29.5 * DAY; s.visitApp(key); assert.ok(own.expires > Date.now() + 29 * DAY); own.expires = Date.now() - 1; assert.equal(s.app(key), null); assert.equal(s.user(key), null);
});
