// Levels, coins, and the daily numbers for the charts. Haki only sees that someone wrote something, never what.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags } from 'discord.js';
import { checkRole } from './build.js';
import { attach, rankCard, sendWith } from './cards.js';
import { clean, postable, sorry } from './desk.js';
import { DANGER } from './door.js';
import { inGuild, inInteraction } from './lang.js';
import { lifeOf } from './life.js';
import { UserError } from './names.js';
import { isOff } from './switches.js';

const GOLD = 0xffd27a; const MINUTE = 60_000;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };

// The points for one more level: 100, 155, 220...
export const pointsFor = (level) => 5 * level * level + 50 * level + 100;
export function levelOf(xp) { let level = 0; let rest = xp; while (rest >= pointsFor(level)) { rest -= pointsFor(level); level += 1; } return { level, rest, next: pointsFor(level) }; }

export const readLevels = (settings, guild) => {
  const saved = settings.data[guild.id]?.levels ?? {};
  return { on: false, voice: false, card: true, where: 'here', channelId: null, rewards: [], ...saved, text: saved.text || inGuild(guild)`🎉 ${'{user}'} is now level ${'{level}'}!` };
};
export async function setLevels(guild, body, { settings, by }) {
  if (!['here', 'channel', 'none'].includes(body.where)) throw new UserError('Unknown choice.');
  const channel = body.where === 'channel' ? postable(guild, body.channelId) : null;
  if (!Array.isArray(body.rewards) || body.rewards.length > 20) throw new UserError('Pick 1 to 20 roles.', 'menu_roles');
  const rewards = body.rewards.map(({ level, roleId }) => { if (!Number.isInteger(level) || level < 1 || level > 500) throw new UserError('Pick a level from 1 to 500.', 'bad_amount'); return { level, roleId: harmless(guild, roleId, by) }; }).sort((a, b) => a.level - b.level);
  set(settings, guild, { levels: { on: body.on === true, voice: body.voice === true, card: body.card !== false, where: body.where, channelId: channel?.id ?? null, text: clean(body.text, 500), rewards } });
}
function harmless(guild, id, by) {
  const role = checkRole(guild, id, by);
  if (role.id === guild.id || role.permissions.bitfield & DANGER) throw new UserError('Members can only pick roles without power, such as colors or interests.', 'role_power');
  return role.id;
}

export const readCoins = (settings, guild) => ({ on: false, name: inGuild(guild)`coins`, emoji: '💰', daily: 100, shop: [], ...settings.data[guild.id]?.coins });
export async function setCoins(guild, body, { settings, by }) {
  if (!Number.isInteger(body.daily) || body.daily < 1 || body.daily > 100_000) throw new UserError('Pick a number from 1 to 100000.', 'bad_amount');
  if (!Array.isArray(body.shop) || body.shop.length > 20) throw new UserError('Pick 1 to 20 roles.', 'menu_roles');
  const shop = body.shop.map(({ roleId, price }) => { if (!Number.isInteger(price) || price < 1 || price > 10_000_000) throw new UserError('That price is not allowed.', 'bad_amount'); return { roleId: harmless(guild, roleId, by), price }; });
  set(settings, guild, { coins: { on: body.on === true, name: clean(body.name, 30) || inGuild(guild)`coins`, emoji: clean(body.emoji, 40) || '💰', daily: body.daily, shop } });
}
export const purse = (life, userId, name) => { life.people ??= {}; const p = life.people[userId] ??= { xp: 0, coins: 0, said: 0 }; if (name) p.name = name; return p; };

// The numbers of today. One line for each day, for a month.
const dayOf = (at = Date.now()) => new Date(at).toISOString().slice(0, 10);
export function tally(guild, ctx, what, now = Date.now()) {
  const life = lifeOf(ctx, guild); life.days ??= {}; const key = dayOf(now);
  if (!life.days[key]) { life.days[key] = { m: 0, j: 0, l: 0 }; for (const old of Object.keys(life.days).sort().slice(0, -31)) delete life.days[old]; }
  const day = life.days[key]; if (what) day[what] += 1; day.c = guild.memberCount; ctx.life.soon?.();
}

