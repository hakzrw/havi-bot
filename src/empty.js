// Deletes every message in a channel, and keeps the channel itself: its links, permissions and settings stay as they are.
// Discord deletes recent messages a hundred at a time, but older than 14 days only one by one. So this goes on in the background, also after a restart.
import { SnowflakeUtil } from 'discord.js';
import { inGuild, langOfUser, teller } from './lang.js';
import { lifeOf } from './life.js';
import { log } from './moderation.js';
import { UserError } from './names.js';
import { writeTranscript } from './transcript.js';

const OLD = 14 * 24 * 3_600_000 - 60_000;
const TEXT = new Set([0, 5]); // text and announcement channels
const at = (id) => SnowflakeUtil.timestampFrom(id);
const pick = (guild, id) => { const c = guild.channels.cache.get(String(id)); if (!TEXT.has(c?.type)) throw new UserError('Pick a text channel.', 'pick_channel'); return c; };
// Buttons that still have a job, such as the ticket button, role menus, the rules and running giveaways.
function keepers(guild, ctx) {
  const life = lifeOf(ctx, guild); const ids = new Set(JSON.stringify(ctx.settings.data[guild.id] ?? {}).match(/\d{17,20}/g) ?? []);
  for (const g of life.giveaways) if (!g.done && g.messageId) ids.add(g.messageId); for (const p of life.polls ?? []) if (p.endsAt > Date.now()) ids.add(p.id);
  return ids;
}
const jobs = (ctx, guild) => lifeOf(ctx, guild).emptying ??= {};
export const describeEmpty = (guild, ctx) => Object.entries(ctx.life?.data[guild.id]?.emptying ?? {}).filter(([id]) => guild.channels.cache.has(id)).map(([channelId, x]) => ({ channelId, deleted: x.deleted }));

// What would happen, before anyone says yes.
export async function emptyPlan(guild, { channelId }, ctx) {
  const channel = pick(guild, channelId); const keep = keepers(guild, ctx); const list = [...(await channel.messages.fetch({ limit: 100 })).values()];
  const old = list.some((m) => at(m.id) < Date.now() - OLD) || (list.length === 100 && (await channel.messages.fetch({ limit: 1, before: String(SnowflakeUtil.generate({ timestamp: Date.now() - OLD })) })).size > 0);
  return { count: list.filter((m) => !keep.has(m.id)).length, more: list.length === 100, old, kept: list.filter((m) => keep.has(m.id)).length };
}

const running = new Map();
async function work(guild, channelId, ctx) {
  const job = jobs(ctx, guild)[channelId]; const channel = guild.channels.cache.get(channelId); const going = () => jobs(ctx, guild)[channelId] === job;
  const done = (ids) => { job.deleted += ids; ctx.life.soon?.(); }; let before = job.until; let stuck = 0;
  while (going()) {
    const list = [...(await channel.messages.fetch({ limit: 100, before })).values()]; if (!list.length) break; before = list.at(-1).id;
    const keep = keepers(guild, ctx); const mine = list.filter((m) => !keep.has(m.id)); const fresh = mine.filter((m) => at(m.id) > Date.now() - OLD); const gone = new Set();
    if (fresh.length > 1) for (const id of (await channel.bulkDelete(fresh, true)).keys()) gone.add(id);
    done(gone.size);
    for (const m of mine) {
      if (gone.has(m.id)) continue; if (!going()) break;
      // Some of Discord's own notices can't be deleted, and someone else may have been faster.
      try { await m.delete(); done(1); stuck = 0; } catch (e) { if (e.code === 10008 || e.code === 50021) continue; if (e.code === 50001 || e.code === 50013 || (stuck += 1) >= 5) throw e; }
    }
  }
  return going();
}
function start(guild, channelId, ctx) {
  const job = jobs(ctx, guild)[channelId]; const key = `${guild.id}:${channelId}`; if (running.has(key)) return running.get(key);
  const run = work(guild, channelId, ctx).then(() => null, (e) => { if (e.code !== 10003) console.error('Could not empty a channel:', e.message); return e; }).then(async (error) => {
    running.delete(key); if (jobs(ctx, guild)[channelId] === job) delete jobs(ctx, guild)[channelId]; ctx.life.save();
    const t = inGuild(guild); if (job.deleted) await log(guild, ctx.settings, t`${job.by} cleared ${job.deleted} messages in <#${channelId}>.`);
    return { deleted: job.deleted, error };
  });
  running.set(key, run); return run;
}
export async function emptyChannel(guild, { channelId, copy }, ctx) {
  const channel = pick(guild, channelId); const { by } = ctx; if (jobs(ctx, guild)[channel.id] || running.has(`${guild.id}:${channel.id}`)) throw new UserError('Haki is already emptying this channel.', 'emptying');
  const until = String(SnowflakeUtil.generate()); // what people write from now on stays
  if (copy === true) {
    // No copy, no deleting.
    if (!ctx.seesMessages) throw new UserError('Haki can\'t read messages yet.', 'needs_messages');
    const { file, count } = await writeTranscript(channel, `#${channel.name}`, ctx); const t = teller(langOfUser(by.id, guild));
    await guild.client.users.send(by.id, { content: t`📄 The copy of **#${channel.name}** in **${guild.name}**: ${count} messages.`, files: [file], allowedMentions: { parse: [] } }).catch(() => { throw new UserError('Haki couldn\'t send you the copy, so nothing was deleted. Allow direct messages from this server in Discord, then try again.', 'no_dm_copy'); });
  }
  jobs(ctx, guild)[channel.id] = { until, by: by.name, deleted: 0 }; ctx.life.save();
  let timer; const result = await Promise.race([start(guild, channel.id, ctx), new Promise((done) => { timer = setTimeout(done, ctx.patience ?? 5000, null); })]); clearTimeout(timer);
  if (result?.error) throw result.error;
  return { deleted: result?.deleted ?? 0, going: !result };
}
export function stopEmpty(guild, { channelId }, ctx) { const all = jobs(ctx, guild); if (Object.hasOwn(all, String(channelId))) { delete all[channelId]; ctx.life.save(); } }
// Goes on where it was before a restart
export function resumeEmpty(guild, ctx) { const all = ctx.life.data[guild.id]?.emptying ?? {}; for (const id of Object.keys(all)) if (guild.channels.cache.has(id)) start(guild, id, ctx); else delete all[id]; }
