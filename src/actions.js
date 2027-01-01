// Everything the dashboard and the DMs can do. Both use these same functions.
import { featureOfAction, stopIfOff } from './switches.js';
import { ChannelType } from 'discord.js';
import { checkFile, preview, rebuild, restore } from './backups.js';
import { applyTemplate, deleteCategory, deleteRole, editCategory, findRoles, giveRole, planAccess, saveRole, setAccess, setChannelPerms, VOICE } from './build.js';
import { defaultRoles, ownerName, saveGroup } from './groups.js';
import { announcement, applyNames, createChannel, layout, lockChannel, makeTemporary, placeForNew, startTimer, styleOf, TYPES, unlockChannel } from './handlers.js';
import { clearMessages, findMembers, moderate, setAutomod, setLogChannel } from './moderation.js';
import { checkStyle, formatName, parseName, placeOf, UserError } from './names.js';
import { dropLink, startLink } from './tiktok-link.js';
import { postTiktok, saveTiktok } from './tiktok.js';
import { setDoor, setRules, setWelcome } from './door.js';
import { deleteMenu, saveMenu, setDesk } from './desk.js';
import { addBirthday, deleteGiveaway, deleteInvite, deleteScheduled, endGiveaway, listInvites, makeInvite, redraw, removeBirthday, saveScheduled, setBirthday, setInvites, startGiveaway } from './life.js';
import { giveCoins, resetLevels, setCoins, setLevels } from './levels.js';
import { adopt, look } from './adopt.js';
import { checkup } from './checkup.js';
import { tryTask } from './beta.js';
import { holdGroups, keepSorted, listMembers, renameRole, setMemberRoles, sortRoles } from './people.js';
import { setTranscripts } from './transcript.js';
import { setMail } from './modmail.js';
import { deleteForm, saveForm } from './forms.js';
import { endPoll, forgetPoll, setIdeas, setStars, startPoll } from './club.js';
import { casesFromChannel, levelsFromList, levelsFromRoles } from './mover.js';
import { emptyChannel, emptyPlan, stopEmpty } from './empty.js';
import { setRooms } from './rooms.js';
import { setCensor } from './censor.js';
import { setShield } from './shield.js';
import { setLogs } from './logs.js';
import { setNews } from './news-channel.js';
import { deleteAlert, saveAlert } from './social.js';
import { inGuild, langOfGuild, langOfUser, teller } from './lang.js';
import { TEMPLATES } from './templates.js';
import { secure, setGuard, setLevel, setPause } from './protect.js';

export const TYPE_NAMES = Object.fromEntries(Object.entries(TYPES).map(([k, v]) => [v, k]));
const REASON = (guild) => inGuild(guild)`Requested in the Haki dashboard`;
const MAX_TIMER = 366 * 24 * 3_600_000;

const text = (value, max) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > max) throw new UserError('That text is too long.', 'long_text');
  return value;
};

function checkTime(at) {
  if (!(Number.isFinite(at) && at > Date.now() && at < Date.now() + MAX_TIMER)) throw new UserError('Pick a closing time in the future, within a year.', 'bad_time');
}

function findCategory(guild, id) {
  if (!id) return null;
  const category = guild.channels.cache.get(id);
  if (category?.type !== ChannelType.GuildCategory) throw new UserError('That category no longer exists.', 'gone');
  return category;
}

export function findChannel(guild, id) {
  const channel = guild.channels.cache.get(id);
  if (!channel || !TYPE_NAMES[channel.type]) throw new UserError('That channel no longer exists.', 'gone');
  return channel;
}

// Settings that only some channel types have.
function extras(guild, type, body) {
  const out = {};
  const number = (value, min, max) => { if (!Number.isInteger(value) || value < min || value > max) throw new UserError(`Pick a number from ${min} to ${max}.`, 'bad_amount'); return value; };
  if (body.slowmode !== undefined && type !== ChannelType.GuildAnnouncement) out.rateLimitPerUser = number(body.slowmode, 0, 21_600);
  if (body.nsfw !== undefined) out.nsfw = body.nsfw === true;
  if (VOICE.has(type) && body.userLimit !== undefined) out.userLimit = number(body.userLimit, 0, type === ChannelType.GuildVoice ? 99 : 10_000);
  if (VOICE.has(type) && body.bitrate !== undefined) out.bitrate = number(body.bitrate, 8, Math.floor((guild.maximumBitrate ?? 96_000) / 1000)) * 1000;
  return out;
}

