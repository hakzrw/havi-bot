// The Haki team at work: who is on shift, who gets which ticket, and the files they share. Their chat is in team-chat.js.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UserError } from './names.js';
import { TeamChat } from './team-chat.js';

export const SHIFTS = ['available', 'busy', 'meeting', 'break', 'away', 'off'];
const BREAKS = [15, 30, 45, 60]; // minutes after which someone can be reminded of their break
const HERE = 60_000; // the page asks for news every few seconds, so after this it is closed or hidden
const WORDS = 40; // letters in a status someone writes
const QUIET = 10 * 60_000; // without the page open, someone counts as away
const LONG = 12 * 3_600_000; // and later as off shift
const MAX_TICKETS = 8; // that Haki gives to one person by itself
const MAX_FILE = 25_000_000;
const MAX_ALL = 5_000_000_000; // never more, because storage costs money
const SPARE = 150_000_000; // stays free for settings, backups and tickets
const FILE_DAYS = 90; // after that a file goes, unless its message is pinned
const TYPES = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', weba: 'audio/webm',
  mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
};
const NEVER = new Set(['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'hta', 'ps1', 'jar', 'lnk', 'reg', 'cpl', 'dll', 'app', 'apk', 'dmg', 'sh']);
const endOf = (name) => name.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1] ?? '';

export class Team extends TeamChat {
  check(userId) { if (!this.support.isDev(userId)) throw new UserError('Only the team can do that.', 'gone'); }

  // Shifts. `since` is when the status that the team sees began, for the clock next to it.
  shift(userId) {
    const own = Object.hasOwn(this.data.shifts, userId) ? this.data.shifts[userId] : null;
    const words = own?.words ? { words: own.words } : {};
    if (!own || own.status === 'off') return { status: 'off', at: own?.at ?? null, ...words };
    const quiet = Date.now() - Math.max(own.seen ?? 0, own.at);
    if (quiet > LONG) return { status: 'off', at: own.at };
    if (this.calls.busy(userId)) return { status: 'meeting', at: own.at, since: own.status === 'meeting' ? own.at : this.calls.from(userId) };
    const status = quiet > QUIET && own.status !== 'meeting' ? 'away' : own.status;
    // "Lunch" still says it all when the page is closed. "Ask me anything" doesn't.
    const said = { ...(status === own.status || own.status !== 'available' ? words : {}), ...(own.until > Date.now() ? { until: own.until } : {}) };
    return { status, at: own.at, since: status === own.status || said.words ? own.at : Date.now() - quiet + QUIET, ...said };
  }
  // Called whenever someone's page asks for news.
  here(userId) {
    const own = Object.hasOwn(this.data.shifts, userId) ? this.data.shifts[userId] : null;
    if (!own || own.status === 'off') return;
    const before = this.shift(userId).status;
    if (before === 'off') { this.setShift({ id: userId }, { status: 'off' }); return; }
    // Back at work after "Away": the clock starts again. Breaks and someone's own words simply went on.
    if (before === 'away' && !['away', 'break'].includes(own.status) && !(own.words && own.status !== 'available')) own.at = Date.now();
    own.seen = Date.now(); this.file.soon();
    if (before === 'away' && own.status === 'available') this.share();
  }
  // `words` is a status someone wrote. `status` still decides what Haki does with tickets and calls.
  // `until` is when they want to be back.
  setShift(user, { status, words, until }) {
    this.check(user.id);
    if (!SHIFTS.includes(status)) throw new UserError('Pick a status from the list.');
    const own = typeof words === 'string' ? [...words.replace(/[\p{Cc}\u2028-\u202e\u2066-\u2069]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, WORDS).join('') : '';
    const back = this.backAt(status, until); for (const kind of ['shift_back', 'shift_break']) this.ctx.feed?.read(user.id, { kind });
    this.data.shifts[user.id] = { status, at: Date.now(), seen: Date.now(), ...(own ? { words: own } : {}), ...(back ? { until: back } : {}) };
    this.file.save();
    if (status === 'off') this.giveBack(user.id);
    this.share();
    return {};
  }
  backAt(status, until) {
    if (until === undefined || until === null || ['available', 'off'].includes(status)) return null;
    if (!Number.isInteger(until) || until <= Date.now() || until > Date.now() + 86_400_000) throw new UserError('Pick a time within the next 24 hours.');
    return until;
  }
  // When someone wants to be back, and after how many minutes of break they want to hear from Haki. Their clock just goes on.
  times(user, { until = null, after = 0 }) {
    this.check(user.id);
    if (after !== 0 && !BREAKS.includes(after)) throw new UserError('Pick a time from the list.');
    const own = Object.hasOwn(this.data.shifts, user.id) ? this.data.shifts[user.id] : null;
    if (own) { const back = this.backAt(own.status, until); if (back !== (own.until ?? null)) { delete own.until; delete own.toldBack; if (back) own.until = back; } }
    if (after) this.data.nudges[user.id] = after; else delete this.data.nudges[user.id];
    this.file.save();
    return {};
  }
  // Runs every half minute. Each reminder comes once, and only to the person it is about.
  async remind() {
    const now = Date.now();
    for (const id of this.support.team()) {
      const own = Object.hasOwn(this.data.shifts, id) ? this.data.shifts[id] : null;
      if (!own || this.shift(id).status === 'off') continue;
      const after = this.data.nudges[id]; let kind = null;
      if (own.until && own.until <= now && !own.toldBack) { own.toldBack = true; own.toldBreak = true; kind = 'shift_back'; }
      else if (own.status === 'break' && after && !own.toldBreak && !(own.until > now) && now - own.at >= after * 60_000) { own.toldBreak = true; kind = 'shift_break'; }
      if (!kind) continue;
      this.file.save(); this.support.notice(id, kind, { min: after ?? null });
      // Without the page open, they only see it on Discord.
      if (now - Math.max(own.seen ?? 0, own.at) > HERE) await this.support.tellDev((t) => (kind === 'shift_back' ? [t`⏰ It's time`, t`You wanted to be back now. Pick a new status when you are, or a later time.`] : [t`☕ Still on a break?`, t`Your break is now longer than ${after} minutes. Only you get this message.`]), id);
    }
  }
  // Tickets that nobody started go to someone else.
  giveBack(userId, all = false) {
    for (const x of this.support.data.tickets) if (x.assignee === userId && (all || x.status === 'open')) x.assignee = null;
    this.support.save();
  }
  leave(userId) { this.calls.leave(userId); delete this.data.shifts[userId]; delete this.data.nudges[userId]; delete this.data.seen[userId]; this.file.save(); this.giveBack(userId, true); this.share(); }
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

  // Files
  kindOf(name) { return TYPES[endOf(name)]?.split('/')[0] ?? 'file'; }
  about(ids) { return (ids ?? []).filter((id) => Object.hasOwn(this.data.files, id)).map((id) => { const f = this.data.files[id]; return { id, name: f.name, size: f.size, kind: this.kindOf(f.name) }; }); }
  pathOf(id) { return path.join(this.dir, id); }
  erase(id) { if (!Object.hasOwn(this.data.files, id)) return; delete this.data.files[id]; fs.rm(this.pathOf(id), { force: true }, () => {}); }
  // How much the files take, and how much they may take: at most 60% of the disk, and never the last part of it.
  space() {
    const used = Object.values(this.data.files).reduce((n, f) => n + f.size, 0); let limit = 300_000_000;
    if (this.ctx.keepsData !== false) try { const d = this.disk(); limit = Math.max(0, Math.min(MAX_ALL, d.blocks * d.bsize * 0.6, used + d.bavail * d.bsize - SPARE)); } catch { /* not every system says */ }
    return { used, limit };
  }
  disk() { return fs.statfsSync(path.dirname(this.dir)); }
  // Removes uploads that never made it into a message, and old files. The message stays.
  sweep(now = Date.now()) {
    const pinned = new Set(); for (const own of this.stores.values()) for (const x of own.data) if (x.pin) for (const id of x.files ?? []) pinned.add(id);
    let n = 0;
    for (const [id, f] of Object.entries(this.data.files)) if (!pinned.has(id) && f.at < now - (f.room ? FILE_DAYS * 86_400_000 : 3_600_000)) { this.erase(id); n += 1; }
    if (n) this.file.save();
    return n;
  }
  async upload(user, name, stream) {
    this.check(user.id);
    const label = String(name ?? '').replace(/[\\/:*?"<>|\p{Cc}]/gu, '_').trim().slice(-120) || 'file';
    if (NEVER.has(endOf(label))) throw new UserError('Programs cannot be shared here.', 'bad_type');
    this.sweep();
    const { used, limit } = this.space();
    const id = crypto.randomBytes(16).toString('hex'); let size = 0;
    fs.mkdirSync(this.dir, { recursive: true });
    const out = fs.createWriteStream(this.pathOf(id), { mode: 0o600 });
    try {
      const failed = new Promise((_, reject) => { out.once('error', reject); }); failed.catch(() => {});
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > MAX_FILE) throw new UserError('That file is larger than 25 MB.', 'big_file');
        if (used + size > limit) throw new UserError('The storage for files is full. Delete some messages with files first.', 'files_full');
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
