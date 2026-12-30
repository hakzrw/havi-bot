// What Haki did by itself lately, for the home page of the dashboard. It holds no names of people.
const KEEP = 2 * 86_400_000; const MOST = 60;
// kind: 'closed' (a temporary channel), 'guard' (someone stopped at the door) or 'posted' (a planned message). what: the name of the channel.
export function noteDone(ctx, guild, kind, what = null) {
  const life = ctx.life?.data[guild.id]; if (!life) return;
  life.done = [{ at: Date.now(), kind, ...(what ? { what } : {}) }, ...readDone(life)].slice(0, MOST); ctx.life.save();
}
export const readDone = (life) => (life.done ?? []).filter((x) => x.at > Date.now() - KEEP);
