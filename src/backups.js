// Backups of a server's roles, channels, permissions and Haki settings. Messages and members are not part of them.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { ChannelType as T, PermissionFlagsBits as P, PermissionsBitField } from 'discord.js';
import { applyTemplate, VOICE } from './build.js';
import { createChannel, styleOf, TYPES } from './handlers.js';
import { saveMenu, setDesk } from './desk.js';
import { setDoor } from './door.js';
import { saveForm } from './forms.js';
import { inGuild } from './lang.js';
import { checkStyle, UserError } from './names.js';

const KEEP_AUTO = 40; // the newest automatic ones
const KEEP_DAYS = 14; // plus one a day
const KEEP_PINNED = 15; // made by hand, from a file, or before a big change
const QUIET = 10_000; // waits until a series of changes is over
const LONGEST = 60_000;
const KINDS = new Set([T.GuildCategory, ...Object.values(TYPES)]);
const ALL = PermissionsBitField.All;
const NOT_SAVED = new Set(['greeted', 'adopted', 'taken', 'tested', 'beta']); // what happened, not how the server is set up

const readRole = (guild) => (r) => ({
  id: r.id, name: r.name, color: r.hexColor === '#000000' ? '' : r.hexColor ?? '', hoist: r.hoist, mentionable: r.mentionable, managed: r.managed, everyone: r.id === guild.id, position: r.rawPosition ?? r.position, permissions: String(r.permissions.bitfield),
});
const readChannel = (c) => ({
  id: c.id, name: c.name, type: c.type, parentId: c.parentId ?? null, position: c.rawPosition, topic: c.topic ?? '', nsfw: c.nsfw ?? false, slowmode: c.rateLimitPerUser ?? 0,
  ...(VOICE.has(c.type) ? { bitrate: c.bitrate ?? 64_000, userLimit: c.userLimit ?? 0 } : {}),
  ...(c.type === T.GuildForum ? { tags: (c.availableTags ?? []).map((x) => ({ name: x.name, moderated: x.moderated, emoji: x.emoji ? { id: x.emoji.id, name: x.emoji.name } : null })) } : {}),
  access: [...c.permissionOverwrites.cache.values()].map((o) => ({ id: o.id, type: o.type, allow: String(o.allow.bitfield), deny: String(o.deny.bitfield) })).sort((a, b) => (a.id < b.id ? -1 : 1)),
});

export function take(guild, settings) {
  const own = settings.data[guild.id] ?? {};
  return {
    v: 1, guildId: guild.id, name: guild.name, level: guild.verificationLevel, filter: guild.explicitContentFilter,
    roles: [...guild.roles.cache.values()].map(readRole(guild)).sort((a, b) => b.position - a.position || (a.id < b.id ? -1 : 1)),
    channels: [...guild.channels.cache.values()].filter((c) => KINDS.has(c.type)).map(readChannel).sort((a, b) => a.position - b.position || (a.id < b.id ? -1 : 1)),
    havi: structuredClone(Object.fromEntries(Object.entries(own).filter(([k, v]) => !NOT_SAVED.has(k) && v !== undefined && v !== null))), // a copy, so later changes don't reach it
  };
}

// What changed between two backups, for the list in the dashboard.
export function difference(before, after) {
  const plain = ({ position, ...rest }) => JSON.stringify(rest);
  const part = (key) => {
    const old = new Map(before[key].map((x) => [x.id, x])); const now = new Map(after[key].map((x) => [x.id, x]));
    const added = after[key].filter((x) => !old.has(x.id)); const removed = before[key].filter((x) => !now.has(x.id));
    const changed = after[key].filter((x) => old.has(x.id) && plain(old.get(x.id)) !== plain(x));
    return Object.fromEntries(Object.entries({ added, removed, changed }).filter(([, l]) => l.length).map(([k, l]) => [k, { n: l.length, names: l.slice(0, 3).map((x) => x.name) }]));
  };
  const rest = ({ roles, channels, ...other }) => JSON.stringify(other);
  return { channels: part('channels'), roles: part('roles'), settings: rest(before) !== rest(after) };
}

