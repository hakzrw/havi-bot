// The team's chat: channels, conversations of two, and a private one for each ticket. Each conversation has its own file.
// Rooms: `team` (the first channel, for everyone), `ch:3`, `dm:a:b` and `ticket:15`.
import fs from 'node:fs';
import path from 'node:path';
import { Calls } from './calls.js';
import { JsonFile } from './json-file.js';
import { UserError } from './names.js';

export const MAX_CHAT = 5000; // messages in one conversation
export const REACTIONS = ['👍', '✅', '👀', '❤️', '😂', '🎉', '🙏', '❓'];
const SHOWN = 100; // at once
const AROUND = 50; // before and after a message that someone looks for
const MAX_PINS = 30;
const MAX_CHANNELS = 20;
const MAX_FILES = 10; // in one message
const ROOM = /^(?:team|ch:\d+|dm:\d+:\d+|ticket:\d+)$/;
// Without a name of its own, a channel is called by its key, in the language of whoever reads it.
const FIRST = [{ room: 'team', key: 'general' }, { room: 'ch:1', key: 'urgent' }, { room: 'ch:2', key: 'ideas' }, { room: 'ch:3', key: 'handover' }, { room: 'ch:4', key: 'leads', leads: true }];
export const clean = (value, max, needed = true) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && needed) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};
const plain = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const nameIn = (t, c) => c.name ?? { general: t`general`, urgent: t`urgent`, ideas: t`ideas`, handover: t`shift handover`, leads: t`leads` }[c.key];

export class TeamChat {
  // file: a JsonFile with { next, channels, nextChannel, seen: { [userId]: { [room]: id } }, files, ... }
  constructor(file, support, ctx) {
    this.file = file; this.support = support; this.ctx = ctx; this.calls = new Calls(this); this.dir = path.join(path.dirname(file.file), 'files'); this.talks = path.join(path.dirname(file.file), 'chat');
    file.data = { next: 1, channels: structuredClone(FIRST), nextChannel: FIRST.length, shifts: {}, nudges: {}, seen: {}, files: {}, auto: true, ...file.data };
    this.stores = new Map();
    let names = []; try { names = fs.readdirSync(this.talks); } catch { /* nothing was written yet */ }
    for (const name of new Set(names.map((x) => x.replace(/\.copy$/, '')))) { const room = name.replace(/\.json$/, '').replaceAll('-', ':'); if (name.endsWith('.json') && ROOM.test(room)) this.store(room); }
    // The chat was kept with the tickets before 3.21, and in one file before 3.37.
    const older = support.data.chat ?? []; const old = [...(older.length && !this.data.chat?.length ? older.map((x) => ({ room: 'team', ...x })) : []), ...(this.data.chat ?? [])];
    if (old.length) {
      for (const room of new Set(old.map((x) => x.room))) {
        const own = this.store(room); const known = new Set(own.data.map((x) => x.id));
        own.data = [...own.data, ...old.filter((x) => x.room === room && !known.has(x.id)).map(({ room: _, ...x }) => x)].sort((a, b) => a.id - b.id); own.save();
      }
    }
    const next = Math.max(this.data.next, older.length ? support.data.nextChat ?? 1 : 1, ...[...this.stores.values()].map((s) => (s.data.at(-1)?.id ?? 0) + 1));
    if (old.length || next !== this.data.next) { this.data.next = next; delete this.data.chat; file.save(); }
    if (older.length) { support.data.chat = []; support.file.save(); }
  }
  get data() { return this.file.data; }
  store(room) { let own = this.stores.get(room); if (!own) { own = new JsonFile(path.join(this.talks, `${room.replaceAll(':', '-')}.json`), []); this.stores.set(room, own); } return own; }
  list(room) { return this.stores.get(room)?.data ?? []; }
  // Everything said in a conversation, with its files.
  forget(room) {
    for (const x of this.list(room)) for (const id of x.files ?? []) this.erase(id);
    this.stores.delete(room); for (const end of ['', '.copy']) fs.rmSync(path.join(this.talks, `${room.replaceAll(':', '-')}.json${end}`), { force: true });
    for (const own of Object.values(this.data.seen)) delete own[room];
    this.file.save();
  }
  // Tickets that are gone take their chat with them.
  ticketsGone(ids) { for (const id of ids) if (this.stores.has(`ticket:${id}`)) this.forget(`ticket:${id}`); }

