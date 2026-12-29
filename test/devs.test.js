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
import { Feed } from '../src/feed.js';
import { Health } from '../src/health.js';
import { JsonFile } from '../src/json-file.js';
import { Logins } from '../src/logins.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { TwoFactor } from '../src/two-factor.js';
import { featuresMessage, NEWS, newsMessage } from '../src/whats-new.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const HELPER = '500000000000000055'; const OTHER = '500000000000000066';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-'));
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

test('only the person who runs Haki adds devs, and a new dev sees nothing before two-factor', async () => {
  await post(OWNER, 'open', { kind: 'problem', text: 'help', guildId: '10' });
  for (const who of [OWNER, HELPER, OTHER]) assert.equal((await post(who, 'devadd', { who: who, can: { servers: true } })).status, 403);
  assert.equal(await team(HELPER), null);
  assert.equal((await post(BOSS, 'devadd', { who: 'nobody_here' })).json.code, 'no_person');
  assert.equal((await post(BOSS, 'devadd', { who: BOSS })).json.code, 'is_dev');
  const added = (await post(BOSS, 'devadd', { who: '@Alex', can: { everything: true } })).json;
  assert.deepEqual([added.name, added.told, sent.at(-1)[0]], ['alex', true, HELPER]);
  assert.equal((await post(BOSS, 'devadd', { who: HELPER })).json.code, 'is_dev');
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  const early = await see(HELPER);
  assert.deepEqual([early.locked, early.dev, early.tickets, early.servers, early.health, early.devs], [true, false, [], null, null, null]);
  assert.equal((await post(HELPER, 'reply', { id: 1, text: 'x' })).json.code, 'gone');
  // The welcome message holds the login, and signs out whoever was in.
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  lock(HELPER);
});

test('a dev answers tickets and gets nothing else', async () => {
  const mine = await see(HELPER);
  assert.deepEqual([mine.locked, mine.dev, mine.tickets.length, mine.servers, mine.health, mine.devs], [false, true, 1, null, null, null]);
  const { login, ...rights } = await team(HELPER);
  assert.equal(login.login, 'alex@haki.team');
  assert.deepEqual(rights, { boss: false, servers: false, status: false, ai: false, lead: false, level: 'basic', unread: 0 });
  await post(HELPER, 'reply', { id: 1, text: 'On it' });
  assert.equal((await see(OWNER)).tickets[0].messages[2].by, 'alex');
  await post(BOSS, 'devchange', { id: HELPER, can: {}, shown: 'Alex', title: 'Support' });
  await post(HELPER, 'reply', { id: 1, text: 'Still on it', status: 'progress' });
  const { by, title } = (await see(OWNER)).tickets[0].messages[3]; assert.deepEqual([by, title], ['Alex', 'Support']);
  assert.equal((await see(OWNER)).tickets[0].status, 'progress');
  // Escalating: the owner hears why, the person only that it happened.
  assert.equal((await post(OWNER, 'escalate', { id: 1, note: 'x' })).json.code, 'gone');
  assert.equal((await post(HELPER, 'status', { id: 1, status: 'escalated' })).status, 400);
  sent.length = 0; assert.equal((await post(HELPER, 'escalate', { id: 1, note: 'Needs a secret look' })).json.told, true);
  assert.deepEqual(sent.map((x) => x[0]), [BOSS, OWNER]); assert.match(sent[0][2], /secret look/); assert.doesNotMatch(sent[1][2], /secret look/);
  assert.ok(!JSON.stringify(await see(OWNER)).includes('secret look'));
  await post(HELPER, 'reply', { id: 1, text: 'hold on' }); assert.equal((await see(OWNER)).tickets[0].status, 'escalated'); // stays with the owner
  assert.equal((await post(HELPER, 'profile', { name: 'Boss', title: 'Owner' })).status, 403);
  await post(BOSS, 'profile', { name: 'Hakz', title: 'Founder' });
  await post(BOSS, 'reply', { id: 1, text: 'Hi' });
  assert.deepEqual([(await see(OWNER)).tickets[0].messages.at(-1).by, (await see(OWNER)).tickets[0].status], ['Hakz', 'waiting']);
  sent.length = 0; await post(OWNER, 'reply', { id: 1, text: 'thanks' });
  assert.deepEqual(sent.map((x) => x[0]), [BOSS]); // it was escalated, so it is theirs now
  assert.equal((await post(HELPER, 'ask', { guildId: '10', reason: 'hm' })).json.code, 'gone');
  for (const [what, body] of [['clearerrors', {}], ['devadd', { who: OTHER }], ['devchange', { id: HELPER, can: { servers: true } }], ['devremove', { id: HELPER }]]) assert.equal((await post(HELPER, what, body)).status, 403, what);
  for (const url of ['/api/key', '/api/update']) assert.equal((await ask(HELPER, 'POST', url, {})).status, 403);
  assert.equal((await ask(HELPER, 'POST', '/api/guilds/10/category', { name: 'x' })).status, 404);
});

