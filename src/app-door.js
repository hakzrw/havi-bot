// The door of the desktop app. Only the team gets in, and only to the tools of the Dev portal: no server dashboard is behind it.
// The app signs in like the website and gets its own key. After that one line stays open, and Haki says on it what changed.
import crypto from 'node:crypto';
import path from 'node:path';
import { saved } from './json-file.js';
import { UserError } from './names.js';

const SYSTEMS = ['Windows', 'Mac', 'Linux'];
const BEAT = 20_000; // shows that the line still works, and notices statuses that change by themselves
const CALM = 250; // several changes at once go out together
const MAX_LINES = 5; // for one person
const MAX_OVER = 40; // finished tickets
const MATTERS = /^(?:support|team|notices|devs|portal|sessions)\.json$/; // files that the app shows something from; chats lie in a folder of their own
const ALERTS = /^(?:ticket_(?:new|answer|over|escalated|assigned|late)|team_|shift_)/;
const OVER = ['resolved', 'closed'];
const mark = (value) => crypto.createHash('sha1').update(JSON.stringify(value)).digest('base64url').slice(0, 12);

export class AppDoor {
  constructor(client, ctx) {
    this.client = client; this.ctx = ctx; this.lines = new Set(); this.timer = null;
    this.heard = (file) => { if (this.lines.size && (MATTERS.test(path.basename(file)) || path.basename(path.dirname(file)) === 'chat')) this.soon(); };
    saved.on('save', this.heard);
  }
  close() { saved.off('save', this.heard); clearTimeout(this.timer); for (const line of [...this.lines]) line.end(); }
  soon() { this.timer ??= setTimeout(() => { this.timer = null; for (const line of [...this.lines]) line.push(); }, CALM); this.timer.unref?.(); }

  // Signing in. Every refusal looks the same as on the website.
  enter(id, system) {
    const { sessions, twoFactor, devs } = this.ctx;
    twoFactor?.reopen(id); devs?.note(id, 'signin');
    return { ok: true, key: sessions.createApp(id, SYSTEMS.includes(system) ? system : null) };
  }
  async signIn(what, body) {
    const { logins, support, twoFactor } = this.ctx;
    if (what === 'code') {
      const { ask, userId, code } = logins.begin(body.login, (id) => support.onTeam(id));
      if (userId) support.sendCode(userId, code).then((arrived) => logins.told(ask, arrived)).catch((e) => console.error('Could not send a sign-in code:', e.message));
      return { ok: true, ask };
    }
    if (what === 'enter') {
      const id = logins.finish(body.ask, body.code);
      if (!support.onTeam(id)) throw new UserError('That code is over. Ask for a new one.', 'code_over');
      return this.enter(id, body.system);
    }
    const id = logins.find(body.login);
    if (!id || !support.onTeam(id) || !twoFactor?.opens(id, body.code)) throw new UserError('That login and code don\'t go together.', 'wrong_app');
    return this.enter(id, body.system);
  }

  // What someone sees now. Each part names its fields one by one, so nothing new slips out by itself.
  tickets(userId) {
    const all = this.ctx.support.listFor(userId); const me = this.ctx.support.profile({ id: userId }).name; const mine = this.ctx.team.nameNow(userId); let over = 0;
    return all.filter((x) => !OVER.includes(x.status) || (over += 1) <= MAX_OVER).map((x) => ({
      id: x.id, kind: x.kind, status: x.status, who: x.userName, handle: x.handle, server: x.guildName, icon: x.guildIcon ?? null, lang: x.lang, assignee: x.assignee, at: x.at, updated: x.updated, fresh: x.fresh, own: x.mine,
      messages: x.messages.map((m) => ({ by: m.by, text: m.text, at: m.at, dev: m.dev === true, mine: m.dev === true && [me, mine].includes(m.by) })),
    }));
  }
  rooms(userId) {
    const { team } = this.ctx;
    const last = (x) => (x ? { by: x.by, mine: x.mine, kind: x.kind, text: x.text, at: x.at } : null);
    const list = [
      ...team.channels(userId).map((x) => ({ room: x.room, kind: 'channel', key: x.key, name: x.name, fresh: x.fresh, last: last(x.last) })),
      ...team.people(userId).filter((x) => x.room).map((x) => ({ room: x.room, kind: 'person', person: x.id, name: x.name, fresh: x.fresh, last: last(x.last) })),
      ...team.ticketRooms(userId).map((x) => ({ room: x.room, kind: 'ticket', ticket: x.ticket, n: x.n, fresh: x.fresh, last: last(x.last) })),
    ];
    return list.map((x) => ({ ...x, v: mark(this.talk(userId, x.room)) })); // another mark means that the app should read it again
  }
  talk(userId, room) {
    return this.ctx.team.chat(userId, room).chat.map((m) => ({
      id: m.id, by: m.by, who: m.who, mine: m.mine, text: m.text, head: m.head ?? null, kind: m.kind ?? null, at: m.at, you: m.you === true, edited: Boolean(m.edited), ticket: m.ticket ?? null,
      files: (m.files ?? []).map((f) => f.name), reply: m.reply?.id ? { by: m.reply.by, text: m.reply.text } : null, reactions: (m.reactions ?? []).map((r) => [r.emoji, r.names.length]),
    }));
  }
  people(userId) { return this.ctx.team.people(userId).map((x) => ({ id: x.id, name: x.name, title: x.title, me: x.me, boss: x.boss, avatar: x.avatar, status: x.status, since: x.since ?? null, words: x.words ?? null })); }
  alerts(userId) { return (this.ctx.feed?.list(userId, true) ?? []).filter((x) => ALERTS.test(x.kind)).map((x) => ({ id: x.id, kind: x.kind, at: x.at, read: x.read, ticket: x.ticket ?? null, room: x.room ?? null, name: x.name ?? null, count: x.count ?? 1, min: x.min ?? null })); }
  replies() { return this.ctx.portal.replies().map((x) => ({ id: x.id, title: x.title, titleFr: x.titleFr, en: x.en, fr: x.fr, kinds: x.kinds })); }

