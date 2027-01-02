// Phone and video calls inside the team. Sound and picture go straight from one browser to the other;
// Haki only introduces them to each other and keeps the list of who is in which call.
import { UserError } from './names.js';

const MAX_PEOPLE = 6; // each one sends their picture to all the others
const RING = 45_000;
const GRACE = 8_000; // a short loss of connection doesn't end a call
const BEAT = 20_000;
const MAX_OPEN = 5; // pages of one person
const pair = (room) => room.startsWith('dm:'); // a call of two. The others go on when someone leaves.
export const iceServers = (env = process.env) => [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  ...(env.TURN_URL ? [{ urls: env.TURN_URL.split(',').map((x) => x.trim()).filter(Boolean), username: env.TURN_USERNAME ?? '', credential: env.TURN_PASSWORD ?? '' }] : []),
];

export class Calls {
  constructor(team) { this.team = team; this.pages = new Map(); this.rooms = new Map(); this.called = new Map(); }

  // Each open page listens here. `still` says whether the person may go on listening.
  listen(userId, conn, res, still) {
    if (!/^[0-9a-f]{32}$/.test(conn ?? '')) throw new UserError('Bad request.');
    const known = this.pages.get(conn);
    if (known && known.userId !== userId) throw new UserError('Bad request.');
    const own = [...this.pages.entries()].filter(([, p]) => p.userId === userId && p.res);
    if (!known && own.length >= MAX_OPEN) this.drop(own[0][0], own[0][1].res, true);
    if (known) { clearTimeout(known.gone); known.res?.end(); }
    const page = { userId, res, gone: null };
    this.pages.set(conn, page);
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const beat = setInterval(() => { if (still()) res.write(':\n\n'); else { res.end(); this.drop(conn, res, true); } }, BEAT); beat.unref?.();
    res.on('close', () => { clearInterval(beat); this.drop(conn, res); });
    this.send(conn, { what: 'hello', ice: iceServers(), room: this.inCall(conn)?.room ?? null });
    // Someone who opens a page while the phone rings hears it too.
    for (const call of this.rooms.values()) if (call.ringing.has(userId)) this.send(conn, this.ring(call));
  }
  drop(conn, res, now = false) {
    const page = this.pages.get(conn);
    if (!page || page.res !== res) return;
    page.res = null;
    const end = () => { if (this.pages.get(conn) === page && !page.res) { this.pages.delete(conn); for (const call of [...this.rooms.values()]) if (call.people.has(conn)) this.out(call, conn); } };
    if (now) { res.end(); end(); } else { page.gone = setTimeout(end, GRACE); page.gone.unref?.(); }
  }
  send(conn, event) { this.pages.get(conn)?.res?.write(`data: ${JSON.stringify(event)}\n\n`); }
  tell(userIds, event) { const to = new Set(userIds); for (const [conn, page] of this.pages) if (to.has(page.userId)) this.send(conn, event); }

  busy(userId) { return [...this.rooms.values()].some((c) => [...c.people.values()].some((p) => p.userId === userId)); }
  since(userId) { return Math.min(...[...this.rooms.values()].flatMap((c) => [...c.people.values()].filter((p) => p.userId === userId).map((p) => p.since))); }
  ring(call) { return { what: 'ring', room: call.room, id: call.id, video: call.video, name: call.name }; }
  // What the pages show: the calls that someone could join.
  list(userId) { return [...this.rooms.values()].filter((c) => this.team.inRoom(userId, c.room)).map((c) => ({ room: c.room, video: c.video, at: c.at, people: [...c.people.values()].map((p) => p.name) })); }
  mine(user, conn) { const page = this.pages.get(conn); if (!page || page.userId !== user.id) throw new UserError('The connection was lost. Reload the page.', 'no_line'); }
  inCall(conn) { return [...this.rooms.values()].find((c) => c.people.has(conn)) ?? null; }

