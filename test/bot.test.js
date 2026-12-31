import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { commands } from '../src/commands.js';
import { announcement, closeExpired, handle } from '../src/handlers.js';
import { formatName, parseName, UserError } from '../src/names.js';
import { TempStore } from '../src/store.js';

const newStore = () => new TempStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bot-')), 'd', 't.json'));

function fakeChannel(id, name, allowed = true) {
  const log = [];
  const channel = {
    id, name, log, permissionsLocked: true,
    guild: { members: { me: { id: 'bot' } }, roles: { everyone: { id: 'everyone' } } },
    permissionsFor: () => new PermissionsBitField(allowed ? Object.values(P) : []),
    permissionOverwrites: { edit: async (who, o) => log.push(['perm', who, o]) },
    setName: async (n) => { channel.name = n; log.push(['name', n]); },
    delete: async () => log.push(['delete']),
    lockPermissions: async () => log.push(['sync']),
    send: async (m) => { log.push(['send', m]); return { url: 'url' }; },
    toString: () => `<#${id}>`,
  };
  return channel;
}

function fakeInteraction(commandName, sub, opts, { perms = Object.values(P), click, locked = true } = {}) {
  const replies = []; const created = [];
  const get = (k) => opts[k] ?? null;
  const i = {
    commandName, replies, created, deferred: false, member: {}, user: { id: 'u', tag: 'fred' },
    client: { user: { id: 'bot' } }, memberPermissions: new PermissionsBitField(perms),
    isModalSubmit: () => false, isChatInputCommand: () => true, inCachedGuild: () => true,
    options: { getSubcommand: () => sub, getString: get, getChannel: get, getBoolean: get, getInteger: get },
    guild: {
      client: { user: { id: 'bot' } },
      roles: { everyone: { id: 'everyone' } },
      channels: { cache: new Map(), create: async (o) => {
        const c = fakeChannel('new', o.name); c.permissionsLocked = locked; created.push([o, c]); return c;
      } },
    },
    deferReply: async () => { i.deferred = true; },
    reply: async (m) => replies.push(m.content),
    showModal: async (m) => { i.modal = m.toJSON(); },
    editReply: async (m) => {
      replies.push(m.content ?? m);
      return { awaitMessageComponent: async () => {
        if (!click) throw new Error('time');
        return { customId: click, deferUpdate: async () => {} };
      } };
    },
  };
  return i;
}

test('names follow the server format', () => {
  assert.equal(formatName('🎂', "Esther's Birthday"), '├・🎂・esthers-birthday');
  assert.equal(formatName('🎂', '├・🎉・esthers-birthday'), '├・🎂・esthers-birthday');
  for (const e of ['❤️', '👨‍👩‍👧', '🇷🇼', '1️⃣', '🙏🏾']) assert.equal(parseName(formatName(e, 'x')).emoji, e);
  for (const e of ['a', '🎂🎂', '<:hi:123456789012345678>', '']) assert.throws(() => formatName(e, 'x'), UserError);
  assert.throws(() => formatName('🎂', '!!!'), UserError);
});

test('command definitions pass validation', () => {
  assert.deepEqual(commands.map((c) => c.toJSON().name), ['new', 'help', 'feedback', 'ticket', 'modmail', 'suggest', 'mydata', 'birthday', 'invites', 'rank', 'top', 'daily', 'balance', 'shop', 'pay', 'dashboard', 'channel', 'temp', 'category', 'announce', 'warn', 'timeout', 'untimeout', 'kick', 'ban', 'unban', 'clear', 'poll', 'cases']);
});

test('create formats the name and private hides it', async () => {
  const i = fakeInteraction('channel', 'create', { name: 'Movie Night', emoji: '🎬', private: true });
  await handle(i, newStore());
  const [o] = i.created[0];
  assert.equal(o.name, '├・🎬・movie-night');
  assert.deepEqual(o.permissionOverwrites[0], { id: 'everyone', deny: [P.ViewChannel] });
});