  // The open line. The first message holds everything, and each one after it only what changed.
  listen(userId, key, res) {
    const allowed = () => this.ctx.sessions.app(key) === userId && this.ctx.support.isDev(userId);
    const own = [...this.lines].filter((x) => x.userId === userId); if (own.length >= MAX_LINES) own[0].end();
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no' });
    const known = { tickets: new Map(), rooms: new Map() }; let first = true;
    const line = { userId };
    line.end = () => { clearInterval(beat); this.lines.delete(line); res.end(); };
    line.push = () => {
      if (!allowed()) { line.end(); return false; }
      const out = {};
      try {
        for (const [part, id, list] of [['tickets', 'id', this.tickets(userId)], ['rooms', 'room', this.rooms(userId)]]) {
          const old = known[part]; const now = new Map(list.map((x) => [x[id], mark(x)]));
          const changed = list.filter((x) => old.get(x[id]) !== now.get(x[id])); const gone = [...old.keys()].filter((x) => !now.has(x));
          if (changed.length || first) out[part] = changed;
          if (gone.length) out[`${part}Gone`] = gone;
          known[part] = now;
        }
        for (const part of ['people', 'alerts', 'replies']) { const now = this[part](userId); const is = mark(now); if (known[part] !== is) { known[part] = is; out[part] = now; } }
      } catch (e) { console.error('The app could not be told what changed:', e.message); line.end(); return false; } // it comes back by itself and starts afresh
      if (first) out.first = true; first = false;
      if (Object.keys(out).length) { res.write(`data: ${JSON.stringify(out)}\n\n`); return true; }
      return false;
    };
    const beat = setInterval(() => { if (!line.push() && this.lines.has(line)) res.write(':\n\n'); }, BEAT); beat.unref?.();
    res.on('close', () => line.end());
    this.lines.add(line); line.push();
  }

  // What the app can do. Haki's own rules decide whether this person may.
  async act(userId, key, what, body) {
    const { support, team, feed, sessions } = this.ctx;
    const user = { id: userId, name: await this.client.users.fetch(userId).then((u) => u.username, () => '?') };
    switch (what) {
      case 'answer': { const { told } = await support.reply(user, { id: body.id, text: body.text }); return { told }; }
      case 'status':
        if (!['open', 'resolved'].includes(body.status)) throw new UserError('Pick a status from the list.');
        await support.status(user, { id: body.id, status: body.status }); return {};
      case 'assign': support.assign(user, { id: body.id, to: body.to }); return {};
      case 'see': support.see(user, { id: body.id }); return {};
      case 'say': team.say(user, { text: body.text, room: body.room }); return {};
      case 'heard': team.heard(user, { room: body.room }); return {};
      case 'shift': team.setShift(user, { status: body.status }); return {};
      case 'here': team.here(userId); return {};
      case 'read': feed?.read(userId, Number.isInteger(body.id) ? { id: body.id } : {}); return {};
      case 'out': sessions.drop(key); this.soon(); return {};
      default: return null;
    }
  }

  // The dashboard hands over everything under /app/. It already checked that the address is Haki's own.
  async handle(req, res, url, { json, readBody }) {
    const { sessions, support } = this.ctx; const what = url.pathname.slice('/app/v1/'.length); const post = req.method === 'POST';
    // No website may use this door. A browser always says where a request comes from, and asks first before it sends JSON elsewhere.
    if (!url.pathname.startsWith('/app/v1/')) return json(404, { code: 'old_app' });
    if (req.headers.origin || (post && !req.headers['content-type']?.startsWith('application/json'))) return json(403, { code: 'forbidden' });
    if (post && ['code', 'enter', 'authenticator'].includes(what)) return json(200, await this.signIn(what, await readBody(req)));
    const key = req.headers.authorization?.match(/^Bearer ([\w-]{43})$/)?.[1]; const userId = sessions.app(key);
    if (!userId || !support.isDev(userId)) return json(401, { code: 'session' });
    sessions.visitApp(key);
    if (req.method === 'GET' && what === 'line') return this.listen(userId, key, res);
    if (req.method === 'GET' && what === 'room') {
      const room = url.searchParams.get('room') ?? '';
      return this.ctx.team.inRoom(userId, room) ? json(200, { messages: this.talk(userId, room) }) : json(404, { code: 'gone' });
    }
    const done = post ? await this.act(userId, key, what, await readBody(req)) : null;
    return done ? json(200, { ok: true, ...done }) : json(404, { code: 'old_app' });
  }
}
