// The team that helps the person who runs Haki. A dev only answers tickets, unless they get more.
import path from 'node:path';
import { JsonFile } from './json-file.js';
import { UserError } from './names.js';
import { Activity } from './portal.js';
import { REACH } from './reach.js';

// ask to open servers; see how Haki is doing; AI drafts, paid by the owner's key; approve requests and give out tickets
export const RIGHTS = ['servers', 'status', 'ai', 'approve'];
// Ready-made roles. The person who runs Haki can still change each part.
export const JOBS = {
  trainee: { title: 'Trainee', can: {}, level: 'basic' },
  agent: { title: 'Support Agent', can: { servers: true }, level: 'basic' },
  senior: { title: 'Senior Support Agent', can: { servers: true }, level: 'senior' },
  tech: { title: 'Developer', can: { servers: true, status: true }, level: 'senior' },
  lead: { title: 'Team Lead', can: { servers: true, status: true, approve: true }, level: 'full' },
};
const MAX = 20;
// A first name and a surname, or neither. No line breaks or signs that change a Discord message.
export const names = ({ first, surname }) => { const [a, b] = [first, surname].map((x) => String(x ?? '').replace(/[\p{C}*_~`|<>\\]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40)); return { first: a, surname: a ? b : '' }; };
const rights = (can) => Object.fromEntries(RIGHTS.map((r) => [r, can?.[r] === true]));

export class Devs {
  // file: a JsonFile with { list: { [userId]: { name, can, at, last } } }
  constructor(file, client, ctx, { keepsData }) { this.file = file; this.client = client; this.ctx = ctx; this.keepsData = keepsData; file.data = { list: {}, ...file.data };
    this.activity = ctx.activity = new Activity(new JsonFile(path.join(path.dirname(file.file), 'activity.json'), []));
    // The history was kept with the devs before 3.35.
    if (file.data.log) { if (!this.activity.file.data.length && file.data.log.length) { this.activity.file.data = file.data.log.map((x) => ({ userId: null, ...x })); this.activity.file.save(); } delete file.data.log; file.save(); }
  }
  get(userId) { return Object.hasOwn(this.file.data.list, String(userId)) ? this.file.data.list[userId] : null; }
  has(userId) { return Boolean(this.get(userId)); }
  can(userId, right) { return this.get(userId)?.can[right] === true; }
  // How far they may reach into servers that let them in.
  level(userId) { return REACH.includes(this.get(userId)?.level) ? this.get(userId).level : 'basic'; }
  ids() { return Object.keys(this.file.data.list); }
  list() { return Object.entries(this.file.data.list).map(([id, x]) => ({ id, ...x, staff: this.ctx.support?.staffName(id) ?? null, level: this.level(id), two: this.ctx.twoFactor?.on(id) ?? false, score: this.ctx.portal?.score(id) ?? null, trained: this.ctx.portal?.trained(id).length ?? 0 })); }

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
  async add({ who, can, level, job, first, surname }) {
    if (!this.keepsData) throw new UserError('Haki needs storage first.', 'no_storage');
    if (this.ids().length >= MAX) throw new UserError('That is a lot of devs. Remove one first.', 'too_many_devs');
    const user = await this.find(who);
    if (!user || user.bot) throw new UserError('Nobody found with that name.', 'no_person');
    if (this.ctx.managers.isOperator(user.id) || this.has(user.id)) throw new UserError('That person is already a dev.', 'is_dev');
    this.file.data.list[user.id] = { name: user.username, ...names({ first, surname }), can: rights(can), level: REACH.includes(level) ? level : 'basic', ...(Object.hasOwn(JOBS, String(job)) ? { job, title: JOBS[job].title } : {}), at: Date.now(), last: null };
    this.note(user.id, 'joined');
    return { id: user.id, name: user.username };
  }
  change({ id, can, shown, title, level, job, first, surname }) {
    const dev = this.get(id);
    if (!dev) throw new UserError('That person is no longer a dev.', 'gone');
    const text = (value, max) => String(value ?? '').trim().slice(0, max);
    Object.assign(dev, first === undefined ? {} : names({ first, surname }), { can: rights(can), shown: text(shown, 32) || dev.name, title: text(title, 60) || 'Dev', level: REACH.includes(level) ? level : 'basic', job: Object.hasOwn(JOBS, String(job)) ? job : null });
    this.note(id, 'changed');
  }
  remove({ id }) {
    const dev = this.get(id);
    if (!dev) throw new UserError('That person is no longer a dev.', 'gone');
    this.note(id, 'removed');
    delete this.file.data.list[id];
    this.file.save();
  }
  // What everyone on the team did, for the person who runs Haki.
  note(userId, what, detail = '') {
    const dev = this.get(userId);
    if (!dev && !this.ctx.managers.isOperator(userId)) return;
    if (dev && !['joined', 'changed', 'removed', 'reset'].includes(what)) { dev.last = Date.now(); this.file.save(); }
    const by = this.nameIn(userId); const often = ['signin', 'opened'].includes(what);
    this.activity[often ? 'once' : 'add'](userId, by, what, detail);
  }
  nameIn(userId) { return this.ctx.support?.staffName(userId) ?? this.get(userId)?.name ?? this.ctx.support?.staff({ id: userId }).name ?? 'Haki Dev'; }
  log() { return this.activity.list().slice(0, 8); }
}