test('a dev who may open servers still needs that server to say yes, and loses it at once', async () => {
  await post(BOSS, 'devchange', { id: HELPER, can: { servers: true, status: true }, level: 'senior' });
  const mine = await see(HELPER);
  assert.ok(mine.servers.length === 2 && mine.health && mine.devs === null);
  // First the person who runs Haki says yes, and only then the server hears about it.
  assert.equal((await post(HELPER, 'ask', { guildId: '10', reason: 'fix roles', level: 'full' })).json.code, 'reach_high');
  sent.length = 0; assert.equal((await post(HELPER, 'ask', { guildId: '10', reason: 'fix roles', level: 'senior' })).json.review, true);
  assert.deepEqual(sent.map((x) => x[0]), [BOSS]); assert.equal(ctx.support.record('10'), null);
  assert.equal((await post(HELPER, 'ask', { guildId: '10', reason: 'again' })).json.code, 'asked');
  const [{ id }] = (await see(BOSS)).reviews;
  assert.equal((await post(HELPER, 'review', { id, ok: true })).json.code, 'gone');
  await post(BOSS, 'review', { id, ok: true });
  assert.match(sent.at(-1)[1], /^Haki Dev \(alex\) asks/);
  const make = (who, name) => ask(who, 'POST', '/api/guilds/10/category', { name });
  assert.equal((await make(HELPER, 'x')).status, 404);
  sent.length = 0; await ask(OWNER, 'POST', '/api/guilds/10/allow', { days: 1, backup: true, agreed: true });
  assert.equal(sent[0][0], HELPER);
  assert.equal((await make(HELPER, 'Fixed')).status, 200);
  assert.equal(ctx.support.forGuild(guild).log[0].who, 'Haki Dev (alex)');
  // Another dev did not ask, so they stay out.
  await post(BOSS, 'devadd', { who: OTHER, can: { servers: true } }); lock(OTHER); cookies[OTHER] = `__Host-havi=${ctx.sessions.create(OTHER)}`;
  assert.equal((await make(OTHER, 'y')).status, 404);
  await post(BOSS, 'devchange', { id: HELPER, can: {} });
  assert.equal((await make(HELPER, 'z')).status, 404);
  assert.equal(ctx.support.record('10').status, 'ended');
  const { log } = (await see(BOSS)).devs;
  assert.deepEqual(log.filter((l) => l.by === 'alex').map((l) => l.what), ['changed', 'did', 'ask', 'changed', 'reply', 'escalate', 'reply', 'changed', 'reply', 'joined']);
  await post(BOSS, 'devremove', { id: HELPER });
  assert.equal((await ask(HELPER, 'GET', '/api/state')).status, 401); // signed out
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  const gone = await see(HELPER);
  assert.deepEqual([gone.dev, gone.locked, gone.tickets], [false, false, []]);
  assert.equal(await team(HELPER), null);
});

