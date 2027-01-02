// The notification area of the dashboard: a short list for each person. It holds no message texts, only what happened.
const MAX = 40;
const KEEP = 60 * 86_400_000;
const TEAM = new Set(['ticket_new', 'ticket_answer', 'ticket_over', 'ticket_escalated', 'ticket_assigned', 'ticket_late', 'team_message', 'team_direct', 'team_mention', 'team_ticket', 'review_new', 'review_yes', 'review_no', 'access_yes', 'access_no', 'code_stuck', 'shift_back', 'shift_break']);

export class Feed {
  // file: a JsonFile with { next, people: { [userId]: { version, list: [{ id, at, kind, read, ... }] } } }
  constructor(file, version) { this.file = file; this.version = version; file.data = { next: 1, people: {}, ...file.data }; }
  of(userId) { return Object.hasOwn(this.file.data.people, userId) ? this.file.data.people[userId] : this.file.data.people[userId] = { version: null, list: [] }; }
  add(userId, kind, more = {}) {
    if (!userId) return;
    const own = this.of(userId);
    // A busy team chat stays one line, with a count.
    const same = kind.startsWith('team_') && own.list.find((x) => x.kind === kind && x.room === more.room && !x.read);
    if (same) own.list.splice(own.list.indexOf(same), 1);
    own.list.unshift({ ...more, id: this.file.data.next, at: Date.now(), kind, read: false, ...(same ? { count: (same.count ?? 1) + 1 } : {}) });
    this.file.data.next += 1;
    const old = Date.now() - KEEP;
    own.list = own.list.filter((x) => x.at > old).slice(0, MAX);
    this.file.save();
  }
  // What someone may see now. A person who left the team no longer sees its notifications.
  list(userId, onTeam) {
    const own = this.of(userId);
    if (own.version !== this.version) { own.version = this.version; this.add(userId, 'update', { version: this.version }); }
    return own.list.filter((x) => onTeam || !TEAM.has(x.kind));
  }
  // which: { id }, { kind }, { ticket }, { room }, or nothing for all of them.
  read(userId, { id, kind, ticket, room } = {}) {
    let changed = false;
    for (const x of this.of(userId).list) {
      if (x.read || (id !== undefined && x.id !== id) || (kind !== undefined && x.kind !== kind) || (ticket !== undefined && x.ticket !== ticket) || (room !== undefined && x.room !== room)) continue;
      x.read = true; changed = true;
    }
    if (changed) this.file.save();
  }
}
