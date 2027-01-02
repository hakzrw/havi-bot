import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { actions } from '../src/actions.js';
import { rankCard, sendWith, welcomeCard } from '../src/cards.js';
import { readWelcome } from '../src/door.js';
import { JsonFile } from '../src/json-file.js';
import { readLevels } from '../src/levels.js';
import { ChannelType as T, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001'; const isPng = (b) => b.subarray(1, 4).toString() === 'PNG';
async function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'look-')); const { client, guild } = fakeClient(); const owner = fakeMember(guild, OWNER, 'hakz'); client.dms = [];
  const room = await guild.channels.create({ name: 'general', type: T.GuildText });
  const ctx = { settings: new JsonFile(path.join(dir, 's.json'), {}), life: new JsonFile(path.join(dir, 'l.json'), {}), by: { id: OWNER, name: 'hakz', member: owner }, serves: () => true, seesJoins: true, seesMessages: true };
  return { client, guild, owner, room, ctx, run: (action, body = {}) => actions[action](guild, body, ctx) };
}

test('cards are pictures, whatever someone is called, and a message still goes out without one', async () => {
  const { guild, owner } = await setup();
  for (const name of ['hakz', 'Zoë <b>&"', '🎉🎉', '漢字', 'W'.repeat(80), '']) { owner.displayName = name; assert.ok(isPng(await welcomeCard(guild, owner)), name); assert.ok(isPng(await rankCard(guild, owner, { level: 3, rest: 0, next: 10, place: null })), name); }
  const out = []; const picky = { send: async (m) => { if (m.files) throw new Error('no files'); out.push(m); return m; } };
  await sendWith(picky, { content: 'hi' }, Buffer.from('x'), 'a'); assert.deepEqual(out, [{ content: 'hi' }]);
});

test('the test of a server finds what is broken, and only writes to the person who asked', async () => {
  const { client, guild, room, ctx, run } = await setup();
  assert.deepEqual((await run('checkup')).list, []); assert.equal(client.dms.length, 0);
  const role = guild.addRole({ name: 'Regular' });
  await run('levels', { on: true, where: 'here', rewards: [{ level: 5, roleId: role.id }] }); await run('welcome', { on: true, channelId: room.id, text: '' });
  assert.deepEqual([readLevels(ctx.settings, guild).card, readWelcome(ctx.settings, guild).card], [true, true]); guild.sent.length = 0;
  let r = await run('checkup'); assert.deepEqual(r.list.map((x) => [x.what, x.ok]), [['welcome', true], ['levels', true]]); assert.equal(r.sent, 2); assert.equal(ctx.settings.data[guild.id].tested.bad, 0);
  assert.ok(client.dms.length === 3 && client.dms.every(([id]) => id === OWNER)); assert.ok(isPng(client.dms[1][1].files[0].attachment)); assert.equal(guild.sent.length, 0);
  // Without the intent, then without the channel and the role. A closed inbox doesn't stop the test.
  ctx.seesJoins = false; assert.equal((await run('checkup')).list[0].why, 'joins');
  guild.channels.cache.delete(room.id); guild.roles.cache.delete(role.id); client.users.send = async () => { throw new Error('closed'); };
  r = await run('checkup'); assert.equal(r.list.find((x) => x.what === 'welcome').why, 'channel'); assert.equal(r.sent, false); assert.equal(ctx.settings.data[guild.id].tested.bad, r.list.filter((x) => !x.ok).length);
});

test('the cards can be turned off', async () => {
  const { client, room, ctx, guild, run } = await setup();
  await run('levels', { on: true, where: 'here', rewards: [], card: false }); await run('welcome', { on: true, channelId: room.id, text: '', card: false });
  assert.deepEqual([readLevels(ctx.settings, guild).card, readWelcome(ctx.settings, guild).card], [false, false]);
  await run('checkup'); assert.ok(client.dms.slice(1).every(([, m]) => !m.files));
});

test('the lists of boxes keep their columns', () => {
  // The marks of the team chat once had the same class name, and cut role names in two.
  const css = (f) => fs.readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');
  assert.match(css('style.css'), /\.ticks\{display:grid/); assert.doesNotMatch(css('app.css'), /\.ticks\b/); assert.match(css('chat.js'), /'receipt seen'/);
});

test('an answer from the host during a restart is never read as the page of a server', () => {
  // It once replaced the servers, and a window then showed "Cannot read properties of undefined".
  const web = (f) => fs.readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');
  const load = web('app.js').split('async function load(')[1]; const checked = load.indexOf("else if (!res.ok) problem = 'offline'");
  assert.ok(checked > 0 && checked < load.indexOf('state = await res.json()'));
  for (const f of ['app.js', 'call.js', 'chat.js']) assert.match(web(f), /typeof \w+\.code [!=]== 'string'/);
});
