import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { actions } from '../src/actions.js';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { Devs, JOBS } from '../src/devs.js';
import { Feed } from '../src/feed.js';
import { JsonFile } from '../src/json-file.js';
import { Logins } from '../src/logins.js';
import { Managers } from '../src/managers.js';
import { allows, NOT_SUPPORT } from '../src/reach.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { TwoFactor } from '../src/two-factor.js';
import { fakeClient, fakeMember } from './fake-client.js';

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
const see = async (who, room) => (await ask(who, 'GET', `/api/support${room ? `?room=${room}` : ''}`)).json;
const act = (who, action, body = {}) => ask(who, 'POST', `/api/guilds/10/${action}`, body);

test('every action has a level, and the server decides about itself', () => {
  for (const action of Object.keys(actions)) {
    assert.equal(allows('basic', action), false, action);
    assert.equal(allows('full', action), !NOT_SUPPORT.has(action), action);
    if (allows('senior', action)) assert.ok(allows('full', action), action);
  }
  for (const action of ['moderate', 'members', 'clear', 'announce', 'schedule', 'automod', 'guard', 'secure', 'delete', 'catdelete', 'roledelete', 'rolegive', 'defaultroles', 'invitelist', 'something_new']) assert.equal(allows('senior', action), false, action);
});

