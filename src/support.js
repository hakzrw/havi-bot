// Contact support: tickets from the dashboard, and the access that a server gives to the person who runs Havi.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits as P } from 'discord.js';
import { UserError } from './names.js';

export const DEV = 'Havi Dev';
export const KINDS = ['question', 'problem', 'request'];
const DAY = 86_400_000;
const MAX_OPEN = 5; // tickets of one person
const MAX_HOUR = 20; // messages of one person
const MAX_LOG = 200;
const KEEP_CLOSED = 90 * DAY;
// Support can never do these. Only the server's own people can.
export const NOT_SUPPORT = new Set(['restore', 'rebuild', 'backupdelete', 'allow', 'refuse', 'endsupport']);
const READS = new Set(['members', 'backupplan']);

const words = {
  en: {
    question: 'Question', problem: 'Problem or complaint', request: 'Request', open: 'Open the dashboard', signIn: 'If it asks you to sign in, write `dashboard` to me here.',
    answered: (n) => `${DEV} answered your ticket ${n}`, fixed: (n) => `Your ticket ${n} is marked as fixed`, fixedText: 'Not solved yet? Answer in the ticket and it opens again.',
    ask: (g, who) => `${who} asks to open ${g}`, askText: (r) => `Reason: ${r}\n\nNothing happens unless you allow it. In the dashboard, open **Support** to allow or refuse. Changes made by support stay, so back up your server first. The page has a button for it.`,
  },
  fr: {
    question: 'Question', problem: 'Problème ou plainte', request: 'Demande', open: 'Ouvrir le tableau de bord', signIn: 'S\'il te demande de te connecter, écris-moi `dashboard` ici.',
    answered: (n) => `${DEV} a répondu à ton ticket ${n}`, fixed: (n) => `Ton ticket ${n} est marqué comme réglé`, fixedText: 'Pas encore réglé ? Réponds dans le ticket et il se rouvre.',
    ask: (g, who) => `${who} demande l'accès à ${g}`, askText: (r) => `Raison : ${r}\n\nRien ne se passe sans ton accord. Dans le tableau de bord, ouvre **Assistance** pour accepter ou refuser. Les changements faits par l'assistance restent, alors sauvegarde d'abord ton serveur. La page a un bouton pour ça.`,
  },
};
const clean = (value, max) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};

export class Support {
  constructor(file, client, ctx) {
    this.file = file; this.client = client; this.ctx = ctx;
    file.data = { next: 1, tickets: [], access: {}, ...file.data };
  }
  get data() { return this.file.data; }
  save() {
    const old = Date.now() - KEEP_CLOSED;
    this.data.tickets = this.data.tickets.filter((x) => x.status === 'open' || x.updated > old);
    this.file.save();
  }
  // The person who runs Havi, and the devs they added.
  onTeam(userId) { return this.ctx.managers.isOperator(userId) || (this.ctx.devs?.has(userId) ?? false); }
  // The portal stays closed until two-factor sign-in is on.
  isDev(userId) { return this.onTeam(userId) && this.ctx.twoFactor?.opensPortal(userId) !== false; }
  isBoss(userId) { return this.ctx.managers.isOperator(userId) && this.isDev(userId); }
  can(userId, right) { return this.isDev(userId) && (this.ctx.managers.isOperator(userId) || this.ctx.devs.can(userId, right)); }
  nameOf({ id }) { const dev = this.ctx.devs?.get(id); return dev && !this.ctx.managers.isOperator(id) ? `${DEV} (${dev.name})` : DEV; }

