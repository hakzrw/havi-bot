// The way in: a captcha and the rules for newcomers, and the welcome messages.
// While it is on, @everyone can't see channels and the member role can. So every channel made later, also in Discord itself, follows by itself.
import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags, OverwriteType, PermissionFlagsBits as P } from 'discord.js';
import { sendWith, welcomeCard } from './cards.js';
import { ownerName, readGroups, saveGroup } from './groups.js';
import { createChannel, styleOf } from './handlers.js';
import { inGuild, inInteraction, langOfGuild } from './lang.js';
import { parseName, UserError } from './names.js';
import { goodbyeFor, NICHES, rulesFor, welcomeFor } from './niches.js';
import { GROUPS, pick } from './templates.js';
import { add } from './logs.js';
import { postable } from './desk.js';
import { isOff } from './switches.js';

const GOLD = 0xffd27a;
export const DANGER = P.Administrator | P.ManageGuild | P.ManageRoles | P.ManageChannels | P.BanMembers | P.KickMembers | P.ModerateMembers | P.ManageMessages | P.MentionEveryone | P.ManageWebhooks;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };

export function readDoor(settings, guild) {
  const saved = settings.data[guild.id]?.door ?? {};
  const niche = settings.data[guild.id]?.niche ?? 'community';
  const on = Boolean(saved.captcha || saved.accept);
  const has = (id) => guild.channels.cache.has(id) || null;
  return {
    captcha: false, accept: false, read: false, infoId: null, roleId: null, verifyId: null, rulesId: null, ...saved, on, niche, rules: saved.rules ?? rulesFor(niche, langOfGuild(guild)), ownRules: Boolean(saved.rules),
    broken: on && !saved.adding && !(has(saved.verifyId) && has(saved.infoId) && guild.roles.cache.has(saved.roleId) && !guild.roles.everyone.permissions.has(P.ViewChannel)),
  };
}
export function readWelcome(settings, guild) {
  const lang = langOfGuild(guild); const saved = settings.data[guild.id]?.welcome ?? {};
  return { on: false, channelId: null, bye: false, card: true, ...saved, text: saved.text || welcomeFor(settings.data[guild.id]?.niche, lang), byeText: saved.byeText || goodbyeFor(lang) };
}

// A role that newcomers get. It must be harmless and below Haki's own.
async function memberRole(guild, settings, reason) {
  const fine = (r) => r && !r.managed && r.editable && !(r.permissions.bitfield & DANGER);
  const saved = guild.roles.cache.get(settings.data[guild.id]?.door?.roleId);
  const found = [saved, ...readGroups(guild, settings, await ownerName(guild)).member.map((id) => guild.roles.cache.get(id))].find(fine);
  if (found) { if (!found.permissions.has(P.ViewChannel)) await found.setPermissions(found.permissions.bitfield | P.ViewChannel, reason); return found; }
  const g = GROUPS.member;
  const role = await guild.roles.create({ name: pick(g.name, langOfGuild(guild)), colors: { primaryColor: g.color }, permissions: g.permissions, reason });
  saveGroup(guild, { group: 'member', roleIds: [role.id] }, { settings });
  return role;
}

const INFO = /^(?:start here|pour commencer|infos?|information|welcome|bienvenue|accueil)$/i;
async function infoCategory(guild, id, reason) {
  const all = [...guild.channels.cache.values()].filter((c) => c.type === ChannelType.GuildCategory);
  const found = all.find((c) => c.id === id) ?? all.find((c) => INFO.test(c.name.replace(/[^\p{L} ]/gu, '').trim()));
  return found ?? guild.channels.create({ name: langOfGuild(guild) === 'fr' ? 'Infos' : 'Info', type: ChannelType.GuildCategory, reason });
}
async function channelFor(guild, settings, category, savedId, names, emoji, reason) {
  const saved = guild.channels.cache.get(savedId); if (saved?.send) return saved;
  const style = styleOf(guild, settings);
  const same = (c) => names.includes(parseName(c.name, style).name.toLowerCase());
  const found = guild.channels.cache.find((c) => c.type === ChannelType.GuildText && c.parentId === category.id && same(c));
  return found ?? createChannel(guild, { emoji, name: names[langOfGuild(guild) === 'fr' ? 1 : 0], type: ChannelType.GuildText, category, reason, style });
}

