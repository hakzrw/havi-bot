// How Haki grows: servers that came and went, what people use, and why they leave. It keeps numbers only, no names of people or servers.
import { ActionRowBuilder, StringSelectMenuBuilder } from 'discord.js';
import { readIdeas, readStars } from './club.js';
import { sorry } from './desk.js';
import { readDoor, readWelcome } from './door.js';
import { inInteraction, langOfUser, teller } from './lang.js';
import { readCoins, readLevels } from './levels.js';
import { readBirthday, readInvites } from './life.js';
import { readLogs } from './logs.js';
import { readGuard } from './protect.js';
import { readRooms } from './rooms.js';
import { readShield } from './shield.js';
import { featureOf, featureOfAction } from './switches.js';

const DAY = 86_400_000;
const KEEP = 90; // days
const MAX = 500; // servers that left
export const REASONS = ['hard', 'missing', 'broken', 'other_bot', 'closing', 'mistake', 'else'];
const dayOf = (at) => new Date(at).toISOString().slice(0, 10);

export class Growth {
  // file: a JsonFile with { days: { [day]: { a, r, c, u: { [feature]: n } } }, left: [{ id, at, size, stayed, why }], next, known, ask, asked }
  constructor(file, client, ctx) {
    this.file = file; this.client = client; this.ctx = ctx;
    file.data = { days: {}, left: [], next: 1, known: null, ask: true, asked: {}, ...file.data };
  }
  get data() { return this.file.data; }
  day(now = Date.now()) {
    const key = dayOf(now);
    if (!Object.hasOwn(this.data.days, key)) {
      this.data.days[key] = { a: 0, r: 0, u: {} };
      for (const old of Object.keys(this.data.days).sort().slice(0, -KEEP)) delete this.data.days[old];
    }
    const day = this.data.days[key]; day.c = this.client.guilds.cache.size;
    return day;
  }
  // At the start: what changed while Haki was away. The very first time, the servers that are there are not new.
  look(now = Date.now()) {
    const here = [...this.client.guilds.cache.keys()]; const known = this.data.known;
    if (known) {
      for (const id of here) if (!known.includes(id)) this.day(now).a += 1;
      for (const id of known) if (!here.includes(id)) this.leave({ size: null, stayed: null }, now);
    }
    this.data.known = here; this.day(now);
    for (const [id, at] of Object.entries(this.data.asked)) if (at < now - 30 * DAY) delete this.data.asked[id];
    this.file.save();
  }
  leave({ size, stayed }, now) {
    this.day(now).r += 1;
    const left = { id: this.data.next, at: now, size, stayed, why: null }; this.data.next += 1;
    this.data.left = [...this.data.left.filter((x) => x.at > now - 365 * DAY), left].slice(-MAX);
    return left;
  }
  added(guild, now = Date.now()) {
    if (this.data.known?.includes(guild.id)) return;
    this.data.known = [...(this.data.known ?? []), guild.id]; this.day(now).a += 1; this.file.save();
  }
  // Asks the owner once why, unless it is the person who runs Haki. Many inboxes are closed, and that is fine.
  async removed(guild, now = Date.now()) {
    if (this.data.known && !this.data.known.includes(guild.id)) return;
    this.data.known = (this.data.known ?? []).filter((id) => id !== guild.id);
    const at = guild.joinedTimestamp ?? guild.members?.me?.joinedTimestamp;
    const left = this.leave({ size: guild.memberCount ?? null, stayed: at ? Math.max(0, Math.round((now - at) / DAY)) : null }, now);
    const owner = guild.ownerId; const wanted = this.data.ask && owner && !this.ctx.managers.isOperator(owner) && !(this.data.asked[owner] > now - 30 * DAY);
    if (wanted) this.data.asked[owner] = now;
    this.file.save();
    if (!wanted) return;
    const t = teller(langOfUser(owner, guild));
    const menu = new StringSelectMenuBuilder().setCustomId(`why:${left.id}`).setPlaceholder(t`Choose a reason`).addOptions(REASONS.map((value) => ({ value, label: this.reason(value, t) })));
    await this.client.users.send(owner, { content: t`I am no longer in **${guild.name}**. May I ask why? One tap is enough, and it helps to make me better. I won't ask again.\n\nWas it a mistake? Everything waits for you for 30 days: just add me again.`, components: [new ActionRowBuilder().addComponents(menu)], allowedMentions: { parse: [] } }).catch(() => {});
  }
  reason(value, t) {
    return { hard: t`Too difficult to use`, missing: t`Something I need is missing`, broken: t`Something didn't work`, other_bot: t`I use another bot`, closing: t`The server is closing`, mistake: t`It was a mistake`, else: t`Something else` }[value];
  }
  async answer(i) {
    const t = inInteraction(i);
    try {
      const left = this.data.left.find((x) => x.id === Number(i.customId.split(':')[1])); const why = i.values?.[0];
      if (left && REASONS.includes(why)) { left.why = why; this.file.save(); }
      await i.update({ content: t`Thank you! That helps. 💛`, components: [] });
    } catch (e) { await sorry(i, e); }
  }
  // One use of a feature. Who and where are not kept.
  use(feature) { if (!feature) return; const { u } = this.day(); u[feature] = (u[feature] ?? 0) + 1; this.file.soon(); }
  useKind(kind) { this.use(featureOf(kind)); }
  useAction(action) { this.use(featureOfAction(action)); }
  setAsk(on) { this.data.ask = on === true; this.file.save(); }

  // How many servers have each feature on.
  turnedOn() {
    const { settings } = this.ctx; const n = {}; const add = (id, on) => { n[id] = (n[id] ?? 0) + (on ? 1 : 0); };
    for (const g of this.client.guilds.cache.values()) {
      if (g.available === false || !this.ctx.serves(g)) continue;
      const own = settings.data[g.id] ?? {}; const guard = readGuard(settings, g.id);
      add('door', readDoor(settings, g).on); add('welcome', readWelcome(settings, g).on); add('desk', own.desk?.on); add('mail', own.mail?.on); add('forms', own.forms?.length); add('menus', own.menus?.length);
      add('ideas', readIdeas(settings, g).on); add('stars', readStars(settings, g).on); add('rooms', readRooms(settings, g).on); add('birthdays', readBirthday(settings, g).on); add('levels', readLevels(settings, g).on); add('coins', readCoins(settings, g).on); add('invites', readInvites(settings, g).on);
      add('social', own.alerts?.length || own.tiktok?.channelId); add('guard', Object.values(guard).some((x) => x?.on)); add('shield', ['scam', 'links', 'status'].some((k) => readShield(settings, g)[k])); add('logs', readLogs(settings, g).on);
    }
    return n;
  }
  read(now = Date.now()) {
    this.day(now); const days = [];
    for (let n = 29; n >= 0; n -= 1) { const key = dayOf(now - n * DAY); const x = this.data.days[key]; days.push({ day: key, added: x?.a ?? 0, removed: x?.r ?? 0, servers: x?.c ?? null }); }
    const used = {}; for (const { day } of days) for (const [k, v] of Object.entries(this.data.days[day]?.u ?? {})) used[k] = (used[k] ?? 0) + v;
    return { days, used, on: this.turnedOn(), servers: this.client.guilds.cache.size, ask: this.data.ask, reasons: REASONS.map((r) => [r, this.data.left.filter((x) => x.why === r).length]), left: this.data.left.slice(-30).reverse().map(({ id: _, ...x }) => x) };
  }
}
