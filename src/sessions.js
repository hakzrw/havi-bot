// Sign-in for the online dashboard. Haki sends the owner a link by DM, so there is no password to steal.
import crypto from 'node:crypto';

const LINK_TIME = 10 * 60_000;
const PENDING_TIME = 10 * 60_000; // to type the second code
const SESSION_TIME = 30 * 24 * 3_600_000;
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
  // A pending session only allows typing the second code ('code', or 'password' when a password came first) or choosing a new password ('change').
  create(userId, pending = false) {
    const session = secret();
    for (const [k, s] of Object.entries(this.file.data)) if (s.expires < Date.now()) delete this.file.data[k];
    this.file.data[hash(session)] = { userId, expires: Date.now() + (pending ? PENDING_TIME : SESSION_TIME), ...(pending ? { pending: pending === true ? 'code' : pending } : {}) };
    this.file.save();
    return session;
  }
  find(session, pending) {
    if (!session) return null;
    const found = Object.hasOwn(this.file.data, hash(session)) ? this.file.data[hash(session)] : null;
    return found && found.expires > Date.now() && Boolean(found.pending) === pending ? found.userId : null;
  }
  user(session) { return this.find(session, false); }
  pending(session) { return this.kind(session) === 'change' ? null : this.find(session, true); }
  changing(session) { return this.kind(session) === 'change' ? this.find(session, true) : null; }
  kind(session) { return this.find(session, true) ? this.file.data[hash(session)].pending : null; }
  drop(session) { delete this.file.data[hash(session)]; this.file.save(); }
  signOut(userId) {
    for (const [k, s] of Object.entries(this.file.data)) if (s.userId === userId) delete this.file.data[k];
    this.links.forEach((link, k) => { if (link.userId === userId) this.links.delete(k); });
    this.file.save();
  }
}
