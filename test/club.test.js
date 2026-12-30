import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Collection, PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { describeClub, handleIdea, onStar, suggest } from '../src/club.js';
import { handleForm } from '../src/forms.js';
import { useSettings } from '../src/lang.js';
import { handleMail, isMail, mailButton, readMail, takeMail } from '../src/modmail.js';
import { handleRoom, isRoom, onRoom, tickVoice } from '../src/rooms.js';
import { keepTranscript, writeTranscript } from '../src/transcript.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BEN = '600000000000000001'; const MIA = '600000000000000002'; const file = (data) => ({ data, save() {} });
function setup() {
  const { client, guild } = fakeClient(); const owner = fakeMember(guild, guild.ownerId, 'hakz', { position: 90, admin: true }); const ben = fakeMember(guild, BEN, 'ben'); const mia = fakeMember(guild, MIA, 'mia', { position: 50, admin: true });
  const settings = file({}); useSettings(settings, client); let n = 0; const make = guild.channels.create;
  // Messages that can be found, changed and removed again.
  guild.channels.create = async (d) => { const c = await make(d); const all = new Collection(); const send = c.send; c.messages = { fetch: async (q) => (typeof q === 'string' ? all.get(q) ?? Promise.reject(new Error('gone')) : new Collection([...all].reverse().filter(([id]) => !q.before || Number(id) < Number(q.before)).slice(0, q.limit))) }; c.isThread = () => false; c.parent = guild.channels.cache.get(c.parentId) ?? null; c.members = new Collection(); c.setTopic = async (x) => { c.topic = x; }; c.setName = async (x) => { c.name = x; }; c.setUserLimit = async (x) => { c.userLimit = x; };
    c.send = async (m) => { await send(m); const id = String(n += 1); const flat = { id, url: `https://discord.com/${id}`, content: m.content ?? '', author: { id: '1', username: 'Haki', bot: true }, attachments: new Collection(), createdTimestamp: 1e12, edit: async (x) => Object.assign(flat, view(x)), delete: async () => all.delete(id), poll: m.poll && { end: async () => { flat.ended = true; } }, ...view(m) }; all.set(id, flat); return flat; }; return c; };
  const view = (m) => ({ ...(m.content === undefined ? {} : { content: m.content }), ...(m.embeds ? { embeds: m.embeds.map((e) => e.data ?? e) } : {}), components: m.components ?? [], files: m.files });
  return { client, guild, owner, ben, mia, ctx: { settings, life: file({}), cases: file([]), serves: () => true, by: { id: owner.id, name: 'hakz', member: owner } } };
}
const text = (guild, name, overwrites) => guild.channels.create({ name, type: 0, permissionOverwrites: overwrites ?? [] }); const secret = (guild, name) => text(guild, name, [{ id: guild.id, deny: [P.ViewChannel] }]);
// Someone presses, writes or sends a form.
function act(guild, member, customId, more = {}) {
  const out = []; const i = { customId, guild, member, user: member.user, locale: 'en-US', memberPermissions: { has: (x) => member.permissions.has(P.Administrator) || member.permissions.has(x) }, reply: async (m) => { i.replied = true; out.push(m); }, deferReply: async () => { i.deferred = true; }, deferUpdate: async () => { i.deferred = true; }, editReply: async (m) => out.push(m), followUp: async (m) => out.push(m), update: async (m) => out.push(m), showModal: async (m) => out.push(m), ...more, fields: { getTextInputValue: (k) => more.values?.[k] ?? '' } };
  return { i, out, last: () => out.at(-1)?.content ?? out.at(-1) };
}

