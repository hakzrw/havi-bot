import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PermissionFlagsBits as P } from 'discord.js';
import { Backups } from '../src/backups.js';
import { handleButton, handleDirectMessage } from '../src/dm.js';
import { JsonFile } from '../src/json-file.js';
import { Managers } from '../src/managers.js';
import { TempStore } from '../src/store.js';
import { fakeClient, fakeMember } from './fake-client.js';
import { languageOf, lengthIn, understand } from '../src/talk.js';

const channels = [{ id: '1', name: 'general' }, { id: '2', name: 'movie-night' }, { id: '3', name: 'Lounge' }, { id: '4', name: 'night' }];
const categories = [{ id: '9', name: 'Hang out' }];
const u = (text) => understand(text, { channels, categories });

test('a new channel, in everyday words', () => {
  const list = [
    ['i wanna create a new channel for my birthday that will last for 24h starting for now', ['birthday'], 24, { mine: true, lang: 'en' }],
    ['I want a channel for homework', ['homework'], undefined],
    ['can you make a temporary channel called movie marathon?', ['movie marathon'], true],
    ['create a gaming channel please', ['gaming'], undefined],
    ['make me a new voice channel named Chill Zone', ['Chill Zone'], undefined, { type: 'voice' }],
    ['add a permanent channel about cooking', ['cooking'], false],
    ['I need a channel', [], undefined],
    ['open a channel for the football match for two hours', ['football match'], 2],
    ['create a private channel for planning only for the mods and event team', ['planning'], undefined, { private: true, groups: ['moderator', 'event'] }],
    ['create a channel for memes in the hang out category', ['memes'], undefined, { category: categories[0] }],
    ['create channels called art, music and games', ['art', 'music', 'games'], undefined],
    ['Je veux créer un salon pour mon anniversaire qui dure 24h', ['anniversaire'], 24, { mine: true, lang: 'fr' }],
    ['crée un salon vocal temporaire pour jouer pendant 3 jours', ['jouer'], 72, { type: 'voice', lang: 'fr' }],
    ['ajoute un nouveau salon appelé recettes stp', ['recettes'], undefined, { lang: 'fr' }],
    ['j\'aimerais un salon permanent sur la musique', ['musique'], false, { lang: 'fr' }],
    ['create 2 channels for art and for games', ['art', 'games'], undefined], ['i want a channel for my friends and me', ['friends and me'], undefined], ['make a channel where we can share pics', [], undefined],
    ['create a channel "Best Of 2026" for a week', ['Best Of 2026'], 168],
  ];
  for (const [text, names, length, more = {}] of list) {
    const r = u(text);
    assert.equal(r?.intent, 'create', text);
    assert.deepEqual(r.names, names, text);
    if (typeof length === 'number') assert.equal(r.hours, length, text); else assert.equal(r.temporary, length, text);
    for (const [k, v] of Object.entries(more)) assert.deepEqual(r[k], v, `${text}: ${k}`);
  }
});

test('requests about channels that exist', () => {
  const ids = (r) => r.found.map((c) => c.id);
  for (const [text, intent, id, more = {}] of [
    ['delete the movie night channel', 'delete', '2'], ['please lock general', 'lock', '1'], ['can you unlock <#3>', 'unlock', '3'],
    ['make general temporary for 2 days', 'timer', '1', { hours: 48 }], ['close the lounge in 3 hours', 'timer', '3', { hours: 3 }], ['rends movie night temporaire', 'timer', '2', { hours: undefined }],
    ['rename general to main chat', 'rename', '1', { name: 'main chat' }], ['renomme general en discussion', 'rename', '1', { name: 'discussion' }],
    ['supprime le salon general', 'delete', '1', { lang: 'fr' }], ['ferme le salon movie-night', 'lock', '2'], ['remove the timer from movie night', 'keep', '2'], ['open general', 'unlock', '1'],
  ]) {
    const r = u(text);
    assert.equal(r?.intent, intent, text); assert.deepEqual(ids(r), [id], text);
    for (const [k, v] of Object.entries(more)) assert.deepEqual(r[k], v, text);
  }
  assert.deepEqual(u('delete the banana channel').found, []);
});

test('other requests, and what it leaves alone', () => {
  assert.equal(u('delete all my channels').intent, 'startover');
  assert.equal(u('back up my server').intent, 'backup');
  assert.deepEqual([u('create a category for games').name, u('crée une catégorie appelée Jeux').name], ['games', 'Jeux']);
  assert.deepEqual([u('mute bob for 10 minutes because he spams')].map((r) => [r.action, r.who, r.minutes, r.reason]), [['timeout', 'bob', 10, 'he spams']]);
  assert.equal(u('create a channel for the party starting tomorrow').intent, 'later');
  for (const text of ["don't delete general", 'ne supprime pas general', 'how do I create a channel?', 'comment supprimer un salon ?', 'hello', 'what a nice day', 'I love this channel', '']) assert.equal(u(text), null, text);
  assert.deepEqual(['24h', 'for an hour', 'une semaine', '1,5 h', '30 min', 'nothing', '3 dogs'].map(lengthIn), [24, 1, 168, 1.5, 0.5, null, null]);
  assert.deepEqual([languageOf('create a channel'), languageOf('crée un salon')], ['en', 'fr']);
});

