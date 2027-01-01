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
import { Devs } from '../src/devs.js';
import { Feed } from '../src/feed.js';
import { Growth } from '../src/growth.js';
import { Health } from '../src/health.js';
import { JsonFile } from '../src/json-file.js';
import { countMessage } from '../src/levels.js';
import { Managers } from '../src/managers.js';
import { LESSONS, Portal } from '../src/portal.js';
import { replySwap } from '../web/reply-swap.js';
import { dataOf } from '../src/privacy.js';
import { sortRemoved } from '../src/removed.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { FEATURES, isOff, useSwitches } from '../src/switches.js';
import { tellAlert, Watch } from '../src/watch.js';
import { TRAINING } from '../web/training-text.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const HELPER = '500000000000000055'; const LEAD = '500000000000000066'; const HOUR = 3_600_000;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-')); const file = (n, d) => new JsonFile(path.join(dir, n), d);
const { client, guild } = fakeClient(); const home = fakeClient().guild; Object.assign(home, { id: '20', name: 'Home', ownerId: BOSS, client }); client.guilds.cache.set('20', home);
client.application = { owner: { id: BOSS } }; client.ws.status = 0;
const sent = []; client.users = { send: async (id, m) => { sent.push({ id, ...m, title: m.embeds?.[0].data.title, text: m.embeds?.[0].data.description }); }, fetch: async (id) => ({ id, username: `u${id.slice(-2)}`, bot: false }) };
const settings = file('s.json', {});
const ctx = { store: new TempStore(path.join(dir, 't.json')), cases: file('c.json', []), life: file('l.json', {}), tiktok: file('tt.json', {}), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example', dataDir: dir, keepsData: true, sessions: new Sessions(file('ss.json', {})), backups: new Backups(path.join(dir, 'b'), settings) };
ctx.managers = new Managers(client, ctx); ctx.devs = new Devs(file('devs.json', {}), client, ctx, { keepsData: true }); ctx.feed = new Feed(file('n.json', {}), '1.0.0');
ctx.support = new Support(file('support.json', {}), client, ctx); ctx.health = new Health(file('e.json', []), ctx); ctx.growth = new Growth(file('g.json', {}), client, ctx);
ctx.watch = new Watch(file('w.json', {}), ctx, { version: '1.0.0', tell: (kind, more) => tellAlert(ctx.support, kind, more) });
useSwitches(file('sw.json', {}));
let port; const cookies = {};
before(async () => {
  fakeMember(guild, OWNER, 'hakz'); fakeMember(home, BOSS, 'boss'); fakeMember(home, HELPER, 'alex'); fakeMember(home, LEAD, 'lea');
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  port = startDashboard.server.address().port;
  for (const id of [BOSS, OWNER, HELPER, LEAD]) cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`;
  await ctx.devs.add({ who: HELPER, can: {} }); await ctx.devs.add({ who: LEAD, can: { servers: true, approve: true } });
});
after(() => { startDashboard.server.close(); useSwitches(null); for (const w of ctx.backups.waiting.values()) clearTimeout(w.timer); });
const ask = (who, method, url, body) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', cookie: cookies[who] ?? '', ...(body ? { origin: ctx.publicUrl, 'content-type': 'application/json' } : {}) } }, (res) => { let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* plain */ } resolve({ status: res.statusCode, json, text }); }); });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const post = (who, what, body = {}) => ask(who, 'POST', `/api/support/${what}`, body); const see = async (who) => (await ask(who, 'GET', '/api/support')).json;
const open = async (text) => (await post(OWNER, 'open', { kind: 'question', text, guildId: '10' })).json.id;
const ticket = (id) => ctx.support.data.tickets.find((x) => x.id === id);

test('the boss tools are closed to everyone else', async () => {
  for (const who of [OWNER, HELPER, LEAD]) {
    for (const what of ['history', 'growth']) assert.equal((await ask(who, 'GET', `/api/support/${what}`)).status, 403, what);
    for (const what of ['switch', 'watch', 'watchtest', 'askwhy']) assert.equal((await post(who, what, { feature: 'levels', on: false })).status, 403, what);
    const x = await see(who); assert.ok(!x.switches && !x.watch);
  }
  const x = await see(OWNER); for (const k of ['replies', 'trained', 'score', 'practice']) assert.equal(x[k], undefined, k);
  assert.equal((await see(BOSS)).switches.length, Object.keys(FEATURES).length);
});

test('a ticket shows how long someone waits, and only the wait for the team counts', async () => {
  const id = await open('hello?'); const x = ticket(id); x.messages[0].at -= 30 * HOUR;
  const since = async (who = HELPER) => (await see(who)).tickets.find((y) => y.id === id).since;
  assert.equal(await since(), x.messages[0].at); assert.equal(await since(OWNER), undefined);
  sent.length = 0; assert.equal(await ctx.watch.pulse(), 1); assert.equal(sent[0].id, BOSS); assert.match(sent[0].title, /waiting too long/); assert.match(sent[0].text, /30 h/);
  assert.equal(await ctx.watch.pulse(), 0); // once for each wait
  await post(HELPER, 'reply', { id, text: 'Hi' }); assert.equal(await since(), null);
  await post(OWNER, 'reply', { id, text: 'and?' }); assert.equal(await since(), x.messages.at(-1).at);
  x.messages.at(-1).at -= 25 * HOUR; assert.equal(await ctx.watch.pulse(), 1);
  await post(BOSS, 'watch', { on: { restart: true, errors: true, tickets: false }, late: 4 }); x.messages.at(-1).at -= HOUR; assert.equal(await ctx.watch.pulse(), 0);
  assert.equal((await post(BOSS, 'watch', { on: {}, late: 5 })).status, 400);
  assert.ok(!('warned' in (await see(OWNER)).tickets[0]) && !('helper' in (await see(OWNER)).tickets[0]));
});

test('people rate the help once a ticket is finished, and only the team sees it', async () => {
  const id = await open('rate me');
  assert.equal((await post(OWNER, 'rate', { id, stars: 5 })).json.code, 'no_rate');
  await post(HELPER, 'reply', { id, text: 'Done' }); sent.length = 0; await post(HELPER, 'status', { id, status: 'resolved' });
  const buttons = sent[0].components[0].components.map((b) => b.data.custom_id); assert.deepEqual([sent[0].id, buttons.length, buttons[4]], [OWNER, 5, `rate:${id}:5`]);
  for (const stars of [0, 6, 2.5, '5']) assert.equal((await post(OWNER, 'rate', { id, stars })).status, 400);
  assert.equal((await post(HELPER, 'rate', { id, stars: 5 })).json.code, 'no_rate');
  const said = []; const press = (user, n) => ctx.support.rateButton({ customId: `rate:${id}:${n}`, user: { id: user }, locale: 'fr', message: { components: [] }, update: async (m) => said.push(m), followUp: async (m) => said.push(m), reply: async (m) => said.push(m) });
  await press(LEAD, 1); assert.equal(ticket(id).rating, undefined);
  await press(OWNER, 4); assert.equal(ticket(id).rating.stars, 4); assert.match(said.at(-1).content, /Merci/);
  await post(OWNER, 'rate', { id, stars: 5, comment: 'great' });
  assert.deepEqual((await see(HELPER)).score, { count: 1, stars: 5 });
  assert.equal((await see(BOSS)).devs.list.find((x) => x.id === HELPER).score.stars, 5);
  assert.ok(!JSON.stringify(ctx.portal.data.ratings).includes(OWNER));
  // Closed without any answer from a person: nothing to rate.
  const quiet = await open('never mind'); await post(OWNER, 'status', { id: quiet, status: 'closed' }); assert.equal((await see(OWNER)).tickets.find((x) => x.id === quiet).canRate, false);
});

test('whoever opened a ticket answers it from Discord, with the button or a reply', async () => {
  sent.length = 0; const id = await open('no birthdays'); const dms = () => sent.filter((m) => m.id === OWNER);
  const buttonOf = (m) => m.components.flatMap((r) => r.components).find((c) => c.data.custom_id === `sup:${id}`);
  assert.ok(buttonOf(dms()[0])); await post(HELPER, 'reply', { id, text: 'Which server?' }); assert.ok(buttonOf(dms().at(-1))); assert.match(dms().at(-1).text, /press \*\*Answer\*\*/);
  const press = async (user, customId, text) => { const out = []; const i = { customId, user: { id: user }, locale: 'en', fields: { getTextInputValue: () => text }, showModal: async (m) => out.push(m), deferReply: async () => { i.deferred = true; }, editReply: async (m) => out.push(m), reply: async (m) => out.push(m) }; await ctx.support.answerPress(i); return out.at(-1); };
  assert.equal((await press(OWNER, `sup:${id}`)).data.custom_id, `sup:send:${id}`);
  assert.match((await press(OWNER, `sup:send:${id}`, 'Hakz Haven')).content, /in ticket/);
  assert.deepEqual([ticket(id).messages.at(-1).text, ticket(id).messages.at(-1).dev, ticket(id).status], ['Hakz Haven', false, 'progress']);
  // Nobody else, not even from the team.
  const n = ticket(id).messages.length; for (const who of [HELPER, '500000000000000099']) assert.match((await press(who, `sup:send:${id}`, 'x')).content, /no longer exists/); assert.equal(ticket(id).messages.length, n);
  const { handleDirectMessage } = await import('../src/dm.js');
  const said = []; const write = (content, { by = '1', button = `sup:${id}`, files = 0, type = 0, who = OWNER } = {}) => handleDirectMessage({ guildId: null, content, author: { id: who, username: 'x', bot: false }, attachments: { size: files, values: () => [][Symbol.iterator]() }, reference: { type }, fetchReference: async () => ({ author: { id: by }, components: [{ components: [{ customId: button }] }] }), channel: { send: async (m) => said.push(m.content ?? '') } }, client, ctx);
  await write('And it is in French'); assert.equal(ticket(id).messages.at(-1).text, 'And it is in French'); assert.match(said.at(-1), /in ticket/);
  await write('', { files: 1 }); assert.match(said.at(-1), /Only text/); await write('help', { by: '9' }); await write('help', { type: 1 }); assert.equal(ticket(id).messages.length, n + 1);
  await post(HELPER, 'status', { id, status: 'resolved' }); assert.ok(!buttonOf(dms().at(-1))); await write('Not yet'); assert.equal(ticket(id).status, 'resolved'); assert.match(said.at(-1), /finished/);
  await post(HELPER, 'status', { id, status: 'closed' }); assert.ok(!buttonOf(dms().at(-1))); await write('Hello?'); assert.match(said.at(-1), /finished/); assert.match((await press(OWNER, `sup:${id}`)).content, /finished/);
});

test('saved replies are for the whole team, and only leads write them', async () => {
  const first = (await see(HELPER)).replies; assert.ok(first.length >= 3 && first.every((r) => r.en && r.fr && r.title && r.titleFr));
  assert.equal((await post(HELPER, 'saveReply', { title: 'x', en: 'y' })).json.code, 'lead_only'); assert.equal((await post(OWNER, 'saveReply', { title: 'x', en: 'y' })).json.code, 'lead_only');
  assert.equal((await post(LEAD, 'saveReply', { title: 'x' })).json.code, 'empty_text');
  await post(LEAD, 'saveReply', { titleFr: 'Salut', fr: 'Bonjour {name}' }); const made = (await see(HELPER)).replies.at(-1); assert.equal(made.fr, 'Bonjour {name}');
  await post(LEAD, 'saveReply', { ...made, fr: 'Coucou' }); assert.equal((await see(BOSS)).replies.at(-1).fr, 'Coucou');
  assert.equal(made.kinds.length, 3); await post(LEAD, 'saveReply', { ...made, kinds: ['request', 'nonsense'] }); assert.deepEqual((await see(BOSS)).replies.at(-1).kinds, ['request']);
  assert.equal((await post(HELPER, 'deleteReply', { id: made.id })).json.code, 'lead_only'); await post(LEAD, 'deleteReply', { id: made.id }); assert.equal((await see(BOSS)).replies.length, first.length);
});

test('notes about a server stay in the team, its owner learns that they exist, and they go with the server', async () => {
  for (const who of [OWNER, HELPER]) assert.equal((await post(who, 'addNote', { guildId: '10', text: 'x' })).json.code, 'gone');
  await post(LEAD, 'addNote', { guildId: '10', text: 'Had a secret raid' }); const note = (await see(BOSS)).servers.find((s) => s.id === '10').notes[0]; assert.equal(note.text, 'Had a secret raid');
  assert.equal((await see(HELPER)).servers, null); assert.ok(!JSON.stringify([await see(OWNER), await see(HELPER), (await ask(OWNER, 'GET', '/api/state')).json]).includes('secret raid'));
  const mine = dataOf(guild, OWNER, ctx); assert.equal(mine.notesOfTheHakiTeamAboutThisServer, 1); assert.ok(!JSON.stringify(mine).includes('secret raid')); assert.equal(dataOf(guild, HELPER, ctx).notesOfTheHakiTeamAboutThisServer, undefined);
  await post(BOSS, 'addNote', { guildId: '10', text: 'two' }); const two = ctx.portal.data.notes['10'][1]; assert.equal((await post(LEAD, 'deleteNote', { guildId: '10', id: two.id })).json.code, 'gone'); await post(BOSS, 'deleteNote', { guildId: '10', id: note.id }); assert.equal(ctx.portal.data.notes['10'].length, 1);
  const here = (id) => id !== '10'; const now = Date.now(); sortRemoved(ctx, here, now); assert.ok(ctx.portal.data.notes['10']); sortRemoved(ctx, here, now + 31 * 24 * HOUR); assert.equal(ctx.portal.data.notes['10'], undefined);
});

test('training is the same in both languages, and Haki remembers what is done', async () => {
  for (const lang of ['en', 'fr']) { assert.deepEqual(Object.keys(TRAINING[lang].lessons), LESSONS); for (const x of Object.values(TRAINING[lang].lessons)) assert.equal(x.options.filter(([, good]) => good).length, 1); }
  assert.equal((await post(OWNER, 'train', { lesson: 'hello' })).json.code, 'gone'); assert.equal((await post(HELPER, 'train', { lesson: '__proto__' })).status, 400);
  const before = ctx.support.data.tickets.length; sent.length = 0; for (const lesson of LESSONS) await post(HELPER, 'train', { lesson });
  assert.equal((await see(HELPER)).trained.length, LESSONS.length); assert.deepEqual([ctx.support.data.tickets.length, sent.length], [before, 0]);
});

test('one feature can be paused everywhere, and nothing else stops', async () => {
  assert.equal((await post(BOSS, 'switch', { feature: 'constructor', on: false })).status, 400);
  settings.data['10'] = { levels: { on: true } };
  const say = () => countMessage({ guild, author: { id: String(Math.random()), username: 'x' }, channel: null, member: { id: '9', displayName: 'nine' } }, ctx); const points = () => ctx.life.data['10']?.people?.['9']?.xp ?? 0;
  await post(BOSS, 'switch', { feature: 'levels', on: false, why: 'numbers are wrong' }); assert.ok(isOff('levels') && !isOff('coins'));
  const old = points(); await say(); assert.equal(points(), old);
  const act = (action, body) => ask(OWNER, 'POST', `/api/guilds/10/${action}`, body);
  assert.equal((await act('levels', { on: false })).json.code, 'paused'); assert.equal((await act('category', { name: 'fine' })).status, 200);
  await assert.rejects(actions.levels(guild, {}, ctx), { code: 'paused' });
  const state = (await ask(OWNER, 'GET', '/api/state')).json; assert.deepEqual(state.paused, ['levels']); assert.ok(!JSON.stringify(state).includes('numbers are wrong'));
  await post(BOSS, 'switch', { feature: 'levels', on: true }); await say(); assert.ok(points() > old); assert.equal(settings.data['10'].levels.on, true);
  const known = new Set(Object.keys(actions)); for (const f of Object.values(FEATURES)) for (const a of f.actions) assert.ok(known.has(a), a);
});

test('the activity shows who did what, the boss too', async () => {
  const { list } = (await ask(BOSS, 'GET', '/api/support/history')).json; const did = (by, what) => list.some((x) => x.by === by && x.what === what);
  assert.ok(did('u55', 'reply') && did('u55', 'trained') && did('u66', 'saved_reply') && did('u66', 'noted') && list.some((x) => x.what === 'switch_off' && x.detail === 'levels' && x.userId === BOSS));
  assert.ok(!JSON.stringify(list).includes('secret raid'));
  // The history from before is kept.
  const old = new Devs({ file: path.join(dir, 'old', 'd.json'), data: { list: {}, log: [{ at: Date.now(), by: 'zoe', what: 'reply', detail: '1' }] }, save() {} }, client, { managers: ctx.managers }, { keepsData: true });
  assert.equal(old.log()[0].by, 'zoe'); assert.equal(old.file.data.log, undefined);
});

test('growth counts servers without names, and asks an owner why only once', async () => {
  const g = ctx.growth; g.look(); assert.equal(g.read().days.at(-1).added, 0); // the servers of today are not new
  const lost = { id: '30', available: false, name: 'Lost', ownerId: OWNER, memberCount: 7, joinedTimestamp: Date.now() - 3 * 24 * HOUR };
  client.guilds.cache.set('30', lost); g.added(lost); g.added(lost); assert.equal(g.read().days.at(-1).added, 1);
  client.guilds.cache.delete('30'); sent.length = 0; await g.removed(lost); await g.removed(lost); assert.equal(sent.length, 1); assert.equal(sent[0].id, OWNER);
  const menu = sent[0].components[0].components[0].data; let shown; await g.answer({ customId: menu.custom_id, values: ['missing'], locale: 'fr', update: async (m) => { shown = m; } }); assert.match(shown.content, /Merci/);
  const x = (await ask(BOSS, 'GET', '/api/support/growth')).json; assert.deepEqual([x.days.at(-1).removed, x.left[0].size, x.left[0].stayed, x.left[0].why], [1, 7, 3, 'missing']); assert.ok(!JSON.stringify([x, g.data.left]).includes('Lost') && !JSON.stringify([x, g.data.left]).includes(OWNER));
  const again = { ...lost, id: '31' }; client.guilds.cache.set('31', again); g.added(again); client.guilds.cache.delete('31'); await g.removed(again); assert.equal(sent.length, 1);
  // A removal while Haki was away still counts.
  g.data.known.push('32'); const n = g.read().days.at(-1).removed; g.look(); assert.equal(g.read().days.at(-1).removed, n + 1);
  g.useKind('/rank'); g.useKind('nonsense'); assert.equal(g.read().used.levels, 1); assert.equal(typeof x.on.levels, 'number');
});

test('alerts come after a fall and after repeated errors, not after an update', async () => {
  const told = []; const make = (data, version = '1') => new Watch({ data, save() {}, soon() {} }, {}, { version, tell: (...x) => { told.push(x); return true; } }); const now = Date.now();
  assert.equal(await make({}).started(now), false); // the first start ever
  assert.equal(await make({ beat: now - 5 * 60_000, version: '1', clean: true }).started(now), false);
  assert.equal(await make({ beat: now - 5 * 60_000, version: '0' }).started(now), false);
  const fell = make({ beat: now - 5 * 60_000, version: '1' }); await fell.started(now, 'boom'); assert.deepEqual(told, [['restart', { away: 5, crash: 'boom' }]]);
  await fell.started(now + 60_000); assert.equal(told.length, 1); // not again within the hour
  const w = make({}); for (let n = 0; n < 4; n += 1) assert.equal(w.error('x', now), false); assert.equal(w.error('x', now + 60_000), true); for (let n = 0; n < 9; n += 1) assert.equal(w.error('x', now + 120_000), false);
  const slow = make({}); for (let n = 0; n < 9; n += 1) assert.equal(slow.error('x', now + n * 5 * 60_000), false);
  assert.equal((await post(BOSS, 'watchtest')).json.told, true);
});

test('an outside service sees when Haki is out of reach', async () => {
  assert.deepEqual([(await ask('x', 'GET', '/alive')).status, (await ask('x', 'HEAD', '/alive')).status], [200, 200]);
  client.ws.status = 5; assert.equal((await ask('x', 'GET', '/alive')).status, 503); assert.equal((await ask('x', 'GET', '/health')).status, 200); client.ws.status = 0;
});

test('another saved reply takes the place of the last one, and what someone typed stays', () => {
  const s = replySwap('My own line'); assert.ok(s.use('Reply one', 'One')); assert.equal(s.text, 'My own line\n\nReply one');
  s.typed(`${s.text}\nPS: bye`); s.typed(`Hey! ${s.text}`); s.use('Second', 'Two'); assert.equal(s.text, 'Hey! My own line\n\nSecond\nPS: bye'); assert.equal(s.past.title, 'One');
  s.undo(); assert.equal(s.text, 'Hey! My own line\n\nReply one\nPS: bye'); s.undo(); assert.equal(s.text, 'Hey! My own line\n\nPS: bye'); assert.ok(!s.on);
  // A reply that someone changed goes as a whole, and comes back as it was changed.
  const c = replySwap(); c.use('Hi Mira!', 'One'); c.typed('Hi dear Mira!'); c.use('Bye', 'Two'); assert.equal(c.text, 'Bye'); c.undo(); assert.equal(c.text, 'Hi dear Mira!');
  c.typed(''); assert.ok(!c.on); assert.equal(c.use('x'.repeat(2001), 'Long'), false); assert.equal(c.text, '');
});

test('saved replies from before get their kind once, and the team\'s own stay for every ticket', () => {
  const file = { data: { next: 9, replies: [{ id: 1, title: 'Ask for details', en: 'Mine' }, { id: 2, title: 'Our own', en: 'Hello' }] }, save() {} };
  new Portal(file, {}); const of = (title) => file.data.replies.find((r) => r.title === title);
  assert.deepEqual([of('Ask for details').kinds, of('Ask for details').en, of('Our own').kinds.length], [['problem'], 'Mine', 3]); assert.deepEqual(of('Thanks for the idea').kinds, ['request']); assert.equal(of('Solved'), undefined); // deleted by the team
  file.data.replies = file.data.replies.filter((r) => r.title !== 'Not for now'); const n = file.data.replies.length; new Portal(file, {}); assert.equal(file.data.replies.length, n);
  assert.equal(new Set(file.data.replies.map((r) => r.id)).size, n);
});
