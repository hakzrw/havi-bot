import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Assistant } from '../../src/assistant.js';
import { Backups } from '../../src/backups.js';
import { startDashboard } from '../../src/dashboard.js';
import { Devs, JOBS } from '../../src/devs.js';
import { Feed } from '../../src/feed.js';
import { JsonFile } from '../../src/json-file.js';
import { Logins } from '../../src/logins.js';
import { Managers } from '../../src/managers.js';
import { Sessions } from '../../src/sessions.js';
import { TempStore } from '../../src/store.js';
import { Support } from '../../src/support.js';
import { TwoFactor } from '../../src/two-factor.js';
import { hakiDesk } from '../haki.js';
import { Hexi, waitingSince } from '../server.js';
import { WORDS } from '../web/words.js';
import { fakeClient, fakeMember } from '../../test/fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const ANA = '500000000000000055'; const BEN = '500000000000000066'; const LEA = '500000000000000044';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'team-'));
const { client, guild } = fakeClient();
const home = fakeClient().guild; Object.assign(home, { id: '20', name: 'Home', ownerId: BOSS, client }); client.guilds.cache.set('20', home);
client.application = { owner: { id: BOSS } };
const sent = [];
client.users = { send: async (id, m) => { sent.push([id, m.embeds[0].data.title, m.embeds[0].data.description]); }, fetch: async (id) => ({ id, username: `u${id.slice(-2)}`, bot: false }) };
const file = (n, d) => new JsonFile(path.join(dir, n), d);
const settings = file('s.json', {});
const ctx = { store: new TempStore(path.join(dir, 't.json')), cases: file('c.json', []), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example', dataDir: dir, keepsData: true, sessions: new Sessions(file('ss.json', {})), backups: new Backups(path.join(dir, 'b'), settings) };
ctx.managers = new Managers(client, ctx);
ctx.twoFactor = new TwoFactor(file('two.json', {}), { keepsData: true });
ctx.devs = new Devs(file('devs.json', {}), client, ctx, { keepsData: true });
ctx.feed = new Feed(file('n.json', {}), '1.0.0');
ctx.logins = new Logins(file('logins.json', {}));
ctx.support = new Support(file('support.json', { chat: [{ id: 4, userId: BOSS, by: 'boss', title: 'x', text: 'from before', at: 1 }], nextChat: 5 }), client, ctx);
ctx.hexi = new Hexi(file('hexi.json', {}), hakiDesk(client, ctx));
let port; const cookies = {};
before(async () => {
  fakeMember(guild, OWNER, 'hakz'); fakeMember(home, BOSS, 'boss'); for (const [id, n] of [[ANA, 'ana'], [BEN, 'ben'], [LEA, 'lea']]) fakeMember(home, id, n);
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  port = startDashboard.server.address().port;
  for (const id of [BOSS, OWNER, ANA, BEN, LEA]) { ctx.twoFactor.file.data[id] = { secret: 'A'.repeat(32), codes: [], last: 0 }; cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`; }
  for (const [who, job] of [['ana', 'agent'], ['ben', 'senior'], ['lea', 'lead']]) { const r = await post(BOSS, 'devadd', { who, job, can: JOBS[job].can, level: JOBS[job].level }); assert.equal(r.json.name, who); }
  for (const id of [ANA, BEN, LEA]) cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`;
});
after(() => { startDashboard.server.close(); for (const w of ctx.backups.waiting.values()) clearTimeout(w.timer); });
const ask = (who, method, url, body, headers = {}) => new Promise((resolve, reject) => {
  const raw = Buffer.isBuffer(body);
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', cookie: cookies[who] ?? '', ...(body ? { origin: ctx.publicUrl, 'content-type': raw ? 'application/octet-stream' : 'application/json' } : {}), ...headers } }, (res) => {
    const parts = []; res.on('data', (d) => parts.push(d)); res.on('end', () => { const bytes = Buffer.concat(parts); let json = null; try { json = JSON.parse(bytes); } catch { /* a file */ } resolve({ status: res.statusCode, json, bytes, headers: res.headers }); });
  });
  req.on('error', reject); req.end(body && (raw ? body : JSON.stringify(body)));
});
const post = (who, what, body = {}) => ask(who, 'POST', `/api/support/${what}`, body);
const act = (who, what, body = {}) => ask(who, 'POST', `/hexi/api/${what}`, body);
const state = async (who, more = '') => (await ask(who, 'GET', `/hexi/api/state?room=team${more}`)).json;
const write = async (text) => (await post(OWNER, 'open', { kind: 'question', text, guildId: '10' })).json.id;
const one = async (who, id) => (await state(who)).tickets.find((x) => x.id === id);

