import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AutoModerationActionType as Act, AuditLogEvent as A, ChannelType, Collection } from 'discord.js';
import { BAD_WORDS, DISGUISED } from '../src/bad-words.js';
import { onCensor, setCensor } from '../src/censor.js';
import { useSettings } from '../src/lang.js';
import { add, describe, flush, onAudit, onDelete, onEdit, onVoice, readLogs, setLogs } from '../src/logs.js';
import { getAutomod } from '../src/moderation.js';
import * as pictures from '../src/pictures.js';
import { handleShield, isAdult, onPicture, onStatus, setShield } from '../src/shield.js';
import { setRules, handleDoor } from '../src/door.js';
import { fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const BEN = '600000000000000001'; const MOD = '600000000000000002';
const file = (data) => ({ data, save() {} });
function setup(more = {}) {
  const { client, guild } = fakeClient(); const owner = fakeMember(guild, OWNER, 'hakz', { position: 90, admin: true });
  const ben = fakeMember(guild, BEN, 'ben'); const mod = fakeMember(guild, MOD, 'mia', { position: 50, admin: true });
  const settings = file({}); useSettings(settings);
  return { client, guild, owner, ben, mod, ctx: { settings, life: file({}), cases: file([]), serves: () => true, seesMessages: true, seesStatuses: true, by: { id: OWNER, name: 'hakz', member: owner }, ...more } };
}
const told = (guild, room) => guild.sent.filter(([name]) => name === room).map(([, m]) => m.content ?? m.embeds?.map((e) => e.data.description).join('\n'));

test('the server logs make their own private channel and write what happened', async () => {
  const { client, guild, ctx } = setup(); guild.addRole({ name: 'Moderator' }, '77', 5);
  const { channelId, name } = await setLogs(guild, { on: true }, ctx);
  assert.match(name, /🧾.*server-logs/);
  const room = guild.channels.cache.get(channelId); assert.ok(room.permissionOverwrites.cache.get('10').deny.has('ViewChannel')); assert.ok(room.permissionOverwrites.cache.get('77').allow.has('ViewChannel'));
  assert.deepEqual(readLogs(ctx.settings, guild), { on: true, kinds: { messages: true, members: true, voice: true, server: true }, channelId, broken: false });
  const author = { id: BEN, bot: false }; const message = (over) => ({ guild, author, channelId: '5', url: 'https://discord.com/x', attachments: new Collection(), content: 'hello', editedTimestamp: 1, ...over });
  onDelete(message({}), ctx); onDelete(message({ channelId }), ctx); onDelete(message({ author: { id: '1', bot: true } }), ctx);
  onEdit(message({ content: 'old' }), message({ content: 'new', editedTimestamp: 2 }), ctx); onEdit(message({}), message({}), ctx);
  const voice = (c) => ({ guild, id: BEN, channelId: c, member: guild.people.get(BEN) }); onVoice(voice(null), voice('8'), ctx); onVoice(voice('8'), voice('9'), ctx); onVoice(voice('9'), voice('9'), ctx);
  onAudit({ action: A.ChannelCreate, executorId: OWNER, targetId: '8', target: { name: 'chat_room' }, changes: [], reason: 'fun' }, guild, ctx);
  onAudit({ action: A.MemberBanAdd, executorId: client.user.id, targetId: BEN, changes: [] }, guild, ctx); // Haki writes its own bans itself
  await flush(guild, ctx); const text = told(guild, name).at(-1);
  for (const x of ['turned them on', 'A message from', '> hello', '> old', '> new', 'joined <#8>', 'moved from <#8> to <#9>', 'made the channel <#8> (chat\\_room)', 'Reason: fun']) assert.ok(text.includes(x), x);
  assert.equal(text.match(/A message from/g).length, 1); assert.ok(!text.includes('banned'));
  await setLogs(guild, { kinds: { voice: false } }, ctx); onVoice(voice('9'), voice(null), ctx); await flush(guild, ctx); assert.ok(!told(guild, name).at(-1).includes('left'));
  for (let n = 0; n < 100; n += 1) add(guild, 'server', 'x'.repeat(500), ctx); const before = guild.sent.length; await flush(guild, ctx);
  for (const [, m] of guild.sent.slice(before)) assert.ok(m.embeds.length <= 10 && m.embeds.reduce((s, e) => s + e.data.description.length, 0) <= 6000 && m.embeds.every((e) => e.data.description.length <= 4096));
  assert.ok(told(guild, name).at(-1).includes('40 more'));
  const roles = describe({ action: A.MemberRoleUpdate, executorId: OWNER, targetId: BEN, changes: [{ key: '$add', new: [{ name: 'VIP' }] }, { key: '$remove', new: [{ name: 'New' }] }] }, guild); assert.match(roles[1], /gave.*VIP[\s\S]*took.*New/);
  assert.equal(describe({ action: 9999, changes: [] }, guild), null);
});

test('the rules can go in any channel, without a role', async () => {
  const { guild, ctx } = setup(); const chat = await guild.channels.create({ name: 'general', type: ChannelType.GuildText }); const roles = guild.roles.cache.size;
  await setRules(guild, { rules: 'Be kind', post: true, channelId: chat.id, read: true }, ctx);
  assert.equal(guild.roles.cache.size, roles); assert.equal(guild.sent.at(-1)[0], 'general'); assert.equal(guild.sent.at(-1)[1].components[0].components[0].data.custom_id, 'door:read');
  const said = []; await handleDoor({ customId: 'door:read', guild, user: { id: BEN }, locale: 'en-US', reply: async (m) => said.push(m.content) }, ctx); assert.match(said[0], /accepted the rules/);
  await setRules(guild, { rules: 'Be kind', post: true, read: false }, ctx); assert.equal(guild.sent.at(-1)[1].components.length, 0);
});

test('the bad words: a sensible list, then a warning, then five minutes', async () => {
  assert.ok(BAD_WORDS.length < 300 && BAD_WORDS.every((w) => w.length <= 60 && w === w.toLowerCase())); assert.ok(DISGUISED.length <= 10 && DISGUISED.every((x) => x.length <= 260));
  const res = DISGUISED.map((x) => new RegExp(x.replace('(?i)', ''), 'iu')); const hit = (x) => res.some((r) => r.test(x));
  for (const x of ['fuuuck you', 'f u c k', 'sh1t', 'biiitch', 'puuute', 'puta1n', 'merdeee', 'connnard']) assert.ok(hit(x), x);
  for (const x of ['it\'s hit', 'Niger', 'Nigeria', 'the duck', 'compute', 'put it in', 'FC Köln', 'mercredi', 'connaissance', 'night', 'salopette', 'députés']) assert.ok(!hit(x), x);
  const { guild, ctx, ben } = setup(); await setCensor(guild, { on: true, words: ['Zut ', 'zut'], allowed: ['merde'] }, ctx);
  const { features } = await getAutomod(guild); assert.deepEqual([features.censor.on, features.censor.words, features.censor.allowed], [true, ['zut'], ['merde']]);
  const [ruleId, rule] = [...guild.rules.entries()][0]; assert.ok(rule.triggerMetadata.keywordFilter.length <= 1000 && rule.triggerMetadata.keywordFilter.includes('zut')); assert.ok(rule.actions[0].metadata.customMessage.length <= 150); assert.equal(rule.actions.length, 2);
  await setCensor(guild, { on: true }, ctx); assert.deepEqual((await getAutomod(guild)).features.censor.words, ['zut']); // turning it on again keeps their words
  const said = (type = Act.BlockMessage) => ({ guild, userId: BEN, ruleId, channelId: '5', action: { type } }); let now = Date.now();
  assert.equal(await onCensor(said(Act.SendAlertMessage), ctx, now), null);
  assert.equal((await onCensor(said(), ctx, now)).entry.action, 'warn'); assert.equal(await onCensor(said(), ctx, now + 100), null);
  now += 60_000; const { entry } = await onCensor(said(), ctx, now); assert.deepEqual([entry.action, entry.minutes], ['timeout', 5]); assert.match(ben.log.at(-1)[1], /timed out[\s\S]*Bad language/);
  now += 25 * 3_600_000; assert.equal((await onCensor(said(), ctx, now)).entry.action, 'warn');
  await setCensor(guild, { on: false }, ctx); assert.equal(await onCensor(said(), ctx, now + 60_000), null);
  await assert.rejects(setCensor(guild, { on: true, words: ['a'.repeat(61)] }, ctx), { code: 'long_text' });
});
test('Discord refusing a pattern still leaves the plain words', async () => {
  const { guild, ctx } = setup(); const make = guild.autoModerationRules.create;
  guild.autoModerationRules.create = async (d) => { if (d.triggerMetadata.regexPatterns.length) throw Object.assign(new Error('bad'), { code: 50035 }); return make(d); };
  await setCensor(guild, { on: true }, ctx); assert.equal((await getAutomod(guild)).features.censor.on, true);
});

const HASH = 'f0'.repeat(64);
const look = (verdict, over = {}) => ({ ...pictures, inTurn: (work) => work(), download: async () => Buffer.from('x'), fingerprint: async () => HASH, words: async () => verdict, judge: (text, known) => (known ? 'sure' : text || null), ...over });
const post = (guild, ctx, gone, over = {}) => { const id = String(Math.random()); return { id, guild, channelId: '5', content: '', author: { id: BEN, bot: false }, member: guild.people.get(BEN), attachments: new Collection([['1', { url: 'https://cdn.discordapp.com/a.png', contentType: 'image/png', size: 5 }]]), delete: async () => gone.push(id), ...over }; };

test('what the words of a picture say', () => {
  const { judge } = pictures;
  assert.equal(judge('MrBeast is giving away $2,500. Join this casino and receive free credits. Claim your reward.'), 'sure'); assert.equal(judge('Mr Beast casino, use promo code BEAST'), 'sure');
  assert.equal(judge('Best casino online. Use promo code WIN500 and withdraw'), 'unsure'); assert.equal(judge('MrBeast is giving away $1,000,000'), 'unsure');
  for (const x of ['MrBeast: I gave 1000 people a house', 'Movie night on Friday', 'Giveaway! Claim your reward in our server', 'Withdraw from the exam']) assert.equal(judge(x), null, x);
});
test('a sure scam picture is a ban, an unsure one goes to the mods', async () => {
  const { guild, ctx, ben } = setup(); await setShield(guild, { scam: true }, ctx); const gone = []; const room = guild.channels.cache.get(ctx.settings.data[10].logChannelId).name;
  assert.equal(await onPicture(post(guild, ctx, gone, { member: guild.people.get(MOD) }), ctx, look('sure')), null); // the team may post anything
  assert.equal(await onPicture(post(guild, ctx, gone), ctx, look('')), null); assert.equal(gone.length, 0);
  assert.equal(await onPicture(post(guild, ctx, gone, { content: 'careful, this is a scam' }), ctx, look('sure')), 'unsure'); // someone who warns the others is never banned by itself
  assert.equal(guild.bans.length, 0); assert.ok(gone.length >= 1); assert.deepEqual(ben.log.at(-1), ['timeout', 86_400_000]);
  const card = guild.sent.filter(([n]) => n === room).at(-1)[1]; assert.equal(card.files[0].name, 'SPOILER_picture.png'); const [ban, ok] = card.components[0].components.map((b) => b.data.custom_id);
  const press = async (customId, member, may = true) => { const said = []; await handleShield({ customId, guild, user: { id: member.id, username: member.user.username }, member, locale: 'en-US', memberPermissions: { has: () => may }, message: { embeds: [card.embeds[0].toJSON()] }, deferUpdate: async () => {}, reply: async (m) => said.push(m), followUp: async (m) => said.push(m), editReply: async (m) => said.push(m) }, ctx); return said; };
  assert.match((await press(ban, ben, false))[0].content, /can ban members/); assert.equal(guild.bans.length, 0);
  await press(ok, guild.people.get(MOD)); assert.deepEqual(ben.log.at(-1), ['timeout', null]);
  assert.equal(await onPicture(post(guild, ctx, gone), ctx, look('sure')), null); // the mods said it's fine
  const done = await press(ban, guild.people.get(MOD)); assert.deepEqual(guild.bans, [BEN]); assert.equal(done.at(-1).components.length, 0); assert.match(ctx.cases.data.at(-1).reason, /scam picture/);
  assert.equal(await onPicture(post(guild, ctx, gone), ctx, look('')), 'sure'); assert.equal(guild.bans.length, 2); // now it is known
});
test('one picture in three channels at once', async () => {
  const { guild, ctx } = setup(); await setShield(guild, { scam: true, hold: false }, ctx); const gone = []; const now = Date.now() + 1e9;
  const l = look(''); for (const [n, want] of [[1, null], [2, null], [3, 'unsure']]) assert.equal(await onPicture(post(guild, ctx, gone, { channelId: String(n) }), ctx, l, now + n), want);
  assert.equal(gone.length, 3); await assert.rejects(setShield(guild, { scam: true }, { ...ctx, seesMessages: false }), { code: 'need_messages' });
});
test('adult servers in a status', async () => {
  assert.ok(isAdult({ name: 'NSFW Lounge' }) && isAdult({ name: 'x', nsfwLevel: 3 }) && isAdult({ name: 'Chill', description: 'free nudes' }));
  assert.ok(!isAdult({ name: 'Chill', description: 'No NSFW, be nice. 18+' }) && !isAdult({ name: 'Essex gamers', nsfwLevel: 2, description: null }));
  const { client, guild, ctx } = setup(); let asked = 0; guild.presences = { cache: new Collection() }; await setShield(guild, { status: true }, ctx);
  client.fetchInvite = async (code) => { asked += 1; return { guild: code === 'bad' ? { id: '99', name: 'NSFW Lounge', nsfwLevel: 0 } : { id: '98', name: 'Chess club', nsfwLevel: 0 } }; };
  const has = (state, userId = BEN) => ({ guild, userId, activities: [{ type: 4, state }] });
  assert.equal(await onStatus(has('join discord.gg/chess'), ctx), false); assert.equal(await onStatus(has('hello'), ctx), false); assert.equal(await onStatus(has('discord.gg/bad', MOD), ctx), false);
  assert.equal(await onStatus(has('come discord.gg/bad'), ctx), true); assert.deepEqual(guild.bans, [BEN]); assert.match(ctx.cases.data.at(-1).reason, /adult server.*NSFW Lounge/); assert.equal(asked, 2);
});
test('reading a real picture', async () => {
  const { default: sharp } = await import('sharp');
  const lines = ['MrBeast', 'My own crypto casino is open!', 'Register with promo code BEAST', 'and get $2,500 for free.'];
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="500"><rect width="100%" height="100%" fill="#000"/>${lines.map((l, i) => `<text x="40" y="${80 + i * 70}" font-family="sans-serif" font-size="34" fill="#fff">${l}</text>`).join('')}<circle cx="560" cy="400" r="60" fill="#fd8"/></svg>`);
  const png = await sharp(svg).png().toBuffer(); const small = await sharp(png).resize(420).jpeg({ quality: 50 }).toBuffer();
  assert.ok(pictures.apart(await pictures.fingerprint(png), await pictures.fingerprint(small)) <= 24);
  assert.equal(pictures.judge(await pictures.words(small)), 'sure'); await pictures.stopReading();
  assert.equal(await pictures.download('https://evil.example/a.png'), null);
});
