import assert from 'node:assert/strict';
import { test } from 'node:test';
import { useSettings } from '../src/lang.js';
import { checkTiktok, dropLink, finishLink, readLink, startLink, takeLink } from '../src/tiktok-link.js';
import { postTiktok } from '../src/tiktok.js';
import { fakeClient } from './fake-client.js';

test('new TikTok videos are announced once, by themselves', async (t) => {
  const { client, guild } = fakeClient(); const file = (data) => ({ data, save() {} }); const settings = file({}); useSettings(settings);
  const ctx = { settings, tiktok: file({}), serves: () => true, publicUrl: 'https://x.example', by: { id: '5', name: 'sam' } };
  assert.throws(() => startLink(guild, {}, ctx), { code: 'no_tiktok' }); Object.assign(process.env, { TIKTOK_CLIENT_KEY: 'key', TIKTOK_CLIENT_SECRET: 'hush' });
  const url = new URL(startLink(guild, {}, ctx).url); const state = url.searchParams.get('state'); assert.equal(url.searchParams.get('redirect_uri'), 'https://x.example/auth/tiktok'); assert.ok(!url.href.includes('hush'));
  assert.equal(takeLink(state, '6'), null); assert.equal(takeLink(state, '5'), guild.id); assert.equal(takeLink(state, '5'), null); // someone else, right, used up
  const now = Date.now(); let videos = []; let over = false; const calls = []; const real = globalThis.fetch;
  globalThis.fetch = async (u, o = {}) => {
    calls.push([String(u), String(o.body ?? '')]); const say = (body, ok = true) => ({ ok, status: ok ? 200 : 401, json: async () => body });
    if (String(u).includes('oauth/token')) return over ? say({ error: 'invalid_grant' }, false) : say({ access_token: 'a', refresh_token: 'r2', expires_in: 86_400, scope: 'user.info.basic,video.list' });
    if (String(u).includes('user/info')) return say({ data: { user: { display_name: 'Sam' } }, error: { code: 'ok' } });
    return say({ data: { videos }, error: { code: 'ok' } });
  };
  t.after(() => { globalThis.fetch = real; delete process.env.TIKTOK_CLIENT_KEY; delete process.env.TIKTOK_CLIENT_SECRET; });
  await finishLink(guild, 'code', ctx); assert.deepEqual(readLink(ctx, guild), { name: 'Sam', lost: false }); await guild.channels.create({ name: '🎬・tiktok', type: 0 });
  const video = (n, at, title = 'Hi @everyone') => ({ id: `730000000000000000${n}`, title, share_url: `https://www.tiktok.com/@sam/video/730000000000000000${n}?utm=x`, create_time: Math.floor(at / 1000) });
  videos = [video(2, now + 60_000), video(1, now - 3_600_000)]; await checkTiktok(client, ctx, now + 120_000); await checkTiktok(client, ctx, now + 120_000);
  assert.equal(guild.sent.length, 1); assert.match(guild.sent[0][1].content, /@\u200beveryone[\s\S]*video\/7300000000000000002$/); // the older one is not news
  await postTiktok(guild, { url: videos[0].share_url.replace(/2\?.*/, '3') }, ctx); videos.unshift(video(3, now + 90_000)); await checkTiktok(client, ctx, now + 120_000); assert.equal(guild.sent.length, 2); // by hand first
  ctx.tiktok.data[guild.id].until = 0; await checkTiktok(client, ctx, now + 120_000); assert.equal(ctx.tiktok.data[guild.id].refresh, 'r2'); assert.ok(calls.some(([, b]) => b.includes('grant_type=refresh_token')));
  ctx.tiktok.data[guild.id].until = 0; over = true; await checkTiktok(client, ctx, now + 120_000); assert.equal(readLink(ctx, guild).lost, true);
  await dropLink(guild, {}, ctx); assert.equal(readLink(ctx, guild), null); assert.ok(calls.at(-1)[0].includes('revoke'));
});
