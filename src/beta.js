// Servers that test Haki early. The team marks them, their problems come first, and their admins get a short list of things to try.
import { UserError } from './names.js';

// test and feedback are ticked by Haki when they happen. People tick the others once they saw them work.
export const TASKS = ['test', 'welcome', 'levels', 'ticket', 'temp', 'feedback'];
const BY_HAND = new Set(['welcome', 'levels', 'ticket', 'temp']);
export const VIA = 'feedback'; // tickets that came from /feedback

export const isBeta = (settings, guildId) => Boolean(guildId && settings.data[guildId]?.beta);
const set = (settings, guildId, beta) => { settings.data[guildId] = { ...settings.data[guildId], beta }; settings.save(); };
export function markBeta(settings, guildId, on) {
  const { beta, ...rest } = settings.data[guildId] ?? {};
  if (on === true) { if (!beta) set(settings, guildId, { at: Date.now(), done: {} }); return !beta; }
  if (beta) { settings.data[guildId] = rest; settings.save(); }
  return Boolean(beta);
}
// The list of one server, or null when it is no beta server.
export function readBeta(ctx, guildId) {
  const own = ctx.settings.data[guildId]; if (!own?.beta) return null;
  const done = (id) => (BY_HAND.has(id) ? Boolean(own.beta.done[id]) : id === 'test' ? own.tested?.at >= own.beta.at : Boolean(own.beta.said));
  return TASKS.map((id) => ({ id, done: done(id), byHand: BY_HAND.has(id) }));
}
export const progressOf = (ctx, guildId) => { const list = readBeta(ctx, guildId); return list && { done: list.filter((x) => x.done).length, of: list.length }; };
export function tryTask(guild, { task, done }, { settings }) {
  const beta = settings.data[guild.id]?.beta;
  if (!beta || !BY_HAND.has(task)) throw new UserError('Unknown choice.');
  const { [task]: _, ...rest } = beta.done;
  set(settings, guild.id, { ...beta, done: done === true ? { ...rest, [task]: Date.now() } : rest });
}
// Remembered here, because finished tickets go after a while.
export function saidSomething(settings, guildId) { const beta = settings.data[guildId]?.beta; if (beta && !beta.said) set(settings, guildId, { ...beta, said: Date.now() }); }