const bits = (value) => {
  if (typeof value !== 'string' || !/^\d{1,20}$/.test(value)) throw new Error('bits');
  return String(BigInt(value) & ALL);
};
// Reads a backup file. Everything in it is checked, because anyone could have written it.
export function checkFile(raw) {
  try {
    const id = (x) => { if (typeof x !== 'string' || !/^\d{1,22}$/.test(x)) throw new Error('id'); return x; };
    const word = (x, max) => { if (typeof x !== 'string' || x.length > max) throw new Error('text'); return x; };
    const number = (x, max) => { if (!Number.isInteger(x) || x < 0 || x > max) throw new Error('number'); return x; };
    if (raw?.v !== 1 || !Array.isArray(raw.roles) || !Array.isArray(raw.channels) || raw.roles.length > 250 || raw.channels.length > 550) throw new Error('shape');
    const havi = {};
    if (raw.havi?.style !== undefined) havi.style = checkStyle(raw.havi.style);
    if (raw.havi?.logChannelId) havi.logChannelId = id(raw.havi.logChannelId);
    if (raw.havi?.groups) havi.groups = Object.fromEntries(Object.entries(raw.havi.groups).slice(0, 20).map(([k, l]) => { if (!/^[a-z]{1,20}$/.test(k)) throw new Error('group'); return [k, l.slice(0, 50).map(id)]; }));
    return {
      v: 1, guildId: id(raw.guildId), name: word(raw.name, 100), level: number(raw.level, 4), filter: number(raw.filter, 2), havi,
      roles: raw.roles.map((r) => ({ id: id(r.id), name: word(r.name, 100), color: r.color && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '', hoist: r.hoist === true, mentionable: r.mentionable === true, managed: r.managed === true, everyone: r.id === raw.guildId, position: number(r.position, 1000), permissions: bits(r.permissions) })),
      channels: raw.channels.map((c) => {
        if (!KINDS.has(c.type)) throw new Error('type');
        return {
          id: id(c.id), name: word(c.name, 100), type: c.type, parentId: c.parentId ? id(c.parentId) : null, position: number(c.position, 5000), topic: word(c.topic, 4096), nsfw: c.nsfw === true, slowmode: number(c.slowmode, 21_600),
          ...(VOICE.has(c.type) ? { bitrate: number(c.bitrate, 384_000), userLimit: number(c.userLimit, 10_000) } : {}),
          ...(c.type === T.GuildForum ? { tags: (c.tags ?? []).slice(0, 20).map((x) => ({ name: word(x.name, 50), moderated: x.moderated === true, emoji: x.emoji ? { id: x.emoji.id ? id(x.emoji.id) : null, name: x.emoji.name ? word(x.emoji.name, 50) : null } : null })) } : {}),
          access: c.access.slice(0, 200).map((o) => ({ id: id(o.id), type: o.type === 1 ? 1 : 0, allow: bits(o.allow), deny: bits(o.deny) })),
        };
      }),
    };
  } catch { throw new UserError('That is not a Haki backup file.', 'bad_file'); }
}