  act(user, { what, room, conn, ...more }) {
    if (!this.team.support.isDev(user.id)) throw new UserError('Only the team can do that.', 'gone');
    if (what === 'decline') return this.decline(user, String(room));
    this.mine(user, conn);
    if (what === 'join') return this.join(user, conn, String(room), more);
    const call = this.inCall(conn);
    if (!call) { if (what === 'leave') return {}; throw new UserError('That call is over.', 'call_over'); }
    if (what === 'leave') { this.out(call, conn); return {}; }
    if (what === 'state') {
      const me = call.people.get(conn); Object.assign(me, { mic: more.mic === true, cam: more.cam === true });
      for (const other of call.people.keys()) if (other !== conn) this.send(other, { what: 'state', from: conn, mic: me.mic, cam: me.cam });
      return {};
    }
    if (what === 'signal') { if (call.people.has(more.to) && more.to !== conn) this.send(more.to, { what: 'signal', from: conn, data: more.data }); return {}; }
    throw new UserError('Bad request.');
  }
  // Starts the call when there is none. The newcomer then connects to everyone who is already there.
  join(user, conn, room, { video, mic, cam }) {
    if (!this.team.inRoom(user.id, room) || room.startsWith('ticket:')) throw new UserError('Only the team can do that.', 'gone');
    const before = this.inCall(conn); if (before) this.out(before, conn);
    let call = this.rooms.get(room); const { name } = this.team.support.staff(user);
    if (call && call.people.size >= MAX_PEOPLE) throw new UserError('This call is full.', 'call_full');
    // The same person on another page moves here.
    let since = Date.now();
    for (const [other, p] of call?.people ?? []) if (p.userId === user.id) { since = p.since; this.send(other, { what: 'moved' }); call.people.delete(other); this.toAll(call, { what: 'left', from: other }); }
    const fresh = !call;
    if (fresh) {
      call = { id: `${Date.now()}`, room, video: video === true, at: Date.now(), by: user, name, people: new Map(), met: null, ringing: new Set(this.team.members(room).filter((id) => id !== user.id && !this.busy(id) && (pair(room) || this.team.shift(id).status !== 'off'))) };
      this.rooms.set(room, call);
      call.timer = setTimeout(() => this.quiet(call), RING); call.timer.unref?.();
    }
    const peers = [...call.people].map(([id, p]) => ({ conn: id, userId: p.userId, name: p.name, mic: p.mic, cam: p.cam }));
    const me = { userId: user.id, name, mic: mic === true, cam: cam === true };
    call.people.set(conn, { ...me, since });
    if (!fresh && call.people.size > 1) call.met ??= Date.now();
    if (call.ringing.delete(user.id)) this.tell([user.id], { what: 'quiet', room });
    for (const p of peers) this.send(p.conn, { what: 'joined', conn, ...me });
    if (fresh) this.callOut(call, user);
    return { peers, at: call.met ?? call.at, video: call.video };
  }
  // The phone rings on every open page. In a conversation of two, a Discord message goes out as well.
  callOut(call, user) {
    this.tell(call.ringing, this.ring(call));
    if (!pair(call.room)) return;
    const [to] = call.ringing; const last = this.called.get(call.room) ?? 0;
    if (!to || last > Date.now() - 60_000) return;
    this.called.set(call.room, Date.now());
    this.team.support.tellDev((t) => [t`📞 ${call.name} is calling you`, t`Open the dev portal and answer in the team chat.`], to);
  }
  // Nobody answered in time, or the last one said no.
  quiet(call) {
    clearTimeout(call.timer);
    const still = [...call.ringing]; call.ringing.clear();
    this.tell(still, { what: 'quiet', room: call.room });
    if (this.rooms.get(call.room) === call && call.people.size < 2 && pair(call.room)) { for (const conn of call.people.keys()) this.send(conn, { what: 'over', why: 'no_answer' }); this.end(call); }
  }
  decline(user, room) {
    const call = this.rooms.get(room);
    if (!call?.ringing.delete(user.id)) return {};
    this.tell([user.id], { what: 'quiet', room });
    if (!call.ringing.size) this.quiet(call);
    return {};
  }
  toAll(call, event) { for (const conn of call.people.keys()) this.send(conn, event); }
  out(call, conn) {
    const gone = call.people.get(conn); call.people.delete(conn);
    if (gone) this.team.back(gone.userId);
    this.toAll(call, { what: 'left', from: conn });
    if (!call.people.size || (pair(call.room) && call.people.size < 2)) { this.toAll(call, { what: 'over' }); this.end(call); }
  }
  // A line in the chat says that there was a call, and how long.
  end(call) {
    clearTimeout(call.timer);
    if (this.rooms.get(call.room) !== call) return;
    this.rooms.delete(call.room);
    for (const p of call.people.values()) this.team.back(p.userId);
    this.tell(call.ringing, { what: 'quiet', room: call.room });
    if (this.team.inRoom(call.by.id, call.room)) this.team.post(call.by, { room: call.room, text: '', files: [], kind: 'call', video: call.video, secs: call.met ? Math.round((Date.now() - call.met) / 1000) : null }, !call.met);
  }
  // After a change of a channel or of someone's place on the team: whoever may no longer be in a call is out.
  tidy() {
    for (const call of [...this.rooms.values()]) {
      for (const id of [...call.ringing]) if (!this.team.inRoom(id, call.room)) { call.ringing.delete(id); this.tell([id], { what: 'quiet', room: call.room }); }
      for (const [conn, p] of [...call.people]) if (!this.team.inRoom(p.userId, call.room)) { this.send(conn, { what: 'over' }); this.out(call, conn); }
    }
  }
  // Someone who left the team is out of every call at once.
  leave(userId) { for (const [conn, page] of [...this.pages]) if (page.userId === userId) { if (page.res) this.drop(conn, page.res, true); else this.pages.delete(conn); } }
}