const last = new Map(); // when someone last got points, in memory only
export async function countMessage(message, ctx, now = Date.now()) {
  const { guild, author, channel } = message; if (!guild || author.bot || message.system || message.webhookId) return;
  tally(guild, ctx, 'm', now);
  const levels = readLevels(ctx.settings, guild); const coins = readCoins(ctx.settings, guild); if (!levels.on && !coins.on) return;
  const key = `${guild.id}:${author.id}`; if (last.get(key) > now - MINUTE) return;
  if (last.size > 50_000) last.clear(); last.set(key, now);
  const life = lifeOf(ctx, guild);
  if (coins.on && !isOff('coins')) { purse(life, author.id, message.member?.displayName ?? author.username).coins += 1; ctx.life.soon?.(); }
  if (levels.on) await award(guild, message.member ?? { id: author.id, displayName: author.username }, 15 + Math.floor(Math.random() * 11), channel, ctx);
}
// Adds points, and tells everyone about a new level.
export async function award(guild, member, points, channel, ctx) {
  if (isOff('levels')) return;
  const levels = readLevels(ctx.settings, guild); const p = purse(lifeOf(ctx, guild), member.id, member.displayName);
  const before = levelOf(p.xp).level; p.xp += points; const { level } = levelOf(p.xp); ctx.life.soon?.();
  if (level === before) return;
  await reward(guild, member, level, levels);
  if (levels.where === 'none') return;
  const target = levels.where === 'channel' ? guild.channels.cache.get(levels.channelId) : channel;
  if (!target?.send) return;
  await sendWith(target, { content: levels.text.replaceAll('{user}', `<@${member.id}>`).replaceAll('{name}', p.name).replaceAll('{level}', String(level)).slice(0, 2000), allowedMentions: { users: [member.id] } }, levels.card ? await rankCard(guild, member, { ...levelOf(p.xp), place: placeOf(lifeOf(ctx, guild), member.id) }) : null, 'level').catch((e) => console.error('Could not post a level:', e.message));
}
export async function reward(guild, member, level, levels) {
  for (const r of levels.rewards.filter((x) => x.level <= level)) {
    const role = guild.roles.cache.get(r.roleId);
    if (role && !(role.permissions.bitfield & DANGER) && member.roles && !member.roles.cache.has(role.id)) await member.roles.add(role, inGuild(guild)`Reached level ${r.level}`).catch((e) => console.error('Could not give a level role:', e.message));
  }
}

export async function resetLevels(guild, { what }, ctx) {
  if (!['xp', 'coins'].includes(what)) throw new UserError('Unknown choice.');
  for (const p of Object.values(lifeOf(ctx, guild).people ?? {})) p[what] = 0; ctx.life.save();
}
export async function giveCoins(guild, { userId, amount }, ctx) {
  if (!Number.isInteger(amount) || Math.abs(amount) > 10_000_000 || !amount) throw new UserError('That number is not allowed.', 'bad_amount');
  const member = await guild.members.fetch(String(userId)).catch(() => { throw new UserError('That person is not in the server.', 'not_member'); });
  const p = purse(lifeOf(ctx, guild), member.id, member.displayName); p.coins = Math.max(0, p.coins + amount); ctx.life.save();
}

const top = (life, what, n) => Object.entries(life.people ?? {}).filter(([, p]) => p[what] > 0).sort(([, a], [, b]) => b[what] - a[what]).slice(0, n);
const placeOf = (life, id) => top(life, 'xp', Infinity).findIndex(([x]) => x === id) + 1;
export function describeLevels(guild, ctx) {
  const life = lifeOf(ctx, guild); const name = (id, p) => guild.members.cache?.get(id)?.displayName ?? p.name ?? null;
  return {
    levels: { ...readLevels(ctx.settings, guild), top: top(life, 'xp', 10).map(([id, p]) => ({ name: name(id, p), level: levelOf(p.xp).level, part: Math.round(levelOf(p.xp).rest / levelOf(p.xp).next * 100), xp: p.xp })) },
    coins: { ...readCoins(ctx.settings, guild), top: top(life, 'coins', 10).map(([id, p]) => ({ name: name(id, p), coins: p.coins })) },
    // Days without anything are zero, but the days before Haki started counting are left out.
    days: days(life),
  };
}
function days(life) {
  const known = Object.keys(life.days ?? {}).sort(); if (!known.length) return [];
  const out = []; let count = null;
  for (let at = Math.max(Date.parse(known[0]), Date.parse(dayOf()) - 13 * 86_400_000); at <= Date.now(); at += 86_400_000) {
    const d = life.days[dayOf(at)]; count = d?.c ?? count ?? life.days[known.findLast((k) => k <= dayOf(at))]?.c ?? null;
    out.push({ day: dayOf(at), m: d?.m ?? 0, j: d?.j ?? 0, l: d?.l ?? 0, c: count });
  }
  return out;
}

