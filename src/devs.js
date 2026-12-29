// The team that helps the person who runs Haki. A dev only answers tickets, unless they get more.
import { UserError } from './names.js';

export const RIGHTS = ['servers', 'status', 'ai']; // ask to open servers; see how Haki is doing; AI drafts, paid by the owner's key
const MAX = 20;
const MAX_LOG = 300;
const rights = (can) => Object.fromEntries(RIGHTS.map((r) => [r, can?.[r] === true]));

export class Devs {
  // file: a JsonFile with { list: { [userId]: { name, can, at, last } }, log: [] }
  constructor(file, client, ctx, { keepsData }) { this.file = file; this.client = client; this.ctx = ctx; this.keepsData = keepsData; file.data = { list: {}, log: [], ...file.data }; }
  get(userId) { return Object.hasOwn(this.file.data.list, String(userId)) ? this.file.data.list[userId] : null; }
  has(userId) { return Boolean(this.get(userId)); }
  can(userId, right) { return this.get(userId)?.can[right] === true; }
  ids() { return Object.keys(this.file.data.list); }
  list() { return Object.entries(this.file.data.list).map(([id, x]) => ({ id, ...x, two: this.ctx.twoFactor?.on(id) ?? false })); }

  // A user ID, or the exact username of someone in a server of the person who runs Haki.
  async find(who) {
    const text = String(who ?? '').trim().replace(/^@/, '').replace(/^<@!?(\d+)>$/, '$1').toLowerCase();
    if (/^\d{17,20}$/.test(text)) return this.client.users.fetch(text).catch(() => null);
    if (!/^[a-z0-9_.]{2,32}$/.test(text)) return null;
    for (const guild of this.client.guilds.cache.values()) {
      if (guild.available === false || !this.ctx.managers.isOperator(guild.ownerId)) continue;
      const found = [...(await guild.members.search({ query: text, limit: 100 }).catch(() => new Map())).values()].find((m) => m.user.username.toLowerCase() === text);
      if (found) return found.user;
    }
    return null;
  }
  async add({ who, can }) {
    if (!this.keepsData) throw new UserError('Haki needs storage first.', 'no_storage');
    if (this.ids().length >= MAX) throw new UserError('That is a lot of devs. Remove one first.', 'too_many_devs');
    const user = await this.find(who);
    if (!user || user.bot) throw new UserError('Nobody found with that name.', 'no_person');
    if (this.ctx.managers.isOperator(user.id) || this.has(user.id)) throw new UserError('That person is already a dev.', 'is_dev');
    this.file.data.list[user.id] = { name: user.username, can: rights(can), at: Date.now(), last: null };
    this.note(user.id, 'joined');
    return { id: user.id, name: user.username };
  }
  change({ id, can, shown, title }) {
    const dev = this.get(id);
    if (!dev) throw new UserError('That person is no longer a dev.', 'gone');
    const text = (value, max) => String(value ?? '').trim().slice(0, max);
    Object.assign(dev, { can: rights(can), shown: text(shown, 32) || dev.name, title: text(title, 60) || 'Dev' });
    this.note(id, 'changed');
  }
  remove({ id }) {
    const dev = this.get(id);
    if (!dev) throw new UserError('That person is no longer a dev.', 'gone');
    this.note(id, 'removed');
    delete this.file.data.list[id];
    this.file.save();
  }
  // What each dev did, for the person who runs Haki. Their own steps are not listed.
  note(userId, what, detail = '') {
    const dev = this.get(userId);
    if (!dev) return;
    const at = Date.now();
    if (!['joined', 'changed', 'removed', 'reset'].includes(what)) dev.last = at;
    this.file.data.log = [...this.file.data.log, { at, by: dev.name, what, detail: String(detail ?? '').slice(0, 120) }].slice(-MAX_LOG);
    this.file.save();
  }
  log() { return this.file.data.log.slice(-100).reverse(); }
}
