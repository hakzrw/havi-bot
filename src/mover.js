// Moving in from another bot: levels from its reward roles or its leaderboard, and warnings from its log channel.
// Other bots don't hand over their data, so this reads only what the server itself can see. Nothing is ever lowered or deleted.
import { clean } from './desk.js';
import { levelOf, pointsFor, purse } from './levels.js';
import { lifeOf } from './life.js';
import { MAX_CASES } from './moderation.js';
import { UserError } from './names.js';

const xpFor = (level) => { let xp = 0; for (let n = 0; n < level; n += 1) xp += pointsFor(n); return xp; };
const everyone = async (guild, { seesJoins }) => {
  if (!seesJoins) throw new UserError('Haki can\'t see all the members yet.', 'needs_joins');
  if (guild.members.cache.size < guild.memberCount) await guild.members.fetch();
  return [...guild.members.cache.values()].filter((m) => !m.user.bot);
};
// The other bots. A bot's own role says who it belongs to, so this works without seeing the members.
export const otherBots = (guild) => [...guild.roles.cache.values()].filter((r) => r.tags?.botId && r.tags.botId !== guild.client.user.id).map((r) => ({ id: r.tags.botId, name: r.name })).sort((a, b) => a.name.localeCompare(b.name));

function give(guild, found, go, ctx) {
  const life = lifeOf(ctx, guild); const list = found.map(({ member, level }) => ({ member, level, now: levelOf(life.people?.[member.id]?.xp ?? 0).level })).filter((x) => x.level > x.now).sort((a, b) => b.level - a.level);
  if (go) { for (const { member, level } of list) purse(life, member.id, member.displayName).xp = xpFor(level); ctx.life.save(); }
  return { count: list.length, same: found.length - list.length, list: list.slice(0, 30).map(({ member, level }) => ({ name: member.displayName, level })) };
}
const okLevel = (n) => Number.isInteger(n) && n >= 1 && n <= 500;
export async function levelsFromRoles(guild, { pairs, go }, ctx) {
  if (!Array.isArray(pairs) || !pairs.length || pairs.length > 50) throw new UserError('Pick at least one role.', 'pick_role');
  for (const p of pairs) { if (!okLevel(p?.level)) throw new UserError('Pick a level from 1 to 500.', 'bad_amount'); if (p.roleId === guild.id || !guild.roles.cache.has(p.roleId)) throw new UserError('That no longer exists.', 'gone'); }
  const found = (await everyone(guild, ctx)).map((member) => ({ member, level: Math.max(0, ...pairs.filter((p) => member.roles.cache.has(p.roleId)).map((p) => p.level)) })).filter((x) => x.level);
  return give(guild, found, go === true, ctx);
}
const plain = (x) => String(x ?? '').toLowerCase().replace(/#0$|^@/, '').trim();
// "#3 hakz · Level 12 · 3,400 XP", "hakz 12" or "<@123…> 12"
export function readLine(line) {
  const id = line.match(/(?<!\d)\d{17,20}(?!\d)/)?.[0] ?? null; let rest = line.replace(/<@!?\d+>/g, ' ').replace(id ?? '\0', ' ');
  const word = rest.match(/(?:\b(?:level|lvl|lv|niveau|niv)\b\.?)\s*[:=]?\s*(\d{1,3})(?!\d)/i); const end = rest.match(/(?:^|[\s,;:|\t])(\d{1,3})\s*$/); const hit = word ?? end; if (!hit) return null;
  const name = rest.slice(0, hit.index).replace(/^\s*(?:#\s*\d+[.)]?|\d+[.)])\s*/, '').replace(/[\s,;:|·•—–-]+$/, '').trim(); const level = Number(hit[1]);
  return okLevel(level) && (id || name) ? { id, name, level } : null;
}
export async function levelsFromList(guild, { text, go }, ctx) {
  const lines = String(text ?? '').slice(0, 50_000).split('\n').map((x) => x.trim()).filter(Boolean); if (!lines.length) throw new UserError('Write something first.', 'empty_text');
  if (lines.length > 1000) throw new UserError('That is the limit. Use at most 1000 lines.', 'limit');
  const all = await everyone(guild, ctx); const found = new Map(); const missing = [];
  for (const line of lines) {
    const x = readLine(line); const by = (key) => { const hits = all.filter((m) => plain(key(m)) === plain(x.name)); return hits.length === 1 ? hits[0] : null; };
    // The username belongs to one person. A shown name counts only if nobody shares it.
    const member = x && (x.id ? all.find((m) => m.id === x.id) : by((m) => m.user.username) ?? by((m) => m.displayName));
    if (!member) missing.push(clean(line, 80)); else if ((found.get(member.id)?.level ?? 0) < x.level) found.set(member.id, { member, level: x.level });
  }
  return { ...give(guild, [...found.values()], go === true, ctx), missing: missing.slice(0, 30), missed: missing.length };
}

const KINDS = [['untimeout', /un-?\s?(?:mute|timeout)|démut/i], ['unban', /un-?\s?ban|déban/i], ['ban', /\bban(?:ned|ni|nissement)?\b/i], ['kick', /\bkick(?:ed)?\b|expuls/i], ['timeout', /\b(?:temp-?)?mute[ds]?\b|\btime(?:d)?[\s-]?out\b|exclu/i], ['warn', /\bwarn(?:ed|ing)?\b|avertis/i]];
const idIn = (x) => String(x ?? '').match(/(?<!\d)\d{17,20}(?!\d)/)?.[0] ?? null;
// One message of a moderation log. It counts only if it clearly names one person and one action.
export function readCase(message) {
  const embed = message.embeds?.[0]; const fields = embed?.fields ?? []; const field = (r) => fields.find((f) => r.test(f.name))?.value;
  const head = [embed?.title, embed?.author?.name, field(/^\W*(?:action|type|sanction)/i)].filter(Boolean).join(' '); const body = [message.content, embed?.description].filter(Boolean).join('\n'); const all = [head, body, ...fields.map((f) => `${f.name}: ${f.value}`), embed?.footer?.text].filter(Boolean).join('\n');
  const action = (KINDS.find(([, r]) => r.test(head)) ?? KINDS.find(([, r]) => r.test(body.split('\n')[0])))?.[0]; if (!action) return null;
  const staff = field(/moderator|modérateur|staff|responsible|\bby\b|\bpar\b/i) ?? all.match(/(?:moderator|modérateur|responsible|staff)\W*[:：]\W*(.+)/i)?.[1] ?? null; const staffId = idIn(staff);
  const user = field(/^\W*(?:user|member|membre|utilisateur|offender|target|cible)/i) ?? all.match(/(?:user|member|membre|utilisateur|offender)\W*[:：]\W*(.+)/i)?.[1];
  const others = [...new Set(all.match(/(?<!\d)\d{17,20}(?!\d)/g) ?? [])].filter((x) => x !== staffId); const userId = idIn(user) ?? (others.length === 1 ? others[0] : null); if (!userId || userId === staffId) return null;
  const reason = field(/reason|raison|motif/i) ?? all.match(/(?:reason|raison|motif)\W*[:：]\W*(.+)/i)?.[1] ?? '';
  return { action, userId, reason: clean(reason.replace(/^[*_`\s]+|[*_`\s]+$/g, ''), 400), staffId, staff: clean(staff?.replace(/<@!?\d+>|[*_`()]|\d{17,20}/g, ''), 60) || null, at: message.createdTimestamp };
}
export async function casesFromChannel(guild, { channelId, go }, ctx) {
  if (!ctx.seesMessages) throw new UserError('Haki can\'t read messages yet.', 'needs_messages');
  const channel = guild.channels.cache.get(String(channelId)); if (!channel?.messages) throw new UserError('That channel no longer exists.', 'gone');
  const found = []; let read = 0; let before;
  for (let page = 0; page < 20; page += 1) { // the latest 2000 messages
    const list = [...(await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) })).values()]; if (!list.length) break; before = list.at(-1).id; read += list.length;
    for (const m of list) if (m.author.bot && m.author.id !== guild.client.user.id) { const x = readCase(m); if (x) found.push({ ...x, from: m.author.username }); }
    if (list.length < 100) break;
  }
  const { cases } = ctx; const mine = cases.data.filter((c) => c.guildId === guild.id); const has = new Set(mine.map((c) => `${c.userId}:${c.action}:${c.at}`));
  const fresh = found.filter((x) => !has.has(`${x.userId}:${x.action}:${x.at}`)).slice(0, Math.max(0, MAX_CASES - mine.length)).reverse(); // oldest first
  const name = (id) => guild.members.cache.get(id)?.user.username ?? guild.client.users.cache?.get(id)?.username ?? null;
  if (go === true && fresh.length) {
    let id = Math.max(0, ...mine.map((c) => c.id)); const staff = (x) => (x.staffId && name(x.staffId)) || x.staff || x.from;
    // Older than everything Haki wrote down itself, so they go in front.
    cases.data.unshift(...fresh.map((x) => ({ id: id += 1, guildId: guild.id, action: x.action, userId: x.userId, userName: name(x.userId) ?? x.userId, by: staff(x), reason: x.reason || '—', at: x.at, from: x.from }))); cases.save();
  }
  return { read, count: fresh.length, same: found.length - fresh.length, list: fresh.slice(-30).reverse().map((x) => ({ name: name(x.userId) ?? x.userId, action: x.action, reason: x.reason, at: x.at })) };
}
