// The team's way in: a login name, and a code that Haki sends by Discord DM. Each code works once.
// The names look like email addresses, but no mailbox is behind them: Haki never sends anything there.
import crypto from 'node:crypto';
import { UserError } from './names.js';

export const DOMAIN = 'haki.team';
const BEFORE = '@havi.team'; // the old name; whoever types it still gets in
const current = (login) => (login.endsWith(BEFORE) ? login.replace(BEFORE, `@${DOMAIN}`) : login);
const CODE_TIME = 10 * 60_000;
const TRIES = 5; // for one code
const ASKS = 5; // codes for one person in ASK_TIME
const ASK_TIME = 15 * 60_000;
const MAX_OPEN = 1000;
const hash = (value) => crypto.createHash('sha256').update(String(value)).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export class Logins {
  // file: a JsonFile with { [userId]: { login } }. Codes stay in memory, and only for as long as they work.
  constructor(file) {
    this.file = file; this.codes = new Map(); this.asked = new Map(); this.moved = [];
    for (const [id, x] of Object.entries(file.data)) { if (x.hash) this.moved.push(id); file.data[id] = { login: current(x.login) }; } // passwords were used before 3.24
    if (this.moved.length) file.save();
  }
  get(userId) { return Object.hasOwn(this.file.data, String(userId)) ? this.file.data[userId] : null; }
  remove(userId) { delete this.file.data[userId]; this.file.save(); this.forget(userId); }
  forget(userId) { for (const [key, x] of this.codes) if (x.userId === String(userId)) this.codes.delete(key); }
  nameFor(userId, username) {
    const base = String(username).toLowerCase().replace(/[^a-z0-9._]/g, '').replace(/^\.+|\.+$/g, '') || 'dev';
    const taken = new Set(Object.entries(this.file.data).filter(([id]) => id !== String(userId)).map(([, x]) => x.login));
    for (let n = 1; ; n += 1) { const login = `${base}${n > 1 ? n : ''}@${DOMAIN}`; if (!taken.has(login)) return login; }
  }
  // The login name of someone on the team. It stays the same for good.
  ensure(userId, username) {
    if (!this.get(userId)) { this.file.data[userId] = { login: this.nameFor(userId, username) }; this.file.save(); }
    return this.get(userId).login;
  }
  find(name) {
    let login = String(name ?? '').trim().toLowerCase().slice(0, 80);
    if (login && !login.includes('@')) login += `@${DOMAIN}`;
    login = current(login);
    return Object.entries(this.file.data).find(([, x]) => x.login === login)?.[0] ?? null;
  }
  // Starts a sign-in. `ask` goes to the browser and `code` to the person: both are needed, so nobody can use up someone else's code.
  // An unknown name gets the same answer, without a code.
  begin(name, allowed = () => true) {
    const now = Date.now(); const found = this.find(name); const userId = found && allowed(found) ? found : null;
    for (const [key, x] of this.codes) if (x.until <= now) this.codes.delete(key);
    const ask = crypto.randomBytes(24).toString('hex');
    const recent = (this.asked.get(userId) ?? []).filter((at) => at > now - ASK_TIME);
    const late = userId && recent.length >= ASKS;
    if (userId && !late) this.asked.set(userId, [...recent, now]);
    if (this.codes.size >= MAX_OPEN) { const old = [...this.codes].find(([, x]) => !x.userId); if (old) this.codes.delete(old[0]); }
    const entry = { userId: late ? null : userId, code: String(crypto.randomInt(100_000_000)).padStart(8, '0'), at: now, until: now + CODE_TIME, tries: 0 };
    this.codes.set(hash(ask), entry);
    return { ask, userId: entry.userId, code: entry.userId && entry.code };
  }
  // Returns who signed in. The code is gone after that, and after too many wrong ones.
  finish(ask, code) {
    const key = hash(ask); const x = this.codes.get(key);
    if (!x || x.until <= Date.now()) { this.codes.delete(key); throw new UserError('That code is over. Ask for a new one.', 'code_over'); }
    if (!x.userId || !same(x.code, String(code ?? '').replace(/[\s-]/g, ''))) {
      x.tries += 1;
      if (x.tries >= TRIES) { this.codes.delete(key); throw new UserError('That code is over. Ask for a new one.', 'code_over'); }
      throw new UserError('That code is not right.', 'wrong_otp');
    }
    this.forget(x.userId);
    return x.userId;
  }
  // For the person who runs Haki, when a code doesn't arrive.
  waiting() { return [...this.codes.values()].filter((x) => x.userId && x.until > Date.now()).map(({ userId, code, until, told }) => ({ userId, code, until, told: told ?? null })); }
  told(ask, arrived) { const x = this.codes.get(hash(ask)); if (x) x.told = arrived; }
}
