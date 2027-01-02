import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MessageFlags } from 'discord.js';
import { handle } from '../src/handlers.js';
import { handlePatch, KINDS, PATCHES, patchMessage } from '../src/patch-notes.js';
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

test('each release has patch notes, short and the same in both languages', () => {
  assert.equal(PATCHES[0].version, NEWS.version, 'write the patch notes of this version in src/patch-notes.js');
  for (const p of PATCHES) {
    for (const [en, fr] of [[p.en, p.fr], [p.team?.en, p.team?.fr]]) for (const k of KINDS) assert.equal(en?.[k]?.length, fr?.[k]?.length, `${p.version} ${k}`);
    for (const lang of ['en', 'fr']) { const message = patchMessage({ version: p.version, lang, owner: true }); message.components[0].toJSON(); assert.ok(textsOf(message).join('').length < 1500); }
  }
  assert.ok(!/github|railway|token|node|json/i.test(JSON.stringify(PATCHES)));
});

test('the patch notes button answers only the person who pressed it, and the public never sees the part of the team', async () => {
  const button = newsMessage().components[0].toJSON().components.at(-1).components[0]; assert.equal(button.custom_id, `patch:${NEWS.version}:en`);
  const press = async (id) => { const sent = []; await handlePatch({ customId: button.custom_id, user: { id }, reply: async (m) => sent.push(m) }, { managers: { isOperator: (x) => x === '9' } }); return sent[0]; };
  assert.equal((await press('2')).flags, MessageFlags.Ephemeral | MessageFlags.IsComponentsV2);
  const words = (owner, version, list) => textsOf(patchMessage({ version, owner, list })).join('\n');
  const list = [{ version: '2.2.0', en: {}, fr: {}, team: { en: { fixed: ['secret'] }, fr: { fixed: ['secret'] } } }, { version: '2.1.0', en: { new: ['public'] }, fr: { new: ['public'] } }, { version: '2.0.0', en: { better: ['older'] }, fr: { better: ['older'] } }];
  assert.match(words(true, '2.2.0', list), /notes 2\.2\n[\s\S]*Just for you[\s\S]*secret/);
  assert.match(words(false, '2.2.0', list), /notes 2\.1\n[\s\S]*public/); assert.doesNotMatch(words(false, '2.2.0', list), /secret|Just for you/);
  assert.match(words(false, '2.0.0', list), /older/); // an old message keeps its own notes
  assert.match(words(false, '1.0.0', list), /public/); // unknown: the latest
  assert.equal(textsOf(await press('9')).join().includes('Just for you'), Boolean(PATCHES[0].team));
});