  // Who is in which conversation
  static between(a, b) { return `dm:${[a, b].sort().join(':')}`; }
  channel(room) { return this.data.channels.find((c) => c.room === room) ?? null; }
  ticketOf(room) { return room.startsWith('ticket:') ? this.support.data.tickets.find((x) => x.id === Number(room.slice(7))) ?? null : null; }
  // Whoever wrote the ticket never gets into its chat, not even someone from the team.
  inRoom(userId, room) {
    if (!this.support.isDev(userId) || typeof room !== 'string' || !ROOM.test(room)) return false;
    if (room.startsWith('dm:')) { const two = room.slice(3).split(':'); return two.includes(userId) && two.every((id) => this.support.onTeam(id)); }
    if (room.startsWith('ticket:')) { const ticket = this.ticketOf(room); return Boolean(ticket) && ticket.userId !== userId; }
    const channel = this.channel(room); return Boolean(channel) && (!channel.leads || this.support.isLead(userId));
  }
  members(room) { return this.support.team().filter((id) => this.inRoom(id, room)); }
  enter(userId, room) { if (!this.inRoom(userId, room)) throw new UserError('Only the team can write here.', 'gone'); return room; }
  nameNow(id) { const user = this.support.client.users?.cache?.get(id); return this.support.staff({ id, name: user?.displayName ?? user?.username }).name; }
  title(t, room, by) { const channel = this.channel(room); return channel ? `#${nameIn(t, channel)}` : room.startsWith('ticket:') ? t`the chat of ticket ${room.slice(7)}` : by; }

