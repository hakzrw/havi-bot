import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ButtonStyle } from 'discord.js';
import { Managers } from '../src/managers.js';
import { Assistant, TOOL_ACTIONS, TOOLS } from '../src/assistant.js';
import { actions } from '../src/actions.js';
import { handleButton, handleDirectMessage } from '../src/dm.js';
import { langOfGuild, useSettings } from '../src/lang.js';
import { JsonFile } from '../src/json-file.js';
import { getAutomod, moderate, setAutomod, setLogChannel } from '../src/moderation.js';
import { TempStore } from '../src/store.js';
import { ChannelType, fakeClient, fakeMember } from './fake-client.js';

const OWNER = '500000000000000001';
const BOB = '500000000000000002';
const MOD = '500000000000000003';

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mod-'));
  const { client, guild } = fakeClient();
  const ctx = { store: new TempStore(path.join(dir, 't.json')), cases: new JsonFile(path.join(dir, 'c.json'), []), settings: new JsonFile(path.join(dir, 's.json'), {}), assistant: new Assistant(), serves: () => true };
  ctx.managers = new Managers(client, ctx);
  ctx.settings.data._home = guild.id;
  return { client, guild, ctx, bob: fakeMember(guild, BOB, 'bob'), owner: { id: OWNER, name: 'hakz' } };
}
function dm(client, ctx, userId = OWNER) {
  const sent = [];
  const channel = { send: async (m) => sent.push(m), sendTyping: async () => {} };
  return { sent, say: (content) => handleDirectMessage({ guildId: null, content, channel, author: { id: userId, bot: false, username: 'hakz' } }, client, ctx),
    press: async (which, by = userId) => {
      const { custom_id: customId } = sent.at(-1).components[0].toJSON().components[which];
      let text;
      await handleButton({ customId, user: { id: by, username: 'hakz' }, deferUpdate: async () => {}, editReply: async (m) => { text = m.content; } }, client, ctx);
      return text;
    } };
}

test('punishments are recorded, told and logged', async () => {
  const { guild, ctx, bob, owner } = setup();
  const log = await guild.channels.create({ name: 'logs', type: ChannelType.GuildText });
  await setLogChannel(guild, log.id, ctx);
  await moderate(guild, { action: 'timeout', userId: BOB, minutes: 10, reason: 'spam' }, owner, ctx);
  assert.deepEqual(bob.log[0], ['timeout', 600_000]);
  assert.match(bob.log[1][1], /Reason: spam/);
  await moderate(guild, { action: 'ban', userId: BOB }, owner, ctx);
  assert.deepEqual(guild.bans, [BOB]);
  assert.deepEqual(ctx.cases.data.map((c) => [c.id, c.action]), [[1, 'timeout'], [2, 'ban']]);
  assert.equal(guild.sent.length, 2);
  assert.deepEqual(new JsonFile(ctx.cases.file, []).data, ctx.cases.data);
});

test('protected people are refused', async () => {
  const { guild, ctx, bob, owner } = setup();
  const mod = fakeMember(guild, MOD, 'mod', { position: 1 });
  const code = (body, by = owner) => moderate(guild, body, by, ctx).then(() => 'ok', (e) => e.code);
  assert.equal(await code({ action: 'ban', userId: OWNER }, { id: MOD, name: 'mod', member: mod }), 'owner');
  assert.equal(await code({ action: 'kick', userId: BOB }, { id: MOD, name: 'mod', member: mod }), 'outranked');
  assert.equal(await code({ action: 'kick', userId: '500000000000000009' }), 'not_member');
  assert.equal(await code({ action: 'timeout', userId: BOB, minutes: 0 }), 'bad_minutes');
  bob.kickable = false;
  assert.equal(await code({ action: 'kick', userId: BOB }), 'bot_outranked');
  assert.equal(ctx.cases.data.length, 0);
});

test('AutoMod leaves rules of other bots alone', async () => {
  const { guild, ctx, owner } = setup();
  guild.addRule({ name: 'Liz spam', triggerType: 3, enabled: true }, '77');
  assert.equal((await getAutomod(guild)).features.spam.takenBy, 'Liz spam');
  await assert.rejects(setAutomod(guild, { feature: 'spam', on: true }, owner, ctx), { code: 'automod_taken' });
  await setAutomod(guild, { feature: 'invites', on: true }, owner, ctx);
  await setAutomod(guild, { feature: 'words', on: true, words: ['Foo', 'foo ', 'bar'] }, owner, ctx);
  let { features } = await getAutomod(guild);
  assert.deepEqual([features.invites.on, features.words.words], [true, ['foo', 'bar']]);
  await setAutomod(guild, { feature: 'words', on: false }, owner, ctx);
  ({ features } = await getAutomod(guild));
  assert.deepEqual([features.words.on, features.words.words], [false, ['foo', 'bar']]);
});

