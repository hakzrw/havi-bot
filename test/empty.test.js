import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Collection, SnowflakeUtil } from 'discord.js';
import { actions } from '../src/actions.js';
import { describeEmpty, resumeEmpty } from '../src/empty.js';
import { allows } from '../src/reach.js';
import { fakeClient, fakeMember } from './fake-client.js';

const DAY = 86_400_000;
async function setup(ages) {
  const { client, guild } = fakeClient(); const mia = fakeMember(guild, '600000000000000002', 'mia', { admin: true }); const channel = await guild.channels.create({ name: 'chat', type: 0 }); const all = new Map(); const calls = { bulk: 0, one: 0 };
  const add = (age) => { const id = String(SnowflakeUtil.generate({ timestamp: Date.now() - age })); const m = { id, content: `m ${age}`, author: { id: '5', username: 'ben' }, createdTimestamp: Date.now() - age, embeds: [], attachments: new Collection(), delete: async () => { calls.one += 1; if (m.fixed) throw Object.assign(new Error('system'), { code: 50021 }); await channel.slow?.(); all.delete(id); } }; all.set(id, m); return m; };
  const made = ages.map(add);
  channel.messages = { fetch: async ({ limit, before }) => new Collection([...all.values()].filter((m) => !before || BigInt(m.id) < BigInt(before)).sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1)).slice(0, limit).map((m) => [m.id, m])) };
  channel.bulkDelete = async (list) => { assert.ok(list.length >= 2 && list.length <= 100 && list.every((m) => Date.now() - m.createdTimestamp < 14 * DAY)); calls.bulk += 1; for (const m of list) all.delete(m.id); return new Collection(list.map((m) => [m.id, m])); };
  const file = (data) => ({ data, save() {} }); return { client, guild, channel, all, made, add, calls, body: { channelId: channel.id }, ctx: { settings: file({}), life: file({}), seesMessages: true, by: { id: mia.id, name: 'mia' } } };
}
test('empties a channel: recent messages in bulk, old ones one by one, and nothing that still has a job', async () => {
  const s = await setup([...Array.from({ length: 230 }, (_, n) => n * 1000 + 5), ...Array.from({ length: 12 }, (_, n) => (20 + n) * DAY)]); s.ctx.settings.data[10] = { desk: { on: true, messageId: s.made[3].id } }; s.made.at(-1).fixed = true;
  const plan = await actions.emptyplan(s.guild, s.body, s.ctx); assert.deepEqual(plan, { count: 99, more: true, old: true, kept: 1 }); assert.equal(s.all.size, 242); // looking deletes nothing
  const r = await actions.empty(s.guild, s.body, s.ctx); assert.deepEqual(r, { deleted: 240, going: false }); assert.deepEqual([...s.all.keys()].sort(), [s.made[3].id, s.made.at(-1).id].sort()); assert.equal(s.calls.bulk, 3); assert.equal(s.calls.one, 12); assert.deepEqual(describeEmpty(s.guild, s.ctx), []); assert.ok(s.guild.channels.cache.has(s.channel.id));
  const voice = await s.guild.channels.create({ name: 'v', type: 2 }); await assert.rejects(actions.empty(s.guild, { channelId: voice.id }, s.ctx), { code: 'pick_channel' }); assert.ok(!allows('full', 'empty'));
});
test('without the copy that was asked for, nothing is deleted', async () => {
  const s = await setup([1000, 2000]); const body = { ...s.body, copy: true }; const { send } = s.client.users; s.client.users.send = async () => { throw new Error('closed'); };
  await assert.rejects(actions.empty(s.guild, body, s.ctx), { code: 'no_dm_copy' }); await assert.rejects(actions.empty(s.guild, body, { ...s.ctx, seesMessages: false }), { code: 'needs_messages' }); assert.equal(s.all.size, 2); assert.deepEqual(describeEmpty(s.guild, s.ctx), []);
  s.client.users.send = send; assert.equal((await actions.empty(s.guild, body, s.ctx)).deleted, 2); assert.ok(s.client.dms.at(-1)[1].files[0].attachment.toString().includes('m 1000'));
});
test('a long job can be stopped, goes on after a restart, and leaves new messages alone', async () => {
  const s = await setup(Array.from({ length: 30 }, (_, n) => (20 + n) * DAY)); let open; const gate = new Promise((r) => { open = r; }); let n = 0; s.channel.slow = () => ((n += 1) > 5 ? gate : null); const ctx = { ...s.ctx, patience: 20 };
  assert.deepEqual(await actions.empty(s.guild, s.body, ctx), { deleted: 0, going: true }); assert.deepEqual(describeEmpty(s.guild, ctx), [{ channelId: s.channel.id, deleted: 5 }]); await assert.rejects(actions.empty(s.guild, s.body, ctx), { code: 'emptying' });
  actions.emptystop(s.guild, s.body, ctx); assert.deepEqual(describeEmpty(s.guild, ctx), []); open(); await new Promise((r) => { setTimeout(r, 20); }); assert.equal(s.all.size, 24); // the one it was busy with
  // Another Haki finds a job that was not finished.
  const b = await setup([30 * DAY, 31 * DAY]); b.ctx.life.data[10] = { giveaways: [], emptying: { [b.channel.id]: { until: String(SnowflakeUtil.generate({ timestamp: Date.now() - 60_000 })), by: 'mia', deleted: 7 }, 999: {} } }; const fresh = b.add(1000);
  resumeEmpty(b.guild, b.ctx); await new Promise((r) => { setTimeout(r, 30); }); assert.deepEqual([...b.all.keys()], [fresh.id]); assert.deepEqual(b.ctx.life.data[10].emptying, {});
});
