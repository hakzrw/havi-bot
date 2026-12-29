import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { actions } from '../src/actions.js';
import { handleDirectMessage } from '../src/dm.js';
import { suggestEmojis } from '../src/emojis.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { checkEmoji, formatName, parseName, planNames, STYLES } from '../src/names.js';
import { TempStore } from '../src/store.js';
import { TEMPLATES } from '../src/templates.js';
import { fakeClient } from './fake-client.js';

function setup(style = 'curved') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-'));
  const { client, guild } = fakeClient();
  const ctx = { store: new TempStore(path.join(dir, 't')), cases: new JsonFile(path.join(dir, 'c'), []), settings: new JsonFile(path.join(dir, 's'), {}), assistant: {}, serves: () => true, online: true };
  ctx.managers = new Managers(client, ctx);
  ctx.settings.data[guild.id] = { style };
  const run = (action, body = {}) => actions[action](guild, body, { ...ctx, by: { id: guild.ownerId, name: 'hakz', member: null } });
  const names = (parentId = null) => [...guild.channels.cache.values()].filter((c) => c.type !== 4 && c.parentId === parentId).map((c) => c.name);
  return { client, guild, ctx, run, names };
}

test('every style can be read back, in every place', () => {
  for (const style of STYLES) for (const place of ['first', 'middle', 'last']) for (const voice of [false, true]) for (const e of ['🎂', '❤️', '1️⃣', '🇷🇼']) {
    const full = formatName(e, 'movie night', style, voice, place);
    const back = parseName(full, style);
    assert.equal(back.emoji, style === 'plain' ? null : e, full);
    assert.equal(formatName(back.emoji ?? '', back.name, style, voice, place), full);
    if (style !== 'plain') assert.equal(parseName(full, 'simple').emoji, e, full); // also after the server changes style
  }
  assert.deepEqual(parseName('╭・📒・rules', 'plain'), { emoji: '📒', name: 'rules' });
  assert.deepEqual(parseName('╰・rules', 'curved'), { emoji: null, name: 'rules' });
  assert.deepEqual(parseName('general', 'curved'), { emoji: null, name: 'general' });
  assert.deepEqual(parseName('2-chat', 'curved'), { emoji: null, name: '2-chat' });
});

test('emojis fit the name, in both languages', () => {
  const first = (n, type) => suggestEmojis(n, type)[0];
  for (const [name, emoji] of [['rules', '📜'], ['règles', '📜'], ['Esthers Birthday', '🎂'], ['anniversaires', '🎂'], ['prayer-requests', '🙏'], ['demandes-de-prière', '🙏'], ['music', '🎵'], ['gaming', '🎮'], ['announcements', '📢'], ['memes', '😂']]) assert.equal(first(name), emoji, name);
  assert.deepEqual([first('zzz'), first('zzz', 'voice'), first('')], ['💬', '🔊', '💬']);
  for (const e of new Set(['zzz', ...'welcome rules news verify food sport travel money code night vote review spam report language stage forum'.split(' ')].flatMap((n) => suggestEmojis(n, 'forum')))) assert.equal(checkEmoji(e), e);
  for (const plan of Object.values(TEMPLATES)) for (const [, , channels] of plan.categories) for (const [, emoji] of channels) assert.equal(checkEmoji(emoji), emoji);
});

test('symbols follow the place, and neighbours change only when agreed', async () => {
  const { guild, run, names, ctx } = setup();
  await run('category', { name: 'Fun' });
  const categoryId = guild.channels.cache.first().id;
  const add = (name, renames, type = 'text') => run('create', { name, type, categoryId, renames });
  const plan = () => planNames([...guild.channels.cache.values()].filter((c) => c.type !== 4).map((c) => ({ id: c.id, name: c.name, voice: c.type === 2, parentId: c.parentId })).sort((a, b) => a.voice - b.voice), 'curved');
  await add('music');
  await add('memes');
  assert.deepEqual(names(categoryId), ['╭・🎵・music', '╰・😂・memes']);
  await add('photos');
  assert.deepEqual(names(categoryId), ['╭・🎵・music', '╰・😂・memes', '╰・📸・photos']); // not agreed, so untouched
  assert.deepEqual(plan().map((r) => r.to), ['├・😂・memes']);
  await run('names', { renames: [{ ...plan()[0], to: 'something-else' }] });
  assert.equal(names(categoryId)[1], '╰・😂・memes'); // only the exact name that was shown
  assert.deepEqual(await run('names', { renames: plan() }), { renamed: 1, failed: 0 });
  await add('Lounge', [{ id: [...guild.channels.cache.keys()][3], from: '╰・📸・photos', to: '├・📸・photos' }], 'voice');
  assert.deepEqual(names(categoryId), ['╭・🎵・music', '├・😂・memes', '├・📸・photos', '╰・🔊・Lounge']);
  // A text channel goes above the voice channels.
  await add('games');
  assert.equal(names(categoryId).at(-1), '├・🎮・games');
  assert.deepEqual(plan(), []);
  const music = guild.channels.cache.find((c) => c.name.includes('music')); const memes = guild.channels.cache.find((c) => c.name.includes('memes'));
  await run('delete', { channelId: music.id, renames: [{ id: memes.id, from: memes.name, to: '╭・😂・memes' }] });
  assert.equal(memes.name, '╭・😂・memes');
  await run('edit', { channelId: memes.id, name: 'memes', emoji: '😂', categoryId: '' });
  assert.deepEqual(names(), ['╭・😂・memes']);
  await assert.rejects(run('names', { renames: 'all' }), /Bad request/);
  assert.ok(ctx);
});

test('existing channels can take the style', async () => {
  const { guild, run } = setup();
  for (const name of ['general', '├・🎂・bday', '╭・📒・notes']) await guild.channels.create({ name, type: 0 });
  await guild.channels.create({ name: 'My Lounge', type: 2 });
  const list = [...guild.channels.cache.values()].map((c) => ({ id: c.id, name: c.name, voice: c.type === 2, kind: c.type === 2 ? 'voice' : 'text', parentId: null }));
  const plan = planNames(list, 'curved', (n, c) => suggestEmojis(n, c.kind)[0]);
  await run('names', { renames: plan });
  assert.deepEqual([...guild.channels.cache.values()].map((c) => c.name), ['╭・💬・general', '├・🎂・bday', '├・📒・notes', '╰・🔊・My Lounge']);
});

test('ready-made setups are joined from first to last', async () => {
  const { guild, run } = setup();
  await run('template', { template: 'gaming', lang: 'en' });
  for (const cat of guild.channels.cache.filter((c) => c.type === 4).values()) {
    const list = [...guild.channels.cache.values()].filter((c) => c.parentId === cat.id).map((c) => c.name[0]);
    assert.equal(list.join(''), `╭${'├'.repeat(list.length - 2)}╰`);
  }
});

test('the emoji can be left out in a DM', async () => {
  const { client, guild, ctx } = setup();
  const say = (content) => handleDirectMessage({ guildId: null, content, author: { id: guild.ownerId, username: 'x', bot: false }, channel: { send: async () => {} } }, client, ctx);
  await say('create prayer requests');
  await say('temp 24h birthday party');
  assert.deepEqual([...guild.channels.cache.values()].map((c) => c.name), ['╭・🙏・prayer-requests', '╰・🎂・birthday-party']);
  await say('rename birthday-party > games');
  assert.equal(guild.channels.cache.last().name, '╰・🎂・games');
});
