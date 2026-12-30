// The technical side of Haki, for the portal of the person who runs it.
import fs from 'node:fs';
import path from 'node:path';
import { format } from 'node:util';
import { version as library } from 'discord.js';

const KEEP = 50;
// Nothing that opens an account may reach the page.
const SECRETS = [/sk-ant-[\w-]+/g, /[\w-]{23,30}\.[\w-]{6}\.[\w-]{27,45}/g, /(login#)[\w-]+/g];
export function hide(text, secrets = []) {
  let out = text;
  for (const s of secrets) if (s && s.length > 7) out = out.split(s).join('[hidden]');
  for (const s of SECRETS) out = out.replace(s, '[hidden]');
  return out;
}
const sizeOf = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? sizeOf(path.join(dir, f.name)) : fs.statSync(path.join(dir, f.name)).size), 0); } catch { return 0; } };
const near = (bytes, step) => Math.round(bytes / 1_048_576 / step) * step; // rounded, so the page isn't redrawn all the time

export class Health {
  constructor(file, ctx) {
    this.file = file; this.ctx = ctx; this.started = Date.now(); this.commands = 0; this.dms = 0; this.reconnects = 0; this.saving = null;
    if (!Array.isArray(file.data)) file.data = [];
  }
  secrets() { return [process.env.DISCORD_TOKEN, process.env.ANTHROPIC_API_KEY, process.env.DISCORD_CLIENT_SECRET]; }
  // Remembers what went wrong. The same error in a row is counted, not repeated.
  add(args, crash = false) {
    const text = hide(format(...args), this.secrets()).split('\n').slice(0, 4).join('\n').slice(0, 600);
    const last = this.file.data.at(-1);
    if (last?.text === text) Object.assign(last, { at: Date.now(), n: last.n + 1 });
    else this.file.data = [...this.file.data, { at: Date.now(), text, n: 1, crash }].slice(-KEEP);
    this.ctx.watch?.error(text);
    this.saving ??= setTimeout(() => this.save(), 2000).unref();
  }
  save() { clearTimeout(this.saving); this.saving = null; try { this.file.save(); } catch { /* a full disk must not cause more errors */ } }
  watch() {
    const print = console.error.bind(console);
    console.error = (...args) => { print(...args); this.add(args); };
    process.on('uncaughtExceptionMonitor', (error) => { this.add([error], true); this.save(); });
  }
  clear() { this.file.data = []; this.save(); }
  // What the team shares in its chat, in MB.
  files() { const x = this.ctx.team?.space?.(); return x ? { used: near(x.used, 1), limit: near(x.limit, 10), full: x.used > x.limit * 0.85 } : null; }
  read(client, { version, signIn, open = true }) {
    const { ctx } = this; const cpu = process.cpuUsage();
    let free = null;
    try { const disk = fs.statfsSync(ctx.dataDir); free = near(disk.bavail * disk.bsize, 100); } catch { /* not every system says */ }
    const guilds = [...client.guilds.cache.values()];
    return {
      started: this.started, updated: ctx.settings.data._updated ?? null, version, connected: client.ws.status === 0, reconnects: this.reconnects,
      memory: near(process.memoryUsage().rss, 10), cpu: Math.round((cpu.user + cpu.system) / 10_000 / process.uptime()), data: near(sizeOf(ctx.dataDir), 1), free, files: this.files(),
      node: process.versions.node, library, keepsData: ctx.keepsData !== false, joins: ctx.seesJoins === true, reads: ctx.seesMessages === true, statuses: ctx.seesStatuses === true, signIn, open, ai: ctx.assistant.ready,
      servers: guilds.length, unavailable: guilds.filter((g) => g.available === false).length, timers: Object.keys(ctx.store.items).length,
      commands: this.commands, dms: this.dms, errors: [...this.file.data].reverse(),
    };
  }
}