test('create copies category permissions when Discord did not', async () => {
  const i = fakeInteraction('channel', 'create', { name: 'x', emoji: '🎬', category: fakeChannel('cat', 'Staff') }, { locked: false });
  await handle(i, newStore());
  assert.deepEqual(i.created[0][1].log, [['sync']]);
});

test('rename keeps the emoji', async () => {
  const channel = fakeChannel('1', '├・🎬・old');
  await handle(fakeInteraction('channel', 'rename', { channel, name: 'new name' }), newStore());
  assert.equal(channel.name, '├・🎬・new-name');
});

test('delete only happens after a yes', async () => {
  for (const [click, deleted] of [['yes', 1], ['no', 0], [undefined, 0]]) {
    const channel = fakeChannel('1', 'x');
    await handle(fakeInteraction('channel', 'delete', { channel }, { click }), newStore());
    assert.equal(channel.log.length, deleted);
  }
});

test('people without permission are refused', async () => {
  const a = fakeInteraction('channel', 'create', { name: 'x', emoji: '🎬' }, { perms: [] });
  await handle(a, newStore());
  assert.equal(a.created.length, 0);
  assert.match(a.replies[0], /permission/);
  const channel = fakeChannel('1', 'staff', false);
  await handle(fakeInteraction('channel', 'delete', { channel }, { click: 'yes' }), newStore());
  assert.equal(channel.log.length, 0);
});

test('temp channels survive a restart and then close', async () => {
  const store = newStore();
  await handle(fakeInteraction('temp', 'create', { name: 'x', emoji: '🎂', hours: 1 }), store);
  const reloaded = new TempStore(store.file);
  assert.equal(reloaded.due().length, 0);
  assert.equal(reloaded.get('new').action, 'lock');
  reloaded.set('new', { expiresAt: 0, action: 'lock' });
  reloaded.set('gone', { expiresAt: 0, action: 'delete' });
  reloaded.set('del', { expiresAt: 0, action: 'delete' });
  const channels = { new: fakeChannel('new', 'x'), del: fakeChannel('del', 'y') };
  await closeExpired({ channels: { fetch: async (id) => {
    if (!channels[id]) throw Object.assign(new Error('Unknown'), { code: 10003 });
    return channels[id];
  } } }, reloaded);
  assert.equal(channels.new.log[1][2].SendMessages, false);
  assert.deepEqual(channels.del.log, [['delete']]);
  assert.deepEqual(reloaded.items, {});
});

test('an existing channel can become temporary', async () => {
  const store = newStore();
  const channel = fakeChannel('1', 'general');
  await handle(fakeInteraction('temp', 'convert', { channel, hours: 5 }), store);
  assert.equal(store.get('1').action, 'lock');
  assert.ok(Math.abs(store.get('1').expiresAt - Date.now() - 5 * 3_600_000) < 5000);
  assert.match(channel.log[0][1], /open until/);
  // Refused: no permission, a channel Haki can't manage, one Discord protects, and locking a voice channel.
  const rules = fakeChannel('4', 'rules'); rules.guild.rulesChannelId = '4';
  for (const c of [fakeChannel('2', 'staff', false), Object.assign(fakeChannel('3', 'x'), { manageable: false }), rules]) {
    await handle(fakeInteraction('temp', 'convert', { channel: c, hours: 5, ending: 'delete' }), store);
    assert.equal(store.get(c.id), undefined);
  }
  await handle(fakeInteraction('temp', 'convert', { channel: Object.assign(fakeChannel('5', 'v'), { type: 2 }), hours: 5 }), store);
  assert.equal(store.get('5'), undefined);
});

test('announcements only ping when asked', async () => {
  assert.deepEqual(announcement('Hey @everyone', 'none').allowedMentions, { parse: [] });
  assert.equal(announcement('Hey @everyone', 'everyone').content, 'Hey @everyone');
  assert.equal(announcement('Hi', 'here').content, '@here\nHi');
  assert.ok(!announcement('Hi @everyone', 'here').content.includes('@everyone'));
  const i = fakeInteraction('announce', null, { channel: fakeChannel('9', 'news'), ping: 'everyone' });
  await handle(i, newStore());
  assert.equal(i.modal.custom_id, 'announce:9:everyone');
});
