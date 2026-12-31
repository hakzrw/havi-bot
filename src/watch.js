// Tells the person who runs Haki when something needs them: a restart nobody asked for, repeated errors, or a ticket that waits too long.
// When Haki is fully offline it can't write to anyone, so an outside service has to look at /alive.
import { langOfUser, teller } from './lang.js';
import { UserError } from './names.js';

const MINUTE = 60_000; const HOUR = 60 * MINUTE;
const MANY = 5; // errors
const SOON = 10 * MINUTE; // within this time
const QUIET = 6 * HOUR; // between two messages about errors
export const LATE = [4, 8, 12, 24, 48]; // hours

// The messages themselves.
export async function tellAlert(support, kind, { away, crash, count, text, late } = {}) {
  const boss = support.ctx.managers.operatorId(); if (!boss) return false;
  const lang = langOfUser(boss); const t = teller(lang); const code = (x) => `\`\`\`\n${String(x).replaceAll('`', "'").slice(0, 600)}\n\`\`\``;
  const hours = (at) => Math.max(1, Math.floor((Date.now() - at) / HOUR));
  if (kind === 'tickets') for (const x of late) if (x.assignee && x.assignee !== boss) support.notice(x.assignee, 'ticket_late', { ticket: x.id });
  const [title, body] = {
    restart: () => [t`⚠️ Haki restarted by itself`, `${t`It was away for about ${away} min and works again.`}${crash ? `\n\n${t`The last thing it wrote:`}\n${code(crash)}` : ''}`],
    errors: () => [t`⚠️ Haki has several errors`, `${t`${count} errors in 10 minutes. The latest one:`}\n${code(text)}\n${t`If one feature causes them, you can pause just that one in the dev portal, under **Feature switch**.`}`],
    tickets: () => [late.length === 1 ? t`⏰ A ticket is waiting too long` : t`⏰ ${late.length} tickets are waiting too long`, late.slice(0, 10).map((x) => t`**Ticket ${x.id}** · ${support.from(x, t)} · ${hours(support.waiting(x))} h`).join('\n')],
    test: () => [t`🔔 This is a test`, t`Alerts from Haki arrive here.`],
  }[kind]();
  return support.tell(boss, title, body, lang, '/dev');
}

export class Watch {
  // file: a JsonFile with { on: { restart, errors, tickets }, late, beat, clean, version, restarts }
  constructor(file, ctx, { version, tell }) {
    this.file = file; this.ctx = ctx; this.version = version; this.tell = tell; this.errors = [];
    file.data = { ...file.data, on: { restart: true, errors: true, tickets: true, ...file.data.on }, late: LATE.includes(file.data.late) ? file.data.late : 24 };
  }
  get data() { return this.file.data; }
  read() { return { on: this.data.on, late: this.data.late, choices: LATE }; }
  set({ on, late }) {
    if (!LATE.includes(late)) throw new UserError('Pick a number from the list.');
    this.data.on = Object.fromEntries(['restart', 'errors', 'tickets'].map((k) => [k, on?.[k] === true])); this.data.late = late; this.file.save();
  }
  // Called once Haki is connected. An update or a stop by the host is said goodbye to first, anything else is not.
  async started(now = Date.now(), crash = null) {
    const { beat, clean, version, on, told = 0 } = this.data; const alone = beat && !clean && version === this.version;
    Object.assign(this.data, { beat: now, clean: false, version: this.version }); this.file.save();
    // Haki that falls over again and again sends one message an hour.
    if (!alone || !on.restart || told > now - HOUR) return false;
    this.data.told = now; this.file.save();
    const away = Math.max(1, Math.round((now - beat) / MINUTE));
    return this.tell('restart', { away, crash });
  }
  pulse(now = Date.now()) { this.data.beat = now; this.file.save(); return this.tickets(now); }
  stopped() { this.data.clean = true; this.data.beat = Date.now(); this.file.save(); }
  // Every error comes through here. The message itself may fail too, so the time is noted first.
  error(text, now = Date.now()) {
    this.errors = [...this.errors.filter((at) => at > now - SOON), now].slice(-MANY);
    if (!this.data.on.errors || this.errors.length < MANY || this.data.warned > now - QUIET) return false;
    this.data.warned = now; this.errors = []; this.file.soon();
    this.tell('errors', { count: MANY, text });
    return true;
  }
  // Each wait is reported once. When the person writes again after an answer, a new wait starts.
  async tickets(now = Date.now()) {
    if (!this.data.on.tickets || !this.ctx.support) return 0;
    const late = this.ctx.support.data.tickets.filter((x) => { const since = this.ctx.support.waiting(x); return since && since < now - this.data.late * HOUR && x.warned !== since; });
    if (!late.length) return 0;
    for (const x of late) x.warned = this.ctx.support.waiting(x);
    this.ctx.support.save();
    await this.tell('tickets', { late });
    return late.length;
  }
}
