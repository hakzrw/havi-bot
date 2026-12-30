// Bad words in English and French. Discord blocks the message itself, in every channel and in the chat of voice channels; Haki then warns, and gives a timeout when it happens again.
import { AutoModerationActionType as Act } from 'discord.js';
import { inGuild } from './lang.js';
import { lifeOf } from './life.js';
import { logRoom } from './logs.js';
import { isCensor, moderate, setAutomod } from './moderation.js';
import { UserError } from './names.js';

const AGAIN = 24 * 3_600_000;
const MINUTES = 5;
const lines = (list, max, what) => {
  if (!Array.isArray(list) || !list.every((w) => typeof w === 'string')) throw new UserError('Give a list of words.');
  const clean = [...new Set(list.map((w) => w.trim().toLowerCase()).filter(Boolean))];
  if (clean.length > max || clean.some((w) => w.length > 60)) throw new UserError(what, 'long_text');
  return clean;
};

export async function setCensor(guild, { on, words, allowed }, ctx) {
  if (typeof on !== 'boolean') throw new UserError('Unknown AutoMod option.');
  const own = words === undefined ? undefined : lines(words, 700, 'Up to 700 words, 60 characters each.');
  const free = allowed === undefined ? undefined : lines(allowed, 100, 'Up to 100 allowed words, 60 characters each.');
  if (on) await logRoom(guild, ctx);
  await setAutomod(guild, { feature: 'censor', on, words: own, allowed: free }, ctx.by, ctx);
}

// Discord reports one message several times: once for each action, and once for each rule it broke.
const busy = new Map();
export async function onCensor(execution, ctx, now = Date.now()) {
  const { guild, userId, ruleId } = execution;
  if (execution.action.type !== Act.BlockMessage || !ctx.serves(guild)) return null;
  const key = `${guild.id}:${userId}`; if (now - (busy.get(key) ?? 0) < 1500) return null;
  const rule = guild.autoModerationRules.cache.get(ruleId) ?? await guild.autoModerationRules.fetch(ruleId).catch(() => null);
  if (!rule || !isCensor(guild, rule)) return null;
  if (now - (busy.get(key) ?? 0) < 1500) return null;
  if (busy.size > 5000) busy.clear(); busy.set(key, now);
  const life = lifeOf(ctx, guild); life.strikes ??= {};
  for (const [id, at] of Object.entries(life.strikes)) if (now - at > AGAIN) delete life.strikes[id];
  const again = Boolean(life.strikes[userId]); life.strikes[userId] = now; ctx.life.save();
  const t = inGuild(guild); const by = { id: guild.client.user.id, name: guild.client.user.username };
  const warn = () => moderate(guild, { action: 'warn', userId, reason: t`Bad language in <#${execution.channelId}>. If it happens again within 24 hours, you get a 5-minute timeout.` }, by, ctx);
  if (!again) return warn();
  return moderate(guild, { action: 'timeout', userId, minutes: MINUTES, reason: t`Bad language in <#${execution.channelId}> again, after a warning.` }, by, ctx)
    .catch((e) => { if (e.code === 'bot_outranked') return warn(); throw e; });
}
