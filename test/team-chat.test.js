import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Devs, JOBS } from '../src/devs.js';
import { Feed } from '../src/feed.js';
import { JsonFile } from '../src/json-file.js';
import { Support } from '../src/support.js';
import { MAX_CHAT } from '../src/team-chat.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const OWNER = '500000000000000001'; const ANA = '500000000000000055'; const BEN = '500000000000000066'; const LEA = '500000000000000044';
const as = (id) => ({ id, name: `u${id.slice(-2)}` });
async function setup(old = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-')); const { client } = fakeClient(); const home = fakeClient().guild; Object.assign(home, { id: '20', ownerId: BOSS, client }); client.guilds.cache.set('20', home);
  for (const [name, data] of Object.entries(old)) fs.writeFileSync(path.join(dir, name), JSON.stringify(data));
  const sent = []; client.users = { send: async (id, m) => { sent.push([id, m.embeds[0].data.title, m.embeds[0].data.description]); }, fetch: async (id) => ({ id, username: `u${id.slice(-2)}`, bot: false }) };
  const file = (n, d) => new JsonFile(path.join(dir, n), d); const ctx = { managers: { isOperator: (id) => id === BOSS, operatorId: () => BOSS } };
  ctx.devs = new Devs(file('devs.json', {}), client, ctx, { keepsData: true }); ctx.feed = new Feed(file('n.json', {}), '1.0.0');
  const start = () => { ctx.support = new Support(file('support.json', {}), client, ctx); return ctx.team; }; start();
  for (const [id, n, job, first, surname] of [[ANA, 'ana', 'agent', 'Alex', 'Kim'], [BEN, 'ben', 'senior', 'Alex', ''], [LEA, 'lea', 'lead', 'Lea', '']]) { fakeMember(home, id, n); await ctx.devs.add({ who: n, job, can: JOBS[job].can, level: JOBS[job].level, first, surname }); }
  sent.length = 0;
  const { team } = ctx; const say = (id, text, more = {}) => team.say(as(id), { text, ...more }).id; const see = (id, room = 'team', at) => team.chat(id, room, at); const last = (id, room) => see(id, room).chat.at(-1);
  const kinds = (id) => ctx.feed.of(id).list.filter((x) => !x.read).map((x) => x.kind);
  return { dir, ctx, team, sent, say, see, last, start, kinds };
}
const code = (c) => (e) => e.code === c;