test('tickets go to whoever is available, and back when nobody started', async () => {
  const open = async (text) => (await post(OWNER, 'open', { kind: 'question', text })).json.id;
  const who = (id) => ctx.support.data.tickets.find((x) => x.id === id).assignee ?? null;
  const first = await open('one'); assert.equal(who(first), null); // nobody is on shift
  assert.equal((await post(OWNER, 'shift', { status: 'available' })).json.code, 'gone');
  assert.equal((await post(ANA, 'shift', { status: 'asleep' })).status, 400);
  sent.length = 0; await post(ANA, 'shift', { status: 'available' });
  assert.equal(who(first), ANA); assert.deepEqual(sent.map((x) => x[0]), [ANA]);
  await post(BEN, 'shift', { status: 'available' });
  const second = await open('two'); assert.equal(who(second), BEN); // the one with fewer tickets
  await post(ANA, 'reply', { id: first, text: 'Looking' }); // started, so it stays with Ana
  await post(BEN, 'shift', { status: 'break' }); await post(BEN, 'shift', { status: 'off' });
  assert.equal(who(second), ANA);
  await post(ANA, 'shift', { status: 'off' });
  assert.deepEqual([who(first), who(second)], [ANA, null]);
  // Only the holder or a lead moves a ticket.
  assert.equal((await post(BEN, 'assign', { id: first, to: BEN })).json.code, 'not_yours');
  assert.equal((await post(BEN, 'assign', { id: second, to: BEN })).status, 200); assert.equal(who(second), BEN);
  assert.equal((await post(LEA, 'assign', { id: first, to: LEA })).status, 200); assert.equal(who(first), LEA);
  assert.equal((await post(BOSS, 'assign', { id: first, to: OWNER })).json.code, 'gone');
  assert.equal((await post(OWNER, 'assign', { id: first, to: null })).json.code, 'gone');
  assert.ok(!JSON.stringify(await see(OWNER)).includes(LEA)); // the person never sees who has it
  // Away without the page open, and off shift later
  await post(ANA, 'shift', { status: 'available' }); const shift = ctx.team.data.shifts[ANA];
  shift.at = shift.seen = Date.now() - 11 * 60_000; assert.equal(ctx.team.shift(ANA).status, 'away');
  const third = await open('three'); assert.equal(who(third), null);
  await ask(ANA, 'GET', '/api/state'); assert.equal(ctx.team.shift(ANA).status, 'available'); assert.equal(who(third), ANA); // back at the page
  shift.at = shift.seen = Date.now() - 13 * 3_600_000; assert.equal(ctx.team.shift(ANA).status, 'off');
  // The clock next to a status: from when it began, also when Haki changed it by itself.
  const min = 60_000; const near = (x, y) => assert.ok(Math.abs(x - y) < 2000, `${x - y}`); const clockOf = () => ctx.team.shift(ANA).since; const past = (status, n, more = {}) => { ctx.team.data.shifts[ANA] = { status, at: Date.now() - n * min, seen: Date.now() - n * min, ...more }; };
  past('available', 5); near(clockOf(), Date.now() - 5 * min);
  past('available', 30); assert.equal(ctx.team.shift(ANA).status, 'away'); near(clockOf(), Date.now() - 20 * min); ctx.team.here(ANA); assert.equal(ctx.team.shift(ANA).status, 'available'); near(clockOf(), Date.now());
  past('break', 30); near(clockOf(), Date.now() - 20 * min); ctx.team.here(ANA); near(clockOf(), Date.now() - 30 * min);
  past('busy', 30, { words: '🛠️ Dev' }); near(clockOf(), Date.now() - 30 * min); ctx.team.here(ANA); near(clockOf(), Date.now() - 30 * min);
  past('off', 30); assert.equal(clockOf(), undefined); past('available', 800); assert.equal(clockOf(), undefined);
  // A time to be back, and a reminder only for the person on a break.
  const kinds = (id) => ctx.feed.of(id).list.filter((x) => x.kind.startsWith('shift_') && !x.read).map((x) => x.kind); const mine = () => ctx.team.data.shifts[ANA]; sent.length = 0;
  await post(ANA, 'shift', { status: 'break' }); assert.equal((await post(ANA, 'times', { until: Date.now() + 20 * 60_000, after: 30 })).status, 200);
  const inChat = (who) => ctx.team.people(who).find((x) => x.id === ANA); assert.ok(inChat(BEN).until > Date.now()); assert.equal(inChat(ANA).after, 30); assert.ok(!('after' in inChat(BEN)));
  assert.equal(inChat(BEN).joined, ctx.devs.get(ANA).at); assert.equal(ctx.team.people(ANA).find((x) => x.boss).joined, null); // for the profile
  for (const bad of [{ until: 5 }, { until: Date.now() + 9e7 }, { until: 'x' }, { after: 7 }]) assert.equal((await post(ANA, 'times', bad)).status, 400);
  mine().at -= 40 * 60_000; mine().seen = Date.now(); await ctx.team.remind(); assert.deepEqual(kinds(ANA), []); // the time to be back counts first
  mine().until = Date.now() - 1; await ctx.team.remind(); await ctx.team.remind(); assert.deepEqual(kinds(ANA), ['shift_back']); assert.equal(inChat(BEN).until, undefined); assert.equal(sent.length, 0);
  await post(ANA, 'shift', { status: 'break' }); assert.deepEqual(kinds(ANA), []); mine().at -= 31 * 60_000; mine().seen = Date.now() - 5 * 60_000; await ctx.team.remind(); await ctx.team.remind();
  assert.deepEqual(kinds(ANA), ['shift_break']); assert.deepEqual(kinds(BEN), []); assert.equal(sent.length, 1); // the page is closed, so Discord too
  await post(ANA, 'shift', { status: 'available', until: Date.now() + 60_000 }); assert.equal(mine().until, undefined); await post(ANA, 'times', { after: 0 }); assert.equal(ctx.team.data.nudges[ANA], undefined); sent.length = 0;
  // A status in someone's own words. What it means for tickets is still one of the ready ones.
  await post(ANA, 'shift', { status: 'busy', words: `  ☕ Coffee\n with\u202e Ben ${'x'.repeat(60)}` }); const own = ctx.team.data.shifts[ANA];
  assert.equal(ctx.team.shift(ANA).status, 'busy'); assert.ok(ctx.team.shift(ANA).words.startsWith('☕ Coffee with Ben x')); assert.equal([...ctx.team.shift(ANA).words].length, 40); assert.equal(ctx.team.people(BEN).find((x) => x.id === ANA).words, own.words);
  own.at = own.seen = Date.now() - 11 * 60_000; assert.deepEqual([ctx.team.shift(ANA).status, ctx.team.shift(ANA).words], ['away', own.words]);
  own.at = own.seen = Date.now() - 13 * 3_600_000; assert.deepEqual([ctx.team.shift(ANA).status, ctx.team.shift(ANA).words], ['off', undefined]);
  await post(ANA, 'shift', { status: 'available', words: 'Ask me' }); ctx.team.data.shifts[ANA].at = ctx.team.data.shifts[ANA].seen = Date.now() - 11 * 60_000; assert.deepEqual([ctx.team.shift(ANA).status, ctx.team.shift(ANA).words], ['away', undefined]);
  assert.equal((await post(ANA, 'shift', { status: 'lunch', words: 'x' })).status, 400); await post(ANA, 'shift', { status: 'off', words: '🌴 Back on Monday' }); assert.equal(ctx.team.shift(ANA).words, '🌴 Back on Monday');
  await post(ANA, 'shift', { status: 'off' }); assert.equal(ctx.team.shift(ANA).words, undefined);
  await post(BOSS, 'auto', { on: false }); await post(BEN, 'shift', { status: 'available' });
  assert.equal(who(await open('four')), null);
  assert.equal((await post(LEA, 'auto', { on: true })).status, 403);
});

