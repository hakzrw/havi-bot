// Announces new TikTok videos by itself. TikTok only shows the videos of an account that allowed it, so someone from the server signs in there once.
// It needs a TikTok app of the person who runs Haki.
import crypto from 'node:crypto';
import { UserError } from './names.js';
import { postTiktok, readTiktok } from './tiktok.js';

const DAY = 86_400_000; const API = 'https://open.tiktokapis.com/v2';
export const tiktokReady = () => Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
export const tiktokBack = (publicUrl) => `${publicUrl}/auth/tiktok`;
const read = (url, options) => fetch(url, { signal: AbortSignal.timeout(10_000), ...options });
const mine = () => ({ client_key: process.env.TIKTOK_CLIENT_KEY.trim(), client_secret: process.env.TIKTOK_CLIENT_SECRET.trim() });

async function token(body) {
  const res = await read(`${API}/oauth/token/`, { method: 'POST', body: new URLSearchParams({ ...mine(), ...body }) });
  const data = await res.json().catch(() => ({}));
  if (!data.access_token) throw Object.assign(new Error(`TikTok answered ${res.status} ${data.error ?? ''}`), { over: data.error === 'invalid_grant' });
  return { access: data.access_token, until: Date.now() + (data.expires_in - 300) * 1000, refresh: data.refresh_token, scope: data.scope ?? '' };
}
async function ask(path, access, body) {
  const res = await read(`${API}/${path}`, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${access}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const { data, error } = await res.json().catch(() => ({}));
  if (!res.ok || (error?.code && error.code !== 'ok')) throw Object.assign(new Error(`TikTok answered ${res.status} ${error?.code ?? ''}`), { over: ['access_token_invalid', 'scope_not_authorized'].includes(error?.code) });
  return data;
}

const started = new Map(); // what we sent to TikTok -> who asked, for which server
export function startLink(guild, body, ctx) {
  if (!tiktokReady() || !ctx.publicUrl || !ctx.tiktok) throw new UserError('TikTok is not connected yet.', 'no_tiktok');
  for (const [k, x] of started) if (x.until < Date.now()) started.delete(k);
  const state = crypto.randomBytes(24).toString('hex'); started.set(state, { guildId: guild.id, userId: ctx.by.id, until: Date.now() + 10 * 60_000 });
  const to = new URL('https://www.tiktok.com/v2/auth/authorize/');
  to.search = new URLSearchParams({ client_key: mine().client_key, response_type: 'code', scope: 'user.info.basic,video.list', redirect_uri: tiktokBack(ctx.publicUrl), state });
  return { url: to.href };
}
// Returns the server it belongs to, or null when nobody here asked for it.
export function takeLink(state, userId) {
  const asked = started.get(String(state)); if (!asked || asked.userId !== userId || asked.until < Date.now()) return null;
  started.delete(state); return asked.guildId;
}
export async function finishLink(guild, code, ctx) {
  const got = await token({ grant_type: 'authorization_code', code: String(code), redirect_uri: tiktokBack(ctx.publicUrl) });
  if (!got.scope.split(',').includes('video.list')) throw new Error('TikTok did not allow the list of videos');
  const { user } = await ask('user/info/?fields=open_id,display_name', got.access);
  ctx.tiktok.data[guild.id] = { access: got.access, until: got.until, refresh: got.refresh, name: String(user?.display_name ?? 'TikTok').slice(0, 60), since: Date.now(), seen: ctx.tiktok.data[guild.id]?.seen ?? [] };
  ctx.tiktok.save();
}
export async function dropLink(guild, body, ctx) {
  const link = ctx.tiktok?.data[guild.id]; if (!link) return;
  delete ctx.tiktok.data[guild.id]; ctx.tiktok.save();
  if (tiktokReady()) await read(`${API}/oauth/revoke/`, { method: 'POST', body: new URLSearchParams({ ...mine(), token: link.access }) }).catch(() => {});
}
export const readLink = (ctx, guild) => { const link = ctx.tiktok?.data[guild.id]; return link ? { name: link.name, lost: link.lost === true } : null; };
// A video someone already announced by hand isn't announced again.
export function sawVideo(ctx, guild, url) { const link = ctx.tiktok?.data[guild.id]; const id = url.match(/\/(\d{5,25})$/)?.[1]; if (link && id && !link.seen.includes(id)) { link.seen = [id, ...link.seen].slice(0, 60); ctx.tiktok.save(); } }

let looking = false;
export async function checkTiktok(client, ctx, now = Date.now()) {
  if (looking || !ctx.tiktok || !tiktokReady()) return; looking = true;
  try {
    for (const guild of client.guilds.cache.values()) {
      const link = ctx.tiktok.data[guild.id]; if (!link || link.lost || !ctx.serves(guild)) continue;
      const { channelId } = readTiktok(ctx.settings, guild); if (!guild.channels.cache.get(channelId)?.send) continue;
      try {
        if (link.until < now) { const { scope, ...next } = await token({ grant_type: 'refresh_token', refresh_token: link.refresh }); Object.assign(link, next); ctx.tiktok.save(); }
        const { videos = [] } = await ask('video/list/?fields=id,title,video_description,share_url,create_time', link.access, { max_count: 20 });
        for (const v of [...videos].sort((a, b) => a.create_time - b.create_time)) {
          if (link.seen.includes(String(v.id)) || v.create_time * 1000 < Math.max(link.since - 60_000, now - DAY)) continue;
          link.seen = [String(v.id), ...link.seen].slice(0, 60); ctx.tiktok.save(); // first, so a failure never posts it twice
          const title = String(v.title || v.video_description || '').replaceAll('@', '@\u200b').slice(0, 300);
          await postTiktok(guild, { url: v.share_url, text: title, own: true }, ctx).catch((e) => console.error('Could not announce a TikTok video:', e.message));
        }
      } catch (e) {
        if (e.over) { link.lost = true; ctx.tiktok.save(); }
        console.error('Could not look at TikTok:', e.message);
      }
    }
  } finally { looking = false; }
}
