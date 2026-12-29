// The Haki team at work: who is on shift, who gets which ticket, their chat and the files in it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Calls } from './calls.js';
import { UserError } from './names.js';

export const SHIFTS = ['available', 'busy', 'meeting', 'break', 'away', 'off'];
const QUIET = 10 * 60_000; // without the page open, someone counts as away
const LONG = 12 * 3_600_000; // and later as off shift
const MAX_TICKETS = 8; // that Haki gives to one person by itself
const MAX_CHAT = 500; // messages in one room
const SHOWN = 100;
const MAX_FILE = 25_000_000;
const MAX_ALL = 300_000_000;
const MAX_FILES = 10; // in one message
const TYPES = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
};
const NEVER = new Set(['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'hta', 'ps1', 'jar', 'lnk', 'reg', 'cpl', 'dll', 'app', 'apk', 'dmg', 'sh']);
const endOf = (name) => name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1] ?? '';
const clean = (value, max, needed = true) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && needed) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};

export class Team {
  // file: a JsonFile with { chat, next, shifts, seen, files, auto }
  constructor(file, support, ctx) {
    this.file = file; this.support = support; this.ctx = ctx; this.calls = new Calls(this); this.dir = path.join(path.dirname(file.file), 'files');
    file.data = { chat: [], next: 1, shifts: {}, seen: {}, files: {}, auto: true, ...file.data };
    // The chat was kept with the tickets before 3.21.
    const old = support.data.chat;
    if (old?.length && !this.data.chat.length) { this.data.chat = old.map((x) => ({ room: 'team', ...x })); this.data.next = support.data.nextChat; file.save(); support.data.chat = []; support.file.save(); }
  }
  get data() { return this.file.data; }
  check(userId) { if (!this.support.isDev(userId)) throw new UserError('Only the team can do that.', 'gone'); }

  // Shifts
  shift(userId) {
    const own = Object.hasOwn(this.data.shifts, userId) ? this.data.shifts[userId] : null;
    if (!own || own.status === 'off') return { status: 'off', at: own?.at ?? null };
    const quiet = Date.now() - Math.max(own.seen ?? 0, own.at);
    if (quiet > LONG) return { status: 'off', at: own.at };
    if (this.calls.busy(userId)) return { status: 'meeting', at: own.at };
    return { status: quiet > QUIET && own.status !== 'meeting' ? 'away' : own.status, at: own.at };
  }
  // Called whenever someone's page asks for news.
  here(userId) {
    const own = Object.hasOwn(this.data.shifts, userId) ? this.data.shifts[userId] : null;
    if (!own || own.status === 'off') return;
    const before = this.shift(userId).status;
    if (before === 'off') { this.setShift({ id: userId }, { status: 'off' }); return; }
    own.seen = Date.now(); this.file.soon();
    if (before === 'away' && own.status === 'available') this.share();
  }
  setShift(user, { status }) {
    this.check(user.id);
    if (!SHIFTS.includes(status)) throw new UserError('Pick a status from the list.');
    this.data.shifts[user.id] = { status, at: Date.now(), seen: Date.now() };
    this.file.save();
    if (status === 'off') this.giveBack(user.id);
    this.share();
    return {};
  }
  // Tickets that nobody started go to someone else.
  giveBack(userId, all = false) {
    for (const x of this.support.data.tickets) if (x.assignee === userId && (all || x.status === 'open')) x.assignee = null;
    this.support.save();
  }
  leave(userId) { this.calls.leave(userId); delete this.data.shifts[userId]; delete this.data.seen[userId]; this.file.save(); this.giveBack(userId, true); this.share(); }
  load(userId) { return this.support.data.tickets.filter((x) => x.assignee === userId && !['resolved', 'closed'].includes(x.status)).length; }
  // Never the person who runs Haki: they choose their own tickets.
  // The available person with the fewest tickets, and among those the one who waited longest.
  pick(ticket) {
    return this.support.team().filter((id) => !this.support.ctx.managers.isOperator(id) && id !== ticket.userId && this.shift(id).status === 'available' && this.load(id) < MAX_TICKETS)
      .map((id) => [this.load(id), this.data.shifts[id].given ?? 0, id]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2] ?? null;
  }
  // Gives open tickets that nobody has to whoever is available.
  share() {
    // Before 3.24, the person who runs Haki got tickets too.
    if (!this.data.bossFree && this.support.ctx.managers.operatorId()) { this.data.bossFree = true; for (const x of this.support.data.tickets) if (x.status === 'open' && this.support.ctx.managers.isOperator(x.assignee)) x.assignee = null; this.support.save(); this.file.save(); }
    if (!this.data.auto) return;
    for (const x of this.support.data.tickets) {
      if (x.assignee || x.status !== 'open') continue;
      const id = this.pick(x);
      if (!id) continue;
      this.data.shifts[id].given = Date.now();
      this.support.give(x, id);
    }
    this.file.save();
  }
  setAuto(on) { this.data.auto = on === true; this.file.save(); this.share(); }

