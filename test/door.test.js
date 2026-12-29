import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Collection, PermissionFlagsBits as P } from 'discord.js';
import { actions } from '../src/actions.js';
import { handleDoor, readDoor, readWelcome } from '../src/door.js';
import { JsonFile } from '../src/json-file.js';
import { NICHES, rulesFor, topicsFor, welcomeFor } from '../src/niches.js';
import { TempStore } from '../src/store.js';
import { TEMPLATES } from '../src/templates.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const NEW = '500000000000000009'; const OLD = '500000000000000008';
function person(guild, id, name) {
  const m = fakeMember(guild, id, name); m.roles.cache = new Collection(); m.displayName = name;
  m.roles.add = async (r) => { m.roles.cache.set(r.id, r); };
  return m;
}
function setup() {
  const { client, guild } = fakeClient(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'door-'));
  const settings = new JsonFile(path.join(dir, 's.json'), {});
  const owner = person(guild, OWNER, 'hakz');
  guild.roles.everyone.permissions.add(P.ViewChannel, P.SendMessages);
  const one = guild.members.fetch; guild.members.fetch = async (q) => (q === undefined ? guild.people : one(q));
  return { client, guild, owner, ctx: { settings, store: new TempStore(path.join(dir, 't.json')), by: { id: OWNER, name: 'hakz', member: owner }, seesJoins: true } };
}
const wait = async (f) => { for (let i = 0; i < 200 && !f(); i += 1) await new Promise((r) => { setTimeout(r, 5); }); assert.ok(f()); };
const seenBy = (guild, channel) => { const o = channel.permissionOverwrites.cache.get(guild.id); return o?.deny.has(P.ViewChannel) ? false : o?.allow.has(P.ViewChannel) || guild.roles.everyone.permissions.has(P.ViewChannel); };
function click(guild, member, customId) {
  const out = []; const i = { customId, guild, member, user: member.user, locale: 'en-US', deferReply: async () => {}, deferUpdate: async () => {}, editReply: async (m) => { out.push(m); } };
  return { i, out, ids: () => out.at(-1).components.flatMap((r) => r.toJSON().components) };
}

test('a setup gives the three top roles, topics, and an entrance that closes behind current members', async () => {
  for (const template of Object.keys(TEMPLATES)) {
    const { guild, owner, ctx } = setup(); const old = person(guild, OLD, 'old');
    await actions.template(guild, { template, lang: 'en', door: true }, ctx);
    for (const name of ['Founder', 'Owner', 'Admin']) assert.ok(owner.roles.cache.some((r) => r.name === name), `${template}: ${name}`);
    await wait(() => !readDoor(ctx.settings, guild).adding);
    const door = readDoor(ctx.settings, guild);
    assert.deepEqual([door.on, door.broken, door.niche], [true, false, template]);
    assert.ok(old.roles.cache.has(door.roleId), 'people who were here keep access');
    const visible = [...guild.channels.cache.values()].filter((c) => seenBy(guild, c));
    assert.ok(visible.every((c) => c.id === door.infoId || c.parentId === door.infoId), template);
    assert.ok(visible.some((c) => c.id === door.verifyId) && visible.some((c) => c.id === door.rulesId));
    assert.ok(guild.roles.cache.get(door.roleId).permissions.has(P.ViewChannel));
    // What is made later follows, wherever it is made.
    const later = await guild.channels.create({ name: 'later', type: ChannelType.GuildText });
    assert.equal(seenBy(guild, later), false);
    // Changing the access of a public channel to read-only keeps it public.
    await actions.access(guild, { channelId: door.rulesId, mode: 'readonly', roleIds: [] }, ctx);
    assert.equal(seenBy(guild, guild.channels.cache.get(door.rulesId)), true);
    const channels = guild.channels.cache.size;
    await actions.door(guild, {}, ctx); assert.equal(guild.channels.cache.size, channels, 'repairing adds nothing twice');
    await actions.door(guild, { captcha: false, accept: false }, ctx);
    assert.ok(guild.roles.everyone.permissions.has(P.ViewChannel)); assert.equal(readDoor(ctx.settings, guild).on, false);
  }
});

