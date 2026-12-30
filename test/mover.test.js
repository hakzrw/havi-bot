import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Collection } from 'discord.js';
import { actions } from '../src/actions.js';
import { levelOf } from '../src/levels.js';
import { otherBots, readCase, readLine } from '../src/mover.js';
import { dataOf, deleteData, handleMyData } from '../src/privacy.js';
import { fakeClient, fakeMember } from './fake-client.js';

const BEN = '600000000000000001'; const MIA = '600000000000000002'; const file = (data) => ({ data, save() {} });
function setup() {
  const { client, guild } = fakeClient(); fakeMember(guild, BEN, 'ben'); fakeMember(guild, MIA, 'mia'); guild.memberCount = 2;
  return { client, guild, ctx: { settings: file({}), life: file({}), cases: file([]), seesJoins: true, seesMessages: true, by: { id: MIA, name: 'mia' } } };
}
test('levels come along, and never go down', async () => {
  const { guild, ctx } = setup(); const role = guild.addRole({ name: 'Level 10' }); guild.people.get(BEN).roles.cache.set(role.id, role); const level = (id) => levelOf(ctx.life.data[10].people?.[id]?.xp ?? 0).level;
  const pairs = [{ roleId: role.id, level: 10 }]; assert.equal((await actions.moveroles(guild, { pairs }, ctx)).count, 1); assert.equal(level(BEN), 0); await actions.moveroles(guild, { pairs, go: true }, ctx); assert.equal(level(BEN), 10);
  await assert.rejects(actions.moveroles(guild, { pairs }, { ...ctx, seesJoins: false }), { code: 'needs_joins' }); await assert.rejects(actions.moveroles(guild, { pairs: [{ roleId: guild.id, level: 5 }] }, ctx), { code: 'gone' });
  const r = await actions.movelist(guild, { text: `#1 ben Level 4\n<@${MIA}> 7\nnobody 3\n`, go: true }, ctx); assert.deepEqual([r.count, r.same, r.missed, level(BEN), level(MIA)], [1, 1, 1, 10, 7]);
  assert.deepEqual(readLine('#3 Cool Guy 99 · Level 12 · 3,400 XP'), { id: null, name: 'Cool Guy 99', level: 12 }); assert.deepEqual(readLine('2. mia — niveau 8'), { id: null, name: 'mia', level: 8 }); assert.equal(readLine('hello'), null); assert.equal(readLine('ben 0'), null);
});
test('warnings from another bot\'s log', async () => {
  const { guild, ctx } = setup(); const at = 1.7e12; const mod = MIA; const msg = (id, m) => [id, { id, author: { id: '9', username: 'OldBot', bot: true }, createdTimestamp: at + Number(id), embeds: [], content: '', ...m }];
  const f = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
  const list = [msg('3', { embeds: [{ title: 'Member Banned', fields: f({ User: `<@${BEN}>`, Moderator: `<@${mod}>`, Reason: 'Spam' }) }] }), msg('2', { embeds: [{ author: { name: 'Avertissement' }, description: `**Membre :** ben (${BEN})\n**Raison :** insultes\n**Modérateur :** mia (${mod})`, fields: [] }] }), msg('1', { content: `welcome <@${BEN}>, no ban here` }), msg('0', { embeds: [{ title: 'Warned', description: `<@${BEN}> and <@${MIA}>` }] })];
  assert.equal(readCase(list[2][1])?.action ?? null, 'ban'); // looks like one, so people check the list first
  assert.equal(readCase(list[3][1]), null); const c = await guild.channels.create({ name: 'log', type: 0 }); c.messages = { fetch: async ({ before }) => new Collection(before ? [] : list.filter((x) => x[0] !== '1')) };
  const plan = await actions.movecases(guild, { channelId: c.id }, ctx); assert.equal(plan.count, 2); assert.equal(ctx.cases.data.length, 0);
  ctx.cases.data.push({ id: 1, guildId: guild.id, userId: BEN, action: 'warn', at: Date.now() }); await actions.movecases(guild, { channelId: c.id, go: true }, ctx); assert.deepEqual(ctx.cases.data.map((x) => [x.id, x.action, x.by ?? null, x.reason ?? null]), [[2, 'warn', 'mia', 'insultes'], [3, 'ban', 'mia', 'Spam'], [1, 'warn', null, null]]);
  assert.equal((await actions.movecases(guild, { channelId: c.id, go: true }, ctx)).count, 0); await assert.rejects(actions.movecases(guild, { channelId: c.id }, { ...ctx, seesMessages: false }), { code: 'needs_messages' });
  guild.addRole({ name: 'OldBot', managed: true, tags: { botId: '9' } }); assert.deepEqual(otherBots(guild), [{ id: '9', name: 'OldBot' }]);
});
test('everyone can see and delete what Haki keeps about them', async () => {
  const { guild, ctx } = setup(); const now = Date.now(); const me = { xp: 500, coins: 9, said: 0, daily: now, name: 'ben' };
  ctx.life.data[10] = { people: { [BEN]: { ...me }, [MIA]: { ...me } }, birthdays: { [BEN]: { day: 1, month: 2 } }, giveaways: [{ prize: 'hat', entries: [BEN, MIA], won: [] }], scheduled: [], invited: { [BEN]: { in: 1, out: 0 } }, from: { [MIA]: BEN }, ideas: { 5: { by: BEN, text: 'x', up: [], down: [], at: 1, state: 'open' }, 6: { by: MIA, text: 'y', up: [BEN], down: [], at: 1, state: 'open' } }, applied: { [`a:${BEN}`]: { state: 'no', at: 1 } } };
  ctx.cases.data.push({ id: 1, guildId: guild.id, userId: BEN, action: 'warn', reason: 'r', at: 1 }); const d = dataOf(guild, BEN, ctx); assert.equal(d.levelAndCoins.points, 500); assert.equal(d.moderation.length + d.votes.length + d.suggestions.length + d.applications.length + d.giveaways.length, 5);
  const out = []; const i = (customId) => ({ guild, user: { id: BEN }, locale: 'en-US', customId, isButton: () => Boolean(customId), reply: async (m) => out.push(m), update: async (m) => out.push(m) }); await handleMyData(i(null), ctx); assert.ok(!out[0].files[0].attachment.toString().includes('mia')); await handleMyData(i('my:ask'), ctx); assert.equal(ctx.life.data[10].people[BEN].xp, 500); await handleMyData(i('my:yes'), ctx);
  const left = dataOf(guild, BEN, ctx); assert.deepEqual([left.levelAndCoins.points, left.levelAndCoins.coins, left.birthday, left.invites, left.giveaways.length, left.suggestions.length, left.votes.length, left.applications.length, left.moderation.length], [0, 0, null, null, 0, 0, 0, 0, 1]);
  assert.equal(ctx.life.data[10].people[BEN].daily, now); assert.equal(ctx.life.data[10].people[MIA].xp, 500); deleteData(guild, 'nobody', ctx);
});
