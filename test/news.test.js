import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MessageFlags } from 'discord.js';
import { handle } from '../src/handlers.js';
import { featuresMessage, lastMessages, NEWS, newsMessage, textsOf } from '../src/whats-new.js';

test('the news belongs to this version and fits in a Discord message', () => {
  assert.equal(NEWS.version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  for (const lang of ['en', 'fr']) {
    const { components: [box], flags } = newsMessage({ lang, url: 'https://havi.example', avatar: 'https://cdn.example/a.png', owner: true }); const { components: parts } = box.toJSON(); // discord.js checks Discord's limits here
    const words = textsOf({ components: [box] }); const news = lang === 'fr' ? NEWS.fr : NEWS;
    assert.equal(flags, MessageFlags.IsComponentsV2);
    for (const item of news.items) assert.ok(words.includes(item) && /^\S+ \*\*.+\*\*\n.+$/.test(item), item); // a name, then one line
    assert.ok(words.join('').length < 600); // short
    assert.equal(parts[0].accessory.media.url, 'https://cdn.example/a.png');
    assert.equal(parts.at(-1).components[0].url, 'https://havi.example');
  }
  assert.ok(!/github|railway|token|node|json/i.test(JSON.stringify([NEWS, textsOf(featuresMessage())])));
  assert.doesNotMatch(JSON.stringify(newsMessage()), /"url"/); // no button and no logo without an address
});

test('without storage, earlier messages show what the owner already got', async () => {
  const look = (...list) => lastMessages({ user: { id: '1' }, users: { createDM: async () => ({ messages: { fetch: async () => new Map(list.map((m, i) => [i, { author: { id: '1' }, content: '', embeds: [], ...m }])) } }) } }, '2');
  assert.deepEqual(await look(), { greeted: false, told: false, any: false });
  assert.deepEqual(await look({ content: "Hi! I'm Haki, your bot" }), { greeted: true, told: false, any: true });
  assert.equal((await look(newsMessage({ avatar: 'https://cdn.example/a.png' }))).told, true); assert.equal((await look(newsMessage({ lang: 'fr' }))).told, true);
  assert.equal((await look({ author: { id: '2' }, content: 'hello' })).any, false);
});
test('no word of the dashboard is written twice', async () => {
  const parts = fs.readFileSync(new URL('../web/text.js', import.meta.url), 'utf8').split('export const FR');
  const keys = parts.map((p) => [...p.matchAll(/^  (\w+): /gm)].map((m) => m[1]));
  for (const list of keys) assert.equal(new Set(list).size, list.length);
  assert.deepEqual([...keys[0]].sort(), [...keys[1]].sort());
});

test('/new shows the news and every feature, to anyone', async () => {
  const { components } = featuresMessage();
  assert.ok(components.length === 2 && textsOf({ components }).join('').length < 4000); // Discord's limit for one message
  const replies = [];
  await handle({ commandName: 'new', isModalSubmit: () => false, isChatInputCommand: () => true, memberPermissions: { has: () => false }, client: { user: {} }, reply: async (m) => replies.push(m) }, null, { publicUrl: 'https://havi.example' });
  assert.deepEqual([replies[0].components.length, replies[0].flags], [2, MessageFlags.Ephemeral | MessageFlags.IsComponentsV2]);
});
