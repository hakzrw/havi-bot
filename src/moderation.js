import { AutoModerationActionType as Act, AutoModerationRuleEventType, AutoModerationRuleKeywordPresetType as Preset, AutoModerationRuleTriggerType as Trigger, PermissionFlagsBits as P } from 'discord.js';
import { inGuild, langOfGuild, translate, FR } from './lang.js';
import { BAD_WORDS, DISGUISED } from './bad-words.js';
import { oldName, UserError } from './names.js';

export const ACTIONS = {
  warn: { permission: P.ModerateMembers, past: 'warned' },
  timeout: { permission: P.ModerateMembers, past: 'timed out', can: 'moderatable' },
  untimeout: { permission: P.ModerateMembers, past: 'no longer timed out', can: 'moderatable' },
  kick: { permission: P.KickMembers, past: 'kicked', can: 'kickable' },
  ban: { permission: P.BanMembers, past: 'banned', can: 'bannable' },
  unban: { permission: P.BanMembers, past: 'unbanned' },
};
const MAX_MINUTES = 28 * 24 * 60;
export const MAX_CASES = 2000;

const nobody = { parse: [] };
const notice = (t, action, name, minutes, why) => ({
  warn: () => t`You were **warned** in **${name}**.\nReason: ${why}`, timeout: () => t`You were **timed out** in **${name}** for ${minutes} minutes.\nReason: ${why}`,
  kick: () => t`You were **kicked** in **${name}**.\nReason: ${why}`, ban: () => t`You were **banned** in **${name}**.\nReason: ${why}`,
})[action]();

// `by` is { id, name, member }. Without a member it is the server owner, using the dashboard or a DM.
export async function moderate(guild, { action, userId, minutes, reason, deleteHours }, by, { cases, settings }) {
  const rule = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : null;
  if (!rule) throw new UserError('Unknown action.');
  if (!/^\d{15,22}$/.test(String(userId))) throw new UserError('That is not a member.', 'not_member');
  const why = String(reason ?? '').trim().slice(0, 400) || inGuild(guild)`No reason given`;
  if (action === 'timeout' && !(Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES)) {
    throw new UserError('A timeout lasts from 1 minute to 28 days.', 'bad_minutes');
  }
  if (userId === guild.ownerId) throw new UserError("Nobody can do that to the server owner.", 'owner');
  if (userId === guild.client.user.id) throw new UserError("I can't do that to myself.", 'self');
  if (userId === by.id) throw new UserError("You can't do that to yourself.", 'self');

  const member = action === 'unban' ? null : await guild.members.fetch(userId).catch((error) => {
    if (error.code === 10007 || error.code === 10013) return null;
    throw error;
  });
  if (!member && !['ban', 'unban'].includes(action)) throw new UserError('That person is not in the server.', 'not_member');
  if (member) {
    if (by.member && by.id !== guild.ownerId && member.roles.highest.position >= by.member.roles.highest.position) {
      throw new UserError('That person has a role as high as yours or higher.', 'outranked');
    }
    if (rule.can && !member[rule.can]) {
      throw new UserError("I can't do that to this person. They may be an admin, or their role is above mine. In Server Settings, Roles, drag my role above theirs.", 'bot_outranked');
    }
  }
  const user = member?.user ?? await guild.client.users.fetch(userId);

  const tell = () => (user.bot || !['warn', 'timeout', 'kick', 'ban'].includes(action) ? Promise.resolve(false)
    : user.send({ content: notice(inGuild(guild), action, guild.name, minutes, why), allowedMentions: nobody }).then(() => true, () => false));
  const audit = `${by.name}: ${why}`.slice(0, 500);
  // After a kick or ban the bot can no longer write to the person, so it tells them first.
  let told = ['kick', 'ban'].includes(action) && member ? await tell() : false;
  if (action === 'timeout') await member.timeout(minutes * 60_000, audit);
  if (action === 'untimeout') await member.timeout(null, audit);
  if (action === 'kick') await member.kick(audit);
  if (action === 'ban') await guild.members.ban(userId, { reason: audit, deleteMessageSeconds: Math.min(168, Math.max(0, Number(deleteHours) || 0)) * 3600 });
  if (action === 'unban') await guild.members.unban(userId, audit);
  if (['warn', 'timeout'].includes(action)) told = await tell();

  const entry = { id: cases.data.reduce((top, c) => (c.guildId === guild.id && c.id > top ? c.id : top), 0) + 1, guildId: guild.id, action, userId, userName: user.username, by: by.name, reason: why, at: Date.now(), ...(action === 'timeout' ? { minutes } : {}) };
  cases.data.push(entry);
  // Each server keeps its latest cases.
  if (cases.data.filter((c) => c.guildId === guild.id).length > MAX_CASES) cases.data.splice(cases.data.findIndex((c) => c.guildId === guild.id), 1);
  cases.save();
  const t = inGuild(guild); const who = `${user.username} (<@${userId}>)`; const was = translate(`was ${rule.past}`, langOfGuild(guild));
  await log(guild, settings, entry.minutes ? t`**Case ${entry.id}** · ${who} ${was} for ${entry.minutes} minutes by ${by.name}.\nReason: ${why}` : t`**Case ${entry.id}** · ${who} ${was} by ${by.name}.\nReason: ${why}`);
  return { entry, told, past: rule.past };
}

