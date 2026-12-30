// What happens in a server over time: birthdays, giveaways, scheduled messages and who invited whom.
import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } from 'discord.js';
import { checkRole } from './build.js';
import { clean, postable, sorry } from './desk.js';
import { noteDone, readDone } from './done.js';
import { DANGER } from './door.js';
import { announcement } from './handlers.js';
import { inGuild, inInteraction, localeOf } from './lang.js';
import { UserError } from './names.js';
import { isOff } from './switches.js';

const GOLD = 0xffd27a; const DAY = 86_400_000;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };
export function lifeOf(ctx, guild) {
  ctx.life ??= { data: {}, save() {} };
  return ctx.life.data[guild.id] ??= { birthdays: {}, giveaways: [], scheduled: [], invited: {}, from: {} };
}
const id = () => crypto.randomBytes(5).toString('hex');
const need = (list, wanted) => { const x = list.find((e) => e.id === wanted); if (!x) throw new UserError('That no longer exists.', 'gone'); return x; };
const channelIn = (guild, channelId) => { const c = guild.channels.cache.get(channelId); return c?.send ? c : null; };

// Clock times in a time zone, also when summer time starts or ends.
export function wall(at, zone) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return { y: p.year, m: p.month, d: p.day, h: p.hour, min: p.minute, s: p.second };
}
export function fromWall({ y, m, d, h, min }, zone) {
  const wanted = Date.UTC(y, m - 1, d, h, min); let at = wanted;
  for (let n = 0; n < 2; n += 1) { const w = wall(at, zone); at += wanted - Date.UTC(w.y, w.m - 1, w.d, w.h, w.min); }
  return at;
}
export function nextTime(at, repeat, zone, now = Date.now(), first = at) {
  const w = wall(at, zone); const start = wall(first, zone).d;
  for (let n = 1; n < 5000; n += 1) {
    let date;
    if (repeat === 'monthly') { const total = w.m - 1 + n; const y = w.y + Math.floor(total / 12); const m = total % 12; date = { y, m: m + 1, d: Math.min(start, new Date(Date.UTC(y, m + 1, 0)).getUTCDate()) }; } else {
      const x = new Date(Date.UTC(w.y, w.m - 1, w.d + n * (repeat === 'weekly' ? 7 : 1))); date = { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
    }
    const next = fromWall({ ...date, h: w.h, min: w.min }, zone) + at % 60_000; if (next > now) return next;
  }
  return null;
}
const checkZone = (zone) => { try { new Intl.DateTimeFormat('en', { timeZone: String(zone) }); return String(zone); } catch { throw new UserError('Unknown time zone.'); } };
const checkFuture = (at) => { if (!(Number.isFinite(at) && at > Date.now() && at < Date.now() + 366 * DAY)) throw new UserError('Pick a time in the future, within a year.', 'bad_moment'); return at; };

// Birthdays
export const readBirthday = (settings, guild) => {
  const saved = settings.data[guild.id]?.birthday ?? {};
  return { on: false, channelId: null, roleId: null, hour: 9, zone: 'UTC', ...saved, text: saved.text || inGuild(guild)`🎂 Happy birthday ${'{user}'}! Everyone, bring the cake. 🎉` };
};
export async function setBirthday(guild, body, { settings, by }) {
  const channel = body.on ? postable(guild, body.channelId) : guild.channels.cache.get(String(body.channelId));
  if (!Number.isInteger(body.hour) || body.hour < 0 || body.hour > 23) throw new UserError('Pick an hour from 0 to 23.', 'bad_moment');
  let roleId = null;
  if (body.roleId) { const role = checkRole(guild, body.roleId, by); if (role.id === guild.id || role.permissions.bitfield & DANGER) throw new UserError('Members can only pick roles without power, such as colors or interests.', 'role_power'); roleId = role.id; }
  set(settings, guild, { birthday: { on: body.on === true, channelId: channel?.id ?? null, roleId, hour: body.hour, zone: checkZone(body.zone), text: clean(body.text, 1500) } });
}
function checkDate(day, month) {
  if (!Number.isInteger(day) || !Number.isInteger(month) || month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2024, month, 0)).getUTCDate()) throw new UserError('That date does not exist.', 'bad_date');
  return { d: day, m: month };
}
export async function addBirthday(guild, { userId, day, month }, ctx) {
  if (!/^\d{15,22}$/.test(String(userId))) throw new UserError('That is not a member.', 'not_member');
  const date = checkDate(day, month); const member = await guild.members.fetch(String(userId)).catch(() => { throw new UserError('That person is not in the server.', 'not_member'); });
  lifeOf(ctx, guild).birthdays[member.id] = { ...date, name: member.displayName }; ctx.life.save();
}
export async function removeBirthday(guild, { userId }, ctx) { delete lifeOf(ctx, guild).birthdays[String(userId)]; ctx.life.save(); }
const leap = (y) => new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
const isToday = (b, w) => (b.d === w.d && b.m === w.m) || (b.d === 29 && b.m === 2 && w.d === 28 && w.m === 2 && !leap(w.y)); // born on February 29
async function birthdays(guild, ctx, now) {
  const b = readBirthday(ctx.settings, guild); const life = lifeOf(ctx, guild); const w = wall(now, b.zone); const today = `${w.y}-${w.m}-${w.d}`;
  if (life.crowned?.length && life.sang !== today) {
    for (const x of life.crowned) { const role = guild.roles.cache.get(x.roleId); const member = role && await guild.members.fetch(x.userId).catch(() => null); if (member) await member.roles.remove(role).catch((e) => console.error('Could not take back the birthday role:', e.message)); }
    life.crowned = []; ctx.life.save();
  }
  if (!b.on || w.h < b.hour || life.sang === today) return;
  life.sang = today; ctx.life.save(); // first, so nobody is congratulated twice
  const channel = channelIn(guild, b.channelId); if (!channel) return;
  for (const [userId, date] of Object.entries(life.birthdays)) if (isToday(date, w)) {
    const member = await guild.members.fetch(userId).catch(() => null); if (!member) continue; // left the server
    await channel.send({ content: b.text.replaceAll('{user}', `<@${userId}>`).replaceAll('{name}', member.displayName).replaceAll('{server}', guild.name).slice(0, 2000), allowedMentions: { users: [userId] } }).catch((e) => console.error('Could not post a birthday:', e.message));
    const role = guild.roles.cache.get(b.roleId);
    if (role && !(role.permissions.bitfield & DANGER)) await member.roles.add(role).then(() => { life.crowned = [...life.crowned ?? [], { userId, roleId: role.id }]; ctx.life.save(); }, (e) => console.error('Could not give the birthday role:', e.message));
  }
}