test('outsiders find nothing, and the team gets in through its own door', async () => {
  for (const url of ['/hexi', '/hexi/app.js', '/hexi/api/state']) assert.equal((await ask(OWNER, 'GET', url)).status, 404, url);
  assert.equal((await ask(OWNER, 'POST', '/hexi/api/set', { id: 1 })).status, 404);
  const out = await ask('nobody', 'GET', '/hexi'); assert.equal(out.status, 303); assert.equal(out.headers.location, '/dev');
  assert.equal((await ask('nobody', 'GET', '/hexi/app.js')).status, 404); assert.equal((await ask('nobody', 'GET', '/hexi/api/state')).status, 401);
  const back = await ask(ANA, 'GET', '/', null, { cookie: `${cookies[ANA]}; __Host-next=1` }); assert.equal(back.headers.location, '/hexi');
  assert.equal((await ask(OWNER, 'GET', '/', null, { cookie: `${cookies[OWNER]}; __Host-next=1` })).status, 200);
  for (const url of ['/hexi', '/hexi/app.js', '/hexi/words.js', '/hexi/style.css', '/hexi/logo.svg', '/hexi/onest.woff2']) assert.equal((await ask(ANA, 'GET', url)).status, 200, url);
  assert.equal((await ask(ANA, 'GET', '/hexi/server.js')).status, 404);
  assert.equal((await ask(ANA, 'POST', '/hexi/api/set', { id: 1, priority: 'high' }, { origin: 'https://evil.example' })).status, 403);
});

test('a ticket has a priority, tags and a time to answer', async () => {
  const id = await write('My members can not see the events channel'); let x = await one(ANA, id);
  assert.equal(x.priority, 'normal'); assert.equal(x.due - x.since, 24 * 3_600_000);
  assert.equal((await act(ANA, 'set', { id, priority: 'soon' })).status, 400);
  await act(ANA, 'set', { id, priority: 'urgent', tags: [' Roles ', 'roles', ''] }); x = await one(BEN, id);
  assert.equal(x.due - x.since, 3_600_000); assert.deepEqual(x.tags, ['roles']);
  await act(ANA, 'reply', { id, text: 'Which role?', status: 'waiting' }); x = await one(BEN, id); assert.equal(x.due, null); assert.equal(x.assignee, ANA);
  await post(OWNER, 'reply', { id, text: 'Regulars' }); x = await one(BEN, id); assert.equal(x.since, x.messages.at(-1).at); // the clock starts again
});
test('the wait starts at the first message without an answer', () => {
  const m = (at, dev = false, auto = false) => ({ at, dev, auto });
  assert.equal(waitingSince({ status: 'open', messages: [m(1), m(2, true, true), m(3)] }), 1);
  assert.equal(waitingSince({ status: 'progress', messages: [m(1), m(2, true), m(3), m(4)] }), 3);
  assert.equal(waitingSince({ status: 'progress', messages: [m(1), m(2, true)] }), null);
  assert.equal(waitingSince({ status: 'resolved', messages: [m(1)] }), null);
});

test('two people do not answer over each other', async () => {
  const id = await write('one more question'); await state(ANA, `&ticket=${id}&writing=1`);
  const x = await one(BEN, id); assert.deepEqual(x.others, [{ name: 'ana', writing: true }]); assert.deepEqual((await one(ANA, id)).others, []);
  await act(ANA, 'reply', { id, text: 'First', status: 'waiting', count: x.messages.length });
  const late = await act(BEN, 'reply', { id, text: 'Second', status: 'waiting', count: x.messages.length }); assert.equal(late.json.code, 'newer');
  assert.equal((await one(BEN, id)).messages.length, x.messages.length + 1);
});