test('copies of conversations: complete, harmless and private', async () => {
  const { guild, ben, ctx } = setup(); const open = await text(guild, 'general'); await assert.rejects(actions.transcripts(guild, { on: true, channelId: open.id }, ctx), { code: 'public_room' });
  const room = await secret(guild, 'copies'); await actions.transcripts(guild, { on: true, channelId: room.id }, ctx); const ticket = await secret(guild, 'ticket-1');
  for (let k = 0; k < 230; k += 1) { const m = await ticket.send({ content: `line ${k}`, embeds: [] }); m.author = { id: BEN, username: 'ben' }; m.member = ben; } const bad = await ticket.send({ content: `<script>alert(1)</script> <@${BEN}>`, embeds: [] }); bad.author = { id: BEN, username: 'ben' };
  const { file: f, count } = await writeTranscript(ticket, 'ticket <1>', ctx); const html = f.attachment.toString(); assert.equal(count, 231); assert.ok(html.indexOf('line 0<') < html.indexOf('line 229<') && !html.includes('<script>') && html.includes('@ben') && f.name === 'ticket-1.html');
  assert.equal(await keepTranscript(ticket, 'ticket-1', ctx, 'mia'), true); assert.equal(guild.sent.at(-1)[0], 'copies'); guild.channels.cache.delete(room.id); await assert.rejects(keepTranscript(ticket, 'x', ctx, 'mia'), { code: 'no_copies' });
});
test('private messages to the team, and back', async () => {
  const { client, guild, ben, mia, ctx } = setup(); await actions.mail(guild, { on: true, roleIds: [] }, ctx); const dm = []; const say = (content) => ({ author: ben.user, content, attachments: new Collection(), react: async (x) => dm.push(x), channel: { send: async (m) => dm.push(m) } });
  const stranger = { ...say('hi'), author: { id: '600000000000000009', username: 'x' } }; assert.equal(await takeMail(stranger, client, ctx), false);
  assert.equal(await takeMail(say('help me'), client, ctx), true); assert.match(dm[0].content, /team of a server/); assert.equal(readMail(ctx.settings, guild).list.length, 0); await takeMail(say('please'), client, ctx); assert.equal(dm.length, 1); // nothing leaves before they say yes
  const yes = act(null, ben, dm[0].components[0].components[0].data.custom_id); await mailButton(yes.i, client, ctx); assert.match(yes.last(), /Sent to the team/); const room = guild.channels.cache.find(isMail); assert.equal(room.permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel), true); assert.equal(room.permissionOverwrites.cache.has(BEN), false); assert.match(guild.sent.at(-1)[1].embeds[0].data.description, /help me\nplease/);
  await takeMail(say('and this'), client, ctx); assert.equal(dm.at(-1), '✅'); assert.equal(guild.channels.cache.filter(isMail).size, 1);
  const no = act(guild, ben, 'mail:back', { channel: room, values: { text: 'x' } }); await handleMail(no.i, ctx); assert.match(no.last(), /Only the team/);
  const back = act(guild, mia, 'mail:back', { channel: room, values: { text: 'We help you' } }); await handleMail(back.i, ctx); assert.equal(client.dms.at(-1)[0], BEN); assert.equal(client.dms.at(-1)[1].embeds[0].data.description, 'We help you'); assert.ok(!JSON.stringify(client.dms.at(-1)[1]).includes('mia')); // the member sees the team, not who
  await handleMail(act(guild, mia, 'mail:close', { channel: room }).i, ctx); assert.match(client.dms.at(-1)[1].content, /closed your conversation/); await takeMail(say('again'), client, ctx); assert.equal(dm.at(-1).components.length, 1);
});
test('applications: one at a time, private answers, and a role at the end', async () => {
  const { client, guild, ben, mia, ctx } = setup(); const role = guild.addRole({ name: 'Helper' }); const open = await text(guild, 'join'); const room = await secret(guild, 'staff');
  const form = { title: 'Join us', questions: ['Why?', 'Age?'], channelId: open.id, reviewId: room.id, roleId: role.id }; await assert.rejects(actions.formsave(guild, { ...form, reviewId: open.id }, ctx), { code: 'public_room' }); await assert.rejects(actions.formsave(guild, { ...form, questions: [] }, ctx), { code: 'questions' }); await actions.formsave(guild, form, ctx);
  const { id } = ctx.settings.data[10].forms[0]; const go = act(guild, ben, `app:go:${id}`); await handleForm(go.i, ctx); assert.equal(go.out[0].data.title, 'Join us');
  const send = act(guild, ben, `app:send:${id}`, { values: { q0: 'Fun', q1: '20' } }); await handleForm(send.i, ctx); assert.match(send.last(), /Sent/); const twice = act(guild, ben, `app:go:${id}`); await handleForm(twice.i, ctx); assert.match(twice.last(), /still reading/);
  const card = guild.sent.at(-1); assert.equal(card[0], 'staff'); assert.deepEqual(card[1].embeds[0].data.fields.map((f) => f.value), ['Fun', '20']); const message = { embeds: [card[1].embeds[0].toJSON()] }; const yes = `app:yesdone:${id}:${BEN}`;
  const cheat = act(guild, ben, yes, { message }); await handleForm(cheat.i, ctx); assert.match(cheat.last(), /manage roles/); assert.equal(ben.roles.cache.size, 0);
  const ok = act(guild, mia, yes, { message, values: { note: 'Welcome' } }); await handleForm(ok.i, ctx); assert.ok(ben.roles.cache.has(role.id)); assert.match(ben.log.at(-1)[1], /accepted your application: Join us[\s\S]*Welcome/); assert.equal(ok.out.at(-1).components.length, 0);
});
test('polls, suggestions and stars', async () => {
  const { client, guild, ben, mia, ctx } = setup(); const c = await text(guild, 'chat');
  await assert.rejects(actions.poll(guild, { channelId: c.id, question: 'Q', answers: ['a'], hours: 24 }, ctx), { code: 'poll_answers' }); await actions.poll(guild, { channelId: c.id, question: 'When?', answers: ['Fri', 'Sat'], hours: 24 }, ctx); assert.equal(guild.sent.at(-1)[1].poll.duration, 24);
  const { polls } = describeClub(guild, ctx); await actions.pollend(guild, { id: polls[0].id }, ctx); assert.ok(describeClub(guild, ctx).polls[0].endsAt <= Date.now());
  await actions.ideas(guild, { on: true, channelId: c.id, threads: false }, ctx); const s = act(guild, ben, '', { options: { getString: () => 'More music' } }); await suggest(s.i, ctx); assert.match(s.last(), /posted/); const post = await c.messages.fetch(Object.keys(ctx.life.data[10].ideas)[0]);
  const up = act(guild, mia, 'idea:up', { message: post }); await handleIdea(up.i, ctx); assert.equal(up.out[0].components[0].components[0].data.label, '1'); await handleIdea(act(guild, mia, 'idea:down', { message: post }).i, ctx); assert.deepEqual(ctx.life.data[10].ideas[post.id].up, []);
  const no = act(guild, ben, `idea:set:yes:${post.id}`, { channel: c }); await handleIdea(no.i, ctx); assert.match(no.last(), /Only the team/); await handleIdea(act(guild, mia, `idea:set:yes:${post.id}`, { channel: c }).i, ctx); assert.match(post.embeds[0].title, /Accepted/); assert.match(client.dms.at(-1)[1].content, /now: Accepted/);
  await assert.rejects(actions.stars(guild, { on: true, channelId: '', emoji: 'nope', count: 2 }, ctx)); assert.ok(!guild.channels.cache.some((x) => /starboard/.test(x.name))); await actions.stars(guild, { on: true, channelId: '', emoji: '⭐', count: 2 }, ctx); assert.ok(guild.channels.cache.find((x) => /⭐・starboard$/.test(x.name)).permissionOverwrites.cache.get(guild.id).deny.has(P.SendMessages));
  ctx.life.data[10].ideas = {}; await handleIdea(act(guild, mia, `idea:set:plan:${post.id}`, { channel: c }).i, ctx); assert.match(post.embeds[0].description, /^More music/); // also without its memory
  const board = await text(guild, 'best'); await actions.stars(guild, { on: true, channelId: board.id, emoji: '⭐', count: 2 }, ctx); let fans = [BEN, MIA]; const m = { id: '9', guild, channelId: c.id, channel: c, author: ben.user, member: ben, content: 'gold', attachments: new Collection(), createdTimestamp: 1e12, url: 'https://discord.com/9' };
  const r = { message: m, emoji: { name: '⭐' }, fetch: async () => ({ users: { fetch: async () => new Collection(fans.map((x) => [x, { id: x }])) } }) }; m.reactions = { cache: new Collection([['⭐', r]]) }; const count = () => guild.sent.filter(([n]) => n === 'best').length;
  await onStar(r, ctx); assert.equal(count(), 0); fans = [BEN, MIA, '7']; await Promise.all([onStar(r, ctx), onStar(r, ctx)]); assert.equal(count(), 1); assert.equal(guild.sent.at(-1)[1].embeds[0].data.description, 'gold');
  c.permissionsFor = () => ({ has: () => false }); await onStar({ ...r, message: { ...m, id: '10' } }, ctx); assert.equal(count(), 1); // private channels stay private
});
test('a room of your own, and points for talking', async () => {
  const { guild, ben, mia, ctx } = setup(); await actions.rooms(guild, { on: true, limit: 4 }, ctx); const hub = guild.channels.cache.get(ctx.settings.data[10].rooms.channelId); assert.match(hub.name, /Create a room/);
  const moves = []; ben.voice = { setChannel: async (x) => moves.push(x.id ?? x) }; await onRoom({ channelId: null }, { guild, id: BEN, channelId: hub.id, member: ben }, ctx); const room = guild.channels.cache.get(moves[0]); assert.match(room.name, /ben's room/); assert.equal(room.userLimit, 4); assert.ok(isRoom(room, ctx) && !isRoom(hub, ctx));
  room.members.set(MIA, mia); const other = act(guild, fakeMember(guild, '600000000000000003', 'zoe'), 'room:lock', { channel: room }); await handleRoom(other.i, ctx); assert.match(other.last(), /belongs to/); await handleRoom(act(guild, ben, 'room:lock', { channel: room }).i, ctx); assert.ok(room.permissionOverwrites.cache.get(guild.id).deny.has(P.Connect));
  await onRoom({ channelId: room.id }, { guild, id: BEN, channelId: null, member: ben }, ctx); assert.equal(ctx.life.data[10].rooms[room.id].by, MIA); room.members.clear(); await onRoom({ channelId: room.id }, { guild, id: MIA, channelId: null, member: mia }, ctx); assert.ok(!guild.channels.cache.has(room.id));
  await actions.levels(guild, { on: true, voice: true, where: 'none', rewards: [], text: '' }, ctx); const at = (member, x = {}) => [member.id, { channelId: '5', member, ...x }]; guild.voiceStates = { cache: new Collection([at(ben)]) }; const client = { guilds: { cache: new Collection([['10', guild]]) } }; const xp = () => ctx.life.data[10].people?.[BEN]?.xp ?? 0;
  await tickVoice(client, ctx); assert.equal(xp(), 0); guild.voiceStates.cache.set(...at(mia, { deaf: true })); await tickVoice(client, ctx); assert.equal(xp(), 0); guild.voiceStates.cache.set(...at(mia)); await tickVoice(client, ctx); assert.equal(xp(), 6);
});