// Giveaways
const stamp = (ms, style = 'R') => `<t:${Math.floor(ms / 1000)}:${style}>`;
function giveawayMessage(guild, g) {
  const t = inGuild(guild); const won = g.won.map((x) => `<@${x}>`).join(', ');
  const text = g.done ? [won ? t`Won by: ${won}` : t`Nobody joined this time.`, t`Joined: ${g.entries.length}`] : [t`Press the button to join.`, t`Winners: ${g.winners}`, t`Ends ${stamp(g.endsAt)}`, t`Joined: ${g.entries.length}`];
  const button = new ButtonBuilder().setCustomId(`gw:${g.id}`).setLabel(t`Join`).setEmoji('🎉').setStyle(ButtonStyle.Success);
  return { embeds: [new EmbedBuilder().setColor(GOLD).setTitle(`🎁 ${g.prize}`.slice(0, 256)).setDescription(text.join('\n'))], components: g.done ? [] : [new ActionRowBuilder().addComponents(button)] };
}
export async function startGiveaway(guild, body, ctx) {
  const channel = postable(guild, body.channelId); const life = lifeOf(ctx, guild); const prize = clean(body.prize, 200);
  if (!prize) throw new UserError('Write something first.', 'empty_text');
  if (!Number.isInteger(body.winners) || body.winners < 1 || body.winners > 20) throw new UserError('Pick 1 to 20 winners.', 'bad_amount');
  checkFuture(body.endsAt); if (life.giveaways.filter((g) => !g.done).length >= 20) throw new UserError('That is the limit. Delete an old one first.', 'limit');
  const g = { id: id(), channelId: channel.id, prize, winners: body.winners, endsAt: body.endsAt, entries: [], won: [], done: false };
  g.messageId = (await channel.send(giveawayMessage(guild, g))).id;
  life.giveaways = [...life.giveaways.filter((x) => !x.done), ...life.giveaways.filter((x) => x.done).slice(-20), g]; ctx.life.save();
}
async function draw(guild, g, ctx, count, skip = []) {
  const pool = g.entries.filter((x) => !skip.includes(x)); const won = [];
  while (won.length < count && pool.length) {
    const [userId] = pool.splice(crypto.randomInt(pool.length), 1);
    if (await guild.members.fetch(userId).catch(() => null)) won.push(userId); // people who left can't win
  }
  return won;
}
const ending = new Set();
export async function endGiveaway(guild, wanted, ctx) {
  const g = need(lifeOf(ctx, guild).giveaways, wanted); if (g.done || ending.has(g.id)) return;
  ending.add(g.id);
  try {
    g.done = true; g.endsAt = Math.min(g.endsAt, Date.now()); ctx.life.save();
    g.won = await draw(guild, g, ctx, g.winners); ctx.life.save();
    await tellGiveaway(guild, g, g.won);
  } finally { ending.delete(g.id); }
}
async function tellGiveaway(guild, g, won) {
  const channel = channelIn(guild, g.channelId); if (!channel) return; const t = inGuild(guild);
  await channel.messages?.fetch(g.messageId).then((m) => m.edit(giveawayMessage(guild, g))).catch(() => {});
  await channel.send({ content: won.length ? t`🎉 Congratulations ${won.map((x) => `<@${x}>`).join(', ')}! You won **${g.prize}**.` : t`🎁 Nobody joined the giveaway for **${g.prize}**.`, allowedMentions: { users: won } });
}
export async function redraw(guild, wanted, ctx) {
  const g = need(lifeOf(ctx, guild).giveaways, wanted); if (!g.done) throw new UserError('This giveaway is still open.', 'still_open');
  const won = await draw(guild, g, ctx, 1, g.won); if (!won.length) throw new UserError('Nobody else joined.', 'nobody_left');
  g.won = [...g.won, ...won]; ctx.life.save(); await tellGiveaway(guild, g, won);
}
export async function deleteGiveaway(guild, wanted, ctx) {
  const life = lifeOf(ctx, guild); const g = need(life.giveaways, wanted);
  life.giveaways = life.giveaways.filter((x) => x !== g); ctx.life.save();
  if (!g.done) await channelIn(guild, g.channelId)?.messages?.fetch(g.messageId).then((m) => m.delete()).catch(() => {});
}
export async function handleGiveaway(i, ctx) {
  const t = inInteraction(i);
  try {
    const g = lifeOf(ctx, i.guild).giveaways.find((x) => x.id === i.customId.split(':')[1]);
    if (!g || g.done || g.endsAt <= Date.now()) { await i.reply({ content: t`This giveaway is over.`, flags: MessageFlags.Ephemeral }); return; }
    const inside = g.entries.includes(i.user.id);
    g.entries = inside ? g.entries.filter((x) => x !== i.user.id) : [...g.entries, i.user.id]; ctx.life.save();
    await i.update(giveawayMessage(i.guild, g));
    await i.followUp({ content: inside ? t`You left the giveaway.` : t`You're in. Good luck! 🍀`, flags: MessageFlags.Ephemeral });
  } catch (e) { await sorry(i, e); }
}