function chat() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'talk-'));
  const { client, guild } = fakeClient();
  fakeMember(guild, guild.ownerId, 'hakz');
  const settings = new JsonFile(path.join(dir, 's'), { _home: '10' });
  const ctx = { store: new TempStore(path.join(dir, 't')), cases: new JsonFile(path.join(dir, 'c'), []), settings, assistant: {}, serves: () => true, online: true, backups: new Backups(path.join(dir, 'b'), settings) };
  ctx.managers = new Managers(client, ctx);
  const sent = [];
  const say = async (content) => { const n = sent.length; await handleDirectMessage({ guildId: null, content, author: { id: guild.ownerId, username: 'x', bot: false }, channel: { send: async (m) => sent.push(m) } }, client, ctx); return sent.slice(n).map((m) => m.content ?? m.embeds[0].data.description).join('\n'); };
  const press = async (label, message = sent.at(-1)) => { const n = sent.length; const b = message.components[0].components.find((x) => x.data.label === label); await handleButton({ customId: b.data.custom_id, user: { id: guild.ownerId }, message, deferUpdate: async () => {}, editReply: async (m) => sent.push(m), followUp: async (m) => sent.push(m) }, client, ctx); return sent.slice(n).map((m) => m.content).join('\n'); };
  const names = () => [...guild.channels.cache.values()].map((c) => c.name);
  return { guild, ctx, say, press, names };
}
const left = (ctx, c) => Math.round((ctx.store.get(c.id).expiresAt - Date.now()) / 3_600_000);

test('a full request is done at once, and an incomplete one gets a question', async () => {
  const { guild, ctx, say, press, names } = chat();
  assert.match(await say('i wanna create a new channel for my birthday that will last for 24h starting for now'), /Done!.*locks/);
  assert.deepEqual(names(), ['├・🎂・hakzs-birthday']); assert.equal(left(ctx, guild.channels.cache.first()), 24);
  assert.match(await say('create a channel for homework'), /stay, or be temporary/);
  assert.match(await press('Permanent'), /stays until/);
  assert.equal(guild.channels.cache.size, 2);
  assert.match(await say('create a channel'), /called\?/);
  assert.match(await say('movie night'), /\*\*movie night\*\* stay/);
  assert.match(await say('5 days'), /locks/);
  assert.equal(left(ctx, guild.channels.cache.last()), 120);
  assert.match(await say('Crée un salon vocal temporaire pour jouer'), /Combien de temps/);
  assert.match(await press('3 jours'), /supprimé/);
  await say('create a channel for a'); await say('cancel');
  await say('create a channel for art'); const old = { components: [{ components: [{ data: { label: 'Permanent', custom_id: 'talk:000000000000:perm' } }] }] };
  assert.match(await press('Permanent', old), /no longer open/);
  assert.match(await say('lock homework'), /is locked/); // a new request replaces the question
  assert.equal(guild.channels.cache.size, 4);
});

test('other everyday requests by message', async () => {
  const { guild, ctx, say, names } = chat();
  await say('create 💬 general'); await say('create 🎬 channel surfing');
  assert.deepEqual(names(), ['├・💬・general', '├・🎬・channel-surfing']);
  assert.match(await say('rename general to main chat'), /main-chat/);
  assert.match(await say('make main chat temporary for 2 days'), /temporary/); assert.equal(left(ctx, guild.channels.cache.first()), 48);
  assert.match(await say('remove the timer from main chat'), /no longer/);
  assert.match(await say('delete the main chat channel'), /can't be undone/); assert.equal(guild.channels.cache.size, 2);
  assert.match(await say('lock the channel'), /Which channel/); assert.match(await say('banana'), /can't find/); assert.match(await say('main chat'), /is locked/);
  assert.match(await say('make a permanent channel for planning only for the staff'), /No role belongs to staff/);
  assert.ok(guild.channels.cache.last().permissionOverwrites.cache.get(guild.id).deny.has(P.ViewChannel));
  assert.match(await say('delete all channels'), /Backups/); assert.match(await say('back up my server'), /Backed up/);
  assert.match(await say('create a category for games'), /games/);
  assert.match(await say('what is the meaning of life'), /didn't understand/); assert.match(await say('bonjour'), /Salut/);
  assert.match(await say("don't delete main chat"), /didn't understand/);
});

test('a TikTok link sent by message is announced, after a yes', async () => {
  const { guild, say, press } = chat();
  const url = 'https://vm.tiktok.com/ZMabc123/';
  assert.match(await say(url), /Choose the channel/);
  await guild.channels.create({ name: '├・🎬・tiktok', type: 0 });
  const before = guild.sent.length;
  await say(`Part two is out ${url}`);
  assert.equal(guild.sent.length, before); // nothing before the yes
  await press('Yes, do it');
  assert.equal(guild.sent.at(-1)[1].content, `🎬 **Part two is out**\n${url}`);
});