test('staff notes stay inside the team, and an @ calls someone', async () => {
  const id = await write('where is my channel'); sent.length = 0;
  const { json } = await act(ANA, 'note', { id, text: 'hey @ben, and @benjamin' }); await act(ANA, 'note', { id, text: 'mail me at x@bens.example' });
  assert.deepEqual(sent.map((s) => s[0]), [BEN]); assert.match(sent[0][1], /ana mentioned you/);
  assert.equal(JSON.stringify((await ask(OWNER, 'GET', '/api/support')).json).includes('benjamin'), false);
  await act(BEN, 'unnote', { id, note: json.id }); assert.equal((await one(BEN, id)).talk.length, 2); // only the author or the owner
  await act(ANA, 'unnote', { id, note: json.id }); assert.equal((await one(BEN, id)).talk.length, 1);
});

test('a customer page shows a server only to those who may ask to open it', async () => {
  const c = (await state(ANA)).customers.find((x) => x.key === 'g10'); assert.equal(c.server.members > 0, true); assert.ok(c.tickets.length);
  await act(ANA, 'cnote', { key: 'g10', text: 'Likes short answers' }); assert.equal((await act(ANA, 'cnote', { key: 'g99', text: 'x' })).json.code, 'gone');
  ctx.devs.get(ANA).can.servers = false; const less = (await state(ANA)).customers; ctx.devs.get(ANA).can.servers = true;
  assert.equal(less.find((x) => x.key === 'g10').server, null); assert.equal(less.length, 1); assert.equal(less[0].notes[0].text, 'Likes short answers');
  assert.equal(JSON.stringify(await state(ANA)).includes(OWNER), false); // no Discord ID of a customer
  ctx.hexi.tidy((id) => id !== '10'); assert.equal(ctx.hexi.data.customers.g10, undefined);
});

test('saved replies are for leads to change, and the rules for the owner', async () => {
  const body = { title: 'Hi', en: 'Hi {name}', fr: 'Salut {name}' };
  assert.equal((await act(ANA, 'savereply', body)).json.code, 'lead_only'); await act(LEA, 'savereply', body);
  const r = (await state(ANA)).replies.at(-1); assert.equal(r.fr, 'Salut {name}'); await act(LEA, 'savereply', { ...body, reply: r.id, title: 'Hello' }); assert.equal((await state(ANA)).replies.at(-1).title, 'Hello');
  assert.equal((await act(ANA, 'dropreply', { reply: r.id })).status, 400); await act(LEA, 'dropreply', { reply: r.id }); assert.equal((await state(ANA)).replies.length, 3);
  const targets = { urgent: 2, high: 4, normal: 24, low: 72 };
  assert.equal((await act(LEA, 'rules', { targets, auto: true })).status, 400); assert.equal((await act(BOSS, 'rules', { targets: { ...targets, low: 0 }, auto: true })).json.code, 'hours');
  await act(BOSS, 'rules', { targets, auto: false }); const now = await state(BOSS); assert.equal(now.targets.urgent, 2); assert.equal(now.auto, false);
});

test('reports are for leads', async () => {
  assert.equal((await state(ANA)).report, null); const { report } = await state(LEA);
  assert.equal(report.opened.length, ctx.support.data.tickets.length); assert.equal(report.onTime, 100); assert.equal(report.people.find((p) => p.name === 'ana').active, 2);
});

test('a page that knows everything gets a short answer', async () => {
  const { v } = await state(LEA); const again = await state(LEA, `&v=${v}`); assert.deepEqual(again, { v });
});

test('what belongs to a deleted ticket goes with it', async () => {
  const id = await write('short life'); await act(ANA, 'set', { id, priority: 'low' }); ctx.support.data.tickets = ctx.support.data.tickets.filter((x) => x.id !== id); await state(ANA);
  assert.equal(ctx.hexi.data.tickets[id], undefined);
});

test('every word exists in both languages', () => { assert.deepEqual(Object.keys(WORDS.en).sort(), Object.keys(WORDS.fr).sort()); });