// Scheduled messages
export async function saveScheduled(guild, body, ctx) {
  const life = lifeOf(ctx, guild); const channel = postable(guild, body.channelId); const text = clean(body.text, 1980);
  if (!text) throw new UserError('Write something first.', 'empty_text');
  const old = body.id ? need(life.scheduled, body.id) : null;
  if (!old && life.scheduled.length >= 50) throw new UserError('That is the limit. Delete an old one first.', 'limit');
  const at = checkFuture(body.at);
  const item = { id: old?.id ?? id(), channelId: channel.id, text, at, first: at, repeat: ['daily', 'weekly', 'monthly'].includes(body.repeat) ? body.repeat : 'none', ping: ['everyone', 'here'].includes(body.ping) ? body.ping : 'none', zone: checkZone(body.zone) };
  life.scheduled = old ? life.scheduled.map((x) => (x === old ? item : x)) : [...life.scheduled, item]; ctx.life.save();
}
export async function deleteScheduled(guild, wanted, ctx) { const life = lifeOf(ctx, guild); life.scheduled = life.scheduled.filter((x) => x.id !== wanted); ctx.life.save(); }
async function schedule(guild, ctx, now) {
  const life = lifeOf(ctx, guild);
  for (const x of life.scheduled.filter((e) => e.at <= now)) {
    const late = now - x.at; const next = x.repeat === 'none' ? null : nextTime(x.at, x.repeat, x.zone, now, x.first);
    if (next) x.at = next; else life.scheduled = life.scheduled.filter((e) => e !== x);
    ctx.life.save(); // first, so it is never posted twice
    // After a long time offline, an old message is no longer wanted.
    if (late < DAY / 2) await channelIn(guild, x.channelId)?.send(announcement(x.text, x.ping)).then(() => noteDone(ctx, guild, 'posted', channelIn(guild, x.channelId)?.name)).catch((e) => console.error('Could not post a scheduled message:', e.message));
  }
}
let ticking = false;
export async function tickLife(client, ctx, now = Date.now()) {
  if (ticking) return; ticking = true;
  try {
    for (const guild of client.guilds.cache.values()) {
      if (!ctx.serves(guild) || !ctx.life?.data[guild.id]) continue;
      const safe = (work) => work.catch((e) => console.error('Could not finish a timed job:', e.message));
      if (!isOff('schedule')) await safe(schedule(guild, ctx, now)); if (!isOff('birthdays')) await safe(birthdays(guild, ctx, now));
      if (!isOff('giveaways')) for (const g of lifeOf(ctx, guild).giveaways.filter((x) => !x.done && x.endsAt <= now)) await safe(endGiveaway(guild, g.id, ctx));
    }
  } finally { ticking = false; }
}