export class Backups {
  constructor(dir, settings) { this.dir = dir; this.settings = settings; this.lists = new Map(); this.waiting = new Map(); this.jobs = new Map(); }
  file(guildId) { return path.join(this.dir, `${guildId}.json`); }
  all(guildId) {
    if (!this.lists.has(guildId)) {
      let list = [];
      try { if (fs.existsSync(this.file(guildId))) list = JSON.parse(fs.readFileSync(this.file(guildId), 'utf8')); } catch (e) { console.error('Could not read the backups:', e.message); fs.renameSync(this.file(guildId), `${this.file(guildId)}.broken`); }
      this.lists.set(guildId, list);
    }
    return this.lists.get(guildId);
  }
  save(guildId, list) {
    this.lists.set(guildId, list);
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(`${this.file(guildId)}.tmp`, JSON.stringify(list));
    fs.renameSync(`${this.file(guildId)}.tmp`, this.file(guildId));
  }
  // For the dashboard: newest first, without the contents.
  list(guildId) { return this.all(guildId).map(({ data, ...info }) => ({ ...info, channels: data.channels.filter((c) => c.type !== T.GuildCategory).length, roles: data.roles.length - 1 })).reverse(); }
  get(guildId, id) {
    const found = this.all(guildId).find((b) => b.id === id);
    if (!found) throw new UserError('That backup no longer exists.', 'gone');
    return found;
  }
  // kind: auto, hand, file, or before (made ahead of a rebuild or a restore)
  add(guild, kind, by = null, data = take(guild, this.settings)) {
    const list = this.all(guild.id); const last = list.at(-1);
    const entry = { id: crypto.randomBytes(8).toString('hex'), at: Date.now(), kind, by, change: last && kind !== 'file' && JSON.stringify(last.data) !== JSON.stringify(data) ? difference(last.data, data) : null, data };
    this.save(guild.id, this.prune([...list, entry]));
    return entry;
  }
  prune(list) {
    const pinned = list.filter((b) => b.kind !== 'auto').slice(-KEEP_PINNED); const auto = list.filter((b) => b.kind === 'auto');
    const days = new Map(auto.filter((b) => b.at > Date.now() - KEEP_DAYS * 86_400_000).map((b) => [new Date(b.at).toISOString().slice(0, 10), b]));
    const keep = new Set([...pinned, ...auto.slice(-KEEP_AUTO), ...days.values()]);
    return list.filter((b) => keep.has(b));
  }
  remove(guildId, id) { this.get(guildId, id); this.save(guildId, this.all(guildId).filter((b) => b.id !== id)); }
  // Saves the server if it is no longer the same as in the last backup.
  check(guild) {
    clearTimeout(this.waiting.get(guild.id)?.timer); this.waiting.delete(guild.id);
    if (guild.available === false || this.running(guild.id)) return null;
    const data = take(guild, this.settings);
    const last = this.all(guild.id).filter((b) => b.kind !== 'file').at(-1);
    return last && JSON.stringify(last.data) === JSON.stringify(data) ? null : this.add(guild, 'auto', null, data);
  }
  // Called at every change.
  touch(guild) {
    if (!guild || this.running(guild.id)) return;
    const now = this.waiting.get(guild.id) ?? { since: Date.now() };
    clearTimeout(now.timer);
    now.timer = setTimeout(() => { try { this.check(guild); } catch (e) { console.error('Could not make a backup:', e.message); } }, Math.max(0, Math.min(QUIET, now.since + LONGEST - Date.now())));
    now.timer.unref?.();
    this.waiting.set(guild.id, now);
  }
  pause(guildId) { clearTimeout(this.waiting.get(guildId)?.timer); this.waiting.delete(guildId); }
  forget(guildId) {
    clearTimeout(this.waiting.get(guildId)?.timer); this.waiting.delete(guildId); this.lists.delete(guildId); this.jobs.delete(guildId);
    fs.rmSync(this.file(guildId), { force: true });
  }
  saved() { try { return fs.readdirSync(this.dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5)); } catch { return []; } }

  // Long work runs in the background, and the dashboard shows how far it is.
  running(guildId) { return this.jobs.get(guildId)?.finished === false; }
  job(guildId) { const j = this.jobs.get(guildId); return j && (!j.finished || Date.now() - j.at < 10 * 60_000) ? j : null; }
  start(guild, kind, work) {
    if (this.running(guild.id)) throw new UserError('I am already working on this server.', 'busy');
    const job = { kind, done: 0, total: 0, finished: false, at: Date.now(), result: null };
    this.jobs.set(guild.id, job);
    return work(job).then((result) => { job.result = result; }, (error) => { console.error(error); job.result = { error: true }; })
      .finally(() => { job.finished = true; job.at = Date.now(); try { this.check(guild); } catch (e) { console.error('Could not make a backup:', e.message); } });
  }
}

