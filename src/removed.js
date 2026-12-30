// When Haki is removed from a server, by accident or on purpose, it keeps what it knew for a while. If it comes back, everything is as before.
export const KEEP_DAYS = 30;

export function sortRemoved(ctx, here, now = Date.now()) {
  const { data } = ctx.settings; const marks = data._removed ?? {}; const isServer = (id) => /^\d+$/.test(id);
  const known = new Set([...Object.keys(data), ...Object.keys(ctx.life.data), ...ctx.cases.data.map((c) => c.guildId), ...ctx.backups.saved(), ...(ctx.portal?.servers() ?? [])].filter(isServer));
  const over = [];
  data._removed = {};
  for (const id of known) if (!here(id)) {
    const since = marks[id] ?? now;
    if (now - since >= KEEP_DAYS * 86_400_000) { over.push(id); continue; }
    data._removed[id] = since; ctx.backups.pause(id);
    if (data[id]) delete data[id].greeted; // so the owner hears from Haki if it returns
  }
  for (const id of over) { delete data[id]; delete ctx.life.data[id]; ctx.backups.forget(id); ctx.portal?.forget(id); }
  if (over.length) { const gone = new Set(over); ctx.cases.data = ctx.cases.data.filter((c) => !gone.has(c.guildId)); ctx.cases.save(); }
  // Keys to other accounts and the team's access end at once.
  const links = Object.keys(ctx.tiktok.data).filter((id) => !here(id));
  if (links.length) { for (const id of links) delete ctx.tiktok.data[id]; ctx.tiktok.save(); }
  ctx.support?.forget(here);
  ctx.life.save(); ctx.settings.save();
  return over;
}
