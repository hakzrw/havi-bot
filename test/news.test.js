import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { sectors, spots } from '../web/radar.js';
import { handle } from '../src/handlers.js';
import { featuresMessage, lastMessages, NEWS, newsMessage } from '../src/whats-new.js';

test('the news belongs to this version and fits in a Discord message', () => {
  assert.equal(NEWS.version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  const { embeds, components } = newsMessage({ url: 'https://havi.example' });
  const embed = embeds[0].toJSON(); // discord.js checks Discord's limits here
  assert.equal(embed.fields.length, NEWS.items.length);
  assert.equal(components[0].toJSON().components[0].url, 'https://havi.example');
  assert.deepEqual(newsMessage().components, []);
});

test('without storage, earlier messages show what the owner already got', async () => {
  const look = (...list) => lastMessages({ user: { id: '1' }, users: { createDM: async () => ({ messages: { fetch: async () => new Map(list.map((m, i) => [i, { author: { id: '1' }, content: '', embeds: [], ...m }])) } }) } }, '2');
  assert.deepEqual(await look(), { greeted: false, told: false, any: false });
  assert.deepEqual(await look({ content: "Hi! I'm Havi, your bot" }), { greeted: true, told: false, any: true });
  assert.equal((await look({ embeds: [{ author: { name: newsMessage().embeds[0].toJSON().author.name } }] })).told, true);
  assert.equal((await look({ author: { id: '2' }, content: 'hello' })).any, false);
});

test('every channel gets its own place inside its category on the radar', () => {
  for (const sizes of [[], [1], [4, 4, 2], [1, 1, 60], [10, 10, 10, 10, 10, 10, 10, 10]]) {
    const parts = sectors(sizes.map((n) => ({ channels: Array(n).fill({}) })));
    if (parts.length) assert.ok(Math.abs(parts.at(-1).end - parts[0].start - 360) < 1e-6);
    const all = spots(parts);
    assert.deepEqual(all.map((p) => p.length), sizes);
    const dots = all.flat();
    assert.equal(new Set(dots.map(String)).size, dots.length);
    for (const [x, y] of dots) assert.ok(Math.hypot(x - 50, y - 50) <= 36.01 && Math.hypot(x - 50, y - 50) >= 17.9);
  }
});

test('/new shows the news and every feature, to anyone', async () => {
  const { embeds } = featuresMessage();
  assert.ok(embeds.length === 2 && embeds.reduce((n, e) => n + JSON.stringify(e.toJSON()).length, 0) < 6000);
  const replies = [];
  await handle({ commandName: 'new', isModalSubmit: () => false, isChatInputCommand: () => true, memberPermissions: { has: () => false }, client: { user: {} }, reply: async (m) => replies.push(m) }, null, { publicUrl: 'https://havi.example' });
  assert.deepEqual([replies[0].embeds.length, replies[0].components.length], [2, 0]);
});
