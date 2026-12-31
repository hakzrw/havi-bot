import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { Assistant } from '../src/assistant.js';
import { Backups } from '../src/backups.js';
import { startDashboard } from '../src/dashboard.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { Sessions } from '../src/sessions.js';
import { TempStore } from '../src/store.js';
import { Support } from '../src/support.js';
import { fakeClient, fakeMember } from './fake-client.js';

const DEVELOPER = '500000000000000077'; const OWNER = '500000000000000001'; const ADMIN = '500000000000000002'; const OTHER = '500000000000000003';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sup-'));
const { client, guild } = fakeClient();
const second = fakeClient().guild; Object.assign(second, { id: '20', name: 'Second', ownerId: OTHER, client }); client.guilds.cache.set('20', second);
client.application = { owner: { id: DEVELOPER } };
const sent = [];
client.users = { send: async (id, m) => { sent.push([id, m.embeds[0].data.title, m.embeds[0].data.description]); }, fetch: async (id) => ({ id, username: 'someone' }) };
const settings = new JsonFile(path.join(dir, 's.json'), {});
const ctx = {
  store: new TempStore(path.join(dir, 't.json')), cases: new JsonFile(path.join(dir, 'c.json'), []), settings, assistant: new Assistant(), serves: () => true, online: true, publicUrl: 'https://havi.example',
  sessions: new Sessions(new JsonFile(path.join(dir, 'ss.json'), {})), backups: new Backups(path.join(dir, 'b'), settings),
};
ctx.managers = new Managers(client, ctx);
ctx.support = new Support(new JsonFile(path.join(dir, 'support.json'), {}), client, ctx);
let port; const cookies = {};
before(async () => {
  fakeMember(guild, OWNER, 'hakz'); fakeMember(guild, ADMIN, 'ada', { admin: true }); fakeMember(second, OTHER, 'olu');
  await startDashboard({ client, ctx, invite: () => 'x', dataDir: dir, saveKey: () => {}, updates: { version: '1.0.0', on: false }, online: true, publicUrl: ctx.publicUrl, port: 0 });
  port = startDashboard.server.address().port;
  for (const id of [DEVELOPER, OWNER, ADMIN, OTHER]) cookies[id] = `__Host-havi=${ctx.sessions.create(id)}`;
});
after(() => { startDashboard.server.close(); for (const w of ctx.backups.waiting.values()) clearTimeout(w.timer); });
const ask = (who, method, url, body, origin = ctx.publicUrl) => new Promise((resolve, reject) => {
  const req = http.request({ port, method, path: url, headers: { host: 'havi.example', cookie: cookies[who] ?? '', ...(body ? { origin, 'content-type': 'application/json' } : {}) } }, (res) => {
    let text = ''; res.on('data', (d) => { text += d; }); res.on('end', () => { let json = null; try { json = JSON.parse(text); } catch { /* plain text */ } resolve({ status: res.statusCode, json }); });
  });
  req.on('error', reject); req.end(body && JSON.stringify(body));
});
const post = (who, what, body = {}) => ask(who, 'POST', `/api/support/${what}`, body);
const act = (who, action, body = {}, id = '10') => ask(who, 'POST', `/api/guilds/${id}/${action}`, body);