// Commands for every member
export async function levelCommand(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i; const levels = readLevels(ctx.settings, guild); const coins = readCoins(ctx.settings, guild);
  try {
    await i.deferReply({ flags: ['rank', 'top'].includes(i.commandName) ? undefined : MessageFlags.Ephemeral });
    const life = lifeOf(ctx, guild); const own = () => purse(life, user.id, i.member.displayName ?? user.username); const quiet = { parse: [] };
    const money = (n) => `${n.toLocaleString(i.locale?.startsWith('fr') ? 'fr' : 'en')} ${coins.emoji}`;
    if (['rank', 'top'].includes(i.commandName) ? !levels.on : !coins.on) { await i.editReply(['rank', 'top'].includes(i.commandName) ? t`Levels are off on this server.` : t`Coins are off on this server.`); return; }
    if (i.commandName === 'rank') {
      const who = i.options.getUser('member') ?? user; const { level, rest, next } = levelOf(life.people?.[who.id]?.xp ?? 0); const full = Math.round((rest / next) * 10);
      const place = placeOf(life, who.id); const them = i.options.getMember?.('member') ?? (who.id === user.id ? i.member : { id: who.id, displayName: who.displayName ?? who.username, user: who });
      const drawn = attach(await rankCard(guild, them, { level, rest, next, place }), 'rank', `${t`Level ${level}`}${place ? ` · #${place}` : ''} · ${rest} / ${next}`);
      if (drawn.files && await i.editReply({ content: `<@${who.id}>`, ...drawn, allowedMentions: quiet }).then(() => true, (e) => { console.error('Could not send a card:', e.message); return false; })) return;
      await i.editReply({ content: '', embeds: [new EmbedBuilder().setColor(GOLD).setDescription(`<@${who.id}>\n## ${t`Level ${level}`}${place ? `  ·  #${place}` : ''}\n${'🟨'.repeat(full)}${'⬛'.repeat(10 - full)}\n${rest} / ${next}`)], allowedMentions: quiet });
    } else if (i.commandName === 'top') {
      const list = top(life, 'xp', 10);
      await i.editReply({ embeds: [new EmbedBuilder().setColor(GOLD).setTitle(t`🏆 Most active members`).setDescription(list.map(([id, p], n) => `${['🥇', '🥈', '🥉'][n] ?? `**${n + 1}.**`} <@${id}> · ${t`Level ${levelOf(p.xp).level}`}`).join('\n') || t`Nobody yet. Say something!`)], allowedMentions: quiet });
    } else if (i.commandName === 'daily') {
      const p = own(); const wait = (p.daily ?? 0) + 20 * 3_600_000; // 20 hours, so it can be a little earlier each day
      if (wait > Date.now()) { await i.editReply(t`You already had today's ${coins.name}. Come back ${`<t:${Math.floor(wait / 1000)}:R>`}.`); return; }
      p.daily = Date.now(); p.coins += coins.daily; ctx.life.save(); await i.editReply(t`You got ${money(coins.daily)}. You now have ${money(p.coins)}.`);
    } else if (i.commandName === 'balance') { await i.editReply(t`You have ${money(own().coins)}.`); } else if (i.commandName === 'pay') {
      const who = i.options.getUser('member', true); const amount = i.options.getInteger('amount', true); const p = own();
      if (who.bot || who.id === user.id || !i.options.getMember?.('member')) { await i.editReply(t`Pick another member.`); return; }
      if (p.coins < amount) { await i.editReply(t`You only have ${money(p.coins)}.`); return; }
      p.coins -= amount; purse(life, who.id, i.options.getMember('member').displayName).coins += amount; ctx.life.save();
      await i.editReply({ content: t`You gave ${money(amount)} to ${`<@${who.id}>`}.`, allowedMentions: quiet });
      await i.followUp({ content: t`🎁 ${`<@${who.id}>`}, you got ${money(amount)} from ${`<@${user.id}>`}.`, allowedMentions: { users: [who.id] } });
    } else {
      const shop = coins.shop.map((x) => ({ ...x, role: guild.roles.cache.get(x.roleId) })).filter((x) => x.role);
      const rows = Array.from({ length: Math.ceil(shop.length / 5) }, (_, n) => new ActionRowBuilder().addComponents(shop.slice(n * 5, n * 5 + 5).map((x) => new ButtonBuilder().setCustomId(`buy:${x.roleId}:${x.price}`).setLabel(`${x.role.name} · ${x.price}`.slice(0, 80)).setStyle(ButtonStyle.Secondary))));
      await i.editReply({ content: `${t`🛍️ You have ${money(own().coins)}.`}\n${shop.length ? t`Press what you want to buy.` : t`The shop is empty.`}`, components: rows });
    }
  } catch (e) { await sorry(i, e); }
}
const buying = new Set();
export async function handleBuy(i, ctx) {
  const t = inInteraction(i); const { guild, member, user } = i; const [, roleId, price] = i.customId.split(':'); const key = `${guild.id}:${user.id}`;
  if (buying.has(key)) { await i.deferUpdate().catch(() => {}); return; }
  buying.add(key);
  try {
    await i.deferUpdate(); const coins = readCoins(ctx.settings, guild); const item = coins.on && coins.shop.find((x) => x.roleId === roleId); const role = guild.roles.cache.get(roleId);
    const say = (content) => i.editReply({ content, components: [] });
    if (!item || item.price !== Number(price) || !role || role.permissions.bitfield & DANGER) { await say(t`The shop changed. Open it again.`); return; }
    if (member.roles.cache.has(roleId)) { await say(t`You already have **${role.name}**.`); return; }
    const p = purse(lifeOf(ctx, guild), user.id, member.displayName);
    if (p.coins < item.price) { await say(t`That costs ${item.price} ${coins.emoji}. You have ${p.coins}.`); return; }
    await member.roles.add(role, inGuild(guild)`Bought in the shop`); // first the role, so nobody pays for nothing
    p.coins -= item.price; ctx.life.save(); await say(t`You now have **${role.name}**.`);
  } catch (e) { await sorry(i, e); } finally { buying.delete(key); }
}