// Everyone may see it, nobody but the team writes in it.
const show = (channel, readonly, reason) => channel.permissionOverwrites.edit(channel.guild.roles.everyone.id, { ViewChannel: true, ReadMessageHistory: true, ...(readonly ? { SendMessages: false } : {}) }, { reason });
async function sayIn(channel, messageId, message) {
  const old = messageId && await channel.messages?.fetch(messageId).catch(() => null);
  if (old) { await old.edit(message); return old.id; }
  return (await channel.send(message)).id;
}

const numbered = (text) => text.split('\n').map((x) => x.trim()).filter(Boolean).map((x, i) => `**${i + 1}.** ${x}`).join('\n\n');
function rulesMessage(guild, rules, read = false) {
  const t = inGuild(guild);
  return { embeds: [new EmbedBuilder().setColor(GOLD).setTitle(t`📜 Rules of ${guild.name}`.slice(0, 256)).setDescription(numbered(rules).slice(0, 4096))], components: read ? [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('door:read').setLabel(t`I accept the rules`).setEmoji('✅').setStyle(ButtonStyle.Success))] : [], allowedMentions: { parse: [] } };
}
function panel(guild, door) {
  const t = inGuild(guild);
  const text = door.captcha && door.accept ? t`Press the button, show that you're not a robot and accept the rules. Then the rest of the server opens.` : door.captcha ? t`Press the button and show that you're not a robot. Then the rest of the server opens.` : t`Press the button and accept the rules. Then the rest of the server opens.`;
  // The button knows what it needs, so it still works if the settings are lost.
  const button = new ButtonBuilder().setCustomId(`door:go:${door.roleId}:${door.captcha ? 1 : 0}${door.accept ? 1 : 0}`).setLabel(door.captcha ? t`I'm not a robot` : t`Read and accept`).setEmoji(door.captcha ? '🤖' : '📜').setStyle(ButtonStyle.Success);
  return { embeds: [new EmbedBuilder().setColor(GOLD).setTitle(t`👋 Welcome to ${guild.name}`.slice(0, 256)).setDescription(text)], components: [new ActionRowBuilder().addComponents(button)] };
}

