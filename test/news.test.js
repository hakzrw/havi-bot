import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { handle } from '../src/handlers.js';
import { featuresMessage, lastMessages, NEWS, newsMessage } from '../src/whats-new.js';

test('the news belongs to this version and fits in a Discord message', () => {
  assert.equal(NEWS.version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  const { embeds, components } = newsMessage({ url: 'https://havi.example' });
  const embed = embeds[0].toJSON(); // discord.js checks Discord's limits here
  for (const item of NEWS.items) assert.ok(embed.description.includes(item));
  assert.ok(embed.description.length < 500); // short
  assert.ok(!/github|railway|token|node|json/i.test(JSON.stringify([NEWS, featuresMessage().embeds])));
  assert.equal(components[0].toJSON().components[0].url, 'https://havi.example');
  assert.deepEqual(newsMessage().components, []);
});

test('without storage, earlier messages show what the owner already got', async () => {
  const look = (...list) => lastMessages({ user: { id: '1' }, users: { createDM: async () => ({ messages: { fetch: async () => new Map(list.map((m, i) => [i, { author: { id: '1' }, content: '', embeds: [], ...m }])) } }) } }, '2');
  assert.deepEqual(await look(), { greeted: false, told: false, any: false });
  assert.deepEqual(await look({ content: "Hi! I'm Haki, your bot" }), { greeted: true, told: false, any: true });
  assert.equal((await look({ embeds: [{ author: { name: newsMessage().embeds[0].toJSON().author.name } }] })).told, true);
  assert.equal((await look({ author: { id: '2' }, content: 'hello' })).any, false);
});
test('no word of the dashboard is written twice', async () => {
  const parts = fs.readFileSync(new URL('../web/text.js', import.meta.url), 'utf8').split('export const FR');
  const keys = parts.map((p) => [...p.matchAll(/^  (\w+): /gm)].map((m) => m[1]));
  for (const list of keys) assert.equal(new Set(list).size, list.length);
  assert.deepEqual([...keys[0]].sort(), [...keys[1]].sort());
});

test('/new shows the news and every feature, to anyone', async () => {
  const { embeds } = featuresMessage();
  assert.ok(embeds.length === 2 && embeds.reduce((n, e) => n + JSON.stringify(e.toJSON()).length, 0) < 6000);
  const replies = [];
  await handle({ commandName: 'new', isModalSubmit: () => false, isChatInputCommand: () => true, memberPermissions: { has: () => false }, client: { user: {} }, reply: async (m) => replies.push(m) }, null, { publicUrl: 'https://havi.example' });
  assert.deepEqual([replies[0].embeds.length, replies[0].components.length], [2, 0]);
});