export async function log(guild, settings, content) {
  const channel = guild.channels.cache.get(settings.data[guild.id]?.logChannelId);
  if (channel) await channel.send({ content, allowedMentions: nobody }).catch((e) => console.error('Could not write to the log channel:', e.message));
}

export async function clearMessages(guild, channel, { amount, userId }, by, { settings }) {
  if (!(Number.isInteger(amount) && amount >= 1 && amount <= 100)) throw new UserError('Pick a number from 1 to 100.', 'bad_amount');
  const recent = await channel.messages.fetch({ limit: 100 });
  const picked = [...recent.values()].filter((m) => !m.pinned && (!userId || m.author.id === userId)).slice(0, amount);
  // Discord only allows bulk deletion of messages from the last 14 days.
  const deleted = picked.length ? (await channel.bulkDelete(picked, true)).size : 0;
  if (deleted) await log(guild, settings, userId ? inGuild(guild)`${by.name} cleared ${deleted} messages in <#${channel.id}> from <@${userId}>.` : inGuild(guild)`${by.name} cleared ${deleted} messages in <#${channel.id}>.`);
  return deleted;
}

// AutoMod uses Discord's own rules, so it keeps working while the bot is off.
const INVITES = ['*discord.gg/*', '*discord.com/invite/*', '*discordapp.com/invite/*'];
export const AUTOMOD = {
  invites: { name: 'Haki: server invites', triggerType: Trigger.Keyword, metadata: () => ({ keywordFilter: INVITES }) },
  words: { name: 'Haki: blocked words', triggerType: Trigger.Keyword, metadata: (words) => ({ keywordFilter: words }) },
  censor: { name: 'Haki: bad words', triggerType: Trigger.Keyword, metadata: (words, allowed, plain) => ({ keywordFilter: [...BAD_WORDS, ...words], allowList: allowed, regexPatterns: plain ? [] : DISGUISED }) },
  profanity: { name: 'Haki: bad language', triggerType: Trigger.KeywordPreset, single: true, metadata: () => ({ presets: [Preset.Profanity, Preset.SexualContent, Preset.Slurs] }) },
  spam: { name: 'Haki: spam', triggerType: Trigger.Spam, single: true, metadata: () => undefined },
  mentions: { name: 'Haki: mass mentions', triggerType: Trigger.MentionSpam, single: true, metadata: () => ({ mentionTotalLimit: 8 }) },
};

const isOurs = (guild, rule, feature) => rule.creatorId === guild.client.user.id && [feature.name, FR[feature.name]].some((x) => x && [x, oldName(x)].includes(rule.name));

const FILTERS = ['censor', 'words', 'profanity'];
// A message Discord stopped gets a warning when the bad words filter is on, whichever list caught it.
export function isCensor(guild, rule) {
  const rules = [...guild.autoModerationRules.cache.values()]; const censor = rules.find((r) => isOurs(guild, r, AUTOMOD.censor)) ?? (isOurs(guild, rule, AUTOMOD.censor) ? rule : null);
  return censor?.enabled === true && FILTERS.some((key) => isOurs(guild, rule, AUTOMOD[key]));
}

