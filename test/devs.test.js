import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { Devs } from '../src/devs.js';
import { handleDirectMessage } from '../src/dm.js';
import { Health } from '../src/health.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { TwoFactor } from '../src/two-factor.js';
import { newsMessage, featuresMessage } from '../src/whats-new.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const HELPER = '500000000000000055'; const OTHER = '500000000000000066';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-'));
const { client, guild } = fakeClient();
const home = fakeClient().guild; Object.assign(home, { id: '20', name: 'Home', ownerId: BOSS, client }); client.guilds.cache.set('20', home);
client.application = { owner: { id: BOSS } };
const sent = [];
client.users = { send: async (id, m) => { sent.push([id, m.embeds[0].data.title]); }, fetch: async (id) => ({ id, username: `u${id.slice(-2)}`, bot: false }) };
const file = (n, d) => new JsonFile(path.join(dir, n), d);
const settings = file('s.json', {});
const ctx = { store: new TempStore(path.join(dir, 't.json')), cases: file('c.json', []), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example', dataDir: dir, keepsData: true, sessions: new Sessions(file('ss.json', {})), backups: new Backups(path.join(dir, 'b'), settings) };
ctx.managers = new Managers(client, ctx);
ctx.twoFactor = new TwoFactor(file('two.json', {}), { keepsData: true });
ctx.devs = new Devs(file('devs.json', {}), client, ctx, { keepsData: true });
ctx.support = new Support(file('support.json', {}), client, ctx);
ctx.health = new Health(file('e.json', []), ctx);
let port; const cookies = {};
const lock = (id) => { ctx.twoFactor.file.data[id] = { secret: 'A'.repeat(32), codes: [], last: 0 }; };
before(async () => {
  fakeMember(guild, OWNER, 'hakz'); fakeMember(home, BOSS, 'boss'); fakeMember(home, HELPER, 'alex'); lock(BOSS);
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  port = startDashboard.server.address().port;
  for (const id of [BOSS, OWNER, HELPER, OTHER]) cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`;
});
after(() => { startDashboard.server.close(); for (const w of ctx.backups.waiting.values()) clearTimeout(w.timer); });
const ask = (who, method, url, body) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', cookie: cookies[who] ?? '', ...(body ? { origin: ctx.publicUrl, 'content-type': 'application/json' } : {}) } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* a page */ } resolve({ status: res.statusCode, json, headers: res.headers }); });
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const post = (who, what, body = {}) => ask(who, 'POST', `/api/support/${what}`, body);
const see = async (who) => (await ask(who, 'GET', '/api/support')).json;
const team = async (who) => (await ask(who, 'GET', '/api/state')).json.team;

test('only the person who runs Havi adds devs, and a new dev sees nothing before two-factor', async () => {
  await post(OWNER, 'open', { kind: 'problem', text: 'help', guildId: '10' });
  for (const who of [OWNER, HELPER, OTHER]) assert.equal((await post(who, 'devadd', { who: who, can: { servers: true } })).status, 403);
  assert.equal(await team(HELPER), null);
  assert.equal((await post(BOSS, 'devadd', { who: 'nobody_here' })).json.code, 'no_person');
  assert.equal((await post(BOSS, 'devadd', { who: BOSS })).json.code, 'is_dev');
  const added = (await post(BOSS, 'devadd', { who: '@Alex', can: { everything: true } })).json;
  assert.deepEqual([added.name, added.told, sent.at(-1)[0]], ['alex', true, HELPER]);
  assert.equal((await post(BOSS, 'devadd', { who: HELPER })).json.code, 'is_dev');
  const early = await see(HELPER);
  assert.deepEqual([early.locked, early.dev, early.tickets, early.servers, early.health, early.devs], [true, false, [], null, null, null]);
  assert.equal((await post(HELPER, 'reply', { id: 1, text: 'x' })).json.code, 'gone');
  lock(HELPER);
});

test('a dev answers tickets and gets nothing else', async () => {
  const mine = await see(HELPER);
  assert.deepEqual([mine.locked, mine.dev, mine.tickets.length, mine.servers, mine.health, mine.devs], [false, true, 1, null, null, null]);
  assert.deepEqual(await team(HELPER), { boss: false, servers: false, status: false });
  await post(HELPER, 'reply', { id: 1, text: 'On it' });
  assert.equal((await see(OWNER)).tickets[0].messages[1].by, 'Havi Dev'); // the person sees the team
  assert.ok(!JSON.stringify(await see(OWNER)).includes('alex'));
  assert.equal((await see(BOSS)).tickets[0].messages[1].by, 'Havi Dev (alex)');
  sent.length = 0; await post(OWNER, 'reply', { id: 1, text: 'thanks' });
  assert.deepEqual(sent.map((x) => x[0]).sort(), [HELPER, BOSS]);
  assert.equal((await post(HELPER, 'ask', { guildId: '10', reason: 'hm' })).json.code, 'gone');
  for (const [what, body] of [['clearerrors', {}], ['devadd', { who: OTHER }], ['devchange', { id: HELPER, can: { servers: true } }], ['devremove', { id: HELPER }]]) assert.equal((await post(HELPER, what, body)).status, 403, what);
  for (const url of ['/api/key', '/api/update']) assert.equal((await ask(HELPER, 'POST', url, {})).status, 403);
  assert.equal((await ask(HELPER, 'POST', '/api/guilds/10/category', { name: 'x' })).status, 404);
});

test('a dev who may open servers still needs that server to say yes, and loses it at once', async () => {
  await post(BOSS, 'devchange', { id: HELPER, can: { servers: true, status: true } });
  const mine = await see(HELPER);
  assert.ok(mine.servers.length === 2 && mine.health && mine.devs === null);
  await post(HELPER, 'ask', { guildId: '10', reason: 'fix roles' });
  assert.match(sent.at(-1)[1], /^Havi Dev \(alex\) asks/);
  const make = (who, name) => ask(who, 'POST', '/api/guilds/10/category', { name });
  assert.equal((await make(HELPER, 'x')).status, 404);
  sent.length = 0; await ask(OWNER, 'POST', '/api/guilds/10/allow', { days: 1, backup: true });
  assert.equal(sent[0][0], HELPER);
  assert.equal((await make(HELPER, 'Fixed')).status, 200);
  assert.equal(ctx.support.forGuild(guild).log[0].who, 'Havi Dev (alex)');
  // Another dev did not ask, so they stay out.
  await post(BOSS, 'devadd', { who: OTHER, can: { servers: true } }); lock(OTHER);
  assert.equal((await make(OTHER, 'y')).status, 404);
  await post(BOSS, 'devchange', { id: HELPER, can: {} });
  assert.equal((await make(HELPER, 'z')).status, 404);
  assert.equal(ctx.support.record('10').status, 'ended');
  const { log } = (await see(BOSS)).devs;
  assert.deepEqual(log.filter((l) => l.by === 'alex').map((l) => l.what), ['changed', 'did', 'ask', 'changed', 'reply', 'joined']);
  await post(BOSS, 'devremove', { id: HELPER });
  const gone = await see(HELPER);
  assert.deepEqual([gone.dev, gone.locked, gone.tickets], [false, false, []]);
  assert.equal(await team(HELPER), null);
});

test('the team has its own sign-in page and link', async () => {
  assert.equal((await ask('nobody', 'GET', '/dev')).status, 200);
  assert.equal((await ask(BOSS, 'GET', '/dev')).headers.location, '/?page=dev');
  const link = async (id) => { const out = []; await handleDirectMessage({ guildId: null, content: 'dashboard', author: { id, bot: false, username: 'x' }, channel: { send: async (m) => out.push(m.content) } }, client, ctx); return out[0]; };
  assert.match(await link(BOSS), /\/dev#/); assert.match(await link(OWNER), /\/login#/);
  assert.match(await link(OTHER), /\/dev#/); // a dev without a server
  assert.equal(await link(HELPER), undefined); // removed
});

test('only the owner hears about the dev news', () => {
  assert.match(JSON.stringify(newsMessage({ owner: true }).embeds), /Just for you/);
  for (const m of [newsMessage(), featuresMessage()]) assert.ok(!/dev account|Just for you/i.test(JSON.stringify(m.embeds)));
});
