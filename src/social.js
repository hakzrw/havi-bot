// Tells a server about new YouTube videos and Twitch streams. Haki looks every few minutes. TikTok has no such feed, see tiktok.js.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';
import { clean, postable } from './desk.js';
import { announcement } from './handlers.js';
import { inGuild } from './lang.js';
import { lifeOf } from './life.js';
import { UserError } from './names.js';

const DAY = 86_400_000;
const read = async (url, options = {}) => fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(10_000), ...options });
const plain = (x) => x.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');

// YouTube
export function youtubeName(value) {
  const text = decodeURI(String(value ?? '').trim()).replace(/^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\//i, '').replace(/^channel\//i, '').replace(/[/?#].*$/, '');
  if (/^UC[\w-]{22}$/.test(text)) return { id: text };
  const handle = text.replace(/^@/, '');
  if (/^[\p{L}\p{N}_.-]{3,30}$/u.test(handle)) return { handle };
  throw new UserError('That is not a YouTube channel.', 'bad_youtube');
}
async function feed(channelId) {
  const res = await read(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  if (!res.ok) throw new Error(`YouTube answered ${res.status}`); // its feeds sometimes fail for a few hours
  const xml = await res.text(); const get = (part, tag) => plain(part.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1] ?? '');
  const [top, ...entries] = xml.split('<entry>');
  return { name: get(top, 'title'), videos: entries.map((x) => ({ id: get(x, 'yt:videoId'), title: get(x, 'title'), at: Date.parse(get(x, 'published')) })).filter((x) => /^[\w-]{11}$/.test(x.id)) };
}
async function findYoutube(value) {
  const { id, handle } = youtubeName(value); let channelId = id; let name = handle && `@${handle}`;
  if (!channelId) {
    const page = await read(`https://www.youtube.com/@${encodeURIComponent(handle)}`, { headers: { Cookie: 'SOCS=CAI', 'Accept-Language': 'en' } }).then((r) => (r.ok ? r.text() : r.status === 404 ? '' : Promise.reject(new Error(String(r.status))))).catch(() => { throw new UserError('YouTube did not answer. Try again later.', 'no_answer'); });
    channelId = page.match(/"(?:externalId|channelId|browseId)":"(UC[\w-]{22})"/)?.[1] ?? page.match(/youtube\.com\/channel\/(UC[\w-]{22})/)?.[1];
    if (!channelId) throw new UserError('I could not find that channel.', 'no_channel');
  }
  const seen = await feed(channelId).catch(() => null);
  if (id) name = seen?.name || id;
  return { key: channelId, name, seen: seen?.videos.map((v) => v.id) ?? [] };
}

// Twitch. It needs a free app of the person who runs Haki.
export const twitchReady = () => Boolean(process.env.TWITCH_CLIENT_ID && process.env.TWITCH_CLIENT_SECRET);
let pass = null;
async function twitch(path) {
  for (let again = false; ; again = true) {
    if (!pass || pass.until < Date.now()) {
      const res = await read('https://id.twitch.tv/oauth2/token', { method: 'POST', body: new URLSearchParams({ client_id: process.env.TWITCH_CLIENT_ID.trim(), client_secret: process.env.TWITCH_CLIENT_SECRET.trim(), grant_type: 'client_credentials' }) });
      if (!res.ok) throw new Error(`Twitch did not accept the client ID and secret (${res.status})`);
      const data = await res.json(); pass = { token: data.access_token, until: Date.now() + (data.expires_in - 300) * 1000 };
    }
    const res = await read(`https://api.twitch.tv/helix/${path}`, { headers: { Authorization: `Bearer ${pass.token}`, 'Client-Id': process.env.TWITCH_CLIENT_ID.trim() } });
    if (res.status === 401 && !again) { pass = null; continue; }
    if (!res.ok) throw new Error(`Twitch answered ${res.status}`);
    return (await res.json()).data ?? [];
  }
}
export function twitchName(value) {
  const name = String(value ?? '').trim().replace(/^(?:https?:\/\/)?(?:www\.|m\.)?twitch\.tv\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '').toLowerCase();
  if (!/^[a-z0-9_]{3,25}$/.test(name)) throw new UserError('That is not a Twitch name.', 'bad_twitch');
  return name;
}
async function findTwitch(value) {
  if (!twitchReady()) throw new UserError('Twitch is not connected yet.', 'no_twitch');
  const login = twitchName(value);
  const [user] = await twitch(`users?login=${login}`).catch((e) => { console.error(e.message); throw new UserError('Twitch did not answer. Try again later.', 'no_answer'); });
  if (!user) throw new UserError('I could not find that channel.', 'no_channel');
  const [live] = await twitch(`streams?user_login=${login}`).catch(() => []);
  return { key: login, name: user.display_name ?? login, seen: live ? [live.id] : [] };
}

export const readAlerts = (settings, guild) => (settings.data[guild.id]?.alerts ?? []).map((a) => ({ ...a, broken: !guild.channels.cache.has(a.channelId) }));
export async function saveAlert(guild, body, ctx) {
  const { settings } = ctx; const list = settings.data[guild.id]?.alerts ?? []; const old = list.find((a) => a.id === body.id);
  const channel = postable(guild, body.channelId); const text = clean(body.text, 500);
  if (!old && list.length >= 10) throw new UserError('That is the limit. Delete an old one first.', 'limit');
  const kind = old?.kind ?? body.kind; if (!['youtube', 'twitch'].includes(kind)) throw new UserError('Unknown choice.');
  const found = old ?? await (kind === 'youtube' ? findYoutube : findTwitch)(body.account);
  const alertId = `${kind}:${found.key}`; if (!old && list.some((a) => a.id === alertId)) throw new UserError('That channel is already in the list.', 'already_there');
  const alert = { id: alertId, kind, key: found.key, name: found.name, channelId: channel.id, text, ping: ['everyone', 'here'].includes(body.ping) ? body.ping : 'none', since: old?.since ?? Date.now() };
  if (!old) { const life = lifeOf(ctx, guild); life.alerted = { ...life.alerted, [alertId]: found.seen }; ctx.life.save(); }
  settings.data[guild.id] = { ...settings.data[guild.id], alerts: old ? list.map((a) => (a === old ? alert : a)) : [...list, alert] }; settings.save();
}
export async function deleteAlert(guild, { id }, ctx) {
  const { settings } = ctx; const life = lifeOf(ctx, guild); if (life.alerted) { delete life.alerted[id]; ctx.life.save(); }
  settings.data[guild.id] = { ...settings.data[guild.id], alerts: (settings.data[guild.id]?.alerts ?? []).filter((a) => a.id !== id) }; settings.save();
}

async function post(guild, alert, { title, url, label }) {
  const channel = guild.channels.cache.get(alert.channelId); if (!channel?.send) return;
  const t = inGuild(guild); const line = alert.text || (alert.kind === 'youtube' ? t`▶️ **${alert.name}** has a new video!` : t`🔴 **${alert.name}** is live!`);
  const message = announcement(`${line}\n${title ? `${title.replaceAll('@', '@\u200b').slice(0, 300)}\n` : ''}${url}`, alert.ping);
  await channel.send({ ...message, components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label(t)).setURL(url))] });
}
// One look at every channel, however many servers follow it.
let looking = false;
export async function checkAlerts(client, ctx) {
  if (looking) return; looking = true;
  try {
    const jobs = [...client.guilds.cache.values()].filter((g) => ctx.serves(g)).flatMap((guild) => (ctx.settings.data[guild.id]?.alerts ?? []).map((alert) => ({ guild, alert, life: lifeOf(ctx, guild) })));
    const safe = (work, name) => work.catch((e) => console.error(`Could not post a social alert for ${name}:`, e.message));
    const isNew = ({ life, alert }, id) => { life.alerted ??= {}; const seen = life.alerted[alert.id] ??= []; if (seen.includes(id)) return false; life.alerted[alert.id] = [id, ...seen].slice(0, 40); ctx.life.save(); return true; };
    for (const key of new Set(jobs.filter((j) => j.alert.kind === 'youtube').map((j) => j.alert.key))) {
      const found = await feed(key).catch(() => null); if (!found) continue; // it is tried again at the next look
      for (const job of jobs.filter((j) => j.alert.kind === 'youtube' && j.alert.key === key)) {
        // Older videos are not news, also when Haki forgot what it announced.
        for (const v of [...found.videos].reverse()) if (isNew(job, v.id) && v.at > Math.max(job.alert.since - 60_000, Date.now() - DAY)) await safe(post(job.guild, job.alert, { title: v.title, url: `https://www.youtube.com/watch?v=${v.id}`, label: (t) => t`Watch on YouTube` }), job.alert.name);
      }
    }
    const names = twitchReady() ? [...new Set(jobs.filter((j) => j.alert.kind === 'twitch').map((j) => j.alert.key))] : [];
    for (let n = 0; n < names.length; n += 100) {
      const live = await twitch(`streams?first=100&${names.slice(n, n + 100).map((x) => `user_login=${x}`).join('&')}`).catch((e) => { console.error('Could not look at Twitch:', e.message); return []; });
      for (const s of live) for (const job of jobs.filter((j) => j.alert.kind === 'twitch' && j.alert.key === s.user_login.toLowerCase())) {
        if (isNew(job, s.id)) await safe(post(job.guild, job.alert, { title: [s.title, s.game_name].filter(Boolean).join(' · '), url: `https://www.twitch.tv/${s.user_login}`, label: (t) => t`Watch on Twitch` }), job.alert.name);
      }
    }
  } finally { looking = false; }
}