  // "@Name" is kept as an ID, so it still fits after someone changes their name.
  mark(text, room) {
    const names = new Map();
    for (const id of this.members(room)) { const name = this.nameNow(id); const key = name.toLowerCase(); names.set(key, { name, ids: [...(names.get(key)?.ids ?? []), id] }); }
    const to = {}; let out = text;
    for (const { name, ids } of [...names.values()].sort((a, b) => b.name.length - a.name.length)) {
      out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}@])@${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'giu'), () => { for (const id of ids) to[id] = name; return `<@${ids[0]}>`; });
    }
    return { text: out, ...(Object.keys(to).length ? { to } : {}) };
  }
  read(m) { return (m.text ?? '').replace(/<@(\d+)>/g, (all, id) => (Object.hasOwn(m.to ?? {}, id) ? `@${this.support.staffName(id) ?? m.to[id]}` : all)); }
  tellNamed(user, room, m, ids) {
    const { name } = this.support.staff(user);
    for (const id of ids) {
      if (id === user.id || !this.inRoom(id, room)) continue;
      this.support.notice(id, 'team_mention', { name, room });
      this.support.tellDev((t) => [t`${name} mentioned you`, `${room.startsWith('dm:') ? '' : `**${this.title(t, room)}**\n`}${this.read(m).slice(0, 1500)}`], id);
    }
  }

  // Writing
  say(user, { text, room = 'team', files = [], kind, title, ticket, reply }) {
    this.enter(user.id, room);
    if (!Array.isArray(files) || files.length > MAX_FILES) throw new UserError('Too many files at once.', 'many_files');
    const about = ticket === undefined || ticket === null ? null : this.support.find(ticket, user.id).id;
    const head = kind === 'note' ? clean(title, 80) : null;
    const message = clean(text, kind === 'note' ? 4000 : 2000, !files.length && !about);
    const to = reply === undefined || reply === null ? null : this.list(room).find((x) => x.id === reply && x.kind !== 'call');
    return this.post(user, { room, ...this.mark(message, room), files, ticket: about, ...(to ? { reply: to.id } : {}), ...(head ? { kind: 'note', head } : about ? { kind: 'ticket' } : kind === 'voice' && files.length === 1 ? { kind: 'voice' } : {}) });
  }
  post(user, { room, files, ...rest }, tell = true) {
    const ids = this.attach(user.id, files, room); const { name, title } = this.support.staff(user); const own = this.store(room);
    const entry = { id: this.data.next, userId: user.id, by: name, title, at: Date.now(), ...rest, files: ids };
    this.data.next += 1; own.data.push(entry);
    // The oldest ones go, except what someone pinned.
    if (own.data.length > MAX_CHAT) { const old = new Set(own.data.filter((x) => !x.pin).slice(0, own.data.length - MAX_CHAT)); for (const x of old) for (const id of x.files ?? []) this.erase(id); own.data = own.data.filter((x) => !old.has(x)); }
    own.save();
    this.heard(user, { room }, false);
    this.file.save();
    this.calls.tell(this.members(room), { what: 'typing', room, who: user.id, off: true });
    if (!tell) return { id: entry.id };
    const named = Object.keys(entry.to ?? {}); const to = this.members(room).filter((id) => id !== user.id && !named.includes(id) && (!room.startsWith('ticket:') || this.takesPart(id, room)));
    this.support.notice(to, room.startsWith('dm:') ? 'team_direct' : room.startsWith('ticket:') ? 'team_ticket' : 'team_message', { name, room });
    this.tellNamed(user, room, entry, named);
    return { id: entry.id };
  }
  // A message that this person can see, with its conversation.
  message(user, id) {
    this.check(user.id);
    for (const [room, own] of this.stores) { const entry = own.data.find((x) => x.id === id); if (entry) { if (this.inRoom(user.id, room)) return { room, own, entry }; break; } }
    throw new UserError('That message is no longer there.', 'no_message');
  }
  edit(user, { id, text }) {
    const { room, own, entry } = this.message(user, id);
    if (entry.userId !== user.id || ['call', 'voice', 'escalated'].includes(entry.kind)) throw new UserError('You can only change your own messages.', 'not_mine');
    const now = this.mark(clean(text, entry.kind === 'note' ? 4000 : 2000, !entry.files?.length && !entry.ticket), room);
    if (now.text === entry.text) return {};
    const before = entry.to ?? {}; delete entry.to; Object.assign(entry, now, { edited: Date.now() }); own.save();
    this.tellNamed(user, room, entry, Object.keys(entry.to ?? {}).filter((x) => !Object.hasOwn(before, x)));
    return {};
  }
  react(user, { id, emoji }) {
    const { own, entry } = this.message(user, id);
    if (!REACTIONS.includes(emoji) || entry.kind === 'call') throw new UserError('Unknown choice.');
    const who = entry.reactions?.[emoji] ?? []; const now = who.includes(user.id) ? who.filter((x) => x !== user.id) : [...who, user.id];
    entry.reactions = { ...entry.reactions, [emoji]: now }; if (!now.length) delete entry.reactions[emoji];
    own.save();
    return {};
  }
  // Leads pin in the channels. In a private conversation and in the chat of a ticket, everyone in it does.
  mayPin(userId, room) { return this.inRoom(userId, room) && (!this.channel(room) || this.support.isLead(userId)); }
  pin(user, { id, on }) {
    const { room, own, entry } = this.message(user, id);
    if (!this.mayPin(user.id, room) || entry.kind === 'call') throw new UserError('Only a lead can do that.', 'pin_lead');
    if (on === true && !entry.pin && own.data.filter((x) => x.pin).length >= MAX_PINS) throw new UserError('That is the limit. Delete an old one first.', 'limit');
    if (on === true) entry.pin = Date.now();
    // Its files get their full time again, so they don't vanish the moment someone takes the pin off.
    else if (entry.pin) { delete entry.pin; for (const x of entry.files ?? []) if (Object.hasOwn(this.data.files, x)) this.data.files[x].at = Date.now(); this.file.save(); }
    own.save();
    return {};
  }
  // People delete their own messages. The person who runs Haki can delete any, except in other people's private conversations.
  unsay(user, { id }) {
    this.check(user.id);
    let found; try { found = this.message(user, id); } catch { return {}; }
    const { room, own, entry } = found;
    if (entry.userId === user.id || (!room.startsWith('dm:') && this.support.isBoss(user.id))) { for (const x of entry.files ?? []) this.erase(x); own.data = own.data.filter((x) => x !== entry); own.save(); this.file.save(); }
    return {};
  }
  typing(user, { room }) {
    if (this.inRoom(user.id, room)) this.calls.tell(this.members(room).filter((id) => id !== user.id), { what: 'typing', room, who: user.id, name: this.nameNow(user.id) });
    return {};
  }

  // Channels. The first one is always there, for everyone.
  setChannel(user, { room, name, leads }) {
    if (!this.support.isLead(user.id)) throw new UserError('Only a lead can do that.', 'pin_lead');
    const label = name === undefined || name === null ? null : clean(clean(name, 30).replace(/\p{C}/gu, '').replace(/\s+/g, ' ').replace(/^#+\s*/, ''), 30);
    let channel = room ? this.channel(room) : null;
    if (room && !channel) throw new UserError('That channel is no longer there.', 'no_room');
    if (!channel) {
      if (this.data.channels.length >= MAX_CHANNELS) throw new UserError('That is the limit. Delete an old one first.', 'limit');
      channel = { room: `ch:${this.data.nextChannel}`, name: clean(label, 30) }; this.data.nextChannel += 1; this.data.channels.push(channel);
      this.ctx.devs?.note(user.id, 'channel_new', channel.name);
    } else if (label) channel.name = label;
    channel.leads = leads === true && channel.room !== 'team';
    this.file.save(); this.calls.tidy();
    return { room: channel.room };
  }
  dropChannel(user, { room }) {
    if (!this.support.isLead(user.id)) throw new UserError('Only a lead can do that.', 'pin_lead');
    const channel = this.channel(room);
    if (!channel || room === 'team') throw new UserError('That channel is no longer there.', 'no_room');
    this.data.channels = this.data.channels.filter((c) => c !== channel); this.forget(room); this.calls.tidy();
    this.ctx.devs?.note(user.id, 'channel_gone', channel.name ?? channel.key);
    return {};
  }

  // Reading
  heard(user, { room }, save = true) {
    if (!this.inRoom(user.id, room)) return {};
    this.data.seen[user.id] = { ...this.data.seen[user.id], [room]: this.list(room).at(-1)?.id ?? 0 };
    if (save) this.file.save();
    this.ctx.feed?.read(user.id, { room });
    return {};
  }
  fresh(userId, room) {
    const seen = this.data.seen[userId]?.[room] ?? 0; const all = this.list(room); let n = 0;
    for (let i = all.length - 1; i >= 0 && all[i].id > seen; i -= 1) if (all[i].userId !== userId) n += 1;
    return n;
  }
  // The chat of a ticket only counts for whoever has the ticket, wrote there or was mentioned.
  takesPart(userId, room) { return this.ticketOf(room)?.assignee === userId || this.list(room).some((x) => x.userId === userId || Object.hasOwn(x.to ?? {}, userId)); }
  channels(userId) { return this.data.channels.filter((c) => this.inRoom(userId, c.room)).map((c) => ({ room: c.room, key: c.key ?? null, name: c.name ?? null, leads: c.leads === true, fresh: this.fresh(userId, c.room), last: this.lastIn(userId, c.room) })); }
  lastIn(userId, room) { const x = this.list(room).at(-1); return x ? { mine: x.userId === userId, by: this.nameNow(x.userId).split(' ')[0], kind: x.kind ?? null, text: (x.head ?? this.read(x)).slice(0, 80), at: x.at, seen: this.seenBy(room, x) } : null; }
// Who has read a message, and whether that is everyone else in the conversation
  readers(room, x) { return this.members(room).filter((id) => id !== x.userId && (this.data.seen[id]?.[room] ?? 0) >= x.id); }
  seenBy(room, x) { const n = this.readers(room, x).length; return n > 0 && n === this.members(room).filter((id) => id !== x.userId).length; }
  ticketRooms(userId) {
    return [...this.stores].filter(([room, own]) => room.startsWith('ticket:') && own.data.length && this.inRoom(userId, room)).map(([room, own]) => { const part = this.takesPart(userId, room); return { room, ticket: Number(room.slice(7)), n: own.data.length, part, last: this.lastIn(userId, room), fresh: part ? this.fresh(userId, room) : 0, at: own.data.at(-1).at }; }).sort((a, b) => b.at - a.at);
  }
  unread(userId) {
    if (!this.support.isDev(userId)) return 0;
    return [...this.channels(userId), ...this.ticketRooms(userId), ...this.support.team(userId).map((id) => ({ fresh: this.fresh(userId, TeamChat.between(userId, id)) }))].reduce((n, x) => n + x.fresh, 0);
  }
  view(userId, room, { userId: by, files, to, reply, reactions, pin, ...x }) {
    const old = reply ? this.list(room).find((y) => y.id === reply) : null; const named = Object.keys(to ?? {});
    const answers = Object.entries(reactions ?? {}).map(([emoji, ids]) => ({ emoji, mine: ids.includes(userId), names: ids.filter((id) => this.support.onTeam(id)).map((id) => this.nameNow(id)) })).filter((r) => r.names.length);
    return {
      ...x, text: this.read({ text: x.text, to }), by: this.support.staffName(by) ?? x.by, who: by, mine: by === userId, files: this.about(files), pinned: Boolean(pin), ...(by === userId && x.kind !== 'call' ? { seen: this.seenBy(room, { ...x, userId: by }), read: this.readers(room, { ...x, userId: by }).map((id) => this.nameNow(id)) } : {}),
      ...(files?.some((id) => !Object.hasOwn(this.data.files, id)) ? { cleared: files.filter((id) => !Object.hasOwn(this.data.files, id)).length } : {}),
      ...(named.length ? { names: named.map((id) => this.support.staffName(id) ?? to[id]), you: named.includes(userId) } : {}), ...(answers.length ? { reactions: answers } : {}),
      ...(reply ? { reply: old ? { id: old.id, by: this.support.staffName(old.userId) ?? old.by, mine: old.userId === userId, kind: old.kind ?? null, text: (old.head ?? this.read(old)).slice(0, 90) } : { id: null } } : {}),
    };
  }
  // The newest messages of a conversation, or the ones around a message.
  chat(userId, room, at = null) {
    if (!this.inRoom(userId, room)) return { chat: [], talk: null };
    const all = this.list(room); const i = at ? all.findIndex((x) => x.id >= at) : -1;
    const from = i < 0 ? Math.max(0, all.length - SHOWN) : Math.max(0, i - AROUND); const to = i < 0 ? all.length : Math.min(all.length, i + AROUND); const last = all.at(-1); const members = this.members(room);
    const files = []; const tickets = new Set();
    for (let n = all.length - 1; n >= 0 && (files.length < 8 || tickets.size < 5); n -= 1) { for (const f of this.about(all[n].files)) if (files.length < 8 && all[n].kind !== 'voice') files.push({ ...f, message: all[n].id }); if (all[n].ticket && tickets.size < 5) tickets.add(all[n].ticket); }
    return {
      chat: all.slice(from, to).map((x) => this.view(userId, room, x)),
      talk: {
        room, older: from > 0, newer: to < all.length, fresh: this.fresh(userId, room), people: members, mayPin: this.mayPin(userId, room), files, tickets: [...tickets],
        pins: all.filter((x) => x.pin).sort((a, b) => b.pin - a.pin).map((x) => this.view(userId, room, x)),
        read: last ? members.filter((id) => id !== userId && id !== last.userId && (this.data.seen[id]?.[room] ?? 0) >= last.id).map((id) => this.nameNow(id)) : [],
      },
    };
  }
  // Searches what this person can see: people, files and messages, newest first.
  search(userId, query) {
    this.check(userId);
    const q = plain(String(query ?? '').trim().slice(0, 80)); const out = { people: [], files: [], messages: [] };
    if (q.length < 2) return out;
    out.people = this.support.team(userId).filter((id) => plain(`${this.nameNow(id)} ${this.support.profile({ id }).title}`).includes(q));
    for (const [room, own] of this.stores) {
      if (!this.inRoom(userId, room)) continue;
      for (const x of own.data) {
        const by = this.support.staffName(x.userId) ?? x.by; const text = this.read(x);
        for (const f of this.about(x.files)) if (x.kind !== 'voice' && plain(f.name).includes(q)) out.files.push({ ...f, room, message: x.id, by, at: x.at });
        if (x.kind === 'call' || !plain(`${x.head ?? ''} ${text}`).includes(q)) continue;
        const start = Math.max(0, plain(text).indexOf(q) - 40);
        out.messages.push({ id: x.id, room, by, mine: x.userId === userId, at: x.at, text: `${start ? '…' : ''}${x.head ? `${x.head}: ` : ''}${text.slice(start, start + 160)}` });
      }
    }
    const newest = (list, n) => list.sort((a, b) => b.at - a.at).slice(0, n);
    return { people: out.people, files: newest(out.files, 20), messages: newest(out.messages, 50) };
  }
  // Everyone on the team, as the others see them.
  people(userId) {
    return this.support.team().map((id) => {
      const user = this.support.client.users?.cache?.get(id); const { title } = this.support.staff({ id }); const room = TeamChat.between(userId, id);
      return { id, name: this.nameNow(id), title, me: id === userId, boss: this.support.ctx.managers.isOperator(id), avatar: user?.displayAvatarURL?.({ size: 64, extension: 'png' }) ?? null, ...this.shift(id), tickets: this.load(id), joined: this.support.ctx.devs?.get(id)?.at ?? null, ...(id === userId ? { after: this.data.nudges[id] ?? 0 } : { room, fresh: this.fresh(userId, room), last: this.lastIn(userId, room) }) };
    });
  }
}
