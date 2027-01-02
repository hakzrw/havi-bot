import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { actions } from '../src/actions.js';
import { isBeta, readBeta, TASKS } from '../src/beta.js';
import { handleFeedback, handleHelp } from '../src/help.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { dataOf } from '../src/privacy.js';
import { allows } from '../src/reach.js';
import { Support } from '../src/support.js';
import { setSwitch, useSwitches } from '../src/switches.js';
import { EN, FR } from '../web/text.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BOSS = '500000000000000077'; const MEMBER = '500000000000000005';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'beta-')); const file = (n, d) => new JsonFile(path.join(dir, n), d);
const { client, guild } = fakeClient(); const sent = []; const logged = [];
client.application = { owner: { id: BOSS } }; client.users = { fetch: async (id) => ({ id, username: 'someone' }), send: async (id, m) => sent.push([id, m.embeds[0].data.title, m.embeds[0].data.description]) };
const settings = file('s.json', {}); const ctx = { settings, life: file('l.json', {}), cases: file('c.json', []), serves: () => true, publicUrl: 'https://havi.example', backups: { list: () => [] } };
ctx.managers = new Managers(client, ctx); ctx.support = new Support(file('support.json', {}), client, ctx);
ctx.devs = { has: () => false, get: () => null, ids: () => [], can: () => false, note: (...x) => logged.push(x) };
useSwitches(file('sw.json', {})); after(() => useSwitches(null));
const boss = { id: BOSS, name: 'boss' };

function says(id, { locale = 'en', about, message, bits = [] } = {}) {
  const said = []; const member = guild.people.get(id) ?? fakeMember(guild, id, 'ben');
  return { said, i: { guild, member, user: { id, username: 'ben' }, locale, memberPermissions: new PermissionsBitField(bits), options: { getString: (k) => ({ about, message })[k] }, deferReply: async function d() { this.deferred = true; }, reply: async (m) => said.push(m), editReply: async (m) => said.push(m) } };
}
const help = async (more) => { const { i, said } = says(MEMBER, more); await handleHelp(i, ctx); return said[0].embeds[0].data; };
let turn = 0; const feedback = async (more, id = String(600000000000000000n + BigInt(turn += 1))) => { const { i, said } = says(id, more); await handleFeedback(i, ctx); return { id, text: said[0].content }; };

test('/help shows only what works here, and the team commands only to the team', async () => {
  let x = await help(); assert.match(x.description, /\/feedback/); assert.doesNotMatch(x.description, /\/rank|\/daily|\/ticket|\/suggest/); assert.equal(x.fields, undefined);
  settings.data[guild.id] = { levels: { on: true }, coins: { on: true } };
  x = await help({ locale: 'fr' }); assert.match(x.description, /\*\*\/rank\*\* · Voir ton niveau/); assert.match(x.description, /\/daily/);
  setSwitch({ feature: 'coins', on: false }, 'x'); assert.doesNotMatch((await help()).description, /\/daily/); setSwitch({ feature: 'coins', on: true }, 'x');
  const team = (await help({ bits: [P.ModerateMembers] })).fields[0].value; assert.match(team, /\/warn/); assert.doesNotMatch(team, /\/ban|\/dashboard/);
  assert.match((await help({ bits: [P.Administrator] })).fields[0].value, /\/dashboard/);
});

test('/feedback becomes a ticket with the server, in the language of the person', async () => {
  const { id, text } = await feedback({ about: 'idea', message: 'More hats', locale: 'fr' }); assert.match(text, /Merci.*ticket 1/); assert.match(text, /havi\.example\/tickets/);
  const [x] = ctx.support.data.tickets; assert.deepEqual([x.kind, x.via, x.guildId, x.lang, x.userId], ['request', 'feedback', guild.id, 'fr', id]);
  assert.ok(sent.some(([to, , body]) => to === BOSS && /More hats/.test(body) && !/Beta/.test(body))); assert.ok(sent.some(([to]) => to === id));
  assert.match((await feedback({ about: 'bug', message: 'again' }, id)).text, /just left/);
  assert.match((await feedback({ about: 'bug', message: '   ' })).text, /Write something/);
  assert.equal(dataOf(guild, id, ctx).feedback[0].text, 'More hats');
  assert.match((await (async () => { const { i, said } = says('7'); await handleFeedback(i, { ...ctx, support: null }); return said; })())[0].content, /can't get messages/);
});

test('a beta server goes first, and its admins get a list that ticks itself where it can', async () => {
  assert.throws(() => ctx.support.setBeta({ id: MEMBER }, { guildId: guild.id, on: true }), /lead/); assert.throws(() => actions.betatry(guild, { task: 'levels', done: true }, ctx));
  assert.equal(readBeta(ctx, guild.id), null);
  ctx.support.setBeta(boss, { guildId: guild.id, on: true }); ctx.support.setBeta(boss, { guildId: guild.id, on: true }); assert.deepEqual(logged.map((x) => x[1]), ['beta_on']);
  assert.deepEqual(readBeta(ctx, guild.id).filter((x) => x.done), []); assert.match((await help()).footer.text, /feedback/);
  sent.length = 0; await feedback({ about: 'bug', message: 'Broken' }); assert.ok(sent.some(([to, , body]) => to === BOSS && /Beta server/.test(body)));
  await actions.betatry(guild, { task: 'levels', done: true }, ctx); await actions.betatry(guild, { task: 'temp', done: true }, ctx); await actions.betatry(guild, { task: 'temp', done: false }, ctx);
  assert.throws(() => actions.betatry(guild, { task: 'feedback', done: true }, ctx)); assert.throws(() => actions.betatry(guild, { task: '__proto__', done: true }, ctx));
  settings.data[guild.id].tested = { at: Date.now(), bad: 0 };
  assert.deepEqual(readBeta(ctx, guild.id).filter((x) => x.done).map((x) => x.id), ['test', 'levels', 'feedback']);
  assert.deepEqual(ctx.support.servers(new Set(), BOSS)[0].beta, { done: 3, of: TASKS.length });
  const first = ctx.support.servers(new Set(), BOSS)[0]; assert.equal(first.icon, null); ctx.support.client.guilds.cache.get(first.id).iconURL = () => 'https://cdn.discordapp.com/x.png'; assert.equal(ctx.support.servers(new Set(), BOSS)[0].icon, 'https://cdn.discordapp.com/x.png');
  assert.ok(ctx.support.listFor(BOSS).every((x) => x.beta === true)); assert.equal(ctx.support.listFor(ctx.support.data.tickets[0].userId)[0].beta, undefined);
  assert.equal(allows('full', 'betatry'), false);
  ctx.support.setBeta(boss, { guildId: guild.id, on: false }); assert.equal(isBeta(settings, guild.id), false); assert.equal(settings.data[guild.id].levels.on, true);
  for (const id of TASKS) for (const words of [EN, FR]) assert.ok(words[`bt_${id}`] && words[`bt_${id}Text`], id);
});