test('a visit needs a yes from the top of the team, then from the server, and stays within its level', async () => {
  assert.equal((await post(ANA, 'ask', { guildId: '10', reason: 'x', level: 'senior' })).json.code, 'reach_high');
  await post(LEA, 'ask', { guildId: '10', reason: 'mine', level: 'full' });
  let [x] = (await see(LEA)).reviews;
  assert.equal((await post(LEA, 'review', { id: x.id, ok: true })).json.code, 'own_review');
  sent.length = 0; await post(BOSS, 'review', { id: x.id, ok: false, note: 'Not today' });
  assert.equal(sent[0][0], LEA); assert.match(sent[0][2], /Not today/); assert.equal(ctx.support.record('10'), null);

  await post(BEN, 'ask', { guildId: '10', reason: 'fix topics', level: 'senior' });
  assert.equal((await see(ANA)).reviews.length, 0); // not Ana's business
  [x] = (await see(LEA)).reviews;
  sent.length = 0; assert.equal((await post(LEA, 'review', { id: x.id, ok: true })).status, 200); // the trusted admin can say yes too
  assert.equal(sent[0][0], OWNER); assert.match(sent[0][2], /look and set up/);
  assert.equal((await act(OWNER, 'allow', { days: 1 })).json.code, 'not_agreed');
  const seen = async (who) => (await ask(who, 'GET', '/api/state?guild=10')).json.guilds.find((g) => g.id === '10');
  assert.equal((await seen(OWNER)).support.level, 'senior'); assert.equal((await seen(OWNER)).may, null);
  await act(OWNER, 'birthdayadd', { userId: OWNER, d: 3, m: 4 });
  // The owner may give less than was asked.
  await act(OWNER, 'allow', { days: 1, agreed: true, level: 'basic' });
  let state = await seen(BEN); assert.deepEqual([state.reach, state.may, state.birthday.list, state.scheduled], ['basic', [], [], []]);
  for (const action of ['category', 'lock', 'members', 'announce']) assert.equal((await act(BEN, action, { name: 'x' })).json.code, 'reach', action);
  for (const url of ['/api/guilds/10/safety', `/api/guilds/10/backups/${'0'.repeat(16)}`]) assert.equal((await ask(BEN, 'GET', url)).status, 403);

  ctx.support.data.access['10'].level = 'senior'; state = await seen(BEN);
  assert.ok(state.may.includes('category') && !state.may.includes('moderate'));
  assert.equal((await act(BEN, 'category', { name: 'Fixed' })).status, 200);
  for (const [action, body] of [['create', { type: 'text', name: 'x', expiresAt: Date.now() + 9e6, ending: 'delete' }], ['rolesave', { name: 'Mod', permissions: ['BanMembers'] }], ['moderate', {}], ['announce', {}]]) assert.equal((await act(BEN, action, body)).json.code, 'reach', action);
  assert.equal((await act(BEN, 'rolesave', { name: 'Blue', permissions: [] })).status, 200);
  await act(BEN, 'template', { template: 'community', lang: 'en' });
  assert.ok(![...guild.roles.cache.values()].some((r) => r.permissions.has('Administrator'))); // a setup by support makes no admin roles
  // A smaller place on the team means a smaller reach, at once.
  await post(BOSS, 'devchange', { id: BEN, can: { servers: true }, level: 'basic' });
  assert.equal((await act(BEN, 'category', { name: 'y' })).json.code, 'reach');
  await post(BOSS, 'devchange', { id: BEN, can: { servers: true }, level: 'senior', job: 'senior', title: 'Senior Support Agent' });
});

