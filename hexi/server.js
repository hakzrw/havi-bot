// Hexi: the workspace of a support team. Tickets, staff and servers come from a "desk" (see haki.js).
// What Hexi adds on top is kept in its own file: priorities, tags, staff notes, saved replies and customer notes.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const PRIORITIES = ['urgent', 'high', 'normal', 'low'];
const HOUR = 3_600_000;
const TARGETS = { urgent: 1, high: 4, normal: 24, low: 72 }; // hours to answer
const SEEN = 25_000; // someone counts as reading for this long after their page last asked
const MAX_NOTES = 200;
const MAX_REPLIES = 100;
const MONTH = 30 * 24 * HOUR;
const STARTERS = [
  { title: 'Ask for details', en: 'Hi {name}! Thanks for writing. Can you tell me which channel or role it is about, and what you expected to happen?', fr: 'Salut {name} ! Merci pour ton message. Peux-tu me dire de quel salon ou rôle il s\'agit, et ce que tu attendais ?' },
  { title: 'Ask to open the server', en: 'I can look at it for you, {name}. I\'ll send a request to open your server. Nothing happens unless you allow it, and you can end it at any time.', fr: 'Je peux regarder ça pour toi, {name}. Je vais envoyer une demande d\'accès à ton serveur. Rien ne se passe sans ton accord, et tu peux y mettre fin à tout moment.' },
  { title: 'It is fixed', en: 'It\'s fixed, {name}! Can you check that everything works for you now?', fr: 'C\'est réglé, {name} ! Peux-tu vérifier que tout marche bien pour toi maintenant ?' },
];
const FILES = { '/hexi': ['index.html', 'text/html'], '/hexi/app.js': ['app.js', 'text/javascript'], '/hexi/words.js': ['words.js', 'text/javascript'], '/hexi/style.css': ['style.css', 'text/css'], '/hexi/logo.svg': ['logo.svg', 'image/svg+xml'], '/hexi/onest.woff2': ['onest.woff2', 'font/woff2'], '/hexi/onest-ext.woff2': ['onest-ext.woff2', 'font/woff2'] };
const NEXT = '__Host-next';

const human = (m) => m.dev && !m.auto;
const over = (x) => ['resolved', 'closed'].includes(x.status);
// Since when the customer waits for an answer, or null.
export function waitingSince(ticket) {
  if (over(ticket) || ticket.status === 'waiting') return null;
  const last = ticket.messages.findLastIndex(human);
  return ticket.messages.slice(last + 1).find((m) => !m.dev)?.at ?? null;
}
const middle = (list) => { if (!list.length) return null; const s = [...list].sort((a, b) => a - b); const i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };

export class Hexi {
  // file: { data, save() }
  constructor(file, desk) {
    this.file = file; this.desk = desk; this.reading = new Map();
    file.data = { next: 1, tickets: {}, customers: {}, replies: STARTERS.map((x, i) => ({ id: `s${i + 1}`, ...x })), targets: { ...TARGETS }, salt: crypto.randomBytes(16).toString('hex'), ...file.data };
  }
  get data() { return this.file.data; }
  of(id) { return Object.hasOwn(this.data.tickets, id) ? this.data.tickets[id] : { priority: 'normal', tags: [], notes: [] }; }
  own(id) { this.data.tickets[id] = this.of(id); return this.data.tickets[id]; }
  text(value, max) {
    const text = typeof value === 'string' ? value.trim() : '';
    if (!text) throw this.desk.fail('Write something first.', 'empty_text');
    if (text.length > max) throw this.desk.fail('That text is too long.', 'long_text');
    return text;
  }
  // A server is a customer. Someone who wrote without a server is one too, under a name that hides their Discord ID.
  keyOf(ticket) { return ticket.guildId ? `g${ticket.guildId}` : `u${crypto.createHmac('sha256', this.data.salt).update(ticket.userId).digest('hex').slice(0, 16)}`; }
  // Drops what belongs to tickets that are gone, to people without tickets, and to servers that removed the bot.
  tidy(isHere = null) {
    const all = this.desk.all(); const ids = new Set(all.map((x) => String(x.id))); const keys = new Set(all.map((x) => this.keyOf(x))); let changed = false;
    for (const id of Object.keys(this.data.tickets)) if (!ids.has(id)) { delete this.data.tickets[id]; changed = true; }
    for (const key of Object.keys(this.data.customers)) if (key[0] === 'u' ? !keys.has(key) : isHere && !isHere(key.slice(1))) { delete this.data.customers[key]; changed = true; }
    if (changed) this.file.save();
  }

  // Who has a ticket open right now
  read(userId, ticket, writing) {
    if (Number.isInteger(ticket) && ticket > 0) this.reading.set(userId, { ticket, writing, at: Date.now() }); else this.reading.delete(userId);
  }
  others(userId, ticket) { return [...this.reading].filter(([id, x]) => id !== userId && x.ticket === ticket && x.at > Date.now() - SEEN && this.desk.onTeam(id)).map(([id, x]) => ({ name: this.desk.staffName(id), writing: x.writing })); }