test('only the owner can give orders by DM', async () => {
  const { client, guild, ctx } = setup();
  const stranger = dm(client, ctx, BOB);
  await stranger.say('create 🎬 movies');
  assert.equal(stranger.sent.length + guild.channels.cache.size, 0);
  const me = dm(client, ctx);
  await me.say('create 🎬 Movie Night');
  assert.equal(guild.channels.cache.first().name, '├・🎬・movie-night');
  await me.say('rename movie night > 🍿 cinema');
  assert.equal(guild.channels.cache.first().name, '├・🍿・cinema');
  await me.say('temp 🎂 24h esthers birthday');
  assert.equal(Object.keys(ctx.store.items).length, 1);
  const id = guild.channels.cache.first().id;
  await me.say('timer cinema 2d');
  assert.equal(ctx.store.get(id).action, 'lock');
  await me.say('keep cinema');
  assert.equal(ctx.store.get(id), undefined);
  // Deleting old messages later needs a yes now.
  await me.say('timer cinema 24h delete');
  assert.equal(ctx.store.get(id), undefined);
  assert.match(me.sent.at(-1).embeds[0].data.description, /old ones too/);
  assert.match(await me.press(0), /now temporary/);
  assert.equal(ctx.store.get(id).action, 'delete');
  await me.say('blah');
  assert.match(me.sent.at(-1).content, /didn't understand/);
});

test('risky orders wait for the owner to press the button', async () => {
  const { client, guild, ctx } = setup();
  const me = dm(client, ctx);
  await me.say('create 🎬 movies');
  await me.say('delete movies');
  assert.equal(guild.channels.cache.size, 1);
  assert.equal(me.sent.at(-1).components[0].toJSON().components[0].style, ButtonStyle.Danger);
  assert.match(await me.press(0, BOB), /expired/);
  assert.equal(guild.channels.cache.size, 1);
  await me.say('delete movies');
  assert.equal(await me.press(1), 'Cancelled.');
  await me.say('delete movies');
  assert.equal(await me.press(0), 'Done.');
  assert.equal(guild.channels.cache.size, 0);
  await me.say('timeout bob 2h too loud');
  await me.press(0);
  assert.deepEqual([ctx.cases.data[0].minutes, ctx.cases.data[0].reason], [120, 'too loud']);
});

test('the AI helper uses tools but cannot skip the button', async () => {
  const { client, guild, ctx } = setup();
  for (const name of TOOLS.map((t) => t.name).filter((n) => n !== 'get_server')) assert.ok(actions[TOOL_ACTIONS[name]], name);
  const requests = [];
  const script = [
    { stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'tool_use', id: 'a', name: 'create_channel', input: { name: 'Prayer', emoji: '🙏', type: 'text', categoryId: '', topic: '', private: false } }, { type: 'tool_use', id: 'b', name: 'moderate_member', input: { action: 'ban', userId: BOB, reason: 'x' } }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Press the button to ban bob.' }] },
    { stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi' }] },
  ];
  ctx.assistant.client = { beta: { messages: { create: async (r) => { requests.push(structuredClone(r)); return script.shift(); } } } };
  const me = dm(client, ctx);
  await me.say('make a prayer channel and ban bob');
  assert.equal(guild.channels.cache.first().name, '├・🙏・prayer');
  assert.deepEqual(guild.bans, []);
  const [a, b] = requests[1].messages.at(-1).content;
  assert.match(a.content, /Created/); assert.match(b.content, /Not done yet/);
  me.sent.pop(); // the closing text; the button is the message before it
  await me.press(0);
  assert.deepEqual(guild.bans, [BOB]);
  await me.say('thanks');
  assert.match(requests[2].messages.at(-1).content, /bob was banned/);
  assert.deepEqual(requests[2].messages.slice(0, 4), [...requests[1].messages, { role: 'assistant', content: [{ type: 'text', text: 'Press the button to ban bob.' }] }]);
});

test('a French message gets only French back, and English stays English', async () => {
  const { client, guild, ctx } = setup(); useSettings(ctx.settings);
  const { sent, say, press } = dm(client, ctx);
  const read = (m) => (typeof m === 'string' ? m : JSON.stringify([m.content, m.embeds?.map((e) => e.toJSON?.() ?? e), m.components?.map((c) => c.toJSON())]).replace(/"(?:custom_id|url|name)":"[^"]*"/g, ''));
  const english = /\b(?:the|your|you|channel|created|deleted|locked|write|done|cancel|reason|yes|and|with|for|was|server)\b/i;
  await guild.channels.create({ name: 'général', type: ChannelType.GuildText });
  for (const text of ['aide', 'salons', 'serveurs', 'serveur 9', 'nouveautés', 'créer 🎬 soirée film', 'temporaire 🎂 24h anniversaire', 'temporaire x', 'minuteur général 24h', 'garder général', 'verrouiller général', 'déverrouiller général', 'renommer général > 💬 discussion', 'renommer x', 'annoncer discussion > Bonjour !', 'avertir bob bruit', 'exclure bob 10m bruit', 'expulser personne', 'bannir bob', 'supprimer rien', 'supprimer discussion', 'assistance', 'bonjour', 'merci', 'https://www.tiktok.com/@a/video/7300000000000000000 regarde la vidéo', 'je veux des frites']) {
    const from = sent.length;
    await say(text);
    assert.ok(sent.length > from, `no answer to ${text}`);
    for (const m of sent.slice(from)) assert.doesNotMatch(read(m), english, `${text} -> ${read(m)}`);
  }
  // A neutral word keeps the last language, also on the buttons.
  await say('avertir bob bruit');
  assert.match(await press(0), /^bob a reçu un avertissement\. Dossier \d+\./);
  assert.equal(langOfGuild(guild), 'fr');
  assert.equal(ctx.cases.data.at(-1).reason, 'bruit');
  await say('help'); assert.match(read(sent.at(-1)), /Just tell me what you need/);
  await say('unlock discussion'); assert.equal(read(sent.at(-1)).includes('Unlocked') || read(sent.at(-1)).includes('open again') || read(sent.at(-1)).includes('Done'), true, read(sent.at(-1)));
  // The server's own choice comes before everything else.
  await actions.language(guild, { lang: 'fr' }, ctx); assert.equal(langOfGuild(guild), 'fr');
  await actions.language(guild, { lang: 'auto' }, ctx); assert.equal(langOfGuild(guild), 'en');
  await assert.rejects(actions.language(guild, { lang: 'xx' }, ctx));
  useSettings(null);
});