test('the chat has a room for everyone and rooms for two, with files only for whoever is in them', async () => {
  assert.equal((await see(ANA)).chat[0].text, 'from before'); // messages from older versions stay
  const room = (await see(ANA)).people.find((x) => x.id === BEN).room;
  const up = async (who, name, bytes) => (await ask(who, 'POST', `/api/support/upload?name=${encodeURIComponent(name)}`, bytes)).json;
  const bytes = Buffer.from('0123456789');
  assert.equal((await up(OWNER, 'a.png', bytes)).code, 'gone');
  assert.equal((await up(ANA, 'virus.exe', bytes)).code, 'bad_type');
  assert.equal((await up(ANA, 'big.zip', Buffer.alloc(25_000_001))).code, 'big_file');
  assert.equal((await ask(ANA, 'POST', '/api/support/upload?name=a.png', bytes, { origin: 'https://evil.example' })).status, 403);
  const { file: song } = await up(ANA, '../son "é".mp3', bytes); assert.deepEqual([song.kind, song.size, song.name.includes('/')], ['audio', 10, false]);
  const get = (who, headers) => ask(who, 'GET', `/api/support/file/${song.id}`, null, headers);
  assert.equal((await get(BEN)).status, 404); // not sent yet
  assert.equal((await post(BEN, 'say', { room, files: [song.id] })).json.code, 'no_file');
  await post(ANA, 'say', { room, files: [song.id] });
  assert.deepEqual((await see(BEN, room)).chat.map((m) => [m.text, m.files[0].name]), [['', song.name]]);
  assert.equal((await see(BEN)).people.find((x) => x.id === ANA).fresh, 1);
  assert.ok((await ask(BEN, 'GET', '/api/state')).json.team.unread >= 1);
  assert.equal((await see(LEA, room)).chat.length, 0); assert.equal((await post(LEA, 'say', { room, text: 'hi' })).json.code, 'gone');
  for (const who of [LEA, BOSS, OWNER]) assert.notEqual((await get(who)).status, 200);
  const whole = await get(BEN); assert.deepEqual([whole.status, whole.bytes.toString(), whole.headers['content-type']], [200, '0123456789', 'audio/mpeg']);
  assert.match(whole.headers['content-security-policy'], /sandbox/);
  const part = await get(BEN, { range: 'bytes=2-4' }); assert.deepEqual([part.status, part.bytes.toString(), part.headers['content-range']], [206, '234', 'bytes 2-4/10']);
  assert.equal((await get(BEN, { range: 'bytes=99-' })).status, 416);
  const { file: page } = await up(ANA, 'x.html', Buffer.from('<script>1</script>')); await post(ANA, 'say', { files: [page.id] });
  const html = await ask(BEN, 'GET', `/api/support/file/${page.id}`); assert.match(html.headers['content-disposition'], /^attachment/); assert.equal(html.headers['content-type'], 'application/octet-stream');
  await post(BEN, 'heard', { room }); assert.equal((await see(BEN)).people.find((x) => x.id === ANA).fresh, 0);
  await post(ANA, 'say', { kind: 'note', title: 'How to', text: 'Do this' }); const note = (await see(BEN)).chat.at(-1); assert.deepEqual([note.kind, note.head], ['note', 'How to']);
  assert.equal((await post(ANA, 'say', { text: ' ' })).json.code, 'empty_text');
  // A deleted message takes its file with it.
  const { id } = (await see(ANA, room)).chat[0]; await post(BEN, 'unsay', { id }); assert.equal((await see(ANA, room)).chat.length, 1);
  await post(ANA, 'unsay', { id }); assert.equal((await get(ANA)).status, 404);
});