const busy = new Set();
// Turns the door on, changes it, repairs it or turns it off. Running it twice does no harm.
export async function setDoor(guild, body, ctx) {
  const { settings, by } = ctx; const now = readDoor(settings, guild);
  const wish = { captcha: typeof body.captcha === 'boolean' ? body.captcha : now.captcha, accept: typeof body.accept === 'boolean' ? body.accept : now.accept };
  if (busy.has(guild.id)) throw new UserError('I am already working on this server.', 'busy');
  busy.add(guild.id);
  try {
    const reason = inGuild(guild)`Changed by ${by.name}`; const everyone = guild.roles.everyone;
    if (!wish.captcha && !wish.accept) {
      if (now.on) await everyone.setPermissions(everyone.permissions.bitfield | P.ViewChannel, reason); // first, so nobody is stuck
      const old = guild.channels.cache.get(now.verifyId);
      if (old && now.messageId) await old.messages?.fetch(now.messageId).then((m) => m.delete()).catch(() => {});
      set(settings, guild, { door: { ...settings.data[guild.id]?.door, ...wish, messageId: null, adding: null } });
      return { on: false };
    }
    const me = guild.members.me;
    if (!me.permissions.has(P.Administrator)) throw new UserError('Give me the Administrator permission first, or I would lock myself out.', 'door_admin');
    if (body.infoId && guild.channels.cache.get(String(body.infoId))?.type !== ChannelType.GuildCategory) throw new UserError('That category no longer exists.', 'gone');
    const first = everyone.permissions.has(P.ViewChannel);
    // Without that intent Haki can't let in the people who are already here, and the door would lock them out. Two is the owner and Haki.
    if (first && !ctx.seesJoins && guild.memberCount > 2) throw new UserError('I can\'t see who is already here, so the entrance would lock them out. First turn on Server Members Intent for me.', 'door_everyone');
    const role = await memberRole(guild, settings, reason);
    const info = await infoCategory(guild, body.infoId || now.infoId || now.foundInfoId, reason);
    const door = { ...settings.data[guild.id]?.door, ...wish, roleId: role.id, infoId: info.id };
    const verify = await channelFor(guild, settings, info, now.verifyId, ['verify', 'vérification'], '✅', reason);
    door.verifyId = verify.id;
    if (door.accept || now.rulesId) {
      const rules = await channelFor(guild, settings, info, now.rulesId ?? now.foundRulesId, ['rules', 'règles'], '📜', reason);
      door.rulesId = rules.id; door.rulesMessageId = await sayIn(rules, now.rulesMessageId, rulesMessage(guild, now.rules, now.read && !now.accept));
    }
    // The info category and what is in it stay visible. Private channels stay private.
    const hiddenFrom = (c) => c.permissionOverwrites.cache.get(everyone.id)?.deny.has(P.ViewChannel);
    if (now.infoId && now.infoId !== info.id) { const old = guild.channels.cache.get(now.infoId); for (const c of [old, ...guild.channels.cache.filter((x) => x.parentId === now.infoId).values()]) if (c && !hiddenFrom(c)) await c.permissionOverwrites.edit(everyone.id, { ViewChannel: null }, { reason }); }
    if (hiddenFrom(info)) throw new UserError('That category is private. Choose one that everyone may see.', 'door_private');
    await show(info, false, reason);
    for (const c of guild.channels.cache.filter((x) => x.parentId === info.id).values()) if (!hiddenFrom(c)) await show(c, [door.verifyId, door.rulesId].includes(c.id), reason);
    for (const c of guild.channels.cache.values()) if (c.parentId !== info.id && c.id !== info.id && c.permissionOverwrites?.cache.get(everyone.id)?.allow.has(P.ViewChannel)) await c.permissionOverwrites.edit(everyone.id, { ViewChannel: null }, { reason });
    door.messageId = await sayIn(verify, now.messageId, panel(guild, door));
    door.adding = first && body.keep !== false && ctx.seesJoins ? true : door.adding ?? null;
    set(settings, guild, { door });
    // The people who are already here get the role before the door closes behind them.
    if (door.adding) { addEveryone(guild, ctx).catch((e) => console.error('Could not give the member role to everyone:', e.message)); return { on: true, adding: true }; }
    if (first) await everyone.setPermissions(everyone.permissions.bitfield & ~P.ViewChannel, reason);
    return { on: true, adding: false };
  } finally { busy.delete(guild.id); }
}
// Goes on after a restart, because it only looks at who still misses the role.
export async function addEveryone(guild, { settings }) {
  const role = guild.roles.cache.get(readDoor(settings, guild).roleId); if (!role) return;
  const reason = inGuild(guild)`Was already a member`;
  for (const m of (await guild.members.fetch()).values()) if (!m.user.bot && !m.roles.cache.has(role.id)) await m.roles.add(role, reason).catch((e) => console.error('Could not give the member role:', e.message));
  const door = readDoor(settings, guild);
  if (!door.on) return; // turned off meanwhile
  const everyone = guild.roles.everyone;
  await everyone.setPermissions(everyone.permissions.bitfield & ~P.ViewChannel, reason);
  set(settings, guild, { door: { ...settings.data[guild.id].door, adding: null } });
}
export const goOn = (guild, ctx) => (settingsOf(ctx, guild).door?.adding ? addEveryone(guild, ctx) : null);
const settingsOf = (ctx, guild) => ctx.settings.data[guild.id] ?? {};

export async function setRules(guild, { rules, niche, post, channelId, read }, ctx) {
  const { settings } = ctx;
  if (niche !== undefined && !NICHES.includes(niche)) throw new UserError('Unknown setup.');
  if (typeof rules !== 'string' || rules.length > 3500) throw new UserError('That text is too long.', 'long_text');
  const list = rules.split('\n').map((x) => x.trim()).filter(Boolean);
  if (!list.length) throw new UserError('Write something first.', 'empty_text');
  if (numbered(list.join('\n')).length > 4096) throw new UserError('That text is too long.', 'long_text');
  set(settings, guild, { ...(niche ? { niche } : {}), door: { ...settings.data[guild.id]?.door, rules: list.join('\n'), ...(typeof read === 'boolean' ? { read } : {}) } });
  const now = readDoor(settings, guild);
  if (!post && !now.rulesId) return;
  const reason = inGuild(guild)`Changed by ${ctx.by.name}`;
  // A channel of their choice. The rules need no role: whoever sees the channel reads them. While the entrance is on, newcomers must see it, so it stays.
  const chosen = channelId && !now.on ? postable(guild, channelId) : null; const before = guild.channels.cache.get(now.rulesId);
  if (chosen && before?.send && chosen !== before && now.rulesMessageId) await before.messages?.fetch(now.rulesMessageId).then((m) => m.delete()).catch(() => {});
  const saved = chosen ?? before;
  const channel = saved?.send ? saved : await channelFor(guild, settings, await infoCategory(guild, now.infoId || now.foundInfoId, reason), now.foundRulesId, ['rules', 'règles'], '📜', reason);
  const rulesMessageId = await sayIn(channel, saved && saved === before ? now.rulesMessageId : null, rulesMessage(guild, now.rules, now.read && !now.accept));
  set(settings, guild, { door: { ...settings.data[guild.id].door, rulesId: channel.id, rulesMessageId } });
}

