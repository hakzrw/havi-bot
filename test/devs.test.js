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
import { readLegal } from '../src/legal.js';
import { LEGAL } from '../web/legal-text.js';
import { Logins } from '../src/logins.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { TwoFactor } from '../src/two-factor.js';
import { notesOf } from '../src/patch-notes.js';
import { featuresMessage, newsMessage } from '../src/whats-new.js';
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
const ask = (who, method, url, body, more = {}) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', cookie: cookies[who] ?? '', ...(body ? { origin: ctx.publicUrl, 'content-type': 'application/json' } : {}), ...more } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* a page */ } resolve({ status: res.statusCode, json, headers: res.headers }); });
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const post = (who, what, body = {}) => ask(who, 'POST', `/api/support/${what}`, body);
const see = async (who) => (await ask(who, 'GET', '/api/support')).json;
const team = async (who) => (await ask(who, 'GET', '/api/state')).json.team;

test('only the person who runs Haki adds devs, and a new dev gets in without two-factor', async () => {
  await post(OWNER, 'open', { kind: 'problem', text: 'help', guildId: '10' });
  for (const who of [OWNER, HELPER, OTHER]) assert.equal((await post(who, 'devadd', { who: who, can: { servers: true } })).status, 403);
  assert.equal(await team(HELPER), null);
  assert.equal((await post(BOSS, 'devadd', { who: 'nobody_here' })).json.code, 'no_person');
  assert.equal((await post(BOSS, 'devadd', { who: BOSS })).json.code, 'is_dev');
  const added = (await post(BOSS, 'devadd', { who: '@Alex', can: { everything: true } })).json;
  assert.deepEqual([added.name, added.told, sent.at(-1)[0]], ['alex', true, HELPER]);
  assert.equal((await post(BOSS, 'devadd', { who: HELPER })).json.code, 'is_dev');
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  assert.equal((await see(HELPER)).dev, true);
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  lock(HELPER);
});