test('newcomers need the captcha and then the rules', async () => {
  const { guild, ctx } = setup(); await actions.door(guild, { captcha: true, accept: true }, ctx); await wait(() => !readDoor(ctx.settings, guild).adding);
  const log = await guild.channels.create({ name: 'hello', type: ChannelType.GuildText });
  await actions.welcome(guild, { on: true, channelId: log.id, text: 'Hi {user}, {name}, {server}, {count}' }, ctx);
  const m = person(guild, NEW, 'newbie'); const { roleId } = readDoor(ctx.settings, guild);
  // Accepting without the captcha leads back to it.
  let c = click(guild, m, `door:accept:${roleId}:11`); await handleDoor(c.i, ctx); assert.equal(c.ids().length, 5); assert.equal(m.roles.cache.size, 0);
  // Changing the button's settings doesn't help either.
  c = click(guild, m, `door:accept:${roleId}:00`); await handleDoor(c.i, ctx); assert.equal(m.roles.cache.size, 0);
  const words = { pizza: '🍕', elephant: '🐘', bicycle: '🚲', cactus: '🌵', guitar: '🎸', sailboat: '⛵', butterfly: '🦋', key: '🔑', banana: '🍌', umbrella: '☂️', turtle: '🐢', candle: '🕯️' };
  const solve = (r, right) => { const e = words[r.out.at(-1).content.split('## ')[1]]; return r.ids().find((b) => (b.emoji.name === e) === right).custom_id; };
  c = click(guild, m, `door:pick:${roleId}:11:${'x'.repeat(10)}:0`); await handleDoor(c.i, ctx);
  c.i.customId = solve(c, false); await handleDoor(c.i, ctx); assert.match(c.out.at(-1).content, /^Not that one/);
  c.i.customId = solve(c, true); await handleDoor(c.i, ctx); assert.match(JSON.stringify(c.out.at(-1).embeds[0]), /Rules of/); assert.equal(m.roles.cache.size, 0);
  c.i.customId = c.ids()[0].custom_id; await handleDoor(c.i, ctx); assert.ok(m.roles.cache.has(roleId));
  assert.equal(guild.sent.at(-1)[1].content, `Hi <@${NEW}>, newbie, Hakz's Haven, 14`);
  // Three wrong answers mean a break.
  const bad = person(guild, '500000000000000007', 'bot'); c = click(guild, bad, `door:go:${roleId}:11`); await handleDoor(c.i, ctx);
  for (let n = 0; n < 3; n += 1) { c.i.customId = solve(c, false); await handleDoor(c.i, ctx); }
  assert.match(c.out.at(-1).content, /Wait a minute/); assert.equal(c.ids().length, 0);
  c.i.customId = `door:go:${roleId}:11`; await handleDoor(c.i, ctx); assert.match(c.out.at(-1).content, /Wait a minute/);
  // A role with power is never handed out, even when the settings are lost.
  const admin = guild.addRole({ name: 'Boss', permissions: [P.Administrator] }); ctx.settings.data = {};
  c = click(guild, bad, `door:go:${admin.id}:00`); await handleDoor(c.i, ctx); assert.equal(bad.roles.cache.size, 0);
});

test('rules and texts fit every niche and both languages', async () => {
  for (const niche of NICHES) for (const lang of ['en', 'fr']) {
    assert.ok(rulesFor(niche, lang).split('\n').length >= 6); assert.ok(!rulesFor(niche, lang).includes('|')); assert.match(welcomeFor(niche, lang), /\{user\}/);
    for (const name of ['general', 'rules', 'my-own-thing']) assert.ok(topicsFor(name, niche, lang).every((x) => x && !/[|{}]/.test(x)), name);
  }
  assert.match(topicsFor('general', 'support', 'en')[0], /open a ticket/); assert.deepEqual(topicsFor('', 'support', 'en'), []);
  const { guild, ctx } = setup();
  await actions.rules(guild, { rules: ' One \n\n Two ', niche: 'gaming', post: true }, ctx);
  assert.equal(readDoor(ctx.settings, guild).rules, 'One\nTwo'); assert.match(JSON.stringify(guild.sent.at(-1)[1].embeds), /1\.\*\* One/);
  await assert.rejects(actions.rules(guild, { rules: ' ', niche: 'gaming' }, ctx)); await assert.rejects(actions.rules(guild, { rules: 'x', niche: 'toString' }, ctx));
  assert.match(readWelcome(ctx.settings, guild).text, /Player/);
  await assert.rejects(actions.welcome(guild, { on: true, channelId: 'x' }, ctx));
});