// The captcha: find the picture that belongs to the word.
const PICTURES = [['🍕', 'pizza|pizza'], ['🐘', 'elephant|éléphant'], ['🚲', 'bicycle|vélo'], ['🌵', 'cactus|cactus'], ['🎸', 'guitar|guitare'], ['⛵', 'sailboat|voilier'], ['🦋', 'butterfly|papillon'], ['🔑', 'key|clé'], ['🍌', 'banana|banane'], ['☂️', 'umbrella|parapluie'], ['🐢', 'turtle|tortue'], ['🕯️', 'candle|bougie']];
const tests = new Map(); // user and server -> { nonce, right, until, wrong, wait }
const shuffled = (list) => { const all = [...list]; for (let i = all.length - 1; i > 0; i -= 1) { const j = crypto.randomInt(i + 1); [all[i], all[j]] = [all[j], all[i]]; } return all; };
function captcha(i, roleId, flags, lang) {
  const key = `${i.guild.id}:${i.user.id}`; const now = Date.now(); const t = inInteraction(i);
  for (const [k, x] of tests) if (x.until < now && (x.wait ?? 0) < now) tests.delete(k);
  const old = tests.get(key);
  if (old?.wait > now) return { content: t`That was wrong three times. Wait a minute, then try again.`, components: [], embeds: [] };
  const five = shuffled(PICTURES).slice(0, 5); const right = crypto.randomInt(5); const nonce = crypto.randomBytes(5).toString('hex');
  tests.set(key, { nonce, right, until: now + 5 * 60_000, wrong: old?.wait ? 0 : old?.wrong ?? 0 });
  return { content: `${t`Quick check: press this picture.`}\n## ${pick(five[right][1], lang)}`, embeds: [], components: [new ActionRowBuilder().addComponents(five.map(([emoji], n) => new ButtonBuilder().setCustomId(`door:pick:${roleId}:${flags}:${nonce}:${n}`).setEmoji(emoji).setStyle(ButtonStyle.Secondary)))] };
}
const passed = new Map(); // who solved the captcha and still has to accept the rules

const thanked = new Set();
export async function handleDoor(i, ctx) {
  const [, step, roleSaid, flagsSaid, nonce, picked] = i.customId.split(':');
  const { guild, user } = i; const t = inInteraction(i);
  // Accepting without a role: it only shows that they read them, also in the server logs.
  if (step === 'read') {
    await i.reply({ content: t`Thank you! You accepted the rules of **${guild.name}**.`, flags: MessageFlags.Ephemeral });
    if (!thanked.has(`${guild.id}:${user.id}`)) { if (thanked.size > 20_000) thanked.clear(); thanked.add(`${guild.id}:${user.id}`); add(guild, 'members', inGuild(guild)`📜 <@${user.id}> accepted the rules.`, ctx); }
    return;
  }
  const lang = i.locale?.startsWith('fr') ? 'fr' : 'en';
  const fresh = step === 'go'; if (fresh) await i.deferReply({ flags: MessageFlags.Ephemeral }); else await i.deferUpdate();
  const answer = (m) => i.editReply({ content: '', embeds: [], components: [], ...m });
  const now = readDoor(ctx.settings, guild);
  const roleId = now.on ? now.roleId : roleSaid; const flags = now.on ? `${now.captcha ? 1 : 0}${now.accept ? 1 : 0}` : flagsSaid;
  const key = `${guild.id}:${user.id}`;
  const role = guild.roles.cache.get(roleId);
  if (!role || role.permissions.bitfield & DANGER) { await answer({ content: t`This isn't set up right. Please tell the team of this server.` }); return; }
  if (i.member.roles.cache.has(roleId)) { await answer({ content: t`You're already in. Enjoy!` }); return; }
  const rulesStep = () => {
    const saved = ctx.settings.data[guild.id]?.door?.rules || now.on;
    return answer({ embeds: [new EmbedBuilder().setColor(GOLD).setTitle(t`📜 Rules of ${guild.name}`.slice(0, 256)).setDescription(saved ? numbered(now.rules).slice(0, 4096) : t`Please read the rules channel first.`)],
      components: [new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`door:accept:${roleId}:${flags}`).setLabel(t`I accept the rules`).setStyle(ButtonStyle.Success))] });
  };
  const enter = async () => {
    passed.delete(key); tests.delete(key);
    try { await i.member.roles.add(role, inGuild(guild)`Passed the entrance`); } catch (e) { console.error('Could not let someone in:', e.message); await answer({ content: t`This isn't set up right. Please tell the team of this server.` }); return; }
    await answer({ content: t`You're in. Welcome to **${guild.name}**! 🎉` });
    await sayWelcome(i.member, ctx);
  };
  if (step === 'go') { passed.delete(key); if (flags[0] === '1') await answer(captcha(i, roleId, flags, lang)); else await rulesStep(); return; }
  if (step === 'pick') {
    const x = tests.get(key);
    if (!x || x.nonce !== nonce || x.until < Date.now()) { await answer(captcha(i, roleId, flags, lang)); return; }
    if (x.right !== Number(picked)) {
      x.wrong += 1; x.nonce = null;
      if (x.wrong >= 3) x.wait = Date.now() + 60_000;
      const again = captcha(i, roleId, flags, lang);
      await answer({ ...again, content: x.wrong >= 3 ? again.content : `${t`Not that one.`} ${again.content}` }); return;
    }
    tests.delete(key);
    if (flags[1] !== '1') { await enter(); return; }
    if (passed.size > 10_000) passed.clear();
    passed.set(key, Date.now()); await rulesStep(); return;
  }
  // Accepting only counts after the captcha.
  if (flags[0] === '1' && !(passed.get(key) > Date.now() - 30 * 60_000)) { await answer(captcha(i, roleId, flags, lang)); return; }
  await enter();
}

