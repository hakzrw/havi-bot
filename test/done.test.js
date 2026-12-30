import assert from 'node:assert/strict';
import test from 'node:test';
import { noteDone, readDone } from '../src/done.js';
import { closeExpired } from '../src/handlers.js';
import { describeLife, tickLife } from '../src/life.js';
import { onJoin } from '../src/protect.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

const start = () => {
  const { client, guild } = fakeClient(); let saves = 0;
  const ctx = { settings: { data: { 10: { guard: { raid: { on: false }, age: { on: true, days: 3, kick: true }, bots: { on: false } } } }, save() {} }, life: { data: { 10: { birthdays: {}, giveaways: [], scheduled: [], invited: {}, from: {} } }, save: () => { saves += 1; } }, serves: () => true };
  return { client, guild, ctx, saves: () => saves };
};

test('the home page hears what Haki did by itself, without names of people', async () => {
  const { client, guild, ctx } = start(); const room = await guild.channels.create({ name: 'game-night', type: ChannelType.GuildText }); const news = await guild.channels.create({ name: 'news', type: ChannelType.GuildText });
  client.channels = { fetch: async () => room }; const gone = [];
  await closeExpired(client, { due: () => [[room.id, { action: 'delete' }]], remove: (id) => gone.push(id) }, ctx); assert.deepEqual(gone, [room.id]);
  await onJoin(fakeMember(guild, '600000000000000001', 'too-new', { created: Date.now() }), ctx);
  ctx.life.data[10].scheduled = [{ id: 1, text: 'Hello', channelId: news.id, ping: 'none', at: Date.now() - 1000, repeat: 'none' }]; await tickLife(client, ctx);
  await new Promise((r) => { setTimeout(r, 5); });
  const { done } = describeLife(guild, ctx);
  assert.deepEqual(done.map(({ kind, what }) => [kind, what]), [['posted', 'news'], ['guard', undefined], ['closed', 'game-night']]); assert.ok(!JSON.stringify(done).includes('too-new'));
});

test('the list stays short, and a server without data is left alone', () => {
  const { guild, ctx } = start(); const life = ctx.life.data[10];
  life.done = [{ at: Date.now() - 3 * 86_400_000, kind: 'guard' }]; assert.deepEqual(readDone(life), []);
  for (let n = 0; n < 80; n += 1) noteDone(ctx, guild, 'guard'); assert.equal(life.done.length, 60);
  noteDone({}, guild, 'guard'); noteDone({ life: { data: {} } }, guild, 'guard');
});