// Invites. Discord doesn't say which one a newcomer used, so Haki compares the counts before and after.
const counts = new Map();
const look = async (guild) => new Map([...(await guild.invites.fetch()).values()].map((x) => [x.code, { uses: x.uses ?? 0, max: x.maxUses ?? 0, by: x.inviter?.id ?? x.inviterId ?? null }]));
export async function rememberInvites(guild) { if (guild.invites) counts.set(guild.id, await look(guild)); }
export const readInvites = (settings, guild) => ({ on: false, channelId: null, ...settings.data[guild.id]?.invites });
export async function setInvites(guild, { on, channelId }, { settings }) {
  const channel = on ? postable(guild, channelId) : null; if (on) await rememberInvites(guild);
  set(settings, guild, { invites: { on: on === true, channelId: channel?.id ?? readInvites(settings, guild).channelId } });
}
const joining = new Map(); // one newcomer at a time, or the counts would mix
export function invited(member, ctx) {
  const { guild } = member; const work = (joining.get(guild.id) ?? Promise.resolve()).then(() => findInviter(member, ctx)).catch((e) => console.error('Could not see who invited someone:', e.message));
  joining.set(guild.id, work); return work;
}
async function findInviter(member, ctx) {
  const { guild } = member; const config = readInvites(ctx.settings, guild); if (!guild.invites || member.user.bot) return;
  const before = counts.get(guild.id); const now = await look(guild); counts.set(guild.id, now);
  if (!before) return;
  const used = [...now].find(([code, x]) => x.uses > (before.get(code)?.uses ?? 0))?.[1] ?? [...before].find(([code, x]) => !now.has(code) && x.max && x.uses + 1 >= x.max)?.[1];
  const life = lifeOf(ctx, guild); const by = used?.by && used.by !== member.id ? used.by : null;
  if (by) {
    const x = life.invited[by] ??= { in: 0, out: 0 }; x.in += 1; x.name = guild.members.cache?.get(by)?.displayName ?? x.name ?? null; life.from[member.id] = by; ctx.life.save();
  }
  const channel = config.on && channelIn(guild, config.channelId); if (!channel) return;
  const t = inGuild(guild); const who = `<@${member.id}>`; const total = by && life.invited[by].in - life.invited[by].out;
  await channel.send({ content: by ? t`📨 ${who} joined, invited by ${`<@${by}>`} (invites: ${total}).` : t`📨 ${who} joined. I couldn't see which invite they used.`, allowedMentions: { parse: [] } });
}
export function uninvited(member, ctx) {
  const life = lifeOf(ctx, member.guild); const by = life.from[member.id]; if (!by) return;
  delete life.from[member.id]; if (life.invited[by]) life.invited[by].out += 1; ctx.life.save();
}
export async function listInvites(guild) {
  const all = [...(await guild.invites.fetch()).values()];
  return { invites: all.map((x) => ({ code: x.code, url: `https://discord.gg/${x.code}`, uses: x.uses ?? 0, max: x.maxUses ?? 0, by: x.inviter?.username ?? null, channelId: x.channelId ?? null, until: x.expiresTimestamp ?? null })).sort((a, b) => b.uses - a.uses).slice(0, 100) };
}
export async function makeInvite(guild, { channelId, hours, uses }, { by }) {
  const channel = postable(guild, channelId);
  if (![0, 1, 24, 168, 720].includes(hours) || ![0, 1, 5, 10, 25, 50, 100].includes(uses)) throw new UserError('Unknown choice.');
  const made = await channel.createInvite({ maxAge: hours * 3600, maxUses: uses, unique: true, reason: inGuild(guild)`Requested by ${by.name}` });
  await rememberInvites(guild).catch(() => {}); return { url: `https://discord.gg/${made.code}` };
}
export async function deleteInvite(guild, { code }, { by }) {
  const found = (await guild.invites.fetch()).get(String(code)); if (!found) throw new UserError('That no longer exists.', 'gone');
  await found.delete(inGuild(guild)`Deleted by ${by.name}`);
}