  // The chat. `team` is for everyone, `dm:a:b` for two people.
  static between(a, b) { return `dm:${[a, b].sort().join(':')}`; }
  inRoom(userId, room) { return this.support.isDev(userId) && (room === 'team' || (/^dm:\d+:\d+$/.test(room) && room.slice(3).split(':').includes(userId) && room.slice(3).split(':').every((id) => this.support.onTeam(id)))); }
  say(user, { text, room = 'team', files = [], kind, title, ticket }) {
    if (!this.inRoom(user.id, String(room))) throw new UserError('Only the team can write here.', 'gone');
    if (!Array.isArray(files) || files.length > MAX_FILES) throw new UserError('Too many files at once.', 'many_files');
    const about = ticket === undefined || ticket === null ? null : this.support.find(ticket, user.id).id;
    const head = kind === 'note' ? clean(title, 80) : null;
    const message = clean(text, kind === 'note' ? 4000 : 2000, !files.length && !about);
    return this.post(user, { room, text: message, files, ticket: about, ...(head ? { kind: 'note', head } : about ? { kind: 'ticket' } : kind === 'voice' && files.length === 1 ? { kind: 'voice' } : {}) });
  }
  post(user, { room, files, ...rest }, tell = true) {
    const ids = this.attach(user.id, files, room); const { name, title } = this.support.staff(user);
    const entry = { id: this.data.next, room, userId: user.id, by: name, title, at: Date.now(), ...rest, files: ids };
    this.data.next += 1;
    this.data.chat.push(entry);
    const own = this.data.chat.filter((x) => x.room === room);
    for (const old of own.slice(0, Math.max(0, own.length - MAX_CHAT))) this.drop(old);
    this.heard(user, { room }, false);
    this.file.save();
    if (!tell) return { id: entry.id };
    const to = room === 'team' ? this.support.team(user.id) : room.slice(3).split(':').filter((id) => id !== user.id);
    this.support.notice(to, room === 'team' ? 'team_message' : 'team_direct', { name, room });
    return { id: entry.id };
  }
  drop(entry) { for (const id of entry.files ?? []) this.erase(id); this.data.chat = this.data.chat.filter((x) => x !== entry); }
  // People delete their own messages. The person who runs Haki can delete any in the team's room.
  unsay(user, { id }) {
    this.check(user.id);
    const entry = this.data.chat.find((x) => x.id === id && this.inRoom(user.id, x.room));
    if (entry && (entry.userId === user.id || (entry.room === 'team' && this.support.isBoss(user.id)))) { this.drop(entry); this.file.save(); }
    return {};
  }
  heard(user, { room }, save = true) {
    if (!this.inRoom(user.id, String(room))) return {};
    const last = this.data.chat.findLast((x) => x.room === room)?.id ?? 0;
    this.data.seen[user.id] = { ...this.data.seen[user.id], [room]: last };
    if (save) this.file.save();
    this.ctx.feed?.read(user.id, { room });
    return {};
  }
  fresh(userId, room) { const seen = this.data.seen[userId]?.[room] ?? 0; return this.data.chat.filter((x) => x.room === room && x.id > seen && x.userId !== userId).length; }
  rooms(userId) { return ['team', ...this.support.team(userId).map((id) => Team.between(userId, id))]; }
  unread(userId) { return this.support.isDev(userId) ? this.rooms(userId).reduce((n, room) => n + this.fresh(userId, room), 0) : 0; }
  chat(userId, room) {
    if (!this.inRoom(userId, room)) return [];
    return this.data.chat.filter((x) => x.room === room).slice(-SHOWN).map(({ userId: by, files, room: _, ...x }) => ({ ...x, by: this.support.staffName(by) ?? x.by, who: by, mine: by === userId, files: this.about(files) }));
  }
  // Everyone on the team, as the others see them.
  people(userId) {
    return this.support.team().map((id) => {
      const user = this.support.client.users?.cache?.get(id); const { name, title } = this.support.staff({ id, name: user?.displayName ?? user?.username }); const room = Team.between(userId, id);
      const last = id === userId ? null : this.data.chat.findLast((x) => x.room === room);
      return { id, name, title, me: id === userId, boss: this.support.ctx.managers.isOperator(id), avatar: user?.displayAvatarURL?.({ size: 64, extension: 'png' }) ?? null, ...this.shift(id), tickets: this.load(id), ...(id === userId ? {} : { room, fresh: this.fresh(userId, room), last: last ? { mine: last.userId === userId, kind: last.kind ?? null, text: (last.head ?? last.text ?? '').slice(0, 60), at: last.at } : null }) };
    });
  }

