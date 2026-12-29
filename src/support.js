// Contact support: tickets from the dashboard, and the access that a server gives to the person who runs Haki.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits as P } from 'discord.js';
import { langOfUser, teller, wordIn } from './lang.js';
import { oldName, UserError } from './names.js';

export const DEV = 'Haki Dev';
export const KINDS = ['question', 'problem', 'request'];
export const STATUSES = ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'];
const over = (x) => ['resolved', 'closed'].includes(x.status);
const DAY = 86_400_000;
const MAX_OPEN = 5; // tickets of one person
const MAX_HOUR = 20; // messages of one person
const MAX_LOG = 200;
const MAX_CHAT = 500;
const KEEP_CLOSED = 90 * DAY;
const MAX_LESSONS = 500; // closing notes, kept after their ticket is gone
const BOSS_TITLE = 'Founder, Owner & Dev';
// Support can never do these. Only the server's own people can.
export const NOT_SUPPORT = new Set(['restore', 'rebuild', 'backupdelete', 'allow', 'refuse', 'endsupport']);
const READS = new Set(['members', 'backupplan']);

const words = {
  en: {
    question: 'Question', problem: 'Problem or complaint', request: 'Request', open: 'Open the dashboard', signIn: 'If it asks you to sign in, write `dashboard` to me here.',
    answered: (n, who) => `${who} answered your ticket ${n}`, status: 'Status', signOff: 'You can follow it under **Support**.',
    got: (n) => `We got your ticket ${n}`,
    auto: (n) => `Thanks for writing! Your ticket number is ${n}. A real person reads it and answers here. You get a Discord message with each answer and each change of status. Want to add something? Just answer this ticket.`,
    names: { open: 'Open', progress: 'In progress', waiting: 'Waiting for you', escalated: 'Escalated', resolved: 'Resolved', closed: 'Closed' },
    changed: { open: 'Your ticket is open again.', progress: 'Someone is working on it.', waiting: 'We need an answer from you to go on.', escalated: 'Your ticket went to the person in charge. They will look at it.', resolved: 'Not solved yet? Answer in the ticket and it opens again.', closed: 'This ticket is closed. For anything else, open a new one.' },
    ask: (g, who) => `${who} asks to open ${g}`, askText: (r) => `Reason: ${r}\n\nNothing happens unless you allow it. In the dashboard, open **Support** to allow or refuse. Changes made by support stay, so back up your server first. The page has a button for it.`,
  },
  fr: {
    question: 'Question', problem: 'Problème ou plainte', request: 'Demande', open: 'Ouvrir le tableau de bord', signIn: 'S\'il te demande de te connecter, écris-moi `tableau de bord` ici.',
    answered: (n, who) => `${who} a répondu à ton ticket ${n}`, status: 'Statut', signOff: 'Tu peux le suivre sous **Assistance**.',
    got: (n) => `Nous avons reçu ton ticket ${n}`,
    auto: (n) => `Merci pour ton message ! Ton ticket porte le numéro ${n}. Une vraie personne le lit et te répond ici. Tu reçois un message Discord à chaque réponse et à chaque changement de statut. Tu veux ajouter quelque chose ? Réponds simplement à ce ticket.`,
    names: { open: 'Ouvert', progress: 'En cours', waiting: 'En attente de toi', escalated: 'Transmis au responsable', resolved: 'Résolu', closed: 'Fermé' },
    changed: { open: 'Ton ticket est de nouveau ouvert.', progress: 'Quelqu\'un s\'en occupe.', waiting: 'Nous avons besoin de ta réponse pour continuer.', escalated: 'Ton ticket a été transmis au responsable, qui va le regarder.', resolved: 'Pas encore réglé ? Réponds dans le ticket et il se rouvre.', closed: 'Ce ticket est fermé. Pour autre chose, ouvres-en un nouveau.' },
    ask: (g, who) => `${who} demande l'accès à ${g}`, askText: (r) => `Raison : ${r}\n\nRien ne se passe sans ton accord. Dans le tableau de bord, ouvre **Assistance** pour accepter ou refuser. Les changements faits par l'assistance restent, alors sauvegarde d'abord ton serveur. La page a un bouton pour ça.`,
  },
};
const clean = (value, max) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};

// The words that say what a ticket is about, to find similar ones.
const wordsOf = (text) => [...new Set(text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z]{4,}/g) ?? [])].slice(0, 40);