test('the team chat is for the team, and reaches the others as a notification', async () => {
  for (const who of [OWNER, HELPER]) { assert.equal((await post(who, 'say', { text: 'hi' })).json.code, 'gone'); assert.equal((await see(who)).chat, null); }
  await post(BOSS, 'say', { text: 'Noted' }); await post(OTHER, 'say', { text: 'Secret plan' });
  assert.deepEqual((await see(OTHER)).chat.filter((x) => !x.kind).map((x) => [x.text, x.mine]), [['Noted', false], ['Secret plan', true]]);
  const notices = async (who) => (await ask(who, 'GET', '/api/state')).json.notices;
  assert.ok((await notices(BOSS)).some((x) => x.kind === 'team_message' && !x.read));
  assert.ok(!JSON.stringify(await notices(BOSS)).includes('Secret plan'));
  assert.ok(!(await notices(OWNER)).some((x) => x.kind === 'team_message'));
  await ask(BOSS, 'POST', '/api/notices/read', { kind: 'team_message' });
  assert.ok((await notices(BOSS)).filter((x) => x.kind === 'team_message').every((x) => x.read));
  const said = async () => (await see(BOSS)).chat.filter((x) => !x.kind); const [b, a] = await said();
  await post(OTHER, 'unsay', { id: b.id }); assert.equal((await said()).length, 2); // not theirs
  await post(BOSS, 'unsay', { id: a.id }); assert.deepEqual((await said()).map((x) => x.text), ['Noted']);
  assert.ok((await notices(OWNER)).some((x) => x.kind === 'ticket_reply') && (await notices(OWNER)).some((x) => x.kind === 'access_asked'));
});

