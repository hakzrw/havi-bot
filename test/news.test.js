import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MessageFlags } from 'discord.js';
import { handle } from '../src/handlers.js';
import { handlePatch, KINDS, lastPublic, notesOf, PATCHES } from '../src/patch-notes.js';
import { featuresMessage, lastMessages, NEWS, newsMessage, textsOf } from '../src/whats-new.js';

test('the news belongs to this version and fits in a Discord message', () => {
  assert.equal(NEWS.version, JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url))).version);
  for (const lang of ['en', 'fr']) {
    const { components: [box], flags } = newsMessage({ lang, url: 'https://havi.example', avatar: 'https://cdn.example/a.png', owner: true }); const { components: parts } = box.toJSON(); // discord.js checks Discord's limits here
    const words = textsOf({ components: [box] }).join('\n'); const { title, rows, own } = notesOf({ lang, owner: true });
    assert.equal(flags, MessageFlags.IsComponentsV2);
    assert.ok(words.startsWith(`## ${title}\n`)); for (const r of [...rows, ...own]) for (const x of [`**${r.name}**`, ...r.lines]) assert.ok(words.includes(x), x);
    assert.ok(words.length < 1500); // short
    assert.equal(parts[0].accessory.media.url, 'https://cdn.example/a.png');
    assert.equal(parts.at(-1).components[0].url, 'https://havi.example');
  }
  assert.ok(!/github|railway|token|node|json/i.test(JSON.stringify(textsOf(featuresMessage()))));
  assert.doesNotMatch(JSON.stringify(newsMessage()), /"url"/); // no button and no logo without an address
});

test('without storage, earlier messages show what the owner already got', async () => {
  const look = (...list) => lastMessages({ user: { id: '1' }, users: { createDM: async () => ({ messages: { fetch: async () => new Map(list.map((m, i) => [i, { author: { id: '1' }, content: '', embeds: [], ...m }])) } }) } }, '2');
  assert.deepEqual(await look(), { greeted: false, told: false, any: false });
  assert.deepEqual(await look({ content: "Hi! I'm Haki, your bot" }), { greeted: true, told: false, any: true });
  assert.equal((await look(newsMessage({ avatar: 'https://cdn.example/a.png', owner: true }))).told, true); assert.equal((await look(newsMessage({ lang: 'fr', owner: true }))).told, true);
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
  for (const p of PATCHES) {
    for (const [en, fr] of [[p.en, p.fr], [p.team?.en, p.team?.fr]]) for (const k of KINDS) assert.equal(en?.[k]?.length, fr?.[k]?.length, `${p.version} ${k}`);
    const { rows, own } = notesOf({ version: p.version, owner: true }); assert.ok(rows.length + own.length, p.version);
    for (const x of [p.en, p.fr, p.team?.en, p.team?.fr].flatMap((l) => KINDS.flatMap((k) => l?.[k] ?? []))) assert.ok(x.length < 140, x); // one line
  }
  assert.ok(!/github|railway|token|node|json/i.test(JSON.stringify(PATCHES)));
});

test('the public never sees the part of the team, and gets the last version with something for everyone', () => {
  const list = [{ version: '2.2.0', en: {}, fr: {}, team: { en: { fixed: ['secret'] }, fr: { fixed: ['secret'] } } }, { version: '2.1.0', en: { new: ['public'] }, fr: { new: ['public'] } }, { version: '2.0.0', en: { better: ['older'] }, fr: { better: ['older'] } }];
  const see = (owner, version) => JSON.stringify(notesOf({ version, owner, list }));
  assert.match(see(true, '2.2.0'), /notes 2\.2"[\s\S]*secret/); assert.match(see(false, '2.2.0'), /notes 2\.1"[\s\S]*public/); assert.doesNotMatch(see(false, '2.2.0'), /secret/);
  assert.match(see(false, '2.0.0'), /older/); assert.match(see(false, '1.0.0'), /public/); // an old message keeps its own notes, an unknown one gets the latest
  assert.equal(lastPublic(list).version, '2.1.0'); // news channels that had it stay quiet
});

test('the button of the 3.64 messages still answers, only to the person who pressed it', async () => {
  const press = async (id, lang) => { const sent = []; await handlePatch({ customId: `patch:3.64.0:${lang}`, user: { id }, reply: async (m) => sent.push(m) }, { managers: { isOperator: (x) => x === '9' } }); return sent[0]; };
  const mine = await press('9', 'en'); const other = await press('2', 'fr');
  assert.equal(other.flags, MessageFlags.Ephemeral | MessageFlags.IsComponentsV2); assert.match(textsOf(other).join(), /version 3\.64/);
  assert.match(textsOf(mine).join(), /Just for you/); assert.doesNotMatch(textsOf(other).join(), /Rien que pour toi/);
});