  // Files
  kindOf(name) { return TYPES[endOf(name)]?.split('/')[0] ?? 'file'; }
  about(ids) { return (ids ?? []).filter((id) => Object.hasOwn(this.data.files, id)).map((id) => { const f = this.data.files[id]; return { id, name: f.name, size: f.size, kind: this.kindOf(f.name) }; }); }
  pathOf(id) { return path.join(this.dir, id); }
  erase(id) { if (!Object.hasOwn(this.data.files, id)) return; delete this.data.files[id]; fs.rm(this.pathOf(id), { force: true }, () => {}); }
  async upload(user, name, stream) {
    this.check(user.id);
    const label = String(name ?? '').replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').trim().slice(-120) || 'file';
    if (NEVER.has(endOf(label))) throw new UserError('Programs cannot be shared here.', 'bad_type');
    // Files that never made it into a message
    for (const [id, f] of Object.entries(this.data.files)) if (!f.room && f.at < Date.now() - 3_600_000) this.erase(id);
    const used = Object.values(this.data.files).reduce((n, f) => n + f.size, 0);
    const id = crypto.randomBytes(16).toString('hex'); let size = 0;
    fs.mkdirSync(this.dir, { recursive: true });
    const out = fs.createWriteStream(this.pathOf(id), { mode: 0o600 });
    try {
      const failed = new Promise((_, reject) => { out.once('error', reject); }); failed.catch(() => {});
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > MAX_FILE) throw new UserError('That file is larger than 25 MB.', 'big_file');
        if (used + size > MAX_ALL) throw new UserError('The storage for files is full. Delete some messages with files first.', 'files_full');
        if (!out.write(chunk)) await Promise.race([new Promise((r) => { out.once('drain', r); }), failed]);
      }
      if (!size) throw new UserError('That file is empty.', 'empty_file');
      await Promise.race([new Promise((r) => { out.end(r); }), failed]);
    } catch (error) { out.destroy(); fs.rm(this.pathOf(id), { force: true }, () => {}); throw error; }
    this.data.files[id] = { name: label, size, by: user.id, at: Date.now(), room: null };
    this.file.save();
    return this.about([id])[0];
  }
  // Puts someone's own uploads in a room.
  attach(userId, ids, room) {
    const own = [...new Set(ids.map(String))];
    for (const id of own) { const f = Object.hasOwn(this.data.files, id) ? this.data.files[id] : null; if (!f || f.by !== userId || f.room) throw new UserError('That file is no longer here. Add it again.', 'no_file'); }
    for (const id of own) this.data.files[id].room = room;
    return own;
  }
  open(userId, id) {
    const f = Object.hasOwn(this.data.files, id) ? this.data.files[id] : null;
    if (!f || !this.support.isDev(userId) || !(f.room ? this.inRoom(userId, f.room) : f.by === userId) || !fs.existsSync(this.pathOf(id))) return null;
    return { path: this.pathOf(id), name: f.name, size: f.size, type: TYPES[endOf(f.name)] ?? 'application/octet-stream', inline: Object.hasOwn(TYPES, endOf(f.name)) };
  }
}