test('replies, mentions, reactions and edits', async () => {
  const { team, sent, say, see, last, kinds, ctx } = await setup();
  const a = say(ANA, 'First'); say(BEN, 'Second', { reply: a }); assert.deepEqual([last(ANA).reply.id, last(ANA).reply.text, last(ANA).reply.mine], [a, 'First', true]);
  say(BEN, 'x', { reply: 999 }); assert.equal(last(ANA).reply, undefined);
  const dm = team.people(ANA).find((x) => x.id === BEN).room; say(ANA, 'private'); say(ANA, 'other room', { room: dm, reply: a }); assert.equal(last(ANA, dm).reply, undefined); // never quotes another conversation
  team.unsay(as(ANA), { id: a }); assert.equal(see(ANA).chat.find((x) => x.text === 'Second').reply.id, null);
  // The longest name wins, an address is no mention, and only the mentioned person gets a Discord message.
  sent.length = 0; for (const id of [ANA, BEN, LEA]) ctx.feed.read(id);
  const m = say(LEA, 'Hi @alex k. see me@Alex.com'); assert.deepEqual(sent.map((x) => x[0]), [ANA]); assert.match(sent[0][2], /#general/); assert.match(sent[0][2], /Hi @Alex K\. see me@Alex\.com/);
  assert.deepEqual([kinds(ANA), kinds(BEN)], [['team_mention'], ['team_message']]); assert.deepEqual([last(ANA).you, last(BEN).you, last(BEN).text], [true, false, 'Hi @Alex K. see me@Alex.com']);
  sent.length = 0; team.edit(as(LEA), { id: m, text: 'Hi @Alex K. and @Alex' }); assert.deepEqual(sent.map((x) => x[0]), [BEN]); assert.ok(last(ANA).edited); // Ana already knew
  ctx.devs.get(ANA).first = 'Anna'; assert.equal(last(BEN).text, 'Hi @Anna K. and @Alex');
  assert.throws(() => team.edit(as(ANA), { id: m, text: 'mine now' }), code('not_mine')); assert.throws(() => team.edit(as(LEA), { id: m, text: ' ' }), code('empty_text'));
  team.react(as(ANA), { id: m, emoji: '👍' }); team.react(as(BEN), { id: m, emoji: '👍' }); assert.deepEqual([last(ANA).reactions[0].names.length, last(LEA).reactions[0].mine], [2, false]);
  team.react(as(ANA), { id: m, emoji: '👍' }); team.react(as(BEN), { id: m, emoji: '👍' }); assert.equal(last(ANA).reactions, undefined);
  assert.throws(() => team.react(as(ANA), { id: m, emoji: '<b>' })); assert.throws(() => team.react(as(OWNER), { id: m, emoji: '👍' }), code('gone'));
  assert.deepEqual(see(LEA).talk.read, []); team.heard(as(BEN), { room: 'team' }); assert.deepEqual(see(LEA).talk.read, ['Alex']);
});

test('channels for leads stay with the leads, everywhere', async () => {
  const { team, sent, say, see, last, ctx } = await setup();
  assert.deepEqual(team.channels(ANA).map((c) => c.key), ['general', 'urgent', 'ideas', 'handover']); assert.equal(team.channels(LEA).at(-1).leads, true);
  const id = say(LEA, 'Raise for @Alex K. soon', { room: 'ch:4' }); team.pin(as(LEA), { id, on: true });
  assert.equal(sent.some((x) => x[0] === ANA), false); assert.equal(last(LEA, 'ch:4').names, undefined); // someone who can't see it is not called
  assert.deepEqual(see(ANA, 'ch:4'), { chat: [], talk: null }); assert.equal(team.unread(ANA), 0); assert.equal(team.unread(BOSS), 1); assert.deepEqual(team.search(ANA, 'raise').messages, []); assert.equal(team.search(LEA, 'RAISE').messages.length, 1);
  for (const act of [() => say(ANA, 'x', { room: 'ch:4' }), () => team.search(OWNER, 'raise')]) assert.throws(act, code('gone'));
  assert.throws(() => team.react(as(ANA), { id, emoji: '👍' }), code('no_message'));
  assert.throws(() => say(ANA, 'x', { room: ['team'] }), code('gone')); assert.throws(() => say(ANA, 'x', { room: 'ch:99' }), code('gone'));
  assert.throws(() => team.setChannel(as(ANA), { name: 'mine' }), code('pin_lead')); assert.throws(() => team.dropChannel(as(LEA), { room: 'team' }), code('no_room'));
  const { room } = team.setChannel(as(LEA), { name: ' # Night  shift', leads: true }); assert.equal(team.channel(room).name, 'Night shift'); assert.equal(team.inRoom(BEN, room), false);
  team.setChannel(as(LEA), { room, name: null, leads: false }); assert.equal(team.inRoom(BEN, room), true); assert.equal(team.channel(room).name, 'Night shift');
  team.setChannel(as(LEA), { room: 'team', leads: true }); assert.equal(team.inRoom(BEN, 'team'), true);
  say(BEN, 'gone soon', { room }); team.dropChannel(as(LEA), { room }); assert.equal(team.search(BEN, 'gone soon').messages.length, 0); assert.equal(team.inRoom(LEA, room), false);
  // Less trust on the team means no more leads' channel, at once.
  ctx.devs.change({ id: LEA, can: {} }); assert.equal(team.inRoom(LEA, 'ch:4'), false);
  // Pins
  const own = say(ANA, 'rule'); assert.throws(() => team.pin(as(ANA), { id: own, on: true }), code('pin_lead')); team.pin(as(BOSS), { id: own, on: true }); assert.equal(see(ANA).talk.pins[0].text, 'rule');
});

test('the chat of a ticket is for the team, never for whoever wrote it', async () => {
  const { dir, team, ctx, say, see, kinds } = await setup(); const { support } = ctx;
  const { id } = await support.open({ id: OWNER, name: 'hakz' }, null, { kind: 'question', text: 'Hello?' }); const { id: mine } = await support.open(as(BEN), null, { kind: 'question', text: 'From Ben' });
  const room = `ticket:${id}`; for (const x of [ANA, BEN, LEA, BOSS]) ctx.feed.read(x);
  say(ANA, 'odd person', { room }); assert.deepEqual([kinds(BEN), kinds(LEA)], [[], []]); // nobody else takes part yet
  say(BEN, 'I know them', { room }); assert.deepEqual(kinds(ANA), ['team_ticket']); assert.deepEqual([team.unread(ANA), team.unread(LEA)], [1, 0]);
  assert.throws(() => say(OWNER, 'x', { room }), code('gone')); assert.ok(!JSON.stringify(support.listFor(OWNER)).includes('odd person'));
  say(ANA, 'about Ben', { room: `ticket:${mine}` }); assert.equal(team.inRoom(BEN, `ticket:${mine}`), false); assert.equal(team.search(BEN, 'about ben').messages.length, 0); assert.ok(!team.ticketRooms(BEN).some((x) => x.ticket === mine));
  assert.throws(() => say(ANA, 'x', { room: 'ticket:99' }), code('gone')); assert.equal(see(LEA, room).chat.length, 2);
  // 90 days after the end, the ticket goes and its chat with it.
  const ticket = support.find(id, BOSS); ticket.status = 'closed'; ticket.updated = Date.now() - 91 * 86_400_000; assert.ok(fs.existsSync(path.join(dir, 'chat', `ticket-${id}.json`)));
  support.save(); assert.deepEqual(fs.readdirSync(path.join(dir, 'chat')).filter((f) => f.startsWith(`ticket-${id}.`)), []);
});

test('thousands of messages stay, pinned ones longest, and old ones can be found and shown', async () => {
  const { team, say, see, start, ctx } = await setup();
  const own = team.store('team'); own.data = Array.from({ length: MAX_CHAT }, (_, n) => ({ id: n + 1, userId: ANA, by: 'x', at: n + 1, text: n === 9 ? 'Café needle' : `m${n}`, files: [], ...(n === 0 ? { pin: 1 } : {}) })); team.data.next = MAX_CHAT + 1;
  assert.equal(team.search(BEN, 'cafe need').messages[0].id, 10);
  let x = see(BEN, 'team', 10); assert.ok(x.chat.some((m) => m.id === 10) && x.talk.newer && !x.talk.older); x = see(BEN); assert.deepEqual([x.chat.length, x.talk.older, x.talk.newer], [100, true, false]);
  say(BEN, 'one more'); assert.deepEqual([own.data.length, own.data[0].id, own.data[1].id], [MAX_CHAT, 1, 3]);
  // After a restart everything is back.
  const again = start(); assert.equal(again.list('team').length, MAX_CHAT); assert.equal(again.data.next, MAX_CHAT + 2); assert.equal(ctx.team, again);
});

test('the chat of older versions moves into the new files once', async () => {
  const dm = `dm:${BEN}:${ANA}`.replace(/dm:(\d+):(\d+)/, (_, a, b) => `dm:${[a, b].sort().join(':')}`);
  const { dir, team, start } = await setup({ 'team.json': { next: 8, chat: [{ id: 3, room: 'team', userId: BOSS, by: 'b', text: 'all', at: 1, files: [] }, { id: 7, room: dm, userId: ANA, by: 'a', text: 'two', at: 2, files: [] }], seen: { [BEN]: { team: 3 } }, shifts: {} } });
  const check = (x) => { assert.deepEqual([x.chat(BEN, 'team').chat[0].text, x.chat(BEN, dm).chat[0].text, x.chat(LEA, dm).chat.length, x.fresh(BEN, 'team'), x.fresh(BEN, dm), x.data.next], ['all', 'two', 0, 0, 1, 8]); };
  check(team); check(start()); assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'team.json'))).chat, undefined);
});