// A server built in French also gets Haki's messages in French, unless someone chose otherwise.
function rememberLang(guild, lang, settings) {
  if (!['en', 'fr'].includes(lang) || settings.data[guild.id]?.lang || langOfGuild(guild) === lang) return;
  settings.data[guild.id] = { ...settings.data[guild.id], lang }; settings.save();
}
// Remembers what the server is about, and turns the entrance on, or repairs it when its channels are new.
async function afterSetup(guild, { template, door }, ctx) {
  if (template !== 'empty') { ctx.settings.data[guild.id] = { ...ctx.settings.data[guild.id], niche: template }; ctx.settings.save(); }
  if (door !== true && !ctx.settings.data[guild.id]?.door?.captcha && !ctx.settings.data[guild.id]?.door?.accept) return {};
  try { return { door: await setDoor(guild, door === true ? { captcha: true, accept: true } : {}, ctx) }; } catch (e) {
    console.error('Could not set up the entrance:', e.message); return { doorFailed: true };
  }
}
const ownerOnly = (guild, by) => { if (by.id !== guild.ownerId) throw new UserError('Only the owner of the server can do that.', 'only_owner'); };

export const actions = {
  async create(guild, body, { store, settings }) {
    const { expiresAt } = body;
    const type = expiresAt ? 'text' : body.type;
    if (!Object.hasOwn(TYPES, type)) throw new UserError('Unknown channel type.');
    if (expiresAt) checkTime(expiresAt);
    const roles = body.private === true && body.roleIds?.length ? findRoles(guild, body.roleIds) : [];
    const channel = await createChannel(guild, {
      emoji: text(body.emoji, 50), name: text(body.name, 100), topic: text(body.topic, 1024).trim(),
      category: findCategory(guild, body.categoryId), isPrivate: body.private === true, type: TYPES[type], reason: REASON(guild), style: styleOf(guild, settings), extra: extras(guild, TYPES[type], body),
    });
    if (roles.length) await channel.permissionOverwrites.set(planAccess(channel, 'private', roles), REASON(guild));
    if (expiresAt) await startTimer(channel, store, expiresAt, body.ending === 'delete' ? 'delete' : 'lock');
    if (body.renames) await applyNames(guild, styleOf(guild, settings), body.renames, REASON(guild));
    return { channelId: channel.id, name: channel.name };
  },
  async edit(guild, body, { settings }) {
    const channel = findChannel(guild, body.channelId);
    const changes = Object.fromEntries(Object.entries(extras(guild, channel.type, body)).filter(([k, v]) => (channel[k] ?? 0) !== v && !(v === false && !channel[k])));
    const style = styleOf(guild, settings);
    const now = parseName(channel.name, style);
    const parent = findCategory(guild, body.categoryId)?.id ?? null;
    const moved = parent !== (channel.parentId ?? null);
    const place = moved ? placeForNew(guild, channel.type, parent, channel.id) : placeOf(layout(guild), channel);
    if (body.name !== now.name || (body.emoji || null) !== now.emoji) {
      const name = formatName(text(body.emoji, 50), text(body.name, 100), style, VOICE.has(channel.type), place);
      if (name !== channel.name) changes.name = name;
    }
    const topic = text(body.topic, 1024).trim();
    if (!VOICE.has(channel.type) && topic !== (channel.topic ?? '')) changes.topic = topic;
    if (moved) Object.assign(changes, { parent, lockPermissions: false });
    // One request for everything, because Discord limits how often a channel can change.
    if (Object.keys(changes).length) await channel.edit({ ...changes, reason: REASON(guild) });
    if (body.renames) await applyNames(guild, style, body.renames, REASON(guild));
  },
  lock: (guild, body) => lockChannel(findChannel(guild, body.channelId)),
  unlock: (guild, body) => unlockChannel(findChannel(guild, body.channelId)),
  async delete(guild, body, { store, settings }) {
    const channel = findChannel(guild, body.channelId);
    await channel.delete(REASON(guild));
    store.remove(channel.id);
    if (body.renames) await applyNames(guild, styleOf(guild, settings), body.renames, REASON(guild));
  },
  async timer(guild, body, { store }) {
    const channel = findChannel(guild, body.channelId);
    checkTime(body.expiresAt);
    await makeTemporary(channel, store, body.expiresAt, body.ending === 'delete' ? 'delete' : 'lock');
  },
  async keep(guild, body, { store }) { store.remove(findChannel(guild, body.channelId).id); },
  async category(guild, body) {
    const name = text(body.name, 100).trim();
    if (!name) throw new UserError('Please give the category a name.', 'empty_name');
    await guild.channels.create({ name, type: ChannelType.GuildCategory, reason: REASON(guild) });
  },
  async announce(guild, body) {
    const channel = findChannel(guild, body.channelId);
    if (![ChannelType.GuildText, ChannelType.GuildAnnouncement].includes(channel.type)) throw new UserError('Pick a text channel.');
    const content = text(body.text, 1980).trim();
    if (!content) throw new UserError('Write something first.', 'empty_text');
    const ping = ['everyone', 'here'].includes(body.ping) ? body.ping : 'none';
    const message = await channel.send(announcement(content, ping));
    return { url: message.url };
  },
  tiktok: postTiktok,
  tiktoklink: startLink,
  tiktokunlink: dropLink,
  tiktoksave: async (guild, body, ctx) => saveTiktok(guild, body, ctx),
  async members(guild, body) { return { members: await findMembers(guild, body.query) }; },
  async moderate(guild, body, ctx) {
    const { entry, told, past } = await moderate(guild, body, ctx.by, ctx);
    return { caseId: entry.id, told, past, userName: entry.userName };
  },
  async clear(guild, body, ctx) {
    const channel = findChannel(guild, body.channelId);
    return { deleted: await clearMessages(guild, channel, body, ctx.by, ctx) };
  },
  async automod(guild, body, ctx) { await setAutomod(guild, body, ctx.by, ctx); },
  async logchannel(guild, body, ctx) {
    if (body.channelId && findChannel(guild, body.channelId).type !== ChannelType.GuildText) throw new UserError('Pick a text channel.');
    await setLogChannel(guild, body.channelId, ctx);
  },
  transcripts: (guild, body, ctx) => setTranscripts(guild, body, ctx),
  mail: (guild, body, ctx) => setMail(guild, body, ctx),
  formsave: (guild, body, ctx) => saveForm(guild, body, ctx),
  formdelete: (guild, body, ctx) => deleteForm(guild, body, ctx),
  moveroles: (guild, body, ctx) => levelsFromRoles(guild, body, ctx),
  movelist: (guild, body, ctx) => levelsFromList(guild, body, ctx),
  movecases: (guild, body, ctx) => casesFromChannel(guild, body, ctx),
  emptyplan: (guild, body, ctx) => emptyPlan(guild, body, ctx),
  empty: (guild, body, ctx) => emptyChannel(guild, body, ctx),
  emptystop: (guild, body, ctx) => stopEmpty(guild, body, ctx),
  poll: (guild, body, ctx) => startPoll(guild, body, ctx),
  pollend: (guild, body, ctx) => endPoll(guild, body, ctx),
  pollforget: (guild, body, ctx) => forgetPoll(guild, body, ctx),
  ideas: (guild, body, ctx) => setIdeas(guild, body, ctx),
  stars: (guild, body, ctx) => setStars(guild, body, ctx),
  rooms: (guild, body, ctx) => setRooms(guild, body, ctx),
  censor: (guild, body, ctx) => setCensor(guild, body, ctx),
  shield: (guild, body, ctx) => setShield(guild, body, ctx),
  logs: (guild, body, ctx) => setLogs(guild, body, ctx),
  access: (guild, body, { by }) => setAccess(guild, body, by),
  perms: (guild, body, { by }) => setChannelPerms(guild, body, by),
  catedit: (guild, body, { by }) => editCategory(guild, body, by),
  catdelete: (guild, body, { by }) => deleteCategory(guild, body, by),
  async rolesave(guild, body, ctx) { if (body.roleId && guild.roles.cache.has(String(body.roleId)) && body.roleId !== guild.id) holdGroups(guild, String(body.roleId), ctx.settings); await saveRole(guild, body, ctx.by); await keepSorted(guild, ctx, await ownerName(guild)); },
  rolerename: (guild, body, ctx) => renameRole(guild, body, ctx),
  rolesort: async (guild, body, ctx) => sortRoles(guild, body, ctx, await ownerName(guild)),
  rolesortplan: async (guild, body, ctx) => sortRoles(guild, { preview: true }, ctx, await ownerName(guild)),
  memberlist: (guild, body, ctx) => listMembers(guild, body, ctx),
  memberroles: (guild, body, { by }) => setMemberRoles(guild, body, by),
  // A server that already exists
  adoptplan: (guild, body, ctx) => look(guild, ctx),
  adopt: (guild, body, ctx) => adopt(guild, body, ctx),
  roledelete: (guild, body, { by }) => deleteRole(guild, body, by),
  rolegive: (guild, body, { by }) => giveRole(guild, body, by),
  async template(guild, body, ctx) {
    const { by, settings } = ctx;
    rememberLang(guild, body.lang, settings);
    const made = await applyTemplate(guild, body, by, styleOf(guild, settings));
    return { ...made, ...await afterSetup(guild, body, ctx) };
  },
  checkup: (guild, body, ctx) => checkup(guild, ctx),
  betatry: (guild, body, ctx) => tryTask(guild, body, ctx),
  // The way in for newcomers
  door: (guild, body, ctx) => setDoor(guild, body, ctx),
  rules: (guild, body, ctx) => setRules(guild, body, ctx),
  welcome: (guild, body, ctx) => setWelcome(guild, body, ctx),
  // For the members
  desk: (guild, body, ctx) => setDesk(guild, body, ctx),
  menusave: (guild, body, ctx) => saveMenu(guild, body, ctx),
  menudelete: (guild, body, ctx) => deleteMenu(guild, body, ctx),
  birthdays: (guild, body, ctx) => setBirthday(guild, body, ctx),
  birthdayadd: (guild, body, ctx) => addBirthday(guild, body, ctx),
  birthdayremove: (guild, body, ctx) => removeBirthday(guild, body, ctx),
  giveaway: (guild, body, ctx) => startGiveaway(guild, body, ctx),
  giveawayend: (guild, body, ctx) => endGiveaway(guild, body.id, ctx),
  giveawayredraw: (guild, body, ctx) => redraw(guild, body.id, ctx),
  giveawaydelete: (guild, body, ctx) => deleteGiveaway(guild, body.id, ctx),
  schedule: (guild, body, ctx) => saveScheduled(guild, body, ctx),
  scheduledelete: (guild, body, ctx) => deleteScheduled(guild, body.id, ctx),
  levels: (guild, body, ctx) => setLevels(guild, body, ctx),
  coins: (guild, body, ctx) => setCoins(guild, body, ctx),
  coinsgive: (guild, body, ctx) => giveCoins(guild, body, ctx),
  levelsreset: (guild, body, ctx) => { ownerOnly(guild, ctx.by); return resetLevels(guild, body, ctx); },
  news: (guild, body, ctx) => setNews(guild, body, ctx),
  alertsave: (guild, body, ctx) => saveAlert(guild, body, ctx),
  alertdelete: (guild, body, ctx) => deleteAlert(guild, body, ctx),
  invites: (guild, body, ctx) => setInvites(guild, body, ctx),
  invitelist: (guild) => listInvites(guild),
  invitemake: (guild, body, ctx) => makeInvite(guild, body, ctx),
  invitedelete: (guild, body, ctx) => deleteInvite(guild, body, ctx),
  // The language of what Haki writes in the server. 'auto' follows Discord's own setting.
  async language(guild, { lang }, { settings }) {
    if (!['auto', 'en', 'fr'].includes(lang)) throw new UserError('Unknown language.');
    settings.data[guild.id] = { ...settings.data[guild.id], lang: lang === 'auto' ? undefined : lang };
    settings.save();
  },
  // Gives existing channels the server's style, or corrects their symbols.
  names: (guild, body, { settings }) => applyNames(guild, styleOf(guild, settings), body.renames, REASON(guild), true),
  async style(guild, body, { settings }) {
    settings.data[guild.id] = { ...settings.data[guild.id], style: checkStyle(body.style) };
    settings.save();
  },
  async groups(guild, body, ctx) { saveGroup(guild, body, ctx); },
  defaultroles: async (guild, body, ctx) => { const made = await defaultRoles(guild, body, ctx); await keepSorted(guild, ctx, await ownerName(guild)); return made; },
  async backup(guild, body, { backups, by }) { backups.add(guild, 'hand', by.name); },
  async backupdelete(guild, body, { backups }) { backups.remove(guild.id, body.id); },
  async backupadd(guild, body, { backups, by }) { return { id: backups.add(guild, 'file', by.name, checkFile(body.file)).id }; },
  async backupplan(guild, body, { backups }) { return preview(guild, backups.get(guild.id, body.id).data); },
  // Both of these change the whole server, so only its owner can start them. They go on after the answer.
  async restore(guild, body, ctx) {
    ownerOnly(guild, ctx.by);
    const { data } = ctx.backups.get(guild.id, body.id);
    ctx.backups.start(guild, 'restore', async (job) => { ctx.backups.add(guild, 'before', ctx.by.name); const made = await restore(guild, data, ctx, ctx.by, job); await afterSetup(guild, { template: 'empty' }, ctx); return made; });
  },
  async rebuild(guild, body, ctx) {
    ownerOnly(guild, ctx.by);
    if (body.template !== 'empty' && !Object.hasOwn(TEMPLATES, String(body.template))) throw new UserError('Unknown setup.');
    if (body.confirm !== guild.name) throw new UserError('Type the name of the server to confirm.', 'confirm_name');
    if (ctx.backups.running(guild.id)) throw new UserError('I am already working on this server.', 'busy');
    const entry = ctx.backups.add(guild, 'before', ctx.by.name);
    const sent = await guild.client.users.send(ctx.by.id, {
      content: teller(langOfUser(ctx.by.id, guild))`You asked me to delete every channel in **${guild.name}** and rebuild it. This file is a backup from just before. To undo the rebuild, open **Backups** in the dashboard and restore it. Messages can't be brought back.`,
      files: [{ attachment: Buffer.from(JSON.stringify(entry.data)), name: `haki-backup-${new Date().toISOString().slice(0, 10)}.json` }],
    }).then(() => true, (e) => { console.error('Could not send the backup:', e.message); return false; });
    // Without storage the file is the only copy that survives an update.
    if (!sent && ctx.keepsData === false) throw new UserError("I couldn't send you the backup by direct message, so I didn't delete anything.", 'no_copy');
    rememberLang(guild, body.lang, ctx.settings);
    ctx.backups.start(guild, 'rebuild', async (job) => { const made = await rebuild(guild, body, ctx, ctx.by, job); await afterSetup(guild, body, ctx); return made; });
  },
  // The answer to a request from Haki support. The dashboard never lets support call these.
  allow: (guild, body, { support, by }) => support.allow(guild, body, by),
  refuse: (guild, body, { support, by }) => support.refuse(guild, by),
  endsupport: (guild, body, { support, by }) => support.end(guild, by),
  async guard(guild, body, ctx) { setGuard(guild, body, ctx); },
  level: (guild, body, { by }) => setLevel(guild, body, by),
  pause: (guild, body) => setPause(guild, body),
  secure: (guild, body, ctx) => secure(guild, ctx.by, ctx),
};
// A feature that is switched off for repairs says so, whoever asks: the dashboard, a message or the AI helper.
for (const [name, run] of Object.entries(actions)) { const feature = featureOfAction(name); if (feature) actions[name] = async (...x) => { stopIfOff(feature); return run(...x); }; }