  shown(notes, userId, boss) { return notes.map(({ by, ...n }) => ({ ...n, by: this.desk.onTeam(by) ? this.desk.staffName(by) : n.name, mine: by === userId || boss })); }
  async state(userId, room) {
    this.tidy();
    const me = this.desk.me(userId); const tickets = this.desk.tickets(userId); const servers = await this.desk.servers(userId);
    const customers = new Map(servers.map((s) => [`g${s.id}`, { key: `g${s.id}`, server: s, name: s.name, tickets: [], lang: null }]));
    const list = tickets.map(({ userId: author, similar, ...x }) => {
      const extra = this.of(x.id); const key = this.keyOf({ ...x, userId: author }); const since = waitingSince(x);
      if (!customers.has(key)) customers.set(key, { key, server: null, name: x.guildName ?? x.userName, person: !x.guildId, tickets: [], lang: null });
      const c = customers.get(key); c.tickets.push(x.id); c.lang ??= x.lang;
      return { ...x, similar: similar ?? [], customer: key, priority: extra.priority, tags: extra.tags, since, due: since && since + this.data.targets[extra.priority] * HOUR, talk: this.shown(extra.notes, userId, me.boss), others: this.others(userId, x.id) };
    });
    for (const c of customers.values()) c.notes = this.shown(this.data.customers[c.key] ?? [], userId, me.boss);
    return {
      me, tickets: list, customers: [...customers.values()], people: this.desk.people(userId), room, chat: this.desk.chat(userId, room), teamFresh: this.desk.teamFresh(userId), unread: this.desk.unread(userId),
      replies: this.data.replies, targets: this.data.targets, auto: this.desk.auto(), report: me.lead ? this.report(tickets) : null,
    };
  }
  // The last 30 days
  report(tickets, now = Date.now()) {
    const recent = tickets.filter((x) => x.at > now - MONTH); const waits = []; let late = 0; let judged = 0;
    for (const x of recent) {
      const target = this.data.targets[this.of(x.id).priority] * HOUR; const first = x.messages.find(human);
      if (first) waits.push(first.at - x.at);
      if (first || (!over(x) && now - x.at > target)) { judged += 1; if ((first?.at ?? now) - x.at > target) late += 1; }
    }
    const people = this.desk.staff().map((id) => { const own = recent.filter((x) => x.assignee === id); return { name: this.desk.staffName(id), active: tickets.filter((x) => x.assignee === id && !over(x)).length, finished: own.filter(over).length, wait: middle(own.map((x) => { const f = x.messages.find(human); return f && f.at - x.at; }).filter((n) => n)) }; });
    return { opened: recent.map((x) => x.at), finished: recent.filter(over).length, wait: middle(waits), onTime: judged ? Math.round(100 * (judged - late) / judged) : null, people };
  }