test('old files go after 90 days, except in pinned messages', async () => {
  const { team, say, see } = await setup(); const DAY = 86_400_000;
  const put = async (name) => (await team.upload(as(BEN), name, [Buffer.from('hello')])).id; const there = (id) => fs.existsSync(team.pathOf(id));
  const [a, b, loose] = [await put('a.txt'), await put('b.txt'), await put('loose.txt')];
  const m = say(BEN, 'Look', { files: [a] }); const p = say(BEN, 'Rules', { files: [b] }); team.pin(as(LEA), { id: p, on: true });
  assert.equal(team.sweep(Date.now() + 2 * 3_600_000), 1); assert.equal(team.open(BEN, loose), null); // never sent
  assert.equal(team.sweep(Date.now() + 89 * DAY), 0); assert.equal(team.sweep(Date.now() + 91 * DAY), 1);
  await new Promise((r) => { setTimeout(r, 50); }); assert.deepEqual([there(a), there(b)], [false, true]);
  const now = see(ANA).chat; assert.deepEqual([now.find((x) => x.id === m).text, now.find((x) => x.id === m).cleared, now.find((x) => x.id === m).files], ['Look', 1, []]); assert.equal(now.find((x) => x.id === p).cleared, undefined);
  // Taking the pin off starts the 90 days again.
  team.data.files[b].at = Date.now() - 200 * DAY; assert.equal(team.sweep(), 0); team.pin(as(LEA), { id: p, on: false }); assert.equal(team.sweep(), 0); assert.equal(team.sweep(Date.now() + 91 * DAY), 1);
});

