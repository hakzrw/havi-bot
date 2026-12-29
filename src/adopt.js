// Takes over a server that already exists. Haki learns what is there and works with it. Nothing is deleted or renamed.
import { ChannelType, PermissionFlagsBits as P } from 'discord.js';
import { DANGER, setWelcome } from './door.js';
import { ownerName, readGroups, saveGroup } from './groups.js';
import { layout, styleOf, TYPES } from './handlers.js';
import { inGuild, langOfGuild } from './lang.js';
import { setLogChannel } from './moderation.js';
import { checkStyle, parseName, planNames, STYLES, UserError } from './names.js';
import { NICHES, topicsFor } from './niches.js';
import { sortRoles } from './people.js';
import { GROUPS } from './templates.js';

const words = (text) => new Set(text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean));
const ABOUT = {
  support: 'support help helpdesk aide assistance bug bugs faq ticket tickets status docs', gaming: 'game games gaming gamer jeux clips squad lfg minecraft fortnite valorant roblox gta fifa league esport esports stream streams twitch',
  study: 'study homework devoirs school ecole exam exams class classes cours university students revision math maths science', faith: 'prayer priere prayers church eglise bible verse verset faith foi jesus god dieu testimonies temoignages worship sermon islam quran',
  business: 'shop boutique store order orders commandes products produits reviews avis customers clients prices prix sales', friends: 'memes hangout chill friends amis sorties plans selfies',
};
const FIND = { rules: 'rules rule regles reglement', welcome: 'welcome bienvenue arrivals arrivees joins', logs: 'logs log journal modlog modlogs audit' };
const hidden = (guild, c) => c.permissionOverwrites?.cache.get(guild.id)?.deny.has(P.ViewChannel) === true;
const texts = (guild) => [...guild.channels.cache.values()].filter((c) => [ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(c.type));

function guessNiche(guild) {
  const said = [...guild.channels.cache.values()].flatMap((c) => [...words(c.name)]).concat([...words(guild.name), ...words(guild.name)]);
  const scores = Object.entries(ABOUT).map(([k, list]) => { const own = new Set(list.split(' ')); return [k, said.filter((w) => own.has(w)).length]; }).sort((a, b) => b[1] - a[1]);
  return scores[0][1] >= 2 ? scores[0][0] : 'community';
}
// The style that already fits most channels. Null when the names follow none.
function guessStyle(guild) {
  const list = layout(guild).slice(0, 200); if (!list.length) return null;
  const fits = STYLES.map((s) => [s, list.length - planNames(list, s, () => '❔').length]).sort((a, b) => b[1] - a[1]);
  return fits[0][1] / list.length >= 0.6 ? fits[0][0] : null;
}
async function guessGroups(guild, settings, seesJoins) {
  const groups = readGroups(guild, settings, await ownerName(guild)); const taken = new Set(Object.values(groups).flat());
  const free = [...guild.roles.cache.values()].filter((r) => r.id !== guild.id && !r.managed && !taken.has(r.id));
  const all = (test) => free.filter((r) => !taken.has(r.id) && test(r)).map((r) => { taken.add(r.id); return r.id; });
  const has = (...list) => (r) => list.some((p) => r.permissions.has(p, false));
  if (!groups.admin.length) groups.admin = all(has(P.Administrator)); if (!groups.moderator.length) groups.moderator = all(has(P.BanMembers, P.KickMembers));
  if (!groups.staff.length) groups.staff = all(has(P.ManageMessages, P.ModerateMembers));
  // The harmless role that most people have.
  if (!groups.member.length && seesJoins) {
    const people = [...guild.members.cache.values()].filter((m) => !m.user.bot);
    const [best] = free.filter((r) => !taken.has(r.id) && !(r.permissions.bitfield & DANGER)).map((r) => [r.id, people.filter((m) => m.roles.cache.has(r.id)).length]).sort((a, b) => b[1] - a[1]);
    if (best && people.length && best[1] / people.length >= 0.5) groups.member = [best[0]];
  }
  return groups;
}
const noTopic = (guild) => texts(guild).filter((c) => !c.topic && !hidden(guild, c));

// What Haki found, for the person to check first.
export async function look(guild, { settings, seesJoins }) {
  if (seesJoins && guild.members.cache.size < guild.memberCount) await guild.members.fetch().catch((e) => console.error('Could not read the members:', e.message));
  const style = styleOf(guild, settings);
  const find = (key, open) => { const own = new Set(FIND[key].split(' ')); return texts(guild).find((c) => hidden(guild, c) !== open && [...words(parseName(c.name, style).name)].some((w) => own.has(w)))?.id ?? null; };
  const count = (type) => guild.channels.cache.filter((c) => c.type === type).size;
  return {
    channels: guild.channels.cache.filter((c) => Object.values(TYPES).includes(c.type)).size, categories: count(ChannelType.GuildCategory), roles: guild.roles.cache.filter((r) => r.id !== guild.id && !r.managed).size,
    niche: settings.data[guild.id]?.niche ?? guessNiche(guild), style: guessStyle(guild), groups: await guessGroups(guild, settings, seesJoins),
    rulesId: find('rules', true), welcomeId: find('welcome', true), logId: settings.data[guild.id]?.logChannelId ?? find('logs', false), topics: noTopic(guild).length,
  };
}

const running = new Set();
export async function adopt(guild, body, ctx) {
  const { settings, by } = ctx; const reason = inGuild(guild)`Changed by ${by.name}`;
  if (running.has(guild.id)) throw new UserError('I am already working on this server.', 'busy');
  // Everything is checked before anything changes.
  if (!NICHES.includes(body.niche)) throw new UserError('Unknown setup.');
  const style = body.style ? checkStyle(body.style) : null;
  const channel = (id) => { if (!id) return null; const c = guild.channels.cache.get(String(id)); if (!texts(guild).includes(c)) throw new UserError('That channel no longer exists.', 'gone'); return c; };
  const rules = channel(body.rulesId); const welcome = channel(body.welcomeId); const log = channel(body.logId);
  const groups = Object.entries(body.groups ?? {});
  for (const [key, ids] of groups) if (!Object.hasOwn(GROUPS, key) || !Array.isArray(ids) || ids.some((id) => id === guild.id || !guild.roles.cache.has(String(id)))) throw new UserError('That role no longer exists.', 'gone');
  running.add(guild.id);
  try {
    ctx.backups?.add(guild, 'before', by.name);
    for (const [group, roleIds] of groups) saveGroup(guild, { group, roleIds }, { settings });
    const now = settings.data[guild.id] ?? {}; const info = rules?.parentId && !hidden(guild, guild.channels.cache.get(rules.parentId)) ? rules.parentId : null;
    settings.data[guild.id] = { ...now, niche: body.niche, adopted: Date.now(), ...(style ? { style } : {}), ...(info ? { door: { ...now.door, foundRulesId: rules.id, foundInfoId: info } } : {}) };
    settings.save();
    const failed = []; const part = async (name, work) => { try { await work(); } catch (e) { console.error(`Could not finish ${name}:`, e.message); failed.push(name); } };
    if (log && log.id !== now.logChannelId) await part('log', () => setLogChannel(guild, log.id, ctx));
    if (welcome) await part('welcome', () => setWelcome(guild, { ...now.welcome, on: true, channelId: welcome.id }, ctx));
    let topics = 0;
    if (body.topics === true) for (const c of noTopic(guild)) {
      const [topic] = topicsFor(parseName(c.name, styleOf(guild, settings)).name, body.niche, langOfGuild(guild));
      if (topic) await part('topics', async () => { await c.edit({ topic, reason }); topics += 1; });
    }
    if (body.sort === true) await part('sort', () => sortRoles(guild, {}, ctx));
    return { topics, failed: [...new Set(failed)] };
  } finally { running.delete(guild.id); }
}