// Finds what is still there: first by id, then by name, because something restored earlier has a new id.
function match(old, live, same) {
  const map = new Map(); const used = new Set();
  for (const x of old) { const hit = live.get(x.id); if (hit) { map.set(x.id, hit); used.add(hit.id); } }
  for (const x of old) if (!map.has(x.id)) { const hit = live.find((l) => !used.has(l.id) && same(x, l)); if (hit) { map.set(x.id, hit); used.add(hit.id); } }
  return map;
}
function pairs(guild, snap) {
  const roles = match(snap.roles.filter((r) => r.id !== snap.guildId), guild.roles.cache.filter((r) => r.id !== guild.id), (a, b) => a.name === b.name && a.managed === b.managed);
  roles.set(snap.guildId, guild.roles.everyone);
  const cats = match(snap.channels.filter((c) => c.type === T.GuildCategory), guild.channels.cache.filter((c) => c.type === T.GuildCategory), (a, b) => a.name === b.name);
  const rest = match(snap.channels.filter((c) => c.type !== T.GuildCategory), guild.channels.cache.filter((c) => KINDS.has(c.type) && c.type !== T.GuildCategory), (a, b) => a.name === b.name && a.type === b.type && (a.parentId ? cats.get(a.parentId)?.id ?? 'new' : null) === (b.parentId ?? null));
  return { roles, channels: new Map([...cats, ...rest]) };
}
const roleChanges = (r, live) => ({
  ...(r.name !== live.name && !r.everyone ? { name: r.name } : {}), ...(!r.everyone && r.color !== (live.hexColor === '#000000' ? '' : live.hexColor ?? '') ? { colors: { primaryColor: r.color || 0 } } : {}),
  ...(!r.everyone && r.hoist !== live.hoist ? { hoist: r.hoist } : {}), ...(!r.everyone && r.mentionable !== live.mentionable ? { mentionable: r.mentionable } : {}), ...(BigInt(r.permissions) !== live.permissions.bitfield ? { permissions: BigInt(r.permissions) } : {}),
});
// Permissions of roles that can't come back, such as those of a bot that left, are dropped.
const accessFor = (guild, snap, c, roles) => c.access.map((o) => {
  const id = o.type === 1 ? (snap.guildId === guild.id ? o.id : null) : roles.get(o.id)?.id;
  return id && { id, type: o.type, allow: BigInt(o.allow), deny: BigInt(o.deny) };
}).filter(Boolean);
const accessKey = (list) => JSON.stringify(list.map((o) => [o.id, o.type, String(o.allow), String(o.deny)]).sort());
function channelOptions(guild, c, type) {
  const voice = VOICE.has(type);
  return { nsfw: c.nsfw, ...(type === T.GuildAnnouncement ? {} : { rateLimitPerUser: c.slowmode }), ...(voice ? { bitrate: Math.min(c.bitrate ?? 64_000, guild.maximumBitrate ?? 96_000), userLimit: c.userLimit ?? 0 } : { topic: c.topic || null }) };
}
function channelChanges(guild, snap, c, live, map) {
  const parent = c.parentId ? map.channels.get(c.parentId)?.id ?? null : null;
  const access = accessFor(guild, snap, c, map.roles);
  const now = readChannel(live); const options = c.type === T.GuildCategory ? {} : channelOptions(guild, c, live.type);
  const old = channelOptions(guild, now, live.type);
  return {
    ...(c.name !== live.name ? { name: c.name } : {}), ...Object.fromEntries(Object.entries(options).filter(([k, v]) => v !== old[k])),
    ...(c.type !== T.GuildCategory && parent !== now.parentId ? { parent, lockPermissions: false } : {}),
    ...(accessKey(access) !== accessKey(now.access.map((o) => ({ ...o, allow: BigInt(o.allow), deny: BigInt(o.deny) }))) ? { permissionOverwrites: access } : {}),
  };
}

// What a restore would do, before anyone agrees to it.
export function preview(guild, snap) {
  const map = pairs(guild, snap); const { channels, roles } = map;
  const count = (list, test) => list.filter(test).length;
  return {
    newChannels: count(snap.channels, (c) => !channels.has(c.id)), newRoles: count(snap.roles, (r) => !r.managed && !roles.has(r.id)),
    changed: count(snap.channels, (c) => channels.has(c.id) && Object.keys(channelChanges(guild, snap, c, channels.get(c.id), map)).length) + count(snap.roles, (r) => !r.managed && roles.has(r.id) && Object.keys(roleChanges(r, roles.get(r.id))).length),
    extra: guild.channels.cache.filter((c) => KINDS.has(c.type)).size - channels.size,
  };
}