test('the team has its own sign-in page and link', async () => {
  assert.equal((await ask('nobody', 'GET', '/dev')).status, 200);
  assert.equal((await ask(BOSS, 'GET', '/dev')).headers.location, '/?page=dev');
  const link = async (id) => { const out = []; await handleDirectMessage({ guildId: null, content: 'dashboard', author: { id, bot: false, username: 'x' }, channel: { send: async (m) => out.push(m.content) } }, client, ctx); return out[0]; };
  for (const url of ['/faq', '/faq.js', '/faq-text.js', '/tickets']) assert.equal((await ask('nobody', 'GET', url)).status, 200, url);
  assert.equal((await ask(OWNER, 'GET', '/tickets')).headers.location, '/?page=support');
  assert.match(await link(BOSS), /\/dev#/); assert.match(await link(OWNER), /\/login#/);
  assert.match(await link(OTHER), /\/dev#/); // a dev without a server
  assert.equal(await link(HELPER), undefined); // removed
});

test('the team signs in with a password, which lasts a month', async () => {
  const LEE = '500000000000000044'; fakeMember(home, LEE, 'lee');
  const read = () => { const [id, , text] = sent.at(-1); assert.equal(id, LEE); return { login: text.match(/`(\S+@haki\.team)`/)[1], password: text.match(/\|\|`(\S+)`\|\|/)[1] }; };
  const enter = async (body, url = '/api/devlogin') => { const r = await ask('door', 'POST', url, body); const c = r.headers['set-cookie']?.[0].split(';')[0]; if (c) cookies.door = c; return r; };
  const added = await post(BOSS, 'devadd', { who: 'lee' });
  const first = read(); assert.equal(first.login, 'lee@haki.team');
  assert.ok(!JSON.stringify(added.json).includes(first.password) && !JSON.stringify(await see(BOSS)).includes(first.password)); // not even the boss sees it
  assert.ok(!fs.readFileSync(path.join(dir, 'logins.json'), 'utf8').includes(first.password));
  for (const wrong of [{ login: 'lee', password: 'nope' }, { login: 'who', password: first.password }, {}]) assert.equal((await enter(wrong)).json.code, 'wrong_password');
  assert.deepEqual((await enter({ login: 'LEE', password: first.password })).json, { ok: true, second: false, change: false, made: true });
  assert.equal((await team('door')).login.login, 'lee@haki.team');

  // Changing it needs the old one, and a good new one.
  const next = 'purple lighthouse 42';
  assert.equal((await enter({ password: 'nope', next }, '/api/password')).json.code, 'wrong_password');
  for (const [text, code] of [['short', 'short_password'], ['lee-lee-lee-lee', 'weak_password'], ['aaaaaaaaaaaaaaa', 'weak_password'], [first.password, 'same_password']]) assert.equal((await enter({ password: first.password, next: text }, '/api/password')).json.code, code);
  assert.equal((await enter({ password: first.password, next }, '/api/password')).status, 200);
  assert.equal((await enter({ ...first })).json.code, 'wrong_password');

  // After a month: password, then the second code, then a new password. Nothing opens before that.
  const { codeAt } = await import('../src/two-factor.js'); lock(LEE);
  ctx.logins.file.data[LEE].until = Date.now() - 1;
  assert.deepEqual((await enter({ login: first.login, password: next })).json, { ok: true, second: true, change: false, made: false });
  assert.equal((await enter({ next: 'another good one 7' }, '/api/password')).json.code, 'session');
  assert.equal((await enter({ code: codeAt('A'.repeat(32), Math.floor(Date.now() / 30_000)) }, '/api/second')).json.change, true);
  assert.equal((await ask('door', 'GET', '/api/state')).status, 401);
  assert.equal((await enter({ code: '000000' }, '/api/second')).json.code, 'session');
  assert.equal((await enter({ next }, '/api/password')).json.code, 'same_password');
  assert.equal((await enter({ next: 'another good one 7' }, '/api/password')).status, 200);
  assert.equal((await ask('door', 'GET', '/api/state')).status, 200);

  // A reset or a removal ends it at once, and wrong guesses are slowed down.
  assert.equal((await ask('door', 'POST', '/api/support/devreset', { id: LEE })).status, 403);
  assert.equal((await post(BOSS, 'devreset', { id: LEE })).json.told, true);
  assert.equal((await ask('door', 'GET', '/api/state')).status, 401);
  const last = read();
  const flood = await Promise.all(Array.from({ length: 12 }, () => enter({ login: 'lee', password: 'x' })));
  assert.equal(flood.filter((r) => r.json.code === 'too_many_passwords').length, 4);
  assert.equal((await enter(last)).json.code, 'too_many_passwords');
  const out = []; const dm = (id) => handleDirectMessage({ guildId: null, content: 'password', author: { id, bot: false, username: 'lee' }, channel: { send: async (m) => out.push(m.content) } }, client, ctx);
  await dm(LEE); const fresh = read(); assert.equal((await enter(fresh)).json.second, true);
  const count = sent.length; await dm(OWNER); assert.equal(sent.length, count); // only the team
  await post(BOSS, 'devremove', { id: LEE });
  assert.equal((await enter(fresh)).json.code, 'wrong_password');
});

test('what still carries the old name keeps working', async () => {
  const { AUTOMOD, getAutomod } = await import('../src/moderation.js'); const { oldName } = await import('../src/names.js'); const { lastMessages, GREETING } = await import('../src/whats-new.js');
  const logins = new Logins(file('old-logins.json', { 1: { login: 'zoe@havi.team', salt: '00', hash: '00', until: 9e15 } })); // old name
  assert.equal(logins.status('1').login, 'zoe@haki.team');
  const { password } = await logins.issue('1', 'zoe');
  for (const login of ['zoe', 'zoe@havi.team', 'ZOE@haki.team']) assert.equal(await logins.check(login, password), '1'); // old name
  guild.addRule({ name: oldName(AUTOMOD.spam.name), triggerType: AUTOMOD.spam.triggerType, enabled: true });
  assert.equal((await getAutomod(guild)).features.spam.on, true);
  const old = { user: { id: '1' }, users: { createDM: async () => ({ messages: { fetch: async () => new Map([['1', { author: { id: '1' }, content: `${oldName(GREETING.en)}!`, embeds: [] }]]) } }) } };
  assert.equal((await lastMessages(old, '2')).greeted, true);
});

test('only the owner sees every update, and each release is in the list', async () => {
  assert.equal((await ask(OTHER, 'GET', '/api/support/updates')).status, 403); // a dev
  assert.equal((await ask(OWNER, 'GET', '/api/support/updates')).status, 403);
  const { list } = (await ask(BOSS, 'GET', '/api/support/updates')).json;
  assert.equal(list[0].version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  for (const [i, x] of list.entries()) {
    assert.ok(x.en.length === x.fr.length && x.en.length > 1 && !Number.isNaN(Date.parse(x.at)), x.version);
    if (i) assert.ok(Date.parse(x.at) < Date.parse(list[i - 1].at), x.version);
  }
});

test('only the owner hears about the dev news', () => {
  assert.equal(/Just for you/.test(JSON.stringify(newsMessage({ owner: true }).embeds)), NEWS.owner.length > 0);
  for (const m of [newsMessage(), featuresMessage()]) assert.ok(!/dev login|Just for you/i.test(JSON.stringify(m.embeds)));
});