  async tell(userId, title, text, lang = 'en', page = '/?page=support') {
    if (!userId) return false;
    const w = words[lang] ?? words.en;
    const embed = new EmbedBuilder().setColor(0xffd27a).setTitle(title.slice(0, 256)).setDescription(text.slice(0, 4000));
    const row = this.ctx.publicUrl && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(w.open).setURL(`${this.ctx.publicUrl}${page}`));
    try {
      await this.client.users.send(userId, { embeds: [embed], components: row ? [row] : [], allowedMentions: { parse: [] } });
      return true;
    } catch (error) { console.error('Could not send a support message:', error.message); return false; }
  }
  tellDev(title, text, userId = this.ctx.managers.operatorId()) { return this.tell(userId, title, text, 'en', '/dev'); }
  // A new password for someone on the team. Whoever still used the old one is signed out.
  async sendLogin(userId, username, { lang = 'en', welcome = false } = {}) {
    const { login, password, until } = await this.ctx.logins.issue(userId, username);
    this.ctx.sessions.signOut(userId);
    const day = `<t:${Math.floor(until / 1000)}:D>`;
    const [title, text] = lang === 'fr'
      ? [welcome ? 'Bienvenue dans l\'équipe Havi Dev' : 'Ta connexion Havi Dev', `${welcome ? 'Tu peux maintenant répondre aux tickets d\'assistance.\n\n' : ''}**Identifiant :** \`${login}\`\n**Mot de passe :** ||\`${password}\`||\n\nIl marche jusqu'au ${day}. Ensuite, tu en choisis un nouveau.\n\nL'identifiant n'est pas une adresse email : personne ne peut y écrire. Ne partage ce message avec personne. À la connexion, tu peux choisir ton propre mot de passe. Perdu ? Écris-moi \`password\`.`]
      : [welcome ? 'Welcome to the Havi Dev team' : 'Your Havi Dev login', `${welcome ? 'You can now answer support tickets.\n\n' : ''}**Login:** \`${login}\`\n**Password:** ||\`${password}\`||\n\nIt works until ${day}. After that, you choose a new one.\n\nThe login is not a real email address, so nobody can write to it. Don't share this message with anyone. When you sign in, you can choose your own password. Lost it? Write \`password\` to me.`];
    return this.tell(userId, title, text, lang, '/dev');
  }
  async tellTeam(title, text, except) {
    const ids = [this.ctx.managers.operatorId(), ...(this.ctx.devs?.ids() ?? []).filter((id) => this.isDev(id))].filter((id) => id !== except);
    return (await Promise.all(ids.map((id) => this.tellDev(title, text, id)))).some(Boolean);
  }

  // Tickets
  find(id, userId) {
    const ticket = this.data.tickets.find((x) => x.id === id);
    if (!ticket || (ticket.userId !== userId && !this.isDev(userId))) throw new UserError('That ticket no longer exists.', 'gone');
    return ticket;
  }
  checkPace(userId) {
    const since = Date.now() - 3_600_000;
    const sent = this.data.tickets.filter((x) => x.userId === userId).flatMap((x) => x.messages).filter((m) => !m.dev && m.at > since).length;
    if (sent >= MAX_HOUR) throw new UserError('That is a lot of messages. Try again in an hour.', 'too_many');
  }
  async open(user, guild, { kind, text, lang }) {
    if (!KINDS.includes(kind)) throw new UserError('Pick what it is about.');
    const message = clean(text, 2000);
    if (!this.isDev(user.id)) {
      if (this.data.tickets.filter((x) => x.userId === user.id && x.status === 'open').length >= MAX_OPEN) throw new UserError('You already have 5 open tickets. Add to one of them.', 'too_many_open');
      this.checkPace(user.id);
    }
    const now = Date.now();
    const ticket = {
      id: this.data.next, kind, status: 'open', userId: user.id, userName: user.name, guildId: guild?.id ?? null, guildName: guild?.name ?? null, lang: lang === 'fr' ? 'fr' : 'en',
      at: now, updated: now, seen: { user: now, dev: 0 }, messages: [{ dev: false, by: user.name, text: message, at: now }],
    };
    this.data.next += 1;
    this.data.tickets.push(ticket);
    this.save();
    const told = await this.tellTeam(`New ticket ${ticket.id}: ${words.en[kind]}`, `From **${user.name}**${guild ? `, server **${guild.name}**` : ''}\n\n${message}`, user.id);
    return { id: ticket.id, told };
  }
  async reply(user, { id, text }) {
    const ticket = this.find(id, user.id);
    const message = clean(text, 2000);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    if (!dev && !this.isDev(user.id)) this.checkPace(user.id);
    if (ticket.messages.length >= 200) throw new UserError('This ticket is full. Open a new one.', 'too_many');
    const now = Date.now();
    ticket.messages.push({ dev, by: dev ? DEV : user.name, text: message, at: now, ...(dev ? { who: this.nameOf(user) } : {}) });
    if (dev) this.ctx.devs?.note(user.id, 'reply', id);
    Object.assign(ticket, { updated: now, status: 'open' }); ticket.seen[dev ? 'dev' : 'user'] = now;
    this.save();
    const told = dev ? await this.tell(ticket.userId, words[ticket.lang].answered(ticket.id), `${message}\n\n${words[ticket.lang].signIn}`, ticket.lang)
      : await this.tellTeam(`Ticket ${ticket.id}: new answer from ${user.name}`, message, user.id);
    return { told };
  }
  async status(user, { id, fixed }) {
    const ticket = this.find(id, user.id);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    const status = fixed ? 'fixed' : 'open';
    if (ticket.status === status) return {};
    const now = Date.now();
    Object.assign(ticket, { status, updated: now }); ticket.seen[dev ? 'dev' : 'user'] = now;
    this.save();
    const w = words[ticket.lang];
    if (dev) this.ctx.devs?.note(user.id, fixed ? 'fixed' : 'reopened', id);
    if (dev && fixed) await this.tell(ticket.userId, w.fixed(ticket.id), w.fixedText, ticket.lang);
    if (!dev) await this.tellTeam(`Ticket ${ticket.id} ${fixed ? 'closed' : 'opened again'} by ${user.name}`, ticket.messages[0].text, user.id);
    return {};
  }
  see(user, { id }) {
    const ticket = this.find(id, user.id);
    ticket.seen[this.isDev(user.id) && ticket.userId !== user.id ? 'dev' : 'user'] = Date.now();
    this.save();
  }
  isNew(ticket, userId) { return ticket.updated > ticket.seen[ticket.userId === userId ? 'user' : 'dev']; }
  listFor(userId) {
    const all = this.isDev(userId);
    return this.data.tickets.filter((x) => all || x.userId === userId).sort((a, b) => b.updated - a.updated)
      .map(({ seen, userId: author, lang, ...x }) => ({ ...x, messages: x.messages.map(({ who, ...m }) => (all && who ? { ...m, by: who } : m)), mine: author === userId, fresh: this.isNew({ seen, updated: x.updated, userId: author }, userId) }));
  }
  unread(userId) { return this.data.tickets.filter((x) => (x.userId === userId || this.isDev(userId)) && this.isNew(x, userId)).length; }

  // Access to a server
  record(guildId) {
    const found = this.data.access[guildId];
    return found?.status === 'on' && found.until <= Date.now() ? { ...found, status: 'ended' } : found ?? null;
  }
  // The dev who asked, or the person who runs Havi, as a guest in a server that said yes. They rank below its admin roles.
  guest(guild, userId) {
    if (!guild || guild.available === false || !this.ctx.serves(guild) || !this.can(userId, 'servers') || this.record(guild.id)?.status !== 'on') return null;
    const boss = this.ctx.managers.isOperator(userId);
    if (!boss && this.record(guild.id).askedBy !== userId) return null;
    const admins = [...guild.roles.cache.values()].filter((r) => !r.managed && r.id !== guild.id && r.permissions.has(P.Administrator)).map((r) => r.position);
    const position = admins.length ? Math.min(...admins) : guild.members.me.roles?.highest.position ?? Infinity;
    return { id: userId, name: this.nameOf({ id: userId }), member: { roles: { highest: { position } } }, support: true };
  }
  guests(userId) { return [...this.client.guilds.cache.values()].filter((g) => this.guest(g, userId)); }
  async ask(user, { guildId, reason }) {
    if (!this.can(user.id, 'servers')) throw new UserError('Only the person who runs Havi can do that.', 'gone');
    const guild = this.client.guilds.cache.get(String(guildId));
    if (!guild || !this.ctx.serves(guild)) throw new UserError('Havi is no longer in that server.', 'gone');
    const why = clean(reason, 500);
    const now = this.record(guild.id);
    if (now?.status === 'on') throw new UserError('You already have access.', 'has_access');
    if (now?.status === 'asked') throw new UserError('You already asked. Wait for their answer.', 'asked');
    if (now?.status === 'refused' && now.answeredAt > Date.now() - DAY) throw new UserError('They refused less than a day ago. Ask again tomorrow.', 'refused');
    this.data.access[guild.id] = { status: 'asked', reason: why, askedBy: user.id, who: this.nameOf(user), askedAt: Date.now(), log: now?.log ?? [] };
    this.save();
    this.ctx.devs?.note(user.id, 'ask', guild.name);
    const lang = this.data.tickets.findLast((x) => x.guildId === guild.id)?.lang ?? 'en';
    const w = words[lang];
    return { told: await this.tell(guild.ownerId, w.ask(guild.name, this.nameOf(user)), `${w.askText(why)}\n\n${w.signIn}`, lang) };
  }
  // The answer of the server's owner or an admin.
  async allow(guild, { days, backup }, by) {
    const now = this.record(guild.id);
    if (now?.status !== 'asked') throw new UserError('That request is no longer open.', 'gone');
    if (![1, 3, 7].includes(days)) throw new UserError('Pick 1, 3 or 7 days.');
    if (backup === true) this.ctx.backups.add(guild, 'hand', by.name); // before the access starts
    this.data.access[guild.id] = { ...now, status: 'on', by: by.name, answeredAt: Date.now(), until: Date.now() + days * DAY };
    this.save();
    await this.tellDev(`You can open ${guild.name}`, `${by.name} allowed it for ${days} ${days === 1 ? 'day' : 'days'}.\n${this.backupsOf(guild).own ? 'They made a backup.' : '**They did not make a backup.** Ask them for one before you change anything.'}`, now.askedBy);
  }
  async refuse(guild, by) {
    const now = this.record(guild.id);
    if (now?.status !== 'asked') throw new UserError('That request is no longer open.', 'gone');
    this.data.access[guild.id] = { ...now, status: 'refused', by: by.name, answeredAt: Date.now() };
    this.save();
    await this.tellDev(`${guild.name} said no`, `${by.name} refused the request. You can ask again in a day.`, now.askedBy);
  }
  async end(guild, by) {
    const now = this.record(guild.id);
    if (!['on', 'asked'].includes(now?.status)) return;
    this.data.access[guild.id] = { ...now, status: 'ended', until: Date.now(), endedBy: by.name };
    this.save();
    if (!by.support) await this.tellDev(`Your access to ${guild.name} ended`, `${by.name} ended it.`, now.askedBy);
  }
  // Someone who is no longer a dev, or may no longer open servers, leaves them all at once.
  endFor(userId) {
    for (const [id, x] of Object.entries(this.data.access)) if (x.askedBy === userId && ['on', 'asked'].includes(x.status)) this.data.access[id] = { ...x, status: 'ended', until: Date.now(), endedBy: DEV };
    this.save();
  }
  // Everything support changed, for the server's own people to see.
  note(guild, action, what, by) {
    if (!READS.has(action)) this.ctx.devs?.note(by.id, 'did', `${guild.name}: ${action}${what ? `, ${what}` : ''}`);
    const now = this.data.access[guild.id];
    if (!now || READS.has(action)) return;
    now.log = [...now.log, { at: Date.now(), who: by.name, action, what: String(what ?? '').slice(0, 100) }].slice(-MAX_LOG);
    this.save();
  }
  // `own` is a backup that the server's people made after support asked for access.
  backupsOf(guild) {
    const list = this.ctx.backups.list(guild.id); const since = this.data.access[guild.id]?.askedAt ?? Infinity;
    return { last: list[0]?.at ?? null, own: list.find((b) => b.kind === 'hand' && !b.by?.startsWith(DEV) && b.at >= since)?.at ?? null };
  }
  forGuild(guild) {
    const now = this.record(guild.id);
    if (!now) return null;
    return { status: now.status, who: now.who ?? DEV, reason: now.reason, askedAt: now.askedAt, by: now.by ?? null, until: now.until ?? null, log: now.log.slice(-50).reverse(), backup: this.backupsOf(guild) };
  }
  servers(ownIds) {
    return [...this.client.guilds.cache.values()].filter((g) => g.available !== false && this.ctx.serves(g)).map((g) => {
      const now = this.record(g.id);
      return { id: g.id, name: g.name, members: g.memberCount, mine: ownIds.has(g.id), status: now?.status ?? null, until: now?.until ?? null, backup: this.backupsOf(g) };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }
  forget(isHere) {
    for (const id of Object.keys(this.data.access)) if (!isHere(id)) delete this.data.access[id];
    this.save();
  }
}