test('escalating from the chat carries the note and the files', async () => {
  const { id } = ctx.support.data.tickets.find((x) => x.status === 'open'); await post(BOSS, 'assign', { id, to: ANA });
  const { file: shot } = (await ask(ANA, 'POST', '/api/support/upload?name=shot.png', Buffer.from('png'))).json;
  await post(LEA, 'shift', { status: 'available' }); sent.length = 0;
  await post(ANA, 'escalate', { id, note: 'Look at this', files: [shot.id] });
  const mine = await see(LEA); const card = mine.chat.at(-1);
  assert.deepEqual([card.kind, card.ticket, card.text, card.files[0].name], ['escalated', id, 'Look at this', 'shot.png']);
  const x = mine.tickets.find((y) => y.id === id); assert.deepEqual([x.status, x.assignee, x.notes.at(-1).files[0].id], ['escalated', LEA, shot.id]); // the lead who is available
  assert.deepEqual(sent.slice(0, 2).map((y) => y[0]).sort(), [LEA, BOSS]); assert.match(sent[0][2], /📎/);
  assert.ok(!JSON.stringify(await see(OWNER)).includes('shot.png'));
  await post(LEA, 'reply', { id, text: 'Hello', status: 'waiting' }); assert.equal(ctx.support.find(id, LEA).status, 'waiting');
  await post(BOSS, 'devremove', { id: LEA }); assert.equal(ctx.support.data.tickets.some((y) => y.assignee === LEA), false);
});