test('a dev answers tickets and gets nothing else', async () => {
  const mine = await see(HELPER);
  assert.deepEqual([mine.dev, mine.tickets.length, mine.servers, mine.health, mine.devs], [true, 1, null, null, null]);
  const { login, name: _name, title: _title, first: _first, surname: _surname, ...rights } = await team(HELPER);
  assert.equal(login, 'alex@haki.team');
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
  const log = (await ask(BOSS, 'GET', '/api/support/history')).json.list;
  assert.deepEqual(log.filter((l) => l.by === 'alex').map((l) => l.what), ['changed', 'did', 'ask', 'changed', 'reply', 'escalate', 'reply', 'changed', 'reply', 'joined']);
  await post(BOSS, 'devremove', { id: HELPER });
  assert.equal((await ask(HELPER, 'GET', '/api/state')).status, 401); // signed out
  cookies[HELPER] = `__Host-havi=${ctx.sessions.create(HELPER)}`;
  const gone = await see(HELPER);
  assert.deepEqual([gone.dev, gone.tickets], [false, []]);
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
  for (const url of ['/privacy', '/terms']) assert.equal((await ask('nobody', 'GET', url)).status, 303); // nobody is named yet
  assert.equal(readLegal({ LEGAL_NAME: 'Sam', LEGAL_EMAIL: 'nope', LEGAL_COUNTRY: 'X' }), null); ctx.legal = readLegal({ LEGAL_NAME: 'Sam', LEGAL_EMAIL: 'a@example.com', LEGAL_COUNTRY: 'X' });
  for (const url of ['/privacy', '/terms', '/legal.js', '/legal-text.js', '/api/legal']) assert.equal((await ask('nobody', 'GET', url)).status, 200, url);
  for (const page of ['privacy', 'terms']) assert.deepEqual(LEGAL.en[page].parts.map(([, x]) => x.length), LEGAL.fr[page].parts.map(([, x]) => x.length));
  // What the public pages load is public too, or they would stay empty for whoever isn't signed in.
  for (const name of ['welcome', 'login', 'faq', 'legal', 'lost']) for (const [, url] of fs.readFileSync(new URL(`../web/${name}.js`, import.meta.url), 'utf8').matchAll(/^import .*'(\/[^']+)';/gm)) assert.equal((await ask('nobody', 'GET', url)).status, 200, `${name}: ${url}`);
  for (const url of ['/faq', '/faq.js', '/faq-text.js', '/tickets']) assert.equal((await ask('nobody', 'GET', url)).status, 200, url);
  assert.equal((await ask(OWNER, 'GET', '/tickets')).headers.location, '/?page=support');
  assert.match(await link(BOSS), /\/dev#/); assert.match(await link(OWNER), /\/login#/);
  assert.match(await link(OTHER), /\/dev#/); // a dev without a server
  assert.equal(await link(HELPER), undefined); // removed
});

test('an authenticator app is a way in by itself, and closes after wrong guesses', async () => {
  const { codeAt } = await import('../src/two-factor.js'); const KIM = '500000000000000046'; fakeMember(home, KIM, 'kim'); const told = []; ctx.twoFactor.tell = async (id, key) => { told.push([id, key]); };
  await post(BOSS, 'devadd', { who: 'kim' }); const step = Math.floor(Date.now() / 30_000); const good = (n = 0) => codeAt('A'.repeat(32), step + n);
  const door = async (login, code, more = {}) => { const r = await ask('none', 'POST', '/api/devapp', { login, code }, more); return { ...r, code: r.json?.code }; };
  assert.equal((await door('kim', good())).code, 'wrong_app'); // no app yet
  lock(KIM); lock(OWNER);
  for (const [login, code] of [['who', good()], ['hakz', good()], ['kim', '000000'], ['kim', ''], ['', '']]) { const r = await door(login, code); assert.deepEqual([r.status, r.code, r.headers['set-cookie']], [400, 'wrong_app', undefined]); }
  assert.equal((await door('kim', good(), { origin: 'https://evil.example' })).status, 403);
  const r = await door('KIM', good()); assert.deepEqual(r.json, { ok: true });
  cookies.kim = r.headers['set-cookie'][0].split(';')[0]; assert.equal((await see('kim')).dev, true);
  assert.equal((await door('kim', good())).code, 'wrong_app'); // once

  const app = ctx.twoFactor.get(KIM); app.last = 0; assert.equal(app.missed, 1);
  for (let n = 0; n < 9; n += 1) await door('kim', '000000');
  assert.deepEqual([app.shut, told], [true, [[KIM, 'shut']]]); assert.equal((await door('kim', good())).code, 'wrong_app');
  // Guessing never locks anyone out: the Discord code still works, and opens the app's way again.
  const started = (await ask('none', 'POST', '/api/devcode', { login: 'kim' })).json.ask; await new Promise((x) => { setTimeout(x, 20); });
  assert.equal((await ask('none', 'POST', '/api/devlogin', { ask: started, code: sent.at(-1)[2].match(/# (\d{4} \d{4})/)[1] })).status, 200);
  assert.equal((await door('kim', good())).status, 200);
  // A reset by the person who runs Haki removes the app and ends the sessions.
  assert.equal((await post(BOSS, 'devreset', { id: KIM })).status, 200); assert.equal(ctx.twoFactor.on(KIM), false); assert.equal((await ask('kim', 'GET', '/api/state')).status, 401); assert.deepEqual(told.at(-1), [KIM, 'off']);
  await post(BOSS, 'devremove', { id: KIM }); ctx.twoFactor.remove(OWNER); ctx.twoFactor.tell = async () => {};
});

test('the team shows a first name and one letter, and tickets keep their own name', async () => {
  const SAM = '500000000000000047'; const LOU = '500000000000000048'; fakeMember(home, SAM, 'sammy'); fakeMember(home, LOU, 'lou'); const people = async (who) => Object.fromEntries((await see(who)).people.map((x) => [x.id, x.name]));
  await post(BOSS, 'devadd', { who: 'sammy', first: ' Sam ', surname: 'taylor', job: 'agent' }); await post(BOSS, 'devadd', { who: 'lou' });
  for (const id of [SAM, LOU]) cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`;
  let own = await team(SAM); assert.deepEqual([own.name, own.title, own.login, own.first, own.surname], ['Sam T.', 'Support Agent', 'sammy@haki.team', 'Sam', 'taylor']);
  assert.equal((await team(LOU)).name, 'lou'); // the old name until they add one
  assert.equal((await post(LOU, 'naming', { first: 'Lou', surname: 'Émond' })).status, 200);
  assert.deepEqual([(await people(SAM))[LOU], (await people(LOU))[SAM]], ['Lou É.', 'Sam T.']);
  const seen = JSON.stringify([(await see(LOU)), (await ask(LOU, 'GET', '/api/state')).json]); assert.ok(!seen.includes('taylor')); // the surname stays with them and the person who runs Haki
  assert.ok((await see(BOSS)).devs.list.some((x) => x.staff === 'Sam T.' && x.surname === 'taylor'));
  await post(SAM, 'say', { room: 'team', text: 'hello' }); assert.equal((await see(LOU)).chat.at(-1).by, 'Sam T.');
  await post(SAM, 'naming', { first: '**Sam**\n', surname: '' }); own = await team(SAM); assert.equal(own.name, 'Sam'); assert.equal((await see(LOU)).chat.at(-1).by, 'Sam');
  // What people read in their ticket doesn't change.
  await post(OWNER, 'open', { kind: 'question', text: 'a question about names', guildId: '10' }); const { id } = (await see(OWNER)).tickets[0];
  await post(SAM, 'reply', { id, text: 'an answer' }); assert.equal((await see(OWNER)).tickets.find((x) => x.id === id).messages.at(-1).by, 'sammy');
  await post(SAM, 'naming', { first: 'Sam', surname: 'Taylor' }); await post(SAM, 'escalate', { id, note: 'help me' });
  const theirs = JSON.stringify(await see(OWNER)); assert.ok(!theirs.includes('Sam T.') && !theirs.includes('Taylor')); assert.equal((await see(LOU)).tickets.find((x) => x.id === id).notes.at(-1).by, 'Sam T.');
  // The person who runs Haki has one too, and it leaves their name in tickets alone.
  await post(BOSS, 'naming', { first: 'Kim', surname: 'Lee' }); await post(BOSS, 'profile', { name: 'Chief', title: 'Founder' });
  const chief = await team(BOSS); assert.deepEqual([chief.name, chief.title, (await see(BOSS)).me.name], ['Kim L.', 'Founder', 'Chief']);
  assert.equal((await post(OWNER, 'naming', { first: 'X', surname: 'Y' })).json.code, 'gone');
  for (const x of [SAM, LOU]) await post(BOSS, 'devremove', { id: x });
});

test('the team signs in with a code that works once', async () => {
  const LEE = '500000000000000044'; fakeMember(home, LEE, 'lee');
  const jar = {};
  const from = async (door, url, body, more = {}) => { cookies.door = jar[door]; const r = await ask('door', 'POST', url, body, more); const c = r.headers['set-cookie']?.[0].split(';')[0]; if (c) jar[door] = c; return r; };
  const state = (door) => { cookies.door = jar[door]; return ask('door', 'GET', '/api/state'); };
  const askFor = async (login) => (await from('new', '/api/devcode', { login })).json.ask;
  const read = async () => { await new Promise((r) => { setTimeout(r, 20); }); const [id, , text] = sent.at(-1); assert.equal(id, LEE); return text.match(/# (\d{4} \d{4})/)[1]; };
  const added = await post(BOSS, 'devadd', { who: 'lee' }); assert.equal(added.json.told, true);
  assert.match(sent.at(-1)[2], /`lee@haki\.team`/);

  // An unknown name gets the same answer, and no message.
  const count = sent.length; const nobody = await askFor('who'); assert.match(nobody, /^[0-9a-f]{48}$/); assert.equal(sent.length, count);
  assert.equal((await from('x', '/api/devlogin', { ask: nobody, code: '12345678' })).json.code, 'wrong_otp');

  const first = await askFor('LEE'); const code = await read();
  assert.ok(!fs.readFileSync(path.join(dir, 'logins.json'), 'utf8').includes(code.replace(' ', '')));
  // The person who runs Haki can read it out. Nobody else can.
  assert.deepEqual((await see(BOSS)).devs.codes.map((x) => [x.name, x.code, x.told]), [['lee', code.replace(' ', ''), true]]);
  assert.equal((await see(HELPER)).devs, null);
  assert.equal((await from('x', '/api/devlogin', { ask: nobody, code })).json.code, 'wrong_otp'); // only where it was asked for
  assert.equal((await from('one', '/api/devlogin', { ask: first, code }, { origin: 'https://evil.example' })).status, 403);
  assert.deepEqual((await from('one', '/api/devlogin', { ask: first, code }, { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537' })).json, { ok: true, second: false });
  assert.equal((await state('one')).json.team.login, 'lee@haki.team');
  assert.equal((await from('two', '/api/devlogin', { ask: first, code })).json.code, 'code_over'); // once
  assert.deepEqual((await see(BOSS)).devs.codes, []);

  // Five wrong ones end it, even for the right code. The code is enough, also for someone with an authenticator app.
  const { codeAt } = await import('../src/two-factor.js'); lock(LEE);
  const second = await askFor('lee'); const good = await read(); const answers = [];
  for (let n = 0; n < 5; n += 1) answers.push((await from('two', '/api/devlogin', { ask: second, code: '1' })).json.code);
  assert.deepEqual(answers, ['wrong_otp', 'wrong_otp', 'wrong_otp', 'wrong_otp', 'code_over']);
  assert.equal((await from('two', '/api/devlogin', { ask: second, code: good })).json.code, 'code_over');
  const third = await askFor('lee');
  assert.equal((await from('two', '/api/devlogin', { ask: third, code: await read() })).json.second, false);
  assert.equal((await state('two')).status, 200);

  // The list of sessions: only their own, and each can be ended.
  cookies.door = jar.two; const { list } = (await ask('door', 'GET', '/api/sessions')).json;
  assert.deepEqual(list.map((x) => [x.now, x.device]), [[true, null], [false, 'Chrome · Windows']]);
  assert.equal((await ask(HELPER, 'POST', '/api/sessions', { id: list[1].id })).status, 200); assert.equal((await state('one')).status, 200); // not theirs
  await from('two', '/api/sessions', { id: list[1].id }); assert.equal((await state('one')).status, 401);
  // Whoever comes back stays signed in for longer.
  for (const x of Object.values(ctx.sessions.file.data)) if (x.userId === LEE) x.expires = Date.now() + 5000;
  assert.match((await state('two')).headers['set-cookie'][0], /Max-Age=5184000/); assert.equal((await state('two')).headers['set-cookie'], undefined);

  // Too many requests: no more messages. An old code ends by itself.
  await askFor('lee'); await askFor('lee'); await read(); const full = sent.length; await askFor('lee'); await new Promise((r) => { setTimeout(r, 20); }); assert.equal(sent.length, full);
  for (const x of ctx.logins.codes.values()) x.until = Date.now() - 1; assert.deepEqual(ctx.logins.waiting(), []);
  // A blocked DM: the person who runs Haki is told.
  ctx.logins.asked.clear(); const { send } = client.users; client.users.send = async (id, m) => { if (id === LEE) throw new Error('blocked'); return send(id, m); };
  const last = await askFor('lee'); await new Promise((r) => { setTimeout(r, 20); }); client.users.send = send;
  const [stuck] = (await see(BOSS)).devs.codes; assert.equal(stuck.told, false); assert.equal(ctx.feed.list(BOSS, true).some((x) => x.kind === 'code_stuck' && x.name === 'lee'), true);

  // Signing someone out ends sessions and codes.
  assert.equal((await from('two', '/api/support/devreset', { id: LEE })).status, 403);
  assert.equal((await post(BOSS, 'devreset', { id: LEE })).json.told, true);
  assert.equal((await state('two')).status, 401); assert.equal((await from('two', '/api/devlogin', { ask: last, code: stuck.code })).json.code, 'code_over');
  const dm = (id) => handleDirectMessage({ guildId: null, content: 'login', author: { id, bot: false, username: 'lee' }, channel: { send: async () => {} } }, client, ctx);
  await dm(LEE); assert.match(sent.at(-1)[2], /lee@haki\.team/);
  const before = sent.length; await dm(OWNER); assert.equal(sent.length, before); // only the team
  await post(BOSS, 'devremove', { id: LEE }); assert.equal(ctx.logins.begin('lee').userId, null);
});

test('what still carries the old name keeps working', async () => {
  const { AUTOMOD, getAutomod } = await import('../src/moderation.js'); const { oldName } = await import('../src/names.js'); const { lastMessages, GREETING } = await import('../src/whats-new.js');
  const logins = new Logins(file('old-logins.json', { 1: { login: 'zoe@havi.team', salt: '00', hash: '00', until: 9e15 } })); // old name
  assert.deepEqual([logins.file.data, logins.moved], [{ 1: { login: 'zoe@haki.team' } }, ['1']]); // passwords are gone
  for (const login of ['zoe', 'zoe@havi.team', 'ZOE@haki.team']) assert.equal(logins.find(login), '1'); // old name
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
  assert.equal(/Just for you/.test(JSON.stringify(newsMessage({ owner: true }))), notesOf({ owner: true }).own.length > 0);
  for (const m of [newsMessage(), featuresMessage()]) assert.ok(!/dev login|Just for you/i.test(JSON.stringify(m)));
});
