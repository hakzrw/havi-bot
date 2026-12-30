// Protection against raids, new throwaway accounts and unwanted bots.
import { AuditLogEvent, PermissionFlagsBits as P } from 'discord.js';
import { noteDone } from './done.js';
import { AUTOMOD, log, setAutomod } from './moderation.js';
import { inGuild, langOfUser, teller } from './lang.js';
import { UserError } from './names.js';

const HOUR = 3_600_000;
const DEFAULT = { raid: { on: false, count: 8, seconds: 10, kick: false }, age: { on: false, days: 3, kick: true }, bots: { on: false } };
export function readGuard(settings, guildId) {
  const saved = settings.data[guildId]?.guard ?? {};
  return Object.fromEntries(Object.entries(DEFAULT).map(([k, v]) => [k, { ...v, ...saved[k] }]));
}
const whole = (v, min, max) => { if (!Number.isInteger(v) || v < min || v > max) throw new UserError(`Pick a number from ${min} to ${max}.`, 'bad_amount'); return v; };

export function setGuard(guild, body, { settings }) {
  const now = readGuard(settings, guild.id);
  const { kind, on } = body;
  if (!Object.hasOwn(DEFAULT, String(kind)) || typeof on !== 'boolean') throw new UserError('Unknown protection.');
  const next = { ...now[kind], on };
  if (kind === 'raid' && body.count !== undefined) Object.assign(next, { count: whole(body.count, 3, 50), seconds: whole(body.seconds, 5, 120), kick: body.kick === true });
  if (kind === 'age' && body.days !== undefined) Object.assign(next, { days: whole(body.days, 1, 90), kick: body.kick === true });
  settings.data[guild.id] = { ...settings.data[guild.id], guard: { ...now, [kind]: next } };
  settings.save();
}

export async function setLevel(guild, { level }, by) {
  await guild.setVerificationLevel(whole(level, 0, 4), inGuild(guild)`Changed by ${by.name}`);
}

export async function setPause(guild, { on }) {
  await guild.setIncidentActions({ invitesDisabledUntil: on ? new Date(Date.now() + HOUR) : null, dmsDisabledUntil: on ? new Date(Date.now() + HOUR) : null });
}

// One button that turns on sensible protection. What another bot already handles is left alone.
export async function secure(guild, by, ctx) {
  const skipped = [];
  if (guild.verificationLevel < 2) await guild.setVerificationLevel(2, inGuild(guild)`Secured by ${by.name}`);
  if (guild.explicitContentFilter < 2) await guild.setExplicitContentFilter(2, inGuild(guild)`Secured by ${by.name}`);
  for (const kind of Object.keys(DEFAULT)) setGuard(guild, { kind, on: true }, ctx);
  for (const feature of Object.keys(AUTOMOD).filter((k) => k !== 'words')) {
    try { await setAutomod(guild, { feature, on: true }, by, ctx); } catch (error) {
      if (!(error instanceof UserError)) throw error;
      skipped.push(feature);
    }
  }
  return { skipped };
}

const joins = new Map(); // guild id -> { list: [{ at, member }], until }

export async function onJoin(member, ctx) {
  const { settings } = ctx;
  const { guild, user } = member;
  const guard = readGuard(settings, guild.id);
  const t = inGuild(guild);
  const say = (text) => log(guild, settings, text);
  const who = `${user.username} (<@${user.id}>)`;

  if (user.bot) {
    if (!guard.bots.on || user.id === guild.client.user.id) return;
    await new Promise((resolve) => { setTimeout(resolve, 1500); }); // the audit log arrives a moment later
    const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 5 });
    const adder = logs.entries.find((e) => e.targetId === user.id)?.executorId ?? null;
    if (adder === guild.ownerId) return;
    await member.kick(t`Only the server owner may add bots`); noteDone(ctx, guild, 'guard');
    await say(adder ? t`🤖 I removed the bot ${who}. <@${adder}> added it, and only the owner may add bots.` : t`🤖 I removed the bot ${who}. I could not see who added it, and only the owner may add bots.`);
    return;
  }

  if (guard.raid.on) {
    const now = Date.now();
    const state = joins.get(guild.id) ?? { list: [], until: 0 };
    joins.set(guild.id, state);
    state.list = [...state.list.filter((j) => now - j.at < guard.raid.seconds * 1000), { at: now, member }];
    if (state.until > now) {
      if (guard.raid.kick) { await member.kick(t`Joined during a raid`).then(() => noteDone(ctx, guild, 'guard'), () => {}); return; }
    } else if (state.list.length >= guard.raid.count) {
      state.until = now + HOUR;
      const burst = state.list.map((j) => j.member);
      await setPause(guild, { on: true }).catch((e) => console.error('Could not pause invites:', e.message));
      if (guard.raid.kick) for (const m of burst) await m.kick(t`Joined during a raid`).then(() => noteDone(ctx, guild, 'guard'), () => {});
      const text = (w) => (guard.raid.kick ? w`🚨 Possible raid: ${burst.length} people joined **${guild.name}** within ${guard.raid.seconds} seconds. I paused invites for an hour and removed them.` : w`🚨 Possible raid: ${burst.length} people joined **${guild.name}** within ${guard.raid.seconds} seconds. I paused invites for an hour.`);
      await say(text(t));
      await guild.client.users.send(guild.ownerId, text(teller(langOfUser(guild.ownerId, guild)))).catch(() => {});
      if (guard.raid.kick) return;
    }
  }

  if (guard.age.on && Date.now() - user.createdTimestamp < guard.age.days * 24 * HOUR) {
    if (guard.age.kick) {
      await user.send(t`Your account is too new to join **${guild.name}**. Try again when it is at least ${guard.age.days} days old.`).catch(() => {});
      await member.kick(t`Account younger than ${guard.age.days} days`);
    } else await member.timeout(24 * HOUR, t`Account younger than ${guard.age.days} days`);
    noteDone(ctx, guild, 'guard');
    await say(guard.age.kick ? t`🌱 ${who} has an account younger than ${guard.age.days} days, so I removed them.` : t`🌱 ${who} has an account younger than ${guard.age.days} days, so I stopped them from talking for a day.`);
  }
}
export const canGuard = (guild) => guild.members.me.permissions.has(P.KickMembers);
