// Sign-in for the online dashboard. Haki sends the owner a link by DM, so there is no password to steal.
import crypto from 'node:crypto';

const LINK_TIME = 10 * 60_000;
const PENDING_TIME = 10 * 60_000; // to type the second code
const DAY = 24 * 3_600_000;
const APP_TIME = 30 * DAY; // the same, for the desktop app
const SESSION_TIME = 60 * DAY; // since the last visit, so whoever comes back stays signed in
// What a browser calls itself, in a few words.
function device(agent) {
  const text = String(agent ?? ''); const pick = (list) => list.find(([, r]) => r.test(text))?.[0] ?? null;
  const system = pick([['iPhone', /iPhone/], ['iPad', /iPad/], ['Android', /Android/], ['Windows', /Windows/], ['Mac', /Macintosh/], ['Chromebook', /CrOS/], ['Linux', /Linux/]]);
  const browser = pick([['Edge', /Edg(?:e|A|iOS)?\//], ['Opera', /OPR\/|Opera/], ['Samsung Internet', /SamsungBrowser/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]]);
  return [browser, system].filter(Boolean).join(' · ') || null;
}
const hash = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const secret = () => crypto.randomBytes(32).toString('base64url');

export class Sessions {
  constructor(file) {
    this.file = file; // a JsonFile; only hashes are stored
    this.links = new Map();
  }
  createLink(userId) {
    for (const [key, link] of this.links) if (link.userId === userId || link.expires < Date.now()) this.links.delete(key);
    const token = secret();
    this.links.set(hash(token), { userId, expires: Date.now() + LINK_TIME });
    return token;
  }
  // Each link works once. Returns who it was for.
  redeem(token) {
    const key = hash(token);
    const link = this.links.get(key);
    this.links.delete(key);
    if (!link || link.expires < Date.now()) return null;
    return link.userId;
  }
  // A pending session only allows typing the second code.
  create(userId, pending = false, agent = null) {
    const session = secret();
    for (const [k, s] of Object.entries(this.file.data)) if (s.expires < Date.now()) delete this.file.data[k];
    this.file.data[hash(session)] = { userId, expires: Date.now() + (pending ? PENDING_TIME : SESSION_TIME), at: Date.now(), seen: Date.now(), device: device(agent), ...(pending ? { pending: true } : {}) };
    this.file.save();
    return session;
  }
  find(session, pending) {
    if (!session) return null;
    const found = Object.hasOwn(this.file.data, hash(session)) ? this.file.data[hash(session)] : null;
    return found && !found.app && found.expires > Date.now() && Boolean(found.pending) === pending ? found.userId : null;
  }
  user(session) { return this.find(session, false); }
  pending(session) { return this.find(session, true); }
  // The desktop app has a key of its own. It opens the app's door and nothing else, and a browser's session doesn't open that door.
  createApp(userId, system) {
    const key = secret(); const now = Date.now();
    this.file.data[hash(key)] = { userId, app: true, expires: now + APP_TIME, at: now, seen: now, device: ['Haki app', system].filter(Boolean).join(' · ') };
    this.file.save();
    return key;
  }
  app(key) {
    const found = key && Object.hasOwn(this.file.data, hash(key)) ? this.file.data[hash(key)] : null;
    return found?.app && found.expires > Date.now() ? found.userId : null;
  }
  visitApp(key) {
    const own = this.file.data[hash(key)]; const now = Date.now();
    if (now - own.seen > 60_000) { own.seen = now; own.expires = now + APP_TIME; this.file.soon(); }
  }
  // Each visit moves the end further away. Returns true when the browser should keep its cookie longer too.
  visit(session) {
    if (!this.user(session)) return false;
    const own = this.file.data[hash(session)]; const now = Date.now();
    if (now - (own.seen ?? 0) > 60_000) { own.seen = now; this.file.soon(); }
    if (own.expires > now + SESSION_TIME - DAY) return false;
    own.expires = now + SESSION_TIME; this.file.save();
    return true;
  }
  // Where someone is signed in. The id is a part of the hash, so it opens nothing.
  list(userId, session) {
    return Object.entries(this.file.data).filter(([, s]) => s.userId === userId && !s.pending && s.expires > Date.now())
      .map(([k, s]) => ({ id: k.slice(0, 16), device: s.device ?? null, at: s.at ?? null, seen: s.seen ?? null, now: k === hash(session) })).sort((a, b) => b.now - a.now || (b.seen ?? 0) - (a.seen ?? 0));
  }
  // Ends one of them, or all but the one in use.
  end(userId, session, id = null) {
    for (const [k, s] of Object.entries(this.file.data)) if (s.userId === userId && (id === null ? k !== hash(session) : k.slice(0, 16) === id)) delete this.file.data[k];
    this.file.save();
  }
  drop(session) { delete this.file.data[hash(session)]; this.file.save(); }
  signOut(userId) {
    for (const [k, s] of Object.entries(this.file.data)) if (s.userId === userId) delete this.file.data[k];
    this.links.forEach((link, k) => { if (link.userId === userId) this.links.delete(k); });
    this.file.save();
  }
}
