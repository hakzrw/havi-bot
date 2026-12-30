import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Collection } from 'discord.js';
import { useSettings } from '../src/lang.js';
import { hostsIn, loadList, onLink, useList, verdictOf } from '../src/links.js';
import { handleShield, setShield } from '../src/shield.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BEN = '600000000000000001'; const file = (data) => ({ data, save() {} });
test('which links are bad', async () => {
  useList(['evil.example', 'gift.vercel.app', 'discord.com', 'vercel.app', 'steam-free.ru']);
  assert.deepEqual(hostsIn('see [discord.com](https://Evil.Example/x) and https://discord.com/a, <https://ok.org>'), ['evil.example', 'discord.com', 'ok.org']);
  for (const x of ['evil.example', 'www.evil.example', 'gift.vercel.app', 'discord-nitro.gift', 'dlscord.com', 'free-discord-nitro.xyz', 'steamcommunlty.com']) assert.ok(verdictOf(x), x);
  for (const x of ['discord.com', 'cdn.discordapp.com', 'support.discord.com', 'mysite.vercel.app', 'discord.js.org', 'discordbotlist.com', 'steamcommunity.com', 'steampowered.com', 'steamdb.info', 'github.com', 'example']) assert.equal(verdictOf(x), null, x);
  assert.equal(verdictOf('www.evil.example', ['evil.example']), null);
  const big = Array.from({ length: 1200 }, (_, n) => `bad${n}.example`); let n = 0;
  assert.equal(await loadList(null, async (u) => { n += 1; return { ok: true, json: async () => (u.includes('list.json') && !u.includes('domain') ? big : { domains: ['x1.example'] }) }; }, Date.now() + 2 * 86_400_000), 1201); assert.equal(n, 2);
});
test('a scam link, a hacked account, and the decision of a moderator', async () => {
  useList(['evil.example']); const { guild } = fakeClient(); const ben = fakeMember(guild, BEN, 'ben'); const mod = fakeMember(guild, '600000000000000002', 'mia', { position: 50, admin: true }); const settings = file({}); useSettings(settings);
  const ctx = { settings, cases: file([]), serves: () => true, seesMessages: true, by: { id: guild.ownerId, name: 'hakz' } }; await setShield(guild, { links: true }, ctx); const gone = [];
  const say = (content, channelId = '5', member = ben) => ({ id: `${Math.random()}`, guild, channelId, content, author: member.user, member, attachments: new Collection(), delete: async () => gone.push(channelId) }); let now = Date.now();
  assert.equal(await onLink(say('hello https://ok.org'), ctx, now), null); assert.equal(await onLink(say('https://evil.example', '5', mod), ctx, now), null);
  assert.equal(await onLink(say('free https://evil.example/x'), ctx, now), 'link'); assert.equal(gone.length, 1); assert.deepEqual(ben.log.find((x) => x[0] === 'timeout'), ['timeout', 86_400_000]); assert.match(ben.log.at(-1)[1], /change your Discord password/); assert.equal(guild.bans.length, 0);
  const card = guild.sent.at(-1)[1]; assert.match(card.embeds[0].data.description, /evil\[\.\]example/); assert.equal(card.files.length, 0);
  const cards = guild.sent.length; await onLink(say('again https://evil.example/y'), ctx, now + 10); assert.equal(guild.sent.length, cards); assert.equal(gone.length, 2); // one case for one wave
  const press = (n) => handleShield({ customId: card.components[0].components[n].data.custom_id, guild, user: { id: mod.id, username: 'mia' }, member: mod, locale: 'en-US', memberPermissions: { has: () => true }, message: { embeds: [card.embeds[0].toJSON()] }, deferUpdate: async () => {}, editReply: async () => {}, followUp: async () => {} }, ctx);
  await press(1); assert.deepEqual(settings.data[10].shield.allowed, ['evil.example']); assert.equal(await onLink(say('https://evil.example'), ctx, now + 20), null);
  now += 120_000; for (const n of ['1', '2', '3']) assert.equal(await onLink(say('look discord.gg/abc', n), ctx, now), null); assert.equal(await onLink(say('look  discord.gg/abc', '4'), ctx, now), 'hacked'); assert.equal(gone.length, 6);
  now += 120_000; for (const n of ['1', '2', '3', '4', '5']) assert.equal(await onLink(say('good night', n), ctx, now), null); // words alone are fine
  await assert.rejects(setShield(guild, { allowed: ['not a site'] }, ctx), { code: 'bad_sites' }); await setShield(guild, { allowed: ['https://www.good.org/page'] }, ctx); assert.deepEqual(settings.data[10].shield.allowed, ['good.org']);
  await press(0); assert.deepEqual(guild.bans, [BEN]); assert.match(ctx.cases.data.at(-1).reason, /scam link/);
});
