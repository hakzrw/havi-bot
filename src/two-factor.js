// Codes from an authenticator app (TOTP, RFC 6238), and recovery codes that each work once.
// For users it is a second step that they choose. For the team it is a way in by itself, next to the code by Discord DM.
import crypto from 'node:crypto';
import qrcode from 'qrcode-generator';
import { UserError } from './names.js';

const STEP = 30_000;
const WAIT = 3 * 86_400_000; // before a lost phone is removed
const SETUP_TIME = 15 * 60_000;
const TRIES = 8; // wrong codes of one person in TRY_TIME
const TRY_TIME = 15 * 60_000;
const MISSES = 10; // wrong app codes on the team's sign-in page before only a Discord code works
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function toBase32(bytes) {
  let bits = ''; for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  return bits.match(/.{1,5}/g).map((x) => LETTERS[parseInt(x.padEnd(5, '0'), 2)]).join('');
}
const fromBase32 = (text) => Buffer.from([...text].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, '0')).join('').match(/.{8}/g).map((x) => parseInt(x, 2)));
export function codeAt(secret, step) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', fromBase32(secret)).update(counter).digest();
  return String((mac.readUInt32BE(mac[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
// The picture that the authenticator app scans, as one drawing for an SVG.
function picture(text) {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const size = qr.getModuleCount(); let path = '';
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  return { size, path };
}

export class TwoFactor {
  // file: a JsonFile with { [userId]: { secret, codes, last, resetAt } }. tell(userId, key) sends a security message.
  constructor(file, { keepsData, tell = async () => {} }) { this.file = file; this.keepsData = keepsData; this.tell = tell; this.setups = new Map(); this.wrong = new Map(); }
  get(userId) {
    const found = Object.hasOwn(this.file.data, userId) ? this.file.data[userId] : null;
    if (found?.resetAt && found.resetAt <= Date.now()) { this.remove(userId); return null; }
    return found;
  }
  on(userId) { return Boolean(this.get(userId)); }
  status(userId) { const x = this.get(userId); return { on: Boolean(x), codes: x?.codes.length ?? 0, resetAt: x?.resetAt ?? null, possible: this.keepsData }; }
  remove(userId) { delete this.file.data[userId]; this.file.save(); }

  start(userId, name) {
    if (!this.keepsData) throw new UserError('Haki needs storage first.', 'no_storage');
    if (this.on(userId)) throw new UserError('Two-factor sign-in is already on.', 'two_on');
    const secret = toBase32(crypto.randomBytes(20));
    for (const [id, s] of this.setups) if (s.until < Date.now()) this.setups.delete(id);
    this.setups.set(userId, { secret, until: Date.now() + SETUP_TIME });
    const label = encodeURIComponent(`Haki:${name}`);
    return { secret, picture: picture(`otpauth://totp/${label}?secret=${secret}&issuer=Haki`) };
  }
  pace(userId) {
    const recent = (this.wrong.get(userId) ?? []).filter((at) => at > Date.now() - TRY_TIME);
    if (recent.length >= TRIES) throw new UserError('Too many wrong codes. Try again in 15 minutes.', 'too_many_codes');
    return recent;
  }
  fail(userId, recent) { this.wrong.set(userId, [...recent, Date.now()]); throw new UserError('That code is not right.', 'wrong_code'); }
  // Returns the matching time step, or null. A code can't be used twice.
  match(secret, code, last = 0) {
    const now = Math.floor(Date.now() / STEP);
    return [now, now - 1, now + 1].find((step) => step > last && same(codeAt(secret, step), code)) ?? null;
  }
  newCodes() { return Array.from({ length: 10 }, () => toBase32(crypto.randomBytes(10)).slice(0, 12).replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3')); }
  finish(userId, code) {
    if (this.on(userId)) throw new UserError('Two-factor sign-in is already on.', 'two_on');
    const setup = this.setups.get(userId);
    if (!setup || setup.until < Date.now()) throw new UserError('That took too long. Start again.', 'setup_over');
    const recent = this.pace(userId);
    const last = this.match(setup.secret, String(code ?? '').replace(/\s/g, ''));
    if (last === null) this.fail(userId, recent);
    const codes = this.newCodes();
    this.file.data[userId] = { secret: setup.secret, codes: codes.map((c) => hash(c.replaceAll('-', ''))), last, at: Date.now() };
    this.file.save(); this.setups.delete(userId); this.wrong.delete(userId);
    this.tell(userId, 'on');
    return codes;
  }
  // Accepts a code from the app or a recovery code. Throws when it is wrong.
  check(userId, code) {
    const own = this.get(userId);
    if (!own) return;
    const recent = this.pace(userId);
    const text = String(code ?? '').toUpperCase().replace(/[\s-]/g, '').slice(0, 40);
    if (/^\d{6}$/.test(text)) {
      const step = this.match(own.secret, text, own.last);
      if (step === null) this.fail(userId, recent);
      own.last = step;
    } else {
      const at = own.codes.indexOf(hash(text));
      if (at < 0) this.fail(userId, recent);
      own.codes.splice(at, 1);
      this.tell(userId, 'recovery');
    }
    this.wrong.delete(userId);
    this.file.save();
  }
  // The app as the only step, for the team. Here the login name is all that a stranger needs to start guessing,
  // so after a few wrong codes this way closes until the person signs in through Discord. Recovery codes don't work here.
  opens(userId, code) {
    const own = this.get(userId); const text = String(code ?? '').replace(/[\s-]/g, '');
    if (!own || own.shut || !/^\d{6}$/.test(text)) return false;
    const step = this.match(own.secret, text, own.last);
    if (step === null) {
      own.missed = (own.missed ?? 0) + 1;
      if (own.missed >= MISSES) { own.shut = true; this.file.save(); this.tell(userId, 'shut'); } else this.file.soon();
      return false;
    }
    own.last = step; delete own.missed; delete own.resetAt; this.file.save();
    return true;
  }
  // After a sign-in through Discord, the app works again.
  reopen(userId) { const own = this.get(userId); if (!own?.shut && !own?.missed) return; delete own.shut; delete own.missed; this.file.save(); }
  // Whoever still has the phone stops a request to remove it.
  keep(userId) { const own = this.get(userId); if (!own?.resetAt) return false; delete own.resetAt; this.file.save(); return true; }
  drop(userId) { this.remove(userId); this.tell(userId, 'off'); }
  off(userId, code) { this.check(userId, code); this.remove(userId); this.tell(userId, 'off'); }
  renew(userId, code) {
    if (!this.on(userId)) throw new UserError('Turn on two-factor sign-in first.');
    this.check(userId, code);
    const codes = this.newCodes();
    this.get(userId).codes = codes.map((c) => hash(c.replaceAll('-', '')));
    this.file.save();
    return codes;
  }
  // For a lost phone without recovery codes: it goes off after three days, unless someone stops it.
  lose(userId) {
    const own = this.get(userId);
    if (!own) return null;
    own.resetAt ??= Date.now() + WAIT;
    this.file.save();
    return own.resetAt;
  }
}
