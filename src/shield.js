// Scam pictures (hijacked accounts posting a fake MrBeast casino) and invites to adult servers in a status.
import { ActionRowBuilder, ActivityType, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags, PermissionFlagsBits as P } from 'discord.js';
import { explain } from './handlers.js';
import { inGuild, inInteraction, localeOf } from './lang.js';
import { calmDown, loadList } from './links.js';
import { moderate } from './moderation.js';
import { logRoom } from './logs.js';
import { UserError } from './names.js';
import * as pictures from './pictures.js';

const HOLD = 24 * 60;
const KEEP = 300; // fingerprints per server
export function readShield(settings, guild) {
  const s = settings.data[guild.id]?.shield ?? {};
  return { scam: s.scam === true, hold: s.hold !== false, status: s.status === true, links: s.links === true, allowed: s.allowed ?? [] };
}
const saved = (settings, guild) => settings.data[guild.id]?.shield ?? {};
const save = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], shield: { ...saved(settings, guild), ...change } }; settings.save(); };

export async function setShield(guild, body, ctx) {
  const change = {}; for (const k of ['scam', 'hold', 'status', 'links']) if (typeof body[k] === 'boolean') change[k] = body[k];
  if (Array.isArray(body.allowed)) {
    change.allowed = [...new Set(body.allowed.map((x) => String(x).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#].*$/, '')).filter(Boolean))];
    if (change.allowed.length > 200 || change.allowed.some((x) => !/^[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+$/u.test(x) || x.length > 253)) throw new UserError('Write one website per line, such as example.com.', 'bad_sites');
  }
  if ((change.scam || change.links) && !ctx.seesMessages) throw new UserError('Haki can\'t read messages yet, so this can\'t be turned on.', 'need_messages');
  if (change.status && !ctx.seesStatuses) throw new UserError('Haki can\'t see statuses yet, so this can\'t be turned on.', 'need_statuses');
  if (!Object.keys(change).length) throw new UserError('Unknown option.');
  if (change.links) loadList(ctx.dataDir).catch(() => {});
  if (change.scam || change.status || change.links) await logRoom(guild, ctx);
  save(ctx.settings, guild, change);
  if (change.status) lookNow(guild, ctx);
}

const me = (guild) => ({ id: guild.client.user.id, name: guild.client.user.username });
export const trusted = (member) => member.id === member.guild.ownerId || member.permissions.has(P.ManageMessages) || member.permissions.has(P.BanMembers);
const bannable = (guild) => guild.members.me.permissions.has(P.BanMembers);

// What each person posted in the last minutes, to see one picture in many channels and to delete all of it.
const recent = new Map(); const working = new Set();
const WHILE = 10 * 60_000;
function remember(message, now) {
  const key = `${message.guild.id}:${message.author.id}`;
  const list = (recent.get(key) ?? []).filter((x) => now - x.at < WHILE).slice(-29); list.push({ message, at: now, hashes: [] }); recent.set(key, list);
  if (recent.size > 2000) for (const [k, v] of recent) if (now - v.at(-1).at > WHILE) recent.delete(k);
  return { key, list };
}
const imagesOf = (message) => [...message.attachments.values()].filter((f) => f.contentType?.startsWith('image/') && f.contentType !== 'image/svg+xml' && !(f.size > 10 * 1024 * 1024)).slice(0, 4);
const WARNS = /\b(?:scam\w*|arnaque\w*|fake|faux|hacked|hack[ée]s?|pirat[ée]\w*|beware|attention|careful|phishing)\b/i; // someone who warns the others

export async function onPicture(message, ctx, look = pictures, now = Date.now()) {
  const { guild } = message;
  if (!guild || !ctx.serves(guild) || !readShield(ctx.settings, guild).scam || message.author.bot || message.webhookId) return null;
  const files = imagesOf(message); if (!files.length) return null;
  const member = message.member ?? await guild.members.fetch(message.author.id).catch(() => null);
  if (!member || trusted(member)) return null;
  const { key, list } = remember(message, now); const mine = list.at(-1);
  const found = await look.inTurn(async () => {
    let worst = null;
    for (const file of files) {
      const data = await look.download(file.url).catch(() => null); if (!data) continue;
      const hash = await look.fingerprint(data).catch(() => null); if (!hash) continue;
      mine.hashes.push(hash); const { bad = [], good = [] } = saved(ctx.settings, guild);
      if (good.some((x) => look.same(x, hash))) continue;
      const known = [...bad, ...(ctx.settings.data._badPictures ?? [])].some((x) => look.same(x, hash));
      const rooms = new Set(list.filter((x) => now - x.at < 60_000 && x.hashes.some((h) => h === hash || look.same(h, hash))).map((x) => x.message.channelId));
      let verdict = look.judge(await look.words(data).catch((e) => { console.error('Could not read a picture:', e.message); return ''; }), known);
      if (!verdict && rooms.size >= 3) verdict = 'unsure';
      if (verdict === 'sure' && WARNS.test(message.content ?? '')) verdict = 'unsure';
      if (verdict === 'sure') return { verdict, hash, data };
      if (verdict) worst ??= { verdict, hash, data };
    }
    return worst;
  });
  if (!found) return null;
  // The same person often posts it everywhere at once: one case is enough.
  const gone = async () => {
    const all = (recent.get(key) ?? []).filter((x) => x.message.id === message.id || !x.hashes.length || x.hashes.some((h) => h === found.hash || look.same(h, found.hash)));
    await Promise.all(all.filter((x) => !x.gone).map((x) => { x.gone = true; x.message.byHaki = true; return x.message.delete().catch(() => { x.gone = false; }); })); return all.length;
  };
  const count = await gone();
  if (working.has(key)) return found.verdict; working.add(key); setTimeout(() => working.delete(key), 5 * 60_000).unref();
  const t = inGuild(guild);
  if (found.verdict === 'sure') {
    try {
      await moderate(guild, { action: 'ban', userId: member.id, reason: t`Posted a scam picture. The account may be hacked.`, deleteHours: 24 }, me(guild), ctx);
      return 'sure';
    } catch (e) { console.error('Could not ban for a scam picture:', e.message); } // the mods decide instead
  }
  await ask(guild, member, found, count, ctx); return 'unsure';
}

const ask = (guild, member, { hash, data }, count, ctx) => askMods(guild, member, { kind: 'p', hash, data, count }, ctx);
// A case for the moderators: a picture (p), a link (l), or the same thing everywhere (h).
export async function askMods(guild, member, { kind, hash, data, host, text, count }, ctx) {
  const t = inGuild(guild); const { hold } = readShield(ctx.settings, guild);
  const held = hold && member.moderatable ? await member.timeout(HOLD * 60_000, kind === 'p' ? t`Possible scam picture, waiting for a moderator` : t`Possible hacked account, waiting for a moderator`).then(() => true, () => false) : false;
  const embed = new EmbedBuilder().setColor(0xffb454).setTitle(kind === 'p' ? t`🕵️ Is this a scam picture?` : kind === 'l' ? t`🔗 Is this a scam link?` : t`👥 Is this account hacked?`)
    .setDescription([t`<@${member.id}> (${member.user.username}) posted it. I deleted ${count} message(s).`, kind === 'h' ? t`The same message appeared in many channels within a minute.` : null, text ? `> ${String(text).slice(0, 600).replace(/https?:\/\//gi, '').replaceAll('.', '[.]').replaceAll('\n', '\n> ')}` : null, held ? t`They can't write for 24 hours, or until you decide.` : null, t`Someone who can ban members decides.`].filter(Boolean).join('\n'))
    .setFooter(hash || host ? { text: hash ?? host } : null);
  const row = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`shd:ban:${member.id}:${kind}`).setLabel(t`Ban`).setEmoji('🔨').setStyle(ButtonStyle.Danger), new ButtonBuilder().setCustomId(`shd:ok:${member.id}:${kind}`).setLabel(kind === 'h' ? t`All good` : t`Not a scam`).setEmoji('✅').setStyle(ButtonStyle.Secondary));
  const channel = guild.channels.cache.get(ctx.settings.data[guild.id]?.logChannelId) ?? await logRoom(guild, ctx);
  await channel.send({ embeds: [embed], components: [row], files: data ? [{ attachment: data, name: 'SPOILER_picture.png' }] : [], allowedMentions: { parse: [] } });
}

const keep = (list = [], hash) => [...list.filter((x) => x !== hash), hash].slice(-KEEP);
export async function handleShield(i, ctx) {
  const [, choice, userId, kind = 'p'] = i.customId.split(':'); const { guild } = i; const t = inInteraction(i); const say = inGuild(guild);
  if (!i.memberPermissions.has(P.BanMembers)) return i.reply({ content: t`Only someone who can ban members decides this.`, flags: MessageFlags.Ephemeral });
  await i.deferUpdate();
  const hash = i.message.embeds[0]?.footer?.text; const mine = saved(ctx.settings, guild); const valid = /^[0-9a-f]{128}$/.test(hash ?? '');
  const by = { id: i.user.id, name: i.user.username, member: i.member }; let end;
  try {
    if (choice === 'ban') {
      await moderate(guild, { action: 'ban', userId, reason: kind === 'p' ? say`Posted a scam picture.` : kind === 'l' ? say`Posted a scam link.` : say`Hacked account that posted the same thing everywhere.`, deleteHours: 24 }, by, ctx);
      if (valid) save(ctx.settings, guild, { bad: keep(mine.bad, hash), good: (mine.good ?? []).filter((x) => x !== hash) });
      // What the person who runs Haki confirms counts everywhere.
      if (valid && ctx.managers?.operatorId() === i.user.id) { ctx.settings.data._badPictures = keep(ctx.settings.data._badPictures, hash); ctx.settings.save(); }
      end = say`🔨 Banned by ${by.name}.`;
    } else {
      const member = await guild.members.fetch(userId).catch(() => null);
      if (member?.communicationDisabledUntilTimestamp > Date.now()) await member.timeout(null, say`Not a scam, says ${by.name}`);
      if (valid) save(ctx.settings, guild, { good: keep(mine.good, hash), bad: (mine.bad ?? []).filter((x) => x !== hash) });
      if (kind === 'l' && hash) { const now = readShield(ctx.settings, guild).allowed; save(ctx.settings, guild, { allowed: [...new Set([...now, hash])].slice(-200) }); }
      calmDown(guild, userId); working.delete(`${guild.id}:${userId}`); recent.delete(`${guild.id}:${userId}`);
      end = say`✅ Not a scam, says ${by.name}. They can write again.`;
    }
  } catch (e) {
    if (!(e instanceof UserError)) throw e;
    return i.followUp({ content: explain(e, localeOf(i)), flags: MessageFlags.Ephemeral });
  }
  return i.editReply({ embeds: [EmbedBuilder.from(i.message.embeds[0]).setColor(choice === 'ban' ? 0xff6b78 : 0x5ec28a).addFields({ name: '\u200b', value: end })], components: [] });
}

// Adult servers in a status
const INVITE = /(?:discord\.gg|discord(?:app)?\.com\/invite|dsc\.gg)\/([\w-]{2,40})/gi;
const ADULT = /\b(?:nsfw|porn\w*|hentai|onlyfans|nudes?|xxx|sex(?:e|cam|chat)?|camgirls?|e-?girls?\s+nudes?)\b/i;
const NEVER = /\b(?:no|not|non|sans|pas\s+de|zero|z[ée]ro|anti|aucun|without)\b[\s\-–:]*(?:nsfw|porn\w*|nudes?|sexe?|hentai)\b/gi;
export function isAdult(server) {
  if ([1, 3].includes(server.nsfwLevel)) return true; // Discord itself marks it: explicit, or age-restricted
  return [server.name, server.description].some((x) => ADULT.test(String(x ?? '').replace(NEVER, '')));
}
const invites = new Map(); const banning = new Set();
async function serverOf(client, code, now) {
  const old = invites.get(code); if (old && now - old.at < 6 * 3_600_000) return old.server;
  let server = null;
  try { const { guild } = await client.fetchInvite(code); server = guild && { id: guild.id, name: guild.name, nsfwLevel: guild.nsfwLevel, description: guild.description }; } catch (e) { if (e.code !== 10006 && e.status !== 404) return null; }
  if (invites.size > 2000) invites.clear(); invites.set(code, { server, at: now }); return server;
}
export async function onStatus(presence, ctx, now = Date.now()) {
  const guild = presence?.guild; if (!guild || !ctx.serves(guild) || !readShield(ctx.settings, guild).status || !bannable(guild)) return false;
  const text = presence.activities.filter((a) => a.type === ActivityType.Custom).map((a) => a.state ?? '').join(' ');
  const codes = [...new Set([...text.matchAll(INVITE)].map((m) => m[1]))].slice(0, 3); if (!codes.length) return false;
  const key = `${guild.id}:${presence.userId}`; if (banning.has(key)) return false; banning.add(key);
  try {
    const member = await guild.members.fetch(presence.userId).catch(() => null);
    if (!member || member.user.bot || trusted(member) || !member.bannable) return false;
    for (const code of codes) {
      const server = await serverOf(guild.client, code, now);
      if (!server || server.id === guild.id || !isAdult(server)) continue;
      await moderate(guild, { action: 'ban', userId: member.id, reason: inGuild(guild)`Invite to an adult server in their status: ${String(server.name).slice(0, 100)}` }, me(guild), ctx);
      return true;
    }
    return false;
  } finally { banning.delete(key); }
}
// People who already had it when Haki started, or when this was turned on.
export async function lookNow(guild, ctx) {
  for (const presence of [...(guild.presences?.cache.values() ?? [])]) await onStatus(presence, ctx).catch((e) => console.error('Could not check a status:', e.message));
}