// Settings name channels and roles by id. What was made again has a new one.
const renamed = (x, ids) => (typeof x === 'string' ? ids.get(x) ?? x : Array.isArray(x) ? x.map((y) => renamed(y, ids)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [ids.get(k) ?? k, renamed(v, ids)])) : x);
async function restoreSettings(guild, snap, ctx, by, { roles, channels }, result, open) {
  const { settings } = ctx; const { logChannelId, groups, ...others } = snap.havi;
  const ids = new Map([...roles, ...channels].map(([old, live]) => [old, live.id]));
  const own = { ...settings.data[guild.id], ...renamed(structuredClone(others), ids) };
  if (logChannelId && channels.has(logChannelId)) own.logChannelId = ids.get(logChannelId);
  if (groups) own.groups = Object.fromEntries(Object.entries(groups).map(([k, list]) => [k, list.map((id) => roles.get(id)?.id).filter(Boolean)]));
  const door = own.door; const doorOn = Boolean(others.door && (door.captcha || door.accept));
  if (doorOn && open) own.door = { ...door, captcha: false, accept: false, adding: null };
  settings.data[guild.id] = own; settings.save();
  const again = { ...ctx, by }; const t = inGuild(guild);
  const step = async (name, work) => { try { await work(); } catch (error) { console.error(`Could not restore ${name}:`, error.message); result.failed.push(name); } };
  if (doorOn) await step(t`The entrance`, () => setDoor(guild, { captcha: door.captcha === true, accept: door.accept === true }, again));
  // The messages with buttons went away with their channel.
  const lost = (old) => old && ids.has(old) && ids.get(old) !== old;
  if (others.desk?.on && lost(others.desk.channelId)) await step(t`Member tickets`, () => setDesk(guild, own.desk, again));
  for (const [n, menu] of (others.menus ?? []).entries()) if (lost(menu.channelId)) await step(menu.title, () => saveMenu(guild, own.menus[n], again));
  for (const [n, form] of (others.forms ?? []).entries()) if (lost(form.channelId)) await step(form.title, () => saveForm(guild, own.forms[n], again));
}