export class Support {
  constructor(file, client, ctx) {
    this.file = file; this.client = client; this.ctx = ctx;
    file.data = { next: 1, tickets: [], access: {}, lessons: [], me: null, chat: [], nextChat: 1, ...file.data };
    // The team had the old name before 3.21.
    const named = (x) => (typeof x === 'string' && x.startsWith(oldName(DEV)) ? DEV + x.slice(DEV.length) : x);
    for (const x of Object.values(this.data.access)) { x.who = named(x.who); for (const l of x.log ?? []) l.who = named(l.who); }
    for (const x of this.data.tickets) { // from before 3.14
      if (x.status === 'fixed') x.status = 'resolved';
      x.steps ??= [{ status: 'open', at: x.at }, ...(x.status === 'open' ? [] : [{ status: x.status, at: x.updated }])]; x.notes ??= [];
    }
  }
  get data() { return this.file.data; }
  save() {
    const old = Date.now() - KEEP_CLOSED;
    this.data.tickets = this.data.tickets.filter((x) => !over(x) || x.updated > old);
    this.file.save();
  }
  // The person who runs Haki, and the devs they added.
  onTeam(userId) { return this.ctx.managers.isOperator(userId) || (this.ctx.devs?.has(userId) ?? false); }
  // The portal stays closed until two-factor sign-in is on.
  isDev(userId) { return this.onTeam(userId) && this.ctx.twoFactor?.opensPortal(userId) !== false; }
  isBoss(userId) { return this.ctx.managers.isOperator(userId) && this.isDev(userId); }
  can(userId, right) { return this.isDev(userId) && (this.ctx.managers.isOperator(userId) || this.ctx.devs.can(userId, right)); }
  nameOf({ id }) { const dev = this.ctx.devs?.get(id); return dev && !this.ctx.managers.isOperator(id) ? `${DEV} (${dev.name})` : DEV; }

  // How people on the team appear in tickets: a name and a position. Only the person who runs Haki sets these.
  profile({ id, name }) {
    if (this.ctx.managers.isOperator(id)) return { name: this.data.me?.name || name || DEV, title: this.data.me?.title || BOSS_TITLE };
    const dev = this.ctx.devs?.get(id);
    return { name: dev?.shown || dev?.name || DEV, title: dev?.title || 'Dev' };
  }
  setProfile(user, { name, title }) { this.data.me = { name: clean(name, 32), title: clean(title, 60) }; this.file.save(); }
  // For the notification area. `ids` is one person or several.
  notice(ids, kind, more) { for (const id of [ids].flat()) this.ctx.feed?.add(id, kind, more); }
  team(except) { return [this.ctx.managers.operatorId(), ...(this.ctx.devs?.ids() ?? []).filter((id) => this.isDev(id))].filter((id) => id && id !== except); }
  hasTickets(userId) { return this.data.tickets.some((x) => x.userId === userId); }