  // Changes. Each one checks who asks.
  async act(what, user, body) {
    const { desk, data } = this; const me = desk.me(user.id);
    switch (what) {
      case 'reply': {
        const x = desk.ticket(body.id, user.id);
        // Someone wrote in the meantime: show it first, unless the person says it's fine.
        if (Number.isInteger(body.count) && body.count !== x.messages.length) throw desk.fail('There is a new message in this ticket.', 'newer');
        return desk.act.reply(user, body);
      }
      case 'set': {
        const { id } = desk.ticket(body.id, user.id);
        if (body.priority !== undefined && !PRIORITIES.includes(body.priority)) throw desk.fail('Pick a priority from the list.');
        if (body.tags !== undefined && !Array.isArray(body.tags)) throw desk.fail('Bad request.');
        const own = this.own(id);
        if (body.priority) own.priority = body.priority;
        if (body.tags) own.tags = [...new Set(body.tags.map((x) => String(x).trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 8);
        this.file.save(); return {};
      }
      case 'note': {
        const { id } = desk.ticket(body.id, user.id); const text = this.text(body.text, 2000);
        if (this.of(id).notes.length >= MAX_NOTES) throw desk.fail('This ticket is full.', 'too_many');
        const n = this.write(this.own(id).notes, user.id, me.name, text);
        for (const to of this.named(text, user.id)) Promise.resolve(desk.tellMention(to, me.name, id, text)).catch(() => {});
        return n;
      }
      case 'unnote': { const { id } = desk.ticket(body.id, user.id); const own = this.of(id); this.wipe(own.notes, body.note, me); return {}; }
      case 'cnote': {
        const key = String(body.key); await this.customer(user.id, key);
        const list = Object.hasOwn(data.customers, key) ? data.customers[key] : []; if (list.length >= MAX_NOTES) throw desk.fail('That is a lot of notes.', 'too_many');
        const n = this.write(list, user.id, me.name, this.text(body.text, 1000)); data.customers[key] = list; this.file.save(); return n;
      }
      case 'uncnote': { const key = String(body.key); if (Object.hasOwn(data.customers, key)) { this.wipe(data.customers[key], body.note, me); if (!data.customers[key].length) delete data.customers[key]; this.file.save(); } return {}; }
      case 'savereply': {
        if (!me.lead) throw desk.fail('Only a lead can do that.', 'lead_only');
        const next = { title: this.text(body.title, 60), en: this.text(body.en, 2000), fr: this.text(body.fr, 2000) };
        const old = body.reply && data.replies.find((x) => x.id === body.reply);
        if (old) Object.assign(old, next); else { if (data.replies.length >= MAX_REPLIES) throw desk.fail('That is a lot of replies.', 'too_many'); data.replies.push({ id: String(data.next++), ...next }); }
        this.file.save(); return {};
      }
      case 'dropreply': if (!me.lead) throw desk.fail('Only a lead can do that.', 'lead_only'); data.replies = data.replies.filter((x) => x.id !== body.reply); this.file.save(); return {};
      case 'rules': {
        if (!me.boss) throw desk.fail('Only the owner can do that.', 'boss_rules');
        const next = Object.fromEntries(PRIORITIES.map((p) => [p, Number(body.targets?.[p])]));
        if (Object.values(next).some((n) => !Number.isInteger(n) || n < 1 || n > 720)) throw desk.fail('Pick 1 to 720 hours.', 'hours');
        data.targets = next; this.file.save(); desk.setAuto(body.auto === true); return {};
      }
      default:
        if (Object.hasOwn(desk.act, what)) return desk.act[what](user, body);
        return null;
    }
  }
  write(list, userId, name, text) { const n = { id: this.data.next++, by: userId, name, text, at: Date.now() }; list.push(n); this.file.save(); return { id: n.id }; }
  wipe(list, id, me) { const i = list.findIndex((n) => n.id === id && (n.by === me.id || me.boss)); if (i >= 0) { list.splice(i, 1); this.file.save(); } }
  // The customers someone may write about are those they can see.
  async customer(userId, key) { const { customers } = await this.state(userId, 'team'); if (!customers.some((c) => c.key === key)) throw this.desk.fail('That customer is no longer here.', 'gone'); }
  // Staff named with an @
  named(text, except) {
    const low = text.toLowerCase();
    return this.desk.staff().filter((id) => { const name = this.desk.staffName(id).toLowerCase(); const at = low.indexOf(`@${name}`); return id !== except && at >= 0 && !/[\p{L}\p{N}]/u.test(low[at + name.length + 1] ?? ''); });
  }

  // Answers a request, or returns false when it is not for Hexi. Outsiders only ever see "not found".
  async handle({ req, url, userId, ours, cookies, send, json, readBody }) {
    const inside = Boolean(userId) && this.desk.onTeam(userId); const { pathname } = url;
    // Back from the sign-in page
    if (req.method === 'GET' && pathname === '/' && inside && cookies.includes(`${NEXT}=1`)) { send(303, '', { Location: '/hexi', 'Set-Cookie': `${NEXT}=; Secure; Path=/; Max-Age=0` }); return true; }
    if (pathname !== '/hexi' && !pathname.startsWith('/hexi/')) return false;
    if (!inside) {
      if (!userId && req.method === 'GET' && pathname === '/hexi') send(303, '', { Location: '/dev', 'Set-Cookie': `${NEXT}=1; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=900` });
      else if (!userId && pathname.startsWith('/hexi/api/')) json(401, { code: 'session' });
      else send(404, 'Not found');
      return true;
    }
    if (req.method === 'GET' && Object.hasOwn(FILES, pathname)) {
      const [name, type] = FILES[pathname]; const font = type.startsWith('font');
      send(200, fs.readFileSync(fileURLToPath(new URL(`web/${name}`, import.meta.url))), { 'Content-Type': font ? type : `${type}; charset=utf-8`, ...(font ? { 'Cache-Control': 'private, max-age=604800' } : {}), ...(name === 'index.html' ? { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' https://cdn.discordapp.com; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" } : {}) });
      return true;
    }
    if (req.method === 'GET' && pathname === '/hexi/api/state') {
      this.desk.here(userId); this.read(userId, Number(url.searchParams.get('ticket')), url.searchParams.get('writing') === '1');
      const body = await this.state(userId, url.searchParams.get('room') ?? 'team');
      const v = crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0, 16);
      json(200, v === url.searchParams.get('v') ? { v } : { v, ...body });
      return true;
    }
    if (req.method === 'POST' && pathname.startsWith('/hexi/api/')) {
      if (!ours) { send(403, 'Forbidden'); return true; }
      const result = await this.act(pathname.slice('/hexi/api/'.length), await this.desk.user(userId), await readBody(req));
      if (result) json(200, { ok: true, ...result }); else send(404, 'Not found');
      return true;
    }
    send(404, 'Not found');
    return true;
  }
}