// What the dashboard shows
export function describeLife(guild, ctx) {
  const life = lifeOf(ctx, guild); const name = (userId) => guild.members.cache?.get(userId)?.displayName ?? null;
  return {
    birthday: { ...readBirthday(ctx.settings, guild), list: Object.entries(life.birthdays).map(([userId, b]) => ({ userId, name: name(userId) ?? b.name, d: b.d, m: b.m })) },
    giveaways: life.giveaways.map((g) => ({ id: g.id, channelId: g.channelId, prize: g.prize, winners: g.winners, endsAt: g.endsAt, done: g.done, joined: g.entries.length, won: g.won.map((x) => name(x) ?? x) })).reverse(),
    done: readDone(life),
    scheduled: life.scheduled.map(({ first, ...x }) => x).sort((a, b) => a.at - b.at),
    invites: { ...readInvites(ctx.settings, guild), top: Object.entries(life.invited).map(([userId, x]) => ({ userId, name: name(userId) ?? x.name, in: x.in, out: x.out })).sort((a, b) => (b.in - b.out) - (a.in - a.out)).slice(0, 25) },
  };
}

// The commands every member can use
export async function memberCommand(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral }); const life = lifeOf(ctx, guild); const lang = localeOf(i);
    const date = (b) => new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(Date.UTC(2024, b.m - 1, b.d));
    if (i.commandName === 'invites') {
      const who = i.options.getUser('member') ?? user; const x = life.invited[who.id] ?? { in: 0, out: 0 };
      await i.editReply({ content: t`📨 ${`<@${who.id}>`} brought ${x.in - x.out} people here. ${x.out} left again.`, allowedMentions: { parse: [] } }); return;
    }
    const sub = i.options.getSubcommand();
    if (sub === 'set') {
      const b = checkDate(i.options.getInteger('day', true), i.options.getInteger('month', true));
      life.birthdays[user.id] = { ...b, name: i.member.displayName ?? user.username }; ctx.life.save();
      await i.editReply(readBirthday(ctx.settings, guild).on ? t`🎂 Saved: ${date(b)}. Haki will celebrate you.` : t`🎂 Saved: ${date(b)}. This server doesn't announce birthdays yet.`);
    } else if (sub === 'remove') { delete life.birthdays[user.id]; ctx.life.save(); await i.editReply(t`Your birthday is removed.`); } else {
      const w = wall(Date.now(), readBirthday(ctx.settings, guild).zone); const from = (b) => ((b.m * 31 + b.d) - (w.m * 31 + w.d) + 372) % 372;
      const list = Object.entries(life.birthdays).sort(([, a], [, b]) => from(a) - from(b)).slice(0, 15);
      await i.editReply({ content: list.length ? `${t`🎂 Next birthdays`}\n${list.map(([k, b]) => `${date(b)}: <@${k}>`).join('\n')}` : t`Nobody added a birthday yet.`, allowedMentions: { parse: [] } });
    }
  } catch (e) { await sorry(i, e); }
}
