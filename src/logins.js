// A login name and password for the team only. The names look like email addresses, but no mailbox is behind them:
// Haki never sends anything there. Passwords go out by Discord DM, and only a slow hash of them is stored.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { UserError } from './names.js';

export const DOMAIN = 'haki.team';
const BEFORE = '@havi.team'; // the old name; whoever types it still gets in
const current = (login) => (login.endsWith(BEFORE) ? login.replace(BEFORE, `@${DOMAIN}`) : login);
const MONTH = 30 * 86_400_000;
const TRIES = 8; // wrong passwords for one login in TRY_TIME
const ALL_TRIES = 200; // and for all of them together
const TRY_TIME = 15 * 60_000;
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
const scrypt = promisify(crypto.scrypt);
const slow = (password, salt) => scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const random = () => Array.from({ length: 4 }, () => Array.from({ length: 5 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join('')).join('-');
const NOBODY = { salt: '00'.repeat(16), hash: '00'.repeat(32) };

export class Logins {
  // file: a JsonFile with { [userId]: { login, salt, hash, until, made } }; made: Haki chose this password, not the person
  constructor(file) { this.file = file; this.wrong = new Map(); for (const x of Object.values(file.data)) x.login = current(x.login); }
  get(userId) { return Object.hasOwn(this.file.data, String(userId)) ? this.file.data[userId] : null; }
  status(userId) { const x = this.get(userId); return x && { login: x.login, until: x.until, made: x.made === true, expired: this.expired(userId) }; }
  expired(userId) { const x = this.get(userId); return Boolean(x) && x.until <= Date.now(); }
  remove(userId) { delete this.file.data[userId]; this.file.save(); }

  nameFor(userId, username) {
    const base = String(username).toLowerCase().replace(/[^a-z0-9._]/g, '').replace(/^\.+|\.+$/g, '') || 'dev';
    const taken = new Set(Object.entries(this.file.data).filter(([id]) => id !== String(userId)).map(([, x]) => x.login));
    for (let n = 1; ; n += 1) { const login = `${base}${n > 1 ? n : ''}@${DOMAIN}`; if (!taken.has(login)) return login; }
  }
  async store(userId, login, password, made = false) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = (await slow(password, salt)).toString('hex');
    this.file.data[userId] = { login, salt, hash, until: Date.now() + MONTH, ...(made ? { made } : {}) };
    this.file.save();
    this.wrong.delete(login);
  }
  // Makes a new password. The login name stays the same.
  async issue(userId, username) {
    const password = random(); const login = this.get(userId)?.login ?? this.nameFor(userId, username);
    await this.store(userId, login, password, true);
    return { login, password, until: this.get(userId).until };
  }
  recent(key) { return (this.wrong.get(key) ?? []).filter((at) => at > Date.now() - TRY_TIME); }
  // Returns the user ID. A wrong name and a wrong password get the same answer.
  async check(name, password) {
    let login = String(name ?? '').trim().toLowerCase().slice(0, 80);
    if (!login.includes('@')) login += `@${DOMAIN}`;
    login = current(login);
    const text = String(password ?? '').slice(0, 200);
    if (this.recent(login).length >= TRIES || this.recent('*').length >= ALL_TRIES) throw new UserError('Too many wrong passwords. Try again in 15 minutes.', 'too_many_passwords');
    // Counted before the slow part, so many tries at the same time don't slip through.
    const at = Date.now();
    for (const key of [login, '*']) this.wrong.set(key, [...this.recent(key), at]);
    if (this.wrong.size > 2000) for (const key of this.wrong.keys()) if (!this.recent(key).length) this.wrong.delete(key);
    const [userId, own] = Object.entries(this.file.data).find(([, x]) => x.login === login) ?? [null, NOBODY];
    const good = crypto.timingSafeEqual(await slow(text, own.salt), Buffer.from(own.hash, 'hex'));
    if (!userId || !good) throw new UserError('That login or password is not right.', 'wrong_password');
    this.wrong.delete(login);
    this.wrong.set('*', this.recent('*').filter((x) => x !== at));
    return userId;
  }
  async change(userId, next) {
    const own = this.get(userId);
    if (!own) throw new UserError('You have no password yet.', 'gone');
    const text = String(next ?? '');
    if (text.length < 12) throw new UserError('Use at least 12 characters.', 'short_password');
    if (text.length > 128) throw new UserError('That password is too long.', 'long_password');
    if (text.toLowerCase().includes(own.login.split('@')[0]) || new Set(text).size < 5) throw new UserError('That password is too easy to guess.', 'weak_password');
    if (crypto.timingSafeEqual(await slow(text, own.salt), Buffer.from(own.hash, 'hex'))) throw new UserError('Choose a password that differs from the old one.', 'same_password');
    await this.store(userId, own.login, text);
  }
}