  async tell(userId, title, text, lang = 'en', page = '/tickets') {
    if (!userId) return false;
    const w = words[lang] ?? words.en;
    const embed = new EmbedBuilder().setColor(0xffd27a).setTitle(title.slice(0, 256)).setDescription(text.slice(0, 4000));
    const row = this.ctx.publicUrl && new ActionRowBuilder().addComponents(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(w.open).setURL(`${this.ctx.publicUrl}${page}`));
    try {
      await this.client.users.send(userId, { embeds: [embed], components: row ? [row] : [], allowedMentions: { parse: [] } });
      return true;
    } catch (error) { console.error('Could not send a support message:', error.message); return false; }
  }
  // build(t, lang) returns the title and the text, in the language of whoever gets them.
  tellDev(build, userId = this.ctx.managers.operatorId()) { const lang = langOfUser(userId); return this.tell(userId, ...build(teller(lang), lang), lang, '/dev'); }
  // A new password for someone on the team. Whoever still used the old one is signed out.
  async sendLogin(userId, username, { lang = langOfUser(userId), welcome = false } = {}) {
    const { login, password, until } = await this.ctx.logins.issue(userId, username);
    this.ctx.sessions.signOut(userId);
    const day = `<t:${Math.floor(until / 1000)}:D>`;
    const [title, text] = lang === 'fr'
      ? [welcome ? 'Bienvenue dans l\'équipe Haki Dev' : 'Ta connexion Haki Dev', `${welcome ? 'Tu peux maintenant répondre aux tickets d\'assistance.\n\n' : ''}**Identifiant :** \`${login}\`\n**Mot de passe :** ||\`${password}\`||\n\nIl marche jusqu'au ${day}. Ensuite, tu en choisis un nouveau.\n\nL'identifiant n'est pas une adresse e-mail : personne ne peut y écrire. Ne partage ce message avec personne. À la connexion, tu peux choisir ton propre mot de passe. Perdu ? Écris-moi \`mot de passe\`.`]
      : [welcome ? 'Welcome to the Haki Dev team' : 'Your Haki Dev login', `${welcome ? 'You can now answer support tickets.\n\n' : ''}**Login:** \`${login}\`\n**Password:** ||\`${password}\`||\n\nIt works until ${day}. After that, you choose a new one.\n\nThe login is not a real email address, so nobody can write to it. Don't share this message with anyone. When you sign in, you can choose your own password. Lost it? Write \`password\` to me.`];
    return this.tell(userId, title, text, lang, '/dev');
  }
  async tellTeam(build, except) {
    return (await Promise.all(this.team(except).map((id) => this.tellDev(build, id)))).some(Boolean);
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
      if (this.data.tickets.filter((x) => x.userId === user.id && !over(x)).length >= MAX_OPEN) throw new UserError('You already have 5 open tickets. Add to one of them.', 'too_many_open');
      this.checkPace(user.id);
    }
    const now = Date.now();
    const ticket = {
      id: this.data.next, kind, status: 'open', userId: user.id, userName: user.name, guildId: guild?.id ?? null, guildName: guild?.name ?? null, lang: lang === 'fr' ? 'fr' : 'en',
      at: now, updated: now, seen: { user: now, dev: 0 }, steps: [{ status: 'open', at: now }], notes: [],
      messages: [{ dev: false, by: user.name, text: message, at: now }],
    };
    const w = words[ticket.lang];
    ticket.messages.push({ dev: true, auto: true, by: 'Haki', text: w.auto(ticket.id), at: now });
    this.data.next += 1;
    this.data.tickets.push(ticket);
    this.save();
    this.notice(this.team(user.id), 'ticket_new', { ticket: ticket.id, name: user.name });
    const told = await this.tellTeam((t, l) => [t`New ticket ${ticket.id}: ${words[l][kind]}`, guild ? t`From **${user.name}**, server **${guild.name}**\n\n${message}` : t`From **${user.name}**\n\n${message}`], user.id);
    if (!this.isDev(user.id)) await this.tell(user.id, w.got(ticket.id), `${w.auto(ticket.id)}\n\n**${w.status}:** ${w.names.open}`, ticket.lang);
    return { id: ticket.id, told };
  }
  // Changes the status and remembers when.
  move(ticket, status, by = null) {
    if (ticket.status === status) return false;
    const at = Date.now();
    Object.assign(ticket, { status, updated: at });
    ticket.steps = [...ticket.steps, { status, at, ...(by ? { by } : {}) }].slice(-50);
    return true;
  }
  async reply(user, { id, text, status }) {
    const ticket = this.find(id, user.id);
    if (ticket.status === 'closed') throw new UserError('This ticket is closed. Open a new one.', 'ticket_closed');
    const message = clean(text, 2000);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    if (!dev && !this.isDev(user.id)) this.checkPace(user.id);
    if (ticket.messages.length >= 200) throw new UserError('This ticket is full. Open a new one.', 'too_many');
    const now = Date.now(); const me = dev ? this.profile(user) : { name: user.name };
    ticket.messages.push({ dev, by: me.name, ...(dev ? { title: me.title } : {}), text: message, at: now });
    if (dev) this.ctx.devs?.note(user.id, 'reply', id);
    // An escalated ticket stays with the person in charge until they answer.
    const stays = ticket.status === 'escalated' && !(dev && this.isBoss(user.id));
    if (!stays) this.move(ticket, dev ? (['progress', 'waiting'].includes(status) ? status : 'waiting') : ticket.status === 'waiting' ? 'progress' : ticket.status === 'resolved' ? 'open' : ticket.status);
    ticket.updated = now; ticket.seen[dev ? 'dev' : 'user'] = now;
    this.save();
    if (dev) this.notice(ticket.userId, 'ticket_reply', { ticket: id, name: me.name }); else this.notice(this.team(user.id), 'ticket_answer', { ticket: id, name: user.name });
    const w = words[ticket.lang];
    const told = dev ? await this.tell(ticket.userId, w.answered(ticket.id, me.name), `${message}\n\n**${me.name}** · ${wordIn(me.title, ticket.lang)}\n**${w.status}:** ${w.names[ticket.status]}\n\n${w.signIn}`, ticket.lang)
      : await this.tellTeam((t) => [t`Ticket ${ticket.id}: new answer from ${user.name}`, message], user.id);
    return { told };
  }
  // The person closes their own ticket. The team sets any status, and can leave a note that only the team sees.
  async status(user, { id, status, note }) {
    const ticket = this.find(id, user.id);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    if (!(dev ? STATUSES.filter((x) => x !== 'escalated') : ['closed']).includes(status)) throw new UserError('Pick a status from the list.');
    const why = dev && note ? clean(note, 1000) : null;
    if (why) {
      const at = Date.now(); const by = this.profile(user).name;
      ticket.notes.push({ kind: 'close', by, text: why, at });
      this.data.lessons = [...this.data.lessons.filter((x) => x.id !== ticket.id), { id: ticket.id, kind: ticket.kind, words: wordsOf(ticket.messages.filter((m) => !m.dev).map((m) => m.text).join(' ')), note: why, by, at }].slice(-MAX_LESSONS);
    }
    const moved = this.move(ticket, status, dev ? this.profile(user).name : ticket.userName);
    ticket.seen[dev ? 'dev' : 'user'] = Date.now();
    this.save();
    if (!moved) return {};
    if (dev) { this.ctx.devs?.note(user.id, status === 'open' ? 'reopened' : over(ticket) ? 'fixed' : 'status', id); await this.tellStatus(ticket); }
    else this.notice(this.team(user.id), 'ticket_over', { ticket: id, name: user.name });
    if (!dev) await this.tellTeam((t) => [t`Ticket ${ticket.id} closed by ${user.name}`, ticket.messages[0].text], user.id);
    return {};
  }
  tellStatus(ticket) { this.notice(ticket.userId, 'ticket_status', { ticket: ticket.id, status: ticket.status }); const w = words[ticket.lang]; return this.tell(ticket.userId, `Ticket ${ticket.id}: ${w.names[ticket.status]}`, `${w.changed[ticket.status]}\n\n${w.signOff}`, ticket.lang); }
  // A dev passes a ticket on to the person who runs Haki. The note stays inside the team.
  async escalate(user, { id, note }) {
    const ticket = this.find(id, user.id);
    if (!this.isDev(user.id) || this.isBoss(user.id) || ticket.userId === user.id) throw new UserError('Only a dev can pass a ticket on.', 'gone');
    if (ticket.status === 'escalated' || over(ticket)) throw new UserError('This ticket can\'t be passed on now.', 'no_escalate');
    const why = clean(note, 1000); const { name } = this.profile(user);
    ticket.notes.push({ kind: 'escalate', by: name, text: why, at: Date.now() });
    this.move(ticket, 'escalated', name);
    ticket.seen.dev = 0; // new again, for the person in charge
    this.save();
    this.ctx.devs?.note(user.id, 'escalate', id);
    this.notice(this.ctx.managers.operatorId(), 'ticket_escalated', { ticket: id, name });
    const told = await this.tellDev((t) => [t`Ticket ${ticket.id} needs you`, t`**${name}** passed it on: ${why}\n\n**The ticket:** ${ticket.messages[0].text}`]);
    await this.tellStatus(ticket);
    return { told };
  }
  similar(ticket) {
    const own = new Set(wordsOf(ticket.messages.filter((m) => !m.dev).map((m) => m.text).join(' ')));
    return this.data.lessons.filter((x) => x.id !== ticket.id).map((x) => [x.words.filter((y) => own.has(y)).length, x]).filter(([n]) => n >= 2).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, { words: _, ...x }]) => x);
  }
  // A draft for a dev to check and change. The person's name and server are left out.
  async suggest(user, { id }) {
    const ticket = this.find(id, user.id);
    if (!this.can(user.id, 'ai') || !this.ctx.assistant.ready) throw new UserError('AI suggestions are off.', 'ai_off');
    this.ctx.devs?.note(user.id, 'suggest', id);
    return { text: await this.ctx.assistant.draftAnswer({ lang: ticket.lang, kind: ticket.kind, messages: ticket.messages.filter((m) => !m.auto), notes: this.similar(ticket).map((x) => x.note) }) };
  }
  lessons() { return this.data.lessons.map(({ words: _, ...x }) => x).reverse(); }
  see(user, { id }) {
    const ticket = this.find(id, user.id);
    ticket.seen[this.isDev(user.id) && ticket.userId !== user.id ? 'dev' : 'user'] = Date.now();
    this.save();
    this.ctx.feed?.read(user.id, { ticket: id });
  }
  // The team's own chat in the portal.
  say(user, { text }) {
    if (!this.isDev(user.id)) throw new UserError('Only the team can write here.', 'gone');
    const message = clean(text, 2000); const { name, title } = this.profile(user);
    this.data.chat = [...this.data.chat, { id: this.data.nextChat, userId: user.id, by: name, title, text: message, at: Date.now() }].slice(-MAX_CHAT);
    this.data.nextChat += 1;
    this.file.save();
    this.notice(this.team(user.id), 'team_message', { name });
    return {};
  }
  // People delete their own messages. The person who runs Haki can delete any.
  unsay(user, { id }) {
    if (!this.isDev(user.id)) throw new UserError('Only the team can write here.', 'gone');
    this.data.chat = this.data.chat.filter((x) => x.id !== id || (x.userId !== user.id && !this.isBoss(user.id)));
    this.file.save();
    return {};
  }
  chat(userId) { return this.data.chat.slice(-100).map(({ userId: by, ...x }) => ({ ...x, mine: by === userId })); }
  isNew(ticket, userId) { return ticket.updated > ticket.seen[ticket.userId === userId ? 'user' : 'dev']; }
  listFor(userId) {
    const all = this.isDev(userId);
    return this.data.tickets.filter((x) => all || x.userId === userId).sort((a, b) => b.updated - a.updated)
      .map(({ seen, userId: author, lang, ...x }) => ({ ...x, notes: all ? x.notes : undefined, similar: all && !over(x) ? this.similar(x) : undefined, messages: x.messages.map(({ who, ...m }) => (all && who ? { ...m, by: who } : m)), mine: author === userId, fresh: this.isNew({ seen, updated: x.updated, userId: author }, userId) }));
  }
  unread(userId) { return this.data.tickets.filter((x) => (x.userId === userId || this.isDev(userId)) && this.isNew(x, userId)).length; }

  // Access to a server
  record(guildId) {
    const found = this.data.access[guildId];
    return found?.status === 'on' && found.until <= Date.now() ? { ...found, status: 'ended' } : found ?? null;
  }
  // The dev who asked, or the person who runs Haki, as a guest in a server that said yes. They rank below its admin roles.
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
    if (!this.can(user.id, 'servers')) throw new UserError('Only the person who runs Haki can do that.', 'gone');
    const guild = this.client.guilds.cache.get(String(guildId));
    if (!guild || !this.ctx.serves(guild)) throw new UserError('Haki is no longer in that server.', 'gone');
    const why = clean(reason, 500);
    const now = this.record(guild.id);
    if (now?.status === 'on') throw new UserError('You already have access.', 'has_access');
    if (now?.status === 'asked') throw new UserError('You already asked. Wait for their answer.', 'asked');
    if (now?.status === 'refused' && now.answeredAt > Date.now() - DAY) throw new UserError('They refused less than a day ago. Ask again tomorrow.', 'refused');
    this.data.access[guild.id] = { status: 'asked', reason: why, askedBy: user.id, who: this.nameOf(user), askedAt: Date.now(), log: now?.log ?? [] };
    this.save();
    this.ctx.devs?.note(user.id, 'ask', guild.name);
    this.notice(guild.ownerId, 'access_asked', { name: guild.name, guild: guild.id });
    const lang = this.data.tickets.findLast((x) => x.guildId === guild.id)?.lang ?? langOfUser(guild.ownerId, guild);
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
    this.notice(now.askedBy ?? this.ctx.managers.operatorId(), 'access_yes', { name: guild.name });
    const own = this.backupsOf(guild).own;
    await this.tellDev((t) => [t`You can open ${guild.name}`, `${days === 1 ? t`${by.name} allowed it for one day.\n${''}` : t`${by.name} allowed it for ${days} days.\n${''}`}${own ? t`They made a backup.` : t`**They did not make a backup.** Ask them for one before you change anything.`}`], now.askedBy);
  }
  async refuse(guild, by) {
    const now = this.record(guild.id);
    if (now?.status !== 'asked') throw new UserError('That request is no longer open.', 'gone');
    this.data.access[guild.id] = { ...now, status: 'refused', by: by.name, answeredAt: Date.now() };
    this.save();
    this.notice(now.askedBy ?? this.ctx.managers.operatorId(), 'access_no', { name: guild.name });
    await this.tellDev((t) => [t`${guild.name} said no`, t`${by.name} refused the request. You can ask again in a day.`], now.askedBy);
  }
  async end(guild, by) {
    const now = this.record(guild.id);
    if (!['on', 'asked'].includes(now?.status)) return;
    this.data.access[guild.id] = { ...now, status: 'ended', until: Date.now(), endedBy: by.name };
    this.save();
    if (!by.support) await this.tellDev((t) => [t`Your access to ${guild.name} ended`, t`${by.name} ended it.`], now.askedBy);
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
    return { last: list[0]?.at ?? null, own: list.find((b) => b.kind === 'hand' && !b.by?.startsWith(DEV) && !b.by?.startsWith(oldName(DEV)) && b.at >= since)?.at ?? null };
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