test('calls ring, connect only the people of that room, and leave a line in the chat', async (tt) => {
  await post(BOSS, 'devadd', { who: 'lea', job: 'lead', can: JOBS.lead.can, level: JOBS.lead.level }); cookies[LEA] = `__Host-havi=${ctx.sessions.create(LEA)}`;
  const lines = [];
  tt.after(() => { for (const x of lines) x.req.destroy(); });
  const listen = (who, conn) => new Promise((resolve, reject) => {
    const line = { conn, got: [], off: () => line.req.destroy() };
    line.req = http.request({ port, path: `/api/support/live?conn=${conn}`, headers: { host: 'havi.example', cookie: cookies[who] } }, (res) => {
      line.status = res.statusCode; let text = '';
      res.on('data', (d) => { text += d; const parts = text.split('\n\n'); text = parts.pop(); for (const p of parts) if (p.startsWith('data: ')) line.got.push(JSON.parse(p.slice(6))); });
      res.on('error', () => {}); lines.push(line); resolve(line);
    });
    line.req.on('error', reject); line.req.end();
  });
  const wait = async (line, what) => { for (let i = 0; i < 100; i += 1) { const at = line.got.findIndex((x) => x.what === what); if (at >= 0) return line.got.splice(at, 1)[0]; await new Promise((r) => { setTimeout(r, 10); }); } throw new Error(`no ${what}`); };
  const say = async (who, line, what, more = {}) => (await post(who, 'call', { what, conn: line?.conn, ...more })).json;
  const id = (c) => c.repeat(32);

  assert.equal((await listen(OWNER, id('9'))).status, 403); // not on the team
  assert.equal((await post(OWNER, 'call', { what: 'join', room: 'team', conn: id('9') })).json.code, 'gone');
  const ana = await listen(ANA, id('a')); const ben = await listen(BEN, id('b')); const lea = await listen(LEA, id('c'));
  assert.ok((await wait(ana, 'hello')).ice[0].urls.length);
  const room = (await see(ANA)).people.find((x) => x.id === BEN).room;
  assert.equal((await say(LEA, lea, 'join', { room })).code, 'gone'); // someone else's conversation
  assert.equal((await say(LEA, ana, 'join', { room: 'team' })).code, 'no_line'); // someone else's line
  assert.equal((await ask(ANA, 'POST', '/api/support/call', { what: 'join', room, conn: ana.conn }, { origin: 'https://evil.example' })).status, 403);

  const before = sent.length;
  assert.deepEqual((await say(ANA, ana, 'join', { room, video: true, mic: true, cam: true })).peers, []);
  assert.deepEqual([(await wait(ben, 'ring')).room, sent.slice(before).map((x) => x[0])], [room, [BEN]]);
  assert.equal(lea.got.some((x) => x.what === 'ring'), false);
  assert.equal((await see(LEA)).calls.length, 0); assert.equal((await see(BEN)).calls[0].people.length, 1);
  const joined = await say(BEN, ben, 'join', { room, mic: true });
  assert.deepEqual([joined.peers[0].conn, joined.peers[0].cam, joined.video], [ana.conn, true, true]);
  assert.equal((await wait(ana, 'joined')).conn, ben.conn);
  await say(BEN, ben, 'signal', { to: ana.conn, data: { description: 'x' } });
  assert.deepEqual(await wait(ana, 'signal'), { what: 'signal', from: ben.conn, data: { description: 'x' } });
  assert.equal((await say(LEA, lea, 'signal', { to: ana.conn, data: 1 })).code, 'call_over'); // not in the call
  await say(BEN, ben, 'state', { mic: false, cam: true });
  assert.deepEqual([(await wait(ana, 'state')).mic, (await see(LEA)).people.find((x) => x.id === LEA).status], [false, 'off']);
  await post(ANA, 'shift', { status: 'available' });
  assert.equal((await see(LEA)).people.find((x) => x.id === ANA).status, 'meeting'); assert.ok(Date.now() - ctx.team.shift(ANA).since < 5000);
  await say(BEN, ben, 'leave'); await wait(ana, 'over');
  const after1 = (await see(ANA, room)).chat.at(-1); assert.equal(after1.kind, 'call'); assert.equal(typeof after1.secs, 'number');
  assert.equal((await see(LEA)).people.find((x) => x.id === ANA).status, 'available');

  // Nobody answers: declined
  await say(ANA, ana, 'join', { room }); await wait(ben, 'ring'); await say(BEN, null, 'decline', { room });
  assert.equal((await wait(ana, 'over')).why, 'no_answer'); assert.equal((await see(ANA, room)).chat.at(-1).secs, null);

  // The team's room rings only for people on shift, and goes on when one leaves.
  await post(LEA, 'shift', { status: 'available' }); await post(BEN, 'shift', { status: 'off' }); ben.got.length = 0;
  await say(ANA, ana, 'join', { room: 'team' }); await wait(lea, 'ring'); assert.equal(ben.got.some((x) => x.what === 'ring'), false);
  await say(LEA, lea, 'join', { room: 'team' }); await say(BEN, ben, 'join', { room: 'team' });
  await say(ANA, ana, 'leave'); assert.equal((await see(ANA)).calls[0].people.length, 2);
  // Whoever leaves the team is out of the call at once.
  ctx.team.calls.leave(LEA); assert.equal((await see(ANA)).calls[0].people.length, 1);
  await say(BEN, ben, 'leave'); assert.equal((await see(ANA)).calls.length, 0);
  await post(ANA, 'shift', { status: 'off' }); await post(LEA, 'shift', { status: 'off' });
});

test('the person who runs Haki only gets the tickets they choose', async () => {
  for (const id of [ANA, BEN, LEA]) await post(id, 'shift', { status: 'off' });
  await post(BOSS, 'auto', { on: true }); await post(BOSS, 'shift', { status: 'available' });
  const { id } = (await post(OWNER, 'open', { kind: 'question', text: 'Is anyone here?' })).json; const ticket = () => ctx.support.find(id, BOSS);
  assert.equal(ticket().assignee ?? null, null);
  await post(BOSS, 'reply', { id, text: 'I am' }); assert.equal(ticket().assignee ?? null, null); // answering is not taking
  assert.equal((await post(LEA, 'assign', { id, to: BOSS })).json.code, 'boss_only');
  await post(BOSS, 'assign', { id, to: BOSS }); assert.equal(ticket().assignee, BOSS);
  await post(BOSS, 'assign', { id, to: null });
  await post(ANA, 'escalate', { id, note: 'Needs your yes' }); assert.equal(ticket().assignee, BOSS); // passed on to them
  await post(BOSS, 'shift', { status: 'off' });
});
