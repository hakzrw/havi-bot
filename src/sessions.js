// Sign-in for the online dashboard. Havi sends the owner a link by DM, so there is no password to steal.
import crypto from 'node:crypto';

const LINK_TIME = 10 * 60_000;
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
  // Each link works once.
  redeem(token) {
    const key = hash(token);
    const link = this.links.get(key);
    this.links.delete(key);
    if (!link || link.expires < Date.now()) return null;
    return this.create(link.userId);
  }
  create(userId) {
    const session = secret();
    for (const [k, s] of Object.entries(this.file.data)) if (s.expires < Date.now()) delete this.file.data[k];
    this.file.data[hash(session)] = { userId, expires: Date.now() + SESSION_TIME };
    this.file.save();
    return session;
  }
  user(session) {
    if (!session) return null;
    const found = Object.hasOwn(this.file.data, hash(session)) ? this.file.data[hash(session)] : null;
    return found && found.expires > Date.now() ? found.userId : null;
  }
  signOut(userId) {
    for (const [k, s] of Object.entries(this.file.data)) if (s.userId === userId) delete this.file.data[k];
    this.links.forEach((link, k) => { if (link.userId === userId) this.links.delete(k); });
    this.file.save();
  }
}