test('a ticket reaches the developer, and only the two of them see it', async () => {
  assert.equal((await ask('nobody', 'GET', '/api/support')).status, 401);
  assert.equal((await ask(OWNER, 'POST', '/api/support/open', { kind: 'question', text: 'x' }, 'https://evil.example')).status, 403);
  assert.equal((await post(OWNER, 'open', { kind: 'question', text: '  ' })).json.code, 'empty_text');
  const made = await post(OWNER, 'open', { kind: 'problem', text: 'It broke @everyone', guildId: '10', lang: 'fr' });
  assert.deepEqual([made.json.id, made.json.told], [1, true]);
  assert.equal(sent[0][0], DEVELOPER); assert.match(sent[0][2], /\*\*@someone\*\* · Owner, Hakz's Haven[\s\S]*It broke/);
  // A server the person doesn't manage is not attached to their ticket.
  await post(OTHER, 'open', { kind: 'request', text: 'please', guildId: '10' });
  const seen = async (who) => (await ask(who, 'GET', '/api/support')).json;
  assert.deepEqual((await seen(OWNER)).tickets.map((x) => x.id), [1]);
  assert.equal((await seen(OWNER)).servers, null);
  assert.equal((await seen(DEVELOPER)).tickets.length, 2);
  assert.equal((await seen(DEVELOPER)).tickets.find((x) => x.id === 2).guildId, null);
  assert.deepEqual((await seen(DEVELOPER)).servers.map((s) => s.mine), [false, false]);
  for (const what of ['reply', 'status', 'see']) assert.equal((await post(OTHER, what, { id: 1, text: 'hi', status: 'closed' })).json.code, 'gone');
  assert.equal((await ask(DEVELOPER, 'GET', '/api/state')).json.help.unread, 2);

  sent.length = 0;
  await post(DEVELOPER, 'reply', { id: 1, text: 'Try now' });
  assert.deepEqual(sent[0].slice(0, 2), [OWNER, 'someone a répondu à ton ticket 1']);
  assert.equal((await seen(OWNER)).tickets[0].messages[2].by, 'someone');
  assert.equal((await seen(OWNER)).tickets[0].messages[2].title, 'Founder, Owner & Dev');
  assert.equal((await seen(OWNER)).tickets[0].messages[1].auto, true); // the automatic answer
  assert.equal((await seen(OWNER)).tickets[0].status, 'waiting');
  assert.equal((await ask(OWNER, 'GET', '/api/state')).json.help.unread, 1);
  await post(OWNER, 'see', { id: 1 });
  assert.equal((await ask(OWNER, 'GET', '/api/state')).json.help.unread, 0);
  await post(DEVELOPER, 'status', { id: 1, status: 'resolved', note: 'Give the role View Channel' });
  assert.equal((await seen(OWNER)).tickets[0].status, 'resolved');
  assert.ok(!JSON.stringify(await seen(OWNER)).includes('View Channel')); // the note stays in the team
  // Only the team opens a finished ticket again.
  assert.equal((await post(OWNER, 'reply', { id: 1, text: 'Still broken' })).json.code, 'ticket_closed');
  assert.equal((await post(OWNER, 'status', { id: 1, status: 'open' })).status, 400);
  assert.equal((await seen(OWNER)).tickets[0].status, 'resolved');
  await post(DEVELOPER, 'status', { id: 1, status: 'open' });
  assert.deepEqual((await seen(OWNER)).tickets[0].steps.map((x) => x.status), ['open', 'waiting', 'resolved', 'open']);
  assert.equal((await post(OWNER, 'status', { id: 1, status: 'progress' })).status, 400); // people can only close their own
  assert.equal((await post(DEVELOPER, 'status', { id: 1, status: 'nonsense' })).status, 400);
  sent.length = 0; await post(DEVELOPER, 'status', { id: 1, status: 'progress' });
  assert.deepEqual(sent[0].slice(0, 2), [OWNER, 'Ticket 1: En cours']);
  await post(OWNER, 'status', { id: 1, status: 'closed' });
  assert.equal(sent.at(-1)[0], DEVELOPER);
  assert.equal((await post(OWNER, 'reply', { id: 1, text: 'x' })).json.code, 'ticket_closed');
});

test('closing notes help with the next ticket, and stay after the old one is gone', async () => {
  const s = ctx.support; s.data.lessons = [];
  const open = (text) => s.open({ id: '9', name: 'zoe' }, null, { kind: 'problem', text, lang: 'en' });
  const { id } = await open('Members cannot see the events channel anymore');
  await post(DEVELOPER, 'status', { id, status: 'closed', note: 'The role was missing' });
  s.data.tickets.find((x) => x.id === id).updated = 1; s.save();
  assert.ok(!s.data.tickets.some((x) => x.id === id));
  const next = await open('Nobody can see my events channel');
  const mine = (await ask(DEVELOPER, 'GET', '/api/support')).json;
  assert.equal(mine.tickets.find((x) => x.id === next.id).similar[0].note, 'The role was missing');
  assert.equal(mine.lessons.length, 1);
  const theirs = (await ask(OWNER, 'GET', '/api/support')).json;
  assert.equal(theirs.lessons, null); assert.ok(!('notes' in (theirs.tickets[0] ?? {})) || theirs.tickets[0].notes === undefined);
  assert.equal((await post(DEVELOPER, 'suggest', { id: next.id })).json.code, 'ai_off');
  // The AI gets the text and the notes, never the name.
  let given; ctx.assistant.client = { beta: { messages: { create: async (x) => { given = x; return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi!' }] }; } } } };
  assert.equal((await post(DEVELOPER, 'suggest', { id: next.id })).json.text, 'Hi!');
  assert.ok(JSON.stringify(given).includes('The role was missing') && !JSON.stringify(given).includes('zoe'));
  ctx.assistant.client = null;
  await post(DEVELOPER, 'status', { id: next.id, status: 'closed' });
});

test('old tickets get the new statuses', () => {
  const old = { next: 3, access: {}, tickets: [{ id: 1, status: 'fixed', at: 1, updated: Date.now(), messages: [], seen: {} }, { id: 2, status: 'open', at: 1, updated: 2, messages: [], seen: {} }] };
  const { tickets } = new Support({ file: path.join(dir, 'old', 's.json'), data: old, save() {} }, client, { ...ctx }).data;
  assert.deepEqual(tickets.map((x) => [x.status, x.steps.length, x.notes.length]), [['resolved', 2, 0], ['open', 1, 0]]);
});

test('support gets in only after a yes, for a limited time, and never decides for the server', async () => {
  const names = async (who) => (await ask(who, 'GET', '/api/state?guild=10')).json.guilds.map((g) => g.id);
  assert.deepEqual(await names(DEVELOPER), []);
  assert.equal((await act(DEVELOPER, 'category', { name: 'x' })).status, 404);
  assert.equal((await act(DEVELOPER, 'allow', { days: 1 })).status, 404);
  assert.equal((await post(OWNER, 'ask', { guildId: '20', reason: 'let me in' })).json.code, 'gone');
  assert.equal((await act(OWNER, 'allow', { days: 1 })).json.code, 'gone'); // nothing was asked
  sent.length = 0;
  assert.equal((await post(DEVELOPER, 'ask', { guildId: '10', reason: 'Fix the roles', level: 'full' })).json.told, true);
  assert.equal(sent[0][0], OWNER);
  assert.equal((await post(DEVELOPER, 'ask', { guildId: '10', reason: 'again' })).json.code, 'asked');
  assert.deepEqual(await names(DEVELOPER), []);
  assert.equal((await act(OTHER, 'allow', { days: 1 })).status, 404);
  assert.equal((await act(ADMIN, 'allow', { days: 400 })).status, 400);
  assert.equal((await act(ADMIN, 'allow', { days: 1, backup: false })).json.code, 'not_agreed');
  assert.equal((await act(ADMIN, 'allow', { days: 1, backup: false, agreed: true })).status, 200);
  assert.match(sent.at(-1)[2], /did not make a backup/);
  assert.deepEqual(await names(DEVELOPER), ['10']); // and not the second server
  assert.equal((await act(DEVELOPER, 'category', { name: 'x' }, '20')).status, 404);

  const server = async () => (await ask(DEVELOPER, 'GET', '/api/support')).json.servers.find((s) => s.id === '10');
  await act(DEVELOPER, 'backup'); // support's own backup doesn't count as theirs
  assert.equal((await server()).backup.own, null);
  await act(OWNER, 'backup');
  assert.ok((await server()).backup.own);

  assert.equal((await act(DEVELOPER, 'category', { name: 'Fixed' })).status, 200);
  const [backup] = ctx.backups.list('10');
  for (const [action, body] of [['restore', { id: backup.id }], ['rebuild', {}], ['backupdelete', { id: backup.id }], ['allow', { days: 7 }], ['endsupport', {}], ['rolesave', { name: 'Boss', permissions: ['Administrator'] }]]) assert.equal((await act(DEVELOPER, action, body)).json.code, 'support_no', action);
  const boss = guild.addRole({ name: 'Boss', permissions: ['Administrator'] }, '900', 5); const high = guild.addRole({ name: 'High' }, '901', 6);
  for (const role of [boss, high]) assert.equal((await act(DEVELOPER, 'rolegive', { roleId: role.id, userId: DEVELOPER, on: true })).json.code, 'outranked');
  const state = (await ask(OWNER, 'GET', '/api/state?guild=10')).json.guilds.find((g) => g.id === '10');
  assert.equal(state.guest, false);
  assert.deepEqual(state.support.log.map((l) => [l.action, l.what]), [['category', 'Fixed'], ['backup', '']]);

  assert.equal((await act(OWNER, 'endsupport')).status, 200);
  assert.equal((await act(DEVELOPER, 'category', { name: 'y' })).status, 404); // at once
  assert.ok([...guild.channels.cache.values()].some((c) => c.name === 'Fixed')); // changes stay
});

test('access runs out, and a refusal holds for a day', async () => {
  await post(DEVELOPER, 'ask', { guildId: '10', reason: 'once more', level: 'full' });
  await act(OWNER, 'allow', { days: 1, backup: true, agreed: true });
  assert.ok(ctx.support.backupsOf(guild).own);
  ctx.support.data.access['10'].until = Date.now() - 1;
  assert.equal((await act(DEVELOPER, 'category', { name: 'z' })).status, 404);
  await post(DEVELOPER, 'ask', { guildId: '10', reason: 'and again' });
  await act(OWNER, 'refuse');
  assert.equal((await post(DEVELOPER, 'ask', { guildId: '10', reason: 'please' })).json.code, 'refused');
  assert.equal((await act(DEVELOPER, 'category', { name: 'z' })).status, 404);
});

test('the team sees who wrote a ticket, and the person only sees the name for tickets', async () => {
  const see = async (who, id) => (await ask(who, 'GET', '/api/support')).json.tickets.find((x) => x.id === id);
  const team = await see(DEVELOPER, 1); const own = await see(OWNER, 1);
  assert.deepEqual([team.handle, team.role, team.guildName, team.userName, team.messages[0].by], ['@someone', 'owner', "Hakz's Haven", 'hakz', '@someone']);
  assert.deepEqual([own.handle, own.role, own.messages[0].by], [undefined, undefined, 'hakz']);
  // A ticket from before gets its username when the team looks, and an admin is no owner.
  const old = ctx.support.data.tickets.find((x) => x.id === 1); const was = { ...old };
  delete old.username; delete old.role; old.userId = ADMIN;
  const later = await see(DEVELOPER, 1); assert.deepEqual([later.handle, later.role], ['@someone', 'admin']);
  Object.assign(old, was);
  assert.equal(ctx.support.from({ username: 'a_b_', role: 'member', guildName: 'X' }, (s, ...v) => String.raw({ raw: s }, ...v)), '**@a\\_b\\_** · Member, X');
});

test('nobody can flood the developer', async () => {
  for (let n = 0; n < 4; n += 1) await post(OTHER, 'open', { kind: 'question', text: `q${n}` });
  assert.equal((await post(OTHER, 'open', { kind: 'question', text: 'q' })).json.code, 'too_many_open');
  let last; for (let n = 0; n < 20; n += 1) last = await post(OTHER, 'reply', { id: 2, text: `m${n}` });
  assert.equal(last.json.code, 'too_many');
});

test('the portal shows how Haki is doing, only to the person who runs it, and never a secret', async () => {
  const { Health, hide } = await import('../src/health.js');
  Object.assign(ctx, { dataDir: dir, seesJoins: false, keepsData: true });
  ctx.health = new Health(new JsonFile(path.join(dir, 'e.json'), []), ctx);
  const token = `${'M'.repeat(26)}.abcdef.${'x'.repeat(38)}`;
  process.env.DISCORD_CLIENT_SECRET = 'very-secret-value';
  for (let n = 0; n < 2; n += 1) ctx.health.add(['Failed with %s', `${token} very-secret-value sk-ant-api03-abc`, new Error('boom')]);
  delete process.env.DISCORD_CLIENT_SECRET;
  assert.equal((await ask(OWNER, 'GET', '/api/support')).json.health, null);
  const { health } = (await ask(DEVELOPER, 'GET', '/api/support')).json;
  assert.deepEqual([health.servers, health.joins, health.version, health.errors.length, health.errors[0].n], [2, false, '1.0.0', 1, 2]);
  assert.match(health.errors[0].text, /Failed with .*boom/);
  for (const secret of [token, 'very-secret-value', 'sk-ant']) assert.ok(!JSON.stringify(health).includes(secret), secret);
  assert.equal(hide('login#abc-123'), '[hidden]');
  assert.equal((await post(OWNER, 'clearerrors')).status, 403);
  await post(DEVELOPER, 'clearerrors');
  assert.equal((await ask(DEVELOPER, 'GET', '/api/support')).json.health.errors.length, 0);
});