test('the space for files follows the disk and leaves some free', async () => {
  const { team, ctx } = await setup(); const MB = 1_000_000; const disk = (all, free) => { team.disk = () => ({ bsize: MB, blocks: all, bavail: free }); }; const limit = () => Math.round(team.space().limit / MB);
  disk(500, 490); assert.equal(limit(), 300); disk(5000, 4900); assert.equal(limit(), 3000); disk(50_000, 49_000); assert.equal(limit(), 5000);
  disk(500, 200); assert.equal(limit(), 50); disk(500, 100); assert.equal(limit(), 0);
  await assert.rejects(team.upload(as(BEN), 'a.txt', [Buffer.from('hello')]), code('files_full')); assert.deepEqual(fs.readdirSync(team.dir), []);
  team.disk = () => { throw new Error('no'); }; assert.equal(limit(), 300); disk(50_000, 49_000); ctx.keepsData = false; assert.equal(limit(), 300);
});

test('the list shows the last message, and the ticks tell who has read it', async () => {
  const { team, say, see } = await setup(); const room = (id, r = 'team') => team.channels(id).find((c) => c.room === r);
  assert.equal(room(BEN).last, null);
  const id = say(ANA, 'The birthday card works again.');
  assert.deepEqual([room(ANA).last.mine, room(ANA).last.text, room(ANA).last.seen], [true, 'The birthday card works again.', false]); assert.equal(room(BEN).last.mine, false); assert.ok(room(BEN).last.by);
  const own = () => see(ANA).chat.find((x) => x.id === id); assert.deepEqual([own().seen, own().read], [false, []]);
  team.heard(as(BEN), { room: 'team' }); assert.equal(own().seen, false); assert.equal(own().read.length, 1);
  for (const x of team.members('team')) if (x !== ANA) team.heard(as(x), { room: 'team' });
  assert.equal(own().seen, true); assert.equal(room(ANA).last.seen, true);
  const theirs = see(BEN).chat.find((x) => x.id === id); assert.ok(!('read' in theirs) && !('seen' in theirs)); // only the writer sees who read it
  const leads = team.channels(BOSS).find((c) => c.leads); say(BOSS, 'Only for leads.', { room: leads.room });
  assert.equal(room(BOSS, leads.room).last.text, 'Only for leads.'); assert.ok(!JSON.stringify([team.channels(ANA), team.people(ANA), team.ticketRooms(ANA)]).includes('Only for leads'));
  const dm = team.constructor.between(BEN, LEA); say(BEN, 'Just for you.', { room: dm }); assert.equal(team.people(LEA).find((x) => x.id === BEN).last.text, 'Just for you.'); assert.ok(!JSON.stringify(team.people(ANA)).includes('Just for you'));
});