export async function getAutomod(guild) {
  const rules = [...(await guild.autoModerationRules.fetch()).values()];
  const features = {};
  for (const [key, feature] of Object.entries(AUTOMOD)) {
    const own = rules.find((r) => isOurs(guild, r, feature));
    const other = feature.single && !own ? rules.find((r) => r.triggerType === feature.triggerType) : null;
    features[key] = { on: own?.enabled ?? false, takenBy: other?.name ?? null, takenOn: other?.enabled ?? false, ...(key === 'censor' ? { words: (own?.triggerMetadata.keywordFilter ?? []).filter((w) => !BAD_WORDS.includes(w)), allowed: [...(own?.triggerMetadata.allowList ?? [])], built: BAD_WORDS.length } : {}), ...(key === 'words' ? { words: [...(own?.triggerMetadata.keywordFilter ?? [])] } : {}) };
  }
  const others = rules.filter((r) => r.creatorId !== guild.client.user.id).map((r) => ({ name: r.name, on: r.enabled }));
  return { features, others };
}

function ruleActions(guild, settings, key) {
  const channel = settings.data[guild.id]?.logChannelId;
  const t = inGuild(guild);
  return [{ type: Act.BlockMessage, ...(key === 'censor' ? { metadata: { customMessage: t`That word is not allowed here. The first time is a warning, after that you get a 5-minute timeout.` } } : {}) }, ...(channel && guild.channels.cache.has(channel) ? [{ type: Act.SendAlertMessage, metadata: { channel } }] : [])];
}

export async function setAutomod(guild, { feature: key, on, words, allowed }, by, { settings }) {
  const feature = Object.hasOwn(AUTOMOD, key) ? AUTOMOD[key] : null;
  if (!feature || typeof on !== 'boolean') throw new UserError('Unknown AutoMod option.');
  const rules = [...(await guild.autoModerationRules.fetch()).values()];
  const own = rules.find((r) => isOurs(guild, r, feature));
  if (!own && feature.single && rules.some((r) => r.triggerType === feature.triggerType)) {
    throw new UserError('Another AutoMod rule already does this, and Discord allows only one.', 'automod_taken');
  }
  let list;
  if (key === 'words') {
    list = words === undefined ? [...(own?.triggerMetadata.keywordFilter ?? [])] : words;
    if (!Array.isArray(list) || !list.every((w) => typeof w === 'string')) throw new UserError('Give a list of words.');
    list = [...new Set(list.map((w) => w.trim().toLowerCase()).filter(Boolean))];
    if (list.length > 1000 || list.some((w) => w.length > 60)) throw new UserError('Up to 1000 words, 60 characters each.', 'long_text');
    if (on && !list.length) throw new UserError('Add at least one word first.', 'no_words');
  }
  if (key === 'censor') {
    const before = own?.triggerMetadata; list = (words ?? before?.keywordFilter ?? []).filter((w) => !BAD_WORDS.includes(w));
    allowed ??= [...(before?.allowList ?? [])];
  }
  const reason = inGuild(guild)`AutoMod changed by ${by.name}`;
  const actions = ruleActions(guild, settings, key);
  const save = async (plain) => {
    if (own) await own.edit({ enabled: on, actions, ...(list?.length || key === 'censor' ? { triggerMetadata: feature.metadata(list, allowed, plain) } : {}), reason });
    else if (on) await guild.autoModerationRules.create({ name: translate(feature.name, langOfGuild(guild)), eventType: AutoModerationRuleEventType.MessageSend, triggerType: feature.triggerType, triggerMetadata: feature.metadata(list, allowed, plain), actions, enabled: true, reason });
  };
  // Should Discord ever refuse a pattern, the plain words still work.
  await save(false).catch((e) => { if (key === 'censor' && e.code === 50035) { console.error('Discord refused the word patterns:', e.message); return save(true); } throw e; });
}

export async function setLogChannel(guild, channelId, { settings }) {
  settings.data[guild.id] = { ...settings.data[guild.id], logChannelId: channelId || null };
  settings.save();
  const rules = [...(await guild.autoModerationRules.fetch()).values()];
  for (const [key, feature] of Object.entries(AUTOMOD)) {
    const own = rules.find((r) => isOurs(guild, r, feature));
    if (own) await own.edit({ actions: ruleActions(guild, settings, key) });
  }
}

export async function findMembers(guild, query) {
  const q = String(query ?? '').trim().replace(/^@/, '').slice(0, 100);
  if (!q) return [];
  const id = q.match(/^(?:<@!?)?(\d{15,22})>?$/)?.[1];
  const found = id ? [await guild.members.fetch(id).catch(() => null)].filter(Boolean) : [...(await guild.members.search({ query: q, limit: 10 })).values()];
  return found.map((m) => ({ id: m.id, name: m.displayName, username: m.user.username, bot: m.user.bot, timeoutUntil: m.communicationDisabledUntilTimestamp > Date.now() ? m.communicationDisabledUntilTimestamp : null }));
}
