import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { Collection, PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { JsonFile } from '../src/json-file.js';
import { countMessage, describeLevels, handleBuy, levelCommand, levelOf, pointsFor } from '../src/levels.js';
import { lifeOf } from '../src/life.js';
import { readNews, tellNews } from '../src/news-channel.js';
import { checkAlerts, readAlerts, twitchName, youtubeName } from '../src/social.js';
import { notesOf } from '../src/patch-notes.js';
import { NEWS, textsOf } from '../src/whats-new.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const A = '500000000000000002'; const B = '500000000000000003';
const realFetch = globalThis.fetch; after(() => { globalThis.fetch = realFetch; delete process.env.TWITCH_CLIENT_ID; delete process.env.TWITCH_CLIENT_SECRET; });
function person(guild, id, name) { const m = fakeMember(guild, id, name); m.roles.cache = new Collection(); m.roles.highest = { position: 99 }; m.roles.add = async (r) => { m.roles.cache.set(r.id, r); }; return m; }
async function setup() {
  const { client, guild } = fakeClient(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fun-')); const owner = person(guild, OWNER, 'hakz');
  const channel = await guild.channels.create({ name: 'general', type: ChannelType.GuildText });
  const ctx = { settings: new JsonFile(path.join(dir, 's.json'), {}), life: new JsonFile(path.join(dir, 'l.json'), {}), by: { id: OWNER, name: 'hakz', member: owner }, serves: () => true };
  return { client, guild, ctx, a: person(guild, A, 'ann'), b: person(guild, B, 'ben'), channel };
}
const says = (guild, member, channel) => ({ guild, author: member.user, member, channel });
function command(guild, member, commandName, options = {}) {
  const out = []; const say = async (m) => { out.push(typeof m === 'string' ? { content: m } : m); };
  return { out, last: () => out.at(-1), i: { guild, member, user: member.user, locale: 'en-US', commandName, customId: options.customId, options: { getUser: () => options.member?.user ?? null, getMember: () => options.member ?? null, getInteger: () => options.amount }, deferReply: async () => {}, deferUpdate: async () => {}, editReply: say, followUp: say, reply: say } };
}

test('levels grow with messages, once a minute, and give their roles', async () => {
  assert.deepEqual([levelOf(0).level, levelOf(99).level, levelOf(100).level, levelOf(255).level], [0, 0, 1, 2]); assert.equal(pointsFor(0), 100);
  const { guild, ctx, a, channel } = await setup(); const role = guild.addRole({ name: 'Regular' }); const boss = guild.addRole({ name: 'Boss', permissions: [P.KickMembers] });
  await assert.rejects(actions.levels(guild, { on: true, where: 'here', rewards: [{ level: 1, roleId: boss.id }] }, ctx), { code: 'role_power' });
  await actions.levels(guild, { on: true, where: 'here', text: '{user} {level}', rewards: [{ level: 1, roleId: role.id }] }, ctx);
  let now = Date.now(); for (let n = 0; n < 8; n += 1) { await countMessage(says(guild, a, channel), ctx, now); await countMessage(says(guild, a, channel), ctx, now + 1000); now += 61_000; }
  const { xp } = lifeOf(ctx, guild).people[A]; assert.ok(xp >= 120 && xp <= 200, String(xp)); assert.ok(a.roles.cache.has(role.id)); assert.deepEqual(guild.sent.map((x) => x[1].content), [`<@${A}> 1`]);
  const shown = describeLevels(guild, ctx); assert.equal(shown.levels.top[0].level, 1); assert.equal(shown.days.reduce((n, d) => n + d.m, 0), 16); assert.equal(shown.days.at(-1).c, 14);
  const c = command(guild, a, 'rank'); await levelCommand(c.i, ctx); assert.match(c.last().files[0].description, /^Level 1 · #1/);
  const t = command(guild, a, 'top'); await levelCommand(t.i, ctx); assert.match(JSON.stringify(t.last().embeds), /🥇/);
  await actions.levelsreset(guild, { what: 'xp' }, ctx); assert.equal(lifeOf(ctx, guild).people[A].xp, 0);
  await assert.rejects(async () => actions.levelsreset(guild, { what: 'xp' }, { ...ctx, by: { id: A } }), { code: 'only_owner' });
});

test('coins: a daily gift, paying and the shop, never more than someone has', async () => {
  const { guild, ctx, a, b } = await setup(); const role = guild.addRole({ name: 'VIP' });
  let c = command(guild, a, 'daily'); await levelCommand(c.i, ctx); assert.match(c.last().content, /off/);
  await actions.coins(guild, { on: true, name: '', emoji: '', daily: 100, shop: [{ roleId: role.id, price: 80 }] }, ctx); const p = () => lifeOf(ctx, guild).people;
  c = command(guild, a, 'daily'); await levelCommand(c.i, ctx); await levelCommand(c.i, ctx); assert.equal(p()[A].coins, 100); assert.match(c.last().content, /already/);
  c = command(guild, a, 'pay', { member: b, amount: 500 }); await levelCommand(c.i, ctx); assert.match(c.last().content, /only have/);
  c = command(guild, a, 'pay', { member: a, amount: 5 }); await levelCommand(c.i, ctx); assert.match(c.last().content, /another/);
  c = command(guild, a, 'pay', { member: b, amount: 20 }); await levelCommand(c.i, ctx); assert.deepEqual([p()[A].coins, p()[B].coins], [80, 20]);
  c = command(guild, a, 'shop'); await levelCommand(c.i, ctx); const { custom_id: customId } = c.last().components[0].toJSON().components[0];
  c = command(guild, b, '', { customId }); await handleBuy(c.i, ctx); assert.match(c.last().content, /costs 80/); assert.equal(b.roles.cache.size, 0);
  c = command(guild, a, '', { customId: `buy:${role.id}:1` }); await handleBuy(c.i, ctx); assert.match(c.last().content, /changed/);
  c = command(guild, a, '', { customId }); await handleBuy(c.i, ctx); await handleBuy(c.i, ctx); assert.equal(p()[A].coins, 0); assert.ok(a.roles.cache.has(role.id)); assert.match(c.last().content, /already have/);
});

test('YouTube and Twitch alerts tell each new thing once, and nothing old', async () => {
  assert.deepEqual(youtubeName('https://www.youtube.com/@Some.Name/videos'), { handle: 'Some.Name' }); assert.deepEqual(youtubeName('https://youtube.com/channel/UCabcdefghijklmnopqrstuv'), { id: 'UCabcdefghijklmnopqrstuv' });
  assert.throws(() => youtubeName('https://evil.example/x'), { code: 'bad_youtube' }); assert.equal(twitchName('https://www.twitch.tv/Some_One?x=1'), 'some_one'); assert.throws(() => twitchName('a/b c'), { code: 'bad_twitch' });
  const { client, guild, ctx, channel } = await setup(); const asked = []; let videos = [['aaaaaaaaaaa', 'Old', Date.now() - 1000]]; let live = []; let broken = false;
  globalThis.fetch = async (url, o) => {
    asked.push(String(url)); const ok = (body) => ({ ok: true, status: 200, text: async () => body, json: async () => body });
    if (String(url).includes('/feeds/')) return broken ? { ok: false, status: 404 } : ok(`<feed><title>Ann &amp; co</title>${videos.map(([id, title, at]) => `<entry><yt:videoId>${id}</yt:videoId><title>${title}</title><published>${new Date(at).toISOString()}</published></entry>`).join('')}</feed>`);
    if (String(url).includes('youtube.com/@')) return ok('..."externalId":"UCabcdefghijklmnopqrstuv"...');
    if (String(url).includes('oauth2')) { assert.match(String(o.body), /client_credentials/); return ok({ access_token: 'tok', expires_in: 5000 }); }
    if (String(url).includes('/users')) return ok({ data: [{ display_name: 'Some_One' }] });
    return ok({ data: live });
  };
  await actions.alertsave(guild, { kind: 'youtube', account: '@ann', channelId: channel.id, ping: 'here' }, ctx);
  await assert.rejects(actions.alertsave(guild, { kind: 'youtube', account: '@ann', channelId: channel.id }, ctx), { code: 'already_there' }); await assert.rejects(actions.alertsave(guild, { kind: 'twitch', account: 'some_one', channelId: channel.id }, ctx), { code: 'no_twitch' });
  await checkAlerts(client, ctx); assert.equal(guild.sent.length, 0, 'what was there before is not news');
  videos = [['bbbbbbbbbbb', 'New &amp; fun @everyone', Date.now()], ['ccccccccccc', 'Ancient', Date.now() - 9 * 86_400_000], ...videos]; broken = true; await checkAlerts(client, ctx); assert.equal(guild.sent.length, 0); broken = false;
  await checkAlerts(client, ctx); await checkAlerts(client, ctx); assert.equal(guild.sent.length, 1); const [, m] = guild.sent[0]; assert.match(m.content, /@here[\s\S]*New & fun @\u200beveryone[\s\S]*watch\?v=bbbbbbbbbbb/);
  process.env.TWITCH_CLIENT_ID = 'x'; process.env.TWITCH_CLIENT_SECRET = 'y';
  await actions.alertsave(guild, { kind: 'twitch', account: 'some_one', channelId: channel.id, ping: 'none' }, ctx); live = [{ id: '1', user_login: 'some_one', title: 'Hi', game_name: 'Chess' }];
  await checkAlerts(client, ctx); await checkAlerts(client, ctx); assert.equal(guild.sent.length, 2); assert.match(guild.sent[1][1].content, /live![\s\S]*Hi · Chess/);
  live = []; await checkAlerts(client, ctx); live = [{ id: '2', user_login: 'some_one', title: 'Again' }]; await checkAlerts(client, ctx); assert.equal(guild.sent.length, 3);
  await actions.alertdelete(guild, { id: 'twitch:some_one' }, ctx); assert.equal(readAlerts(ctx.settings, guild).length, 1);
});

test('the news goes to the chosen channel, once for each version, also after the settings are lost', async () => {
  const { client, guild, ctx } = await setup(); const channel = await guild.channels.create({ name: 'updates', type: ChannelType.GuildText }); const posted = [];
  const kept = (list) => list.map((c) => { const json = JSON.parse(JSON.stringify(c)); return { toJSON: () => json }; }); const last = () => textsOf(posted[0]).at(-1);
  channel.send = async (m) => { const x = { author: { id: '1' }, embeds: [], components: kept(m.components), edit: async (d) => { x.components = kept(d.components); } }; posted.unshift(x); return {}; };
  const old = (footer) => { const embed = { footer: { text: footer } }; const x = { author: { id: '1' }, components: [], embeds: [{ ...embed, toJSON: () => embed }], edit: async (d) => { x.embeds = d.embeds; } }; return x; }; // before 3.43
  channel.messages = { fetch: async () => new Collection(posted.map((x, n) => [String(n), x])) };
  await actions.news(guild, { on: true, channelId: channel.id }, ctx); assert.equal(posted.length, 1); assert.match(last(), new RegExp(`${NEWS.version.replaceAll('.', '\\.')}.*Haki News$`)); assert.doesNotMatch(JSON.stringify(posted.map(textsOf)), /Just for you/);
  await tellNews(client, ctx); assert.equal(posted.length, 1);
  ctx.settings.data = {}; await tellNews(client, ctx); assert.equal(posted.length, 1); assert.equal(readNews(ctx.settings, guild).channelId, channel.id);
  ctx.settings.data = {}; posted[0] = old('Version 1.0.0 · Haki News'); await tellNews(client, ctx); assert.equal(posted.length, 2);
  await actions.news(guild, { on: false }, ctx); ctx.settings.data = {}; posted.length = 1; await tellNews(client, ctx); assert.equal(posted.length, 1); assert.equal(readNews(ctx.settings, guild).on, false);
  assert.match(last(), /\d$/, 'the mark is gone'); assert.ok(textsOf(posted[0])[0].startsWith(`## ${notesOf().title}`), 'and nothing else');
  posted[0] = old('Version 1.0.0 · Haki News'); await actions.news(guild, { on: true, channelId: channel.id }, ctx); await actions.news(guild, { on: false }, ctx); assert.equal(posted.at(-1).embeds[0].footer.text, 'Version 1.0.0');
});
