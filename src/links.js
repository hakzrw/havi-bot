// Scam links, and accounts that suddenly post the same thing everywhere. The person is often a victim too, so nobody is banned here without a moderator.
import fs from 'node:fs';
import path from 'node:path';
import { inGuild } from './lang.js';
import { askMods, readShield, trusted } from './shield.js';

// Lists of domains that were registered to cheat people. They are only read, never sent anything.
const LISTS = ['https://raw.githubusercontent.com/Discord-AntiScam/scam-links/main/list.json', 'https://raw.githubusercontent.com/nikolaischunk/discord-phishing-links/main/domain-list.json'];
// Places where anyone can put a page: only the exact address may be on a list.
const SHARED = new Set(['discord.com', 'discord.gg', 'discordapp.com', 'discord.media', 'discordapp.net', 'dis.gd', 'discord.new', 'discord.gift', 'discordstatus.com', 'google.com', 'youtube.com', 'youtu.be', 'tiktok.com', 'twitch.tv', 'steamcommunity.com', 'steampowered.com', 'github.com', 'github.io', 'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev', 'web.app', 'firebaseapp.com', 'repl.co', 'replit.app', 'herokuapp.com', 'glitch.me', 'weebly.com', 'blogspot.com', 'wixsite.com', 'bit.ly', 't.co', 'tinyurl.com', 'linktr.ee', 'dsc.gg', 'shorturl.at', 'discords.com', 'co.uk', 'com.br', 'com.ru', 'co.za', 'com.tr']);
const DAY = 86_400_000;
let known = new Set(); let read = 0; let reading = null;
const clean = (list) => list.map((x) => String(x).trim().toLowerCase()).filter((x) => /^[\p{L}\p{N}.-]{4,253}$/u.test(x) && x.includes('.') && !SHARED.has(x));
export function useList(list) { known = new Set(clean(list)); read = Date.now(); return known.size; }

export function loadList(dataDir, fetcher = fetch, now = Date.now()) {
  if (now - read < DAY) return Promise.resolve(known.size);
  reading ??= (async () => {
    const file = dataDir && path.join(dataDir, 'scam-links.json');
    try {
      if (!known.size && file && fs.existsSync(file)) known = new Set(clean(JSON.parse(fs.readFileSync(file, 'utf8'))));
      const got = await Promise.all(LISTS.map(async (url) => { try { const res = await fetcher(url, { signal: AbortSignal.timeout(30_000) }); if (!res.ok) throw new Error(String(res.status)); const data = await res.json(); return Array.isArray(data) ? data : data.domains ?? []; } catch (e) { console.error('Could not read a list of scam links:', e.message); return []; } }));
      const all = clean(got.flat());
      if (all.length > 1000) { known = new Set(all); read = now; if (file) fs.writeFileSync(file, JSON.stringify([...known])); } else read = now - DAY + 3_600_000; // again in an hour
    } catch (e) { console.error('Could not keep the list of scam links:', e.message); } finally { reading = null; }
    return known.size;
  })();
  return reading;
}

const LINK = /https?:\/\/[^\s<>"'`|\\)\]]+/gi;
export function hostsIn(text) {
  const out = new Set();
  for (const [x] of String(text ?? '').matchAll(LINK)) if (URL.canParse(x)) out.add(new URL(x).hostname.replace(/\.$/, '').toLowerCase());
  return [...out];
}
// "discord-nitro.gift", "dlscord.com", "steamcommunlty.ru": made to look like the real thing.
const FAKE = /(?:d[i1l]s?[ck]+[o0]r[dcl]|dlsc[o0]rd|disc[o0]rcl)[\w-]*(?:gift|nitro|free|promo|airdrop|give|claim|verify)|(?:gift|nitro|free|airdrop|claim)[\w-]*d[i1l]sc?[ck]?[o0]r[dcl]|^(?:www\.)?(?:dlscord|discorcl|dicsord|discrod|d1scord|disc0rd|steamcommun[l1]ty|steamcomm[nu]+n?ity|stearncommunity)\b|steam[\w-]*(?:gift|free|nitro)/i;
export function verdictOf(host, allowed = []) {
  const parts = host.split('.'); const names = parts.map((_, n) => parts.slice(n).join('.')).slice(0, -1);
  if (names.some((x) => allowed.includes(x))) return null;
  if (known.has(host)) return 'known';
  if (names.some((x) => SHARED.has(x))) return null;
  if (names.some((x) => known.has(x))) return 'known';
  return FAKE.test(host) ? 'fake' : null;
}

// What each person wrote in the last minute.
const recent = new Map(); const busy = new Map();
const print = (m) => `${String(m.content ?? '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 500)}|${[...(m.attachments?.values() ?? [])].map((f) => `${f.name}:${f.size}`).join(',')}`;
export async function onLink(message, ctx, now = Date.now()) {
  const { guild } = message; if (!guild || !ctx.serves(guild) || message.author.bot || message.webhookId || message.system) return null;
  const { links, allowed } = readShield(ctx.settings, guild); if (!links) return null;
  const member = message.member; if (member && trusted(member)) return null;
  loadList(ctx.dataDir).catch(() => {});
  const key = `${guild.id}:${message.author.id}`; const list = (recent.get(key) ?? []).filter((x) => now - x.at < 60_000).slice(-19); const mine = { message, at: now, print: print(message) }; list.push(mine); recent.set(key, list);
  if (recent.size > 5000) for (const [k, v] of recent) if (now - v.at(-1).at > 60_000) recent.delete(k);
  const host = hostsIn(message.content).find((x) => verdictOf(x, allowed));
  // The same words in four channels within a minute, with something to click or look at.
  const same = list.filter((x) => x.print === mine.print); const loud = /https?:\/\/|discord\.gg\/|@everyone|@here/i.test(message.content ?? '') || message.attachments?.size > 0;
  const hacked = !host && loud && new Set(same.map((x) => x.message.channelId)).size >= 4;
  if (!host && !hacked) return null;
  const who = member ?? await guild.members.fetch(message.author.id).catch(() => null); if (!who || trusted(who)) return null;
  const bad = (hacked ? same : list.filter((x) => x === mine || hostsIn(x.message.content).includes(host))).filter((x) => !x.gone);
  await Promise.all(bad.map((x) => { x.gone = true; x.message.byHaki = true; return x.message.delete().catch(() => { x.gone = false; }); }));
  // One case for one wave.
  if (now - (busy.get(key) ?? 0) < 5 * 60_000) return hacked ? 'hacked' : 'link';
  if (busy.size > 5000) busy.clear(); busy.set(key, now);
  await askMods(guild, who, { kind: hacked ? 'h' : 'l', host, text: message.content, count: bad.filter((x) => x.gone).length }, ctx);
  const t = inGuild(guild);
  await who.user.send({ content: t`⚠️ Your account posted ${hacked ? t`the same message in many channels` : t`a dangerous link`} in **${guild.name}**, and I deleted it. If it wasn't you, someone may be using your account: change your Discord password now, which signs everyone out, and turn on two-factor sign-in. Never scan a QR code or type your password on a page someone sent you.`, allowedMentions: { parse: [] } }).catch(() => {});
  return hacked ? 'hacked' : 'link';
}
export const calmDown = (guild, userId) => { const key = `${guild.id}:${userId}`; recent.delete(key); busy.delete(key); };