// Puts back what is missing or different. It never deletes anything.
export async function restore(guild, snap, ctx, by, job) {
  const { settings } = ctx;
  const reason = inGuild(guild)`Backup restored by ${by.name}`;
  const map = pairs(guild, snap); const { roles, channels } = map;
  const result = { made: 0, changed: 0, failed: [] };
  // An entrance that comes back must not lock out who is here. So the server stays open until the end, when Haki sets the entrance up again.
  const doorBack = Boolean(snap.guildId === guild.id && (snap.havi.door?.captcha || snap.havi.door?.accept)); const open = guild.roles.everyone.permissions.has(P.ViewChannel);
  if (doorBack && open) snap = { ...snap, roles: snap.roles.map((r) => (r.everyone ? { ...r, permissions: String(BigInt(r.permissions) | P.ViewChannel) } : r)) };
  const step = async (name, work) => { try { await work(); } catch (error) { console.error(`Could not restore ${name}:`, error.message); result.failed.push(name); } job.done += 1; };
  job.total = snap.roles.length + snap.channels.length;
  for (const r of snap.roles) await step(r.name, async () => {
    const live = roles.get(r.id);
    if (r.managed) return;
    if (!live) { roles.set(r.id, await guild.roles.create({ name: r.name, colors: { primaryColor: r.color || 0 }, hoist: r.hoist, mentionable: r.mentionable, permissions: BigInt(r.permissions), reason })); result.made += 1; return; }
    const changes = roleChanges(r, live);
    if (!Object.keys(changes).length) return;
    if (r.everyone) await live.setPermissions(changes.permissions, reason);
    else { if (!live.editable) throw new Error('the role is above mine'); await live.edit({ ...changes, reason }); }
    result.changed += 1;
  });
  // The roles swap places among themselves, so none moves past a role that Haki can't touch.
  try {
    const mine = snap.roles.filter((r) => !r.everyone).sort((a, b) => a.position - b.position).map((r) => roles.get(r.id)).filter((r) => r && r.editable && !r.managed);
    const places = mine.map((r) => r.position).sort((a, b) => a - b);
    if (new Set(places).size === places.length && mine.some((r, i) => r.position !== places[i])) await guild.roles.setPositions(mine.map((r, i) => ({ role: r.id, position: places[i] })));
  } catch (error) { console.error('Could not order the roles:', error.message); }
  const community = guild.features.includes('COMMUNITY');
  const typeOf = (type) => (community ? type : { [T.GuildAnnouncement]: T.GuildText, [T.GuildForum]: T.GuildText, [T.GuildStageVoice]: T.GuildVoice }[type] ?? type);
  const isCategory = (c) => c.type === T.GuildCategory;
  for (const c of [...snap.channels.filter(isCategory), ...snap.channels.filter((x) => !isCategory(x))]) await step(c.name, async () => {
    const live = channels.get(c.id);
    if (live) {
      const changes = channelChanges(guild, snap, c, live, map);
      if (Object.keys(changes).length) { await live.edit({ ...changes, reason }); result.changed += 1; }
      return;
    }
    const type = typeOf(c.type);
    channels.set(c.id, await guild.channels.create({
      name: c.name, type, permissionOverwrites: accessFor(guild, snap, c, roles), reason,
      ...(isCategory(c) ? {} : { parent: channels.get(c.parentId)?.id, ...channelOptions(guild, c, type) }), ...(type === T.GuildForum && c.tags?.length ? { availableTags: c.tags } : {}),
    }));
    result.made += 1;
  });
  try {
    const list = snap.channels.filter((c) => channels.has(c.id));
    if (list.some((c) => channels.get(c.id).rawPosition !== c.position)) await guild.channels.setPositions(list.map((c) => ({ channel: channels.get(c.id).id, position: c.position })));
  } catch (error) { console.error('Could not order the channels:', error.message); }
  if (snap.guildId === guild.id) {
    for (const [now, wanted, set] of [[guild.verificationLevel, snap.level, 'setVerificationLevel'], [guild.explicitContentFilter, snap.filter, 'setExplicitContentFilter']]) if (now !== wanted) await guild[set](wanted, reason).catch((e) => { console.error(e.message); result.failed.push(set === 'setVerificationLevel' ? inGuild(guild)`Verification level` : inGuild(guild)`Content filter`); });
  }
  await restoreSettings(guild, snap, ctx, by, map, result, open);
  return { ...result, failed: result.failed.length, names: result.failed.slice(0, 5) };
}

// Deletes every channel and category, then builds the chosen setup. The caller has made a backup first.
export async function rebuild(guild, { template, lang }, { settings, store }, by, job) {
  const reason = inGuild(guild)`Server rebuilt by ${by.name}`;
  const old = [...guild.channels.cache.values()].filter((c) => KINDS.has(c.type)).sort((a, b) => Number(a.type === T.GuildCategory) - Number(b.type === T.GuildCategory));
  // A Community server must keep its rules and updates channels.
  const needed = new Set([guild.rulesChannelId, guild.publicUpdatesChannelId].filter(Boolean));
  job.total = old.length + 1;
  const kept = [];
  for (const c of old) {
    if (needed.has(c.id)) kept.push(c.name);
    else try { await c.delete(reason); store.remove(c.id); } catch (error) { if (error.code !== 10003) { console.error(`Could not delete ${c.name}:`, error.message); kept.push(c.name); } }
    job.done += 1;
  }
  const own = settings.data[guild.id];
  if (own?.logChannelId && !guild.channels.cache.has(own.logChannelId)) { own.logChannelId = null; settings.save(); }
  const style = styleOf(guild, settings);
  const plain = () => createChannel(guild, { emoji: '💬', name: lang === 'fr' ? 'général' : 'general', type: TYPES.text, reason, style });
  let made = { roles: 0, categories: 0, channels: 1 };
  if (template === 'empty') await plain();
  else try { made = await applyTemplate(guild, { template, lang }, by, style); } catch (error) { if (!guild.channels.cache.some((c) => c.type === T.GuildText)) await plain(); throw error; }
  job.done += 1;
  return { deleted: old.length - kept.length, kept: kept.length, names: kept.slice(0, 5), built: made.channels };
}
