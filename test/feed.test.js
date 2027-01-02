import assert from 'node:assert/strict';
import test from 'node:test';
import { actions } from '../src/actions.js';
import { Feed } from '../src/feed.js';
import { videoLink } from '../src/tiktok.js';
import { groupOf } from '../web/notices.js';
import { fakeClient } from './fake-client.js';

const file = (data = {}) => ({ data, save() {} });

test('notifications: one per person, team ones only for the team, each update once', () => {
  const feed = new Feed(file(), '3.15.0');
  feed.add('a', 'ticket_new', { ticket: 1 }); feed.add('a', 'ticket_reply', { ticket: 2 });
  assert.deepEqual(feed.list('a', true).map((x) => x.kind), ['update', 'ticket_reply', 'ticket_new']);
  assert.deepEqual(feed.list('a', false).map((x) => x.kind), ['update', 'ticket_reply']); // left the team
  assert.deepEqual(feed.list('b', true).map((x) => x.kind), ['update']);
  feed.read('a', { ticket: 2 });
  assert.deepEqual(feed.list('a', true).map((x) => x.read), [false, true, false]);
  for (let n = 0; n < 3; n += 1) feed.add('a', 'team_message', { name: 'x' });
  assert.equal(feed.list('a', true).filter((x) => x.kind === 'team_message').length, 1);
  assert.equal(feed.list('a', true)[0].count, 3);
  feed.read('a'); assert.ok(feed.list('a', true).every((x) => x.read));
  for (let n = 0; n < 60; n += 1) feed.add('a', 'ticket_new', { ticket: n });
  assert.equal(feed.list('a', true).length, 40);
});

test('every notification belongs to a category', () => {
  const kinds = { tickets: ['ticket_new', 'ticket_reply', 'ticket_late'], chat: ['team_message', 'team_mention', 'team_ticket'], access: ['access_asked', 'review_new', 'code_stuck'], status: ['shift_back', 'shift_break'], updates: ['update'] };
  for (const [group, list] of Object.entries(kinds)) for (const kind of list) assert.equal(groupOf(kind), group);
});

test('a TikTok link is checked and cleaned', () => {
  assert.equal(videoLink('look https://www.tiktok.com/@My.Name/video/7300000000000000000?is_from=x&s=1 wow').url, 'https://www.tiktok.com/@My.Name/video/7300000000000000000');
  assert.equal(videoLink('https://vm.tiktok.com/ZMabc123/').url, 'https://vm.tiktok.com/ZMabc123/');
  assert.equal(videoLink('https://www.tiktok.com/t/ZTabc123/').url, 'https://www.tiktok.com/t/ZTabc123/');
  for (const bad of ['', 'hi', 'https://tiktok.com.evil.example/@a/video/7300000000000000000', 'https://eviltiktok.com/@a/video/73000000', 'http://www.tiktok.com/@a/video/73000000', 'https://www.tiktok.com/@name']) assert.equal(videoLink(bad), null, bad);
});

test('a video goes to the chosen channel, pings only when asked, and other accounts are refused', async () => {
  const { guild } = fakeClient(); const settings = file(); const ctx = { settings, by: { id: '1', name: 'x' } };
  const run = (action, body) => actions[action](guild, body, ctx);
  const url = 'https://www.tiktok.com/@haki/video/7300000000000000000';
  await assert.rejects(run('tiktok', { url }), { code: 'no_tiktok_channel' });
  const channel = await guild.channels.create({ name: '🎬・tiktok', type: 0 });
  await run('tiktok', { url, text: 'Part 1\nHello @everyone' });
  const [, sent] = guild.sent.at(-1);
  assert.match(sent.content, /^🎬 \*\*Part 1\*\*\nHello @everyone\nhttps:/); assert.deepEqual(sent.allowedMentions, { parse: [] });
  assert.equal(sent.components[0].toJSON().components[0].url, url);
  await assert.rejects(run('tiktoksave', { account: 'not a name!', channelId: channel.id }), { code: 'bad_tiktok' });
  await run('tiktoksave', { account: 'https://www.tiktok.com/@Haki?lang=fr', channelId: channel.id, ping: 'everyone' });
  assert.equal(settings.data[guild.id].tiktok.account, 'haki');
  await run('tiktok', { url }); assert.deepEqual(guild.sent.at(-1)[1].allowedMentions, { parse: ['everyone'] });
  await assert.rejects(run('tiktok', { url: url.replace('@haki', '@other') }), { code: 'other_tiktok' });
});