// Welcome and goodbye
export const filled = (text, member) => text.replaceAll('{user}', `<@${member.id}>`).replaceAll('{name}', member.displayName ?? member.user?.username ?? '').replaceAll('{server}', member.guild.name).replaceAll('{count}', String(member.guild.memberCount));
export async function sayWelcome(member, { settings }) {
  if (isOff('welcome')) return;
  const w = readWelcome(settings, member.guild); const channel = guildChannel(member.guild, w.channelId);
  if (w.on && channel) await sendWith(channel, { content: filled(w.text, member).slice(0, 2000), allowedMentions: { users: [member.id] } }, w.card ? await welcomeCard(member.guild, member) : null, 'welcome').catch((e) => console.error('Could not welcome a member:', e.message));
}
export async function sayGoodbye(member, { settings }) {
  if (isOff('welcome')) return;
  const w = readWelcome(settings, member.guild); const channel = guildChannel(member.guild, w.channelId);
  if (w.bye && channel && !member.user?.bot) await channel.send({ content: filled(w.byeText, member).slice(0, 2000), allowedMentions: { parse: [] } }).catch((e) => console.error('Could not say goodbye:', e.message));
}
const guildChannel = (guild, id) => { const c = guild.channels.cache.get(id); return c?.send ? c : null; };
// With the door on, people are welcomed when they pass it.
export const joined = (member, ctx) => (member.user.bot || readDoor(ctx.settings, member.guild).on ? null : sayWelcome(member, ctx));

export async function setWelcome(guild, body, ctx) {
  const text = (v) => { const x = String(v ?? '').trim(); if (x.length > 1500) throw new UserError('That text is too long.', 'long_text'); return x; };
  const channel = guild.channels.cache.get(String(body.channelId));
  if ((body.on || body.bye) && ![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel?.type)) throw new UserError('Pick a text channel.', 'pick_channel');
  set(ctx.settings, guild, { welcome: { on: body.on === true, bye: body.bye === true, card: body.card !== false, channelId: channel?.id ?? null, text: text(body.text), byeText: text(body.byeText) } });
  if (!body.test) return {};
  // Someone from support is not a member here, but can test it too.
  const member = ctx.by.member ?? await guild.members.fetch(ctx.by.id).catch(() => ({ id: ctx.by.id, displayName: ctx.by.name }));
  const w = readWelcome(ctx.settings, guild);
  const sent = await sendWith(channel, { content: filled(w.text, { id: member.id, displayName: member.displayName, user: member.user, guild }).slice(0, 2000), allowedMentions: { parse: [] } }, w.card ? await welcomeCard(guild, member) : null, 'welcome');
  return { url: sent.url };
}

// The person who sets up the server gets the roles at the top. Someone from support doesn't.
export async function giveTop(guild, names, by, reason) {
  if (by.support || !by.id) return false;
  try {
    const member = await guild.members.fetch(by.id);
    for (const id of names) { const role = guild.roles.cache.get(id); if (role) await member.roles.add(role, reason); }
    return true;
  } catch (e) { console.error('Could not give the top roles:', e.message); return false; }
}
