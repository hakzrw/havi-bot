// Contact support: tickets from the dashboard, and the access that a server gives to the person who runs Haki.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, LabelBuilder, MessageReferenceType, ModalBuilder, PermissionFlagsBits as P, TextInputBuilder, TextInputStyle, escapeMarkdown } from 'discord.js';
import { inInteraction, langOfUser, localeOf, teller, translate, wordIn } from './lang.js';
import { oldName, UserError } from './names.js';
import { names } from './devs.js';
import path from 'node:path';
import { JsonFile } from './json-file.js';
import { allows, checkReach, lower, rank, REACH } from './reach.js';
import { LESSONS, Portal } from './portal.js';
import { readSwitches } from './switches.js';
import { isBeta, markBeta, progressOf, VIA } from './beta.js';
import { Team } from './team.js';

export const DEV = 'Haki Dev';
export const KINDS = ['question', 'problem', 'request'];
export const STATUSES = ['open', 'progress', 'waiting', 'escalated', 'resolved', 'closed'];
const over = (x) => ['resolved', 'closed'].includes(x.status);
const DAY = 86_400_000;
const MAX_OPEN = 5; // tickets of one person
const MAX_BETA = 25; // the same on a server that tests Haki
const MAX_HOUR = 20; // messages of one person
const MAX_LOG = 200;
const MAX_REVIEWS = 50; // decided requests that stay in the list
const KEEP_CLOSED = 90 * DAY;
const MAX_LESSONS = 500; // closing notes, kept after their ticket is gone
const BOSS_TITLE = 'Founder, Owner & Dev';
export const READS = new Set(['emptyplan', 'members', 'backupplan', 'memberlist', 'rolesortplan', 'adoptplan']);

const words = {
  en: {
    question: 'Question', problem: 'Problem or complaint', request: 'Request', open: 'Open the dashboard', answer: 'Answer', how: 'To answer, press **Answer** below, or reply to this message.', signIn: 'If it asks you to sign in, write `dashboard` to me here.',
    answered: (n, who) => `${who} answered your ticket ${n}`, status: 'Status', signOff: 'You can follow it under **Support**.', rate: 'How was the help? Press a star. Only the Haki team sees it.',
    got: (n) => `We got your ticket ${n}`,
    auto: (n) => `Thanks for writing! Your ticket number is ${n}. A real person reads it and answers here. You get a Discord message with each answer and each change of status. Want to add something? Just answer this ticket.`,
    names: { open: 'Open', progress: 'In progress', waiting: 'Waiting for you', escalated: 'Escalated', resolved: 'Resolved', closed: 'Closed' },
    changed: { open: 'Your ticket is open again.', progress: 'Someone is working on it.', waiting: 'We need an answer from you to go on.', escalated: 'Your ticket went to the person in charge. They will look at it.', resolved: 'We think this is solved. Do you still need help? Open a new ticket.', closed: 'This ticket is closed. For anything else, open a new one.' },
    ask: (g, who) => `${who} asks to open ${g}`, levels: { basic: 'look only', senior: 'look and set up', full: 'full support' }, askText: (r, l) => `Reason: ${r}\nLevel of access: **${l}**\n\nNothing happens unless you allow it. In the dashboard, open **Support** to read exactly what they could see and change, then allow or refuse. Changes made by support stay, so back up your server first. The page has a button for it.`,
  },
  fr: {
    question: 'Question', problem: 'Problème ou plainte', request: 'Demande', open: 'Ouvrir le tableau de bord', answer: 'Répondre', how: 'Pour répondre, appuie sur **Répondre** ci-dessous, ou réponds à ce message.', signIn: 'S\'il te demande de te connecter, écris-moi `tableau de bord` ici.',
    answered: (n, who) => `${who} a répondu à ton ticket ${n}`, status: 'Statut', signOff: 'Tu peux le suivre sous **Assistance**.', rate: 'Comment était l\'aide ? Appuie sur une étoile. Seule l\'équipe de Haki la voit.',
    got: (n) => `Nous avons reçu ton ticket ${n}`,
    auto: (n) => `Merci pour ton message ! Ton ticket porte le numéro ${n}. Une vraie personne le lit et te répond ici. Tu reçois un message Discord à chaque réponse et à chaque changement de statut. Tu veux ajouter quelque chose ? Réponds simplement à ce ticket.`,
    names: { open: 'Ouvert', progress: 'En cours', waiting: 'En attente de toi', escalated: 'Transmis au responsable', resolved: 'Résolu', closed: 'Fermé' },
    changed: { open: 'Ton ticket est de nouveau ouvert.', progress: 'Quelqu\'un s\'en occupe.', waiting: 'Nous avons besoin de ta réponse pour continuer.', escalated: 'Ton ticket a été transmis au responsable, qui va le regarder.', resolved: 'Nous pensons que c\'est réglé. Tu as encore besoin d\'aide ? Ouvre un nouveau ticket.', closed: 'Ce ticket est fermé. Pour autre chose, ouvres-en un nouveau.' },
    ask: (g, who) => `${who} demande l'accès à ${g}`, levels: { basic: 'regarder seulement', senior: 'regarder et configurer', full: 'assistance complète' }, askText: (r, l) => `Raison : ${r}\nNiveau d'accès : **${l}**\n\nRien ne se passe sans ton accord. Dans le tableau de bord, ouvre **Assistance** pour lire exactement ce que cette personne pourrait voir et changer, puis accepter ou refuser. Les changements faits par l'assistance restent, alors sauvegarde d'abord ton serveur. La page a un bouton pour ça.`,
  },
};
const clean = (value, max) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};

// One to five stars, to press.
const stars = (id) => new ActionRowBuilder().addComponents([1, 2, 3, 4, 5].map((n) => new ButtonBuilder().setCustomId(`rate:${id}:${n}`).setLabel(String(n)).setEmoji('⭐').setStyle(ButtonStyle.Secondary)));

// Whoever opened a ticket answers it with this button, or by replying to the message that has it.
const answerButton = (ticket) => (over(ticket) ? null : new ButtonBuilder().setCustomId(`sup:${ticket.id}`).setLabel((words[ticket.lang] ?? words.en).answer).setEmoji('✍️').setStyle(ButtonStyle.Primary));
const ticketOf = (message) => Number((message?.components ?? []).flatMap((r) => r.components ?? []).map((c) => String(c.customId).match(/^sup:(\d+)$/)?.[1]).find(Boolean)) || null;

// The words that say what a ticket is about, to find similar ones.
const wordsOf = (text) => [...new Set(text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[a-z]{4,}/g) ?? [])].slice(0, 40);

export class Support {
  constructor(file, client, ctx) {
    this.file = file; this.client = client; this.ctx = ctx;
    file.data = { next: 1, tickets: [], access: {}, lessons: [], me: null, reviews: [], ...file.data };
    // The team had the old name before 3.21.
    const named = (x) => (typeof x === 'string' && x.startsWith(oldName(DEV)) ? DEV + x.slice(DEV.length) : x);
    for (const x of Object.values(this.data.access)) { x.who = named(x.who); for (const l of x.log ?? []) l.who = named(l.who); }
    for (const x of this.data.tickets) { // from before 3.14
      if (x.status === 'fixed') x.status = 'resolved';
      x.steps ??= [{ status: 'open', at: x.at }, ...(x.status === 'open' ? [] : [{ status: x.status, at: x.updated }])]; x.notes ??= [];
    }
    ctx.portal = this.portal = new Portal(new JsonFile(path.join(path.dirname(file.file), 'portal.json'), {}), this);
    ctx.team = this.crew = new Team(new JsonFile(path.join(path.dirname(file.file), 'team.json'), {}), this, ctx);
  }
  asked = new Set(); // old tickets whose username was looked up
  get data() { return this.file.data; }
  save() {
    const old = Date.now() - KEEP_CLOSED;
    const gone = this.data.tickets.filter((x) => over(x) && x.updated <= old);
    if (gone.length) this.data.tickets = this.data.tickets.filter((x) => !gone.includes(x));
    this.file.save();
    if (gone.length) this.crew?.ticketsGone(gone.map((x) => x.id));
  }
  // The person who runs Haki, and the devs they added.
  onTeam(userId) { return this.ctx.managers.isOperator(userId) || (this.ctx.devs?.has(userId) ?? false); }
  isDev(userId) { return this.onTeam(userId); }
  isBoss(userId) { return this.ctx.managers.isOperator(userId) && this.isDev(userId); }
  can(userId, right) { return this.isDev(userId) && (this.ctx.managers.isOperator(userId) || this.ctx.devs.can(userId, right)); }
  // Whoever approves requests and gives out tickets: the person who runs Haki and the admins they trust.
  isLead(userId) { return this.can(userId, 'approve'); }
  levelOf(userId) { return this.ctx.managers.isOperator(userId) ? 'full' : this.ctx.devs?.level(userId) ?? 'basic'; }
  leads(except) { return this.team(except).filter((id) => this.isLead(id)); }
  nameOf({ id }) { const dev = this.ctx.devs?.get(id); return dev && !this.ctx.managers.isOperator(id) ? `${DEV} (${dev.name})` : DEV; }

  // How people on the team appear in tickets: a name and a position. Only the person who runs Haki sets these.
  profile({ id, name }) {
    if (this.ctx.managers.isOperator(id)) return { name: this.data.me?.name || name || DEV, title: this.data.me?.title || BOSS_TITLE };
    const dev = this.ctx.devs?.get(id);
    return { name: dev?.shown || dev?.name || DEV, title: dev?.title || 'Dev' };
  }
  // How they appear inside the team: the first name and the first letter of the surname, once someone filled them in.
  person(id) { return this.ctx.managers.isOperator(id) ? this.data.me : this.ctx.devs?.get(id); }
  staffName(id) { const { first, surname } = this.person(id) ?? {}; return first ? `${first}${surname ? ` ${[...surname][0].toUpperCase()}.` : ''}` : null; }
  staff(user) { const own = this.profile(user); return { ...own, name: this.staffName(user.id) ?? own.name }; }
  // Everyone on the team sets their own name. Only they and the person who runs Haki see the whole surname.
  naming(user, { first, surname }) {
    if (!this.isDev(user.id)) throw new UserError('Only the team can do that.', 'gone');
    const own = names({ first, surname });
    if (this.ctx.managers.isOperator(user.id)) this.data.me = { ...this.data.me, ...own }; else Object.assign(this.person(user.id), own);
    this.save(); this.ctx.devs?.note(user.id, 'named', this.staffName(user.id) ?? '');
    return {};
  }
  setProfile(user, { name, title }) { this.data.me = { ...this.data.me, name: clean(name, 32), title: clean(title, 60) }; this.file.save(); }
  // For the notification area. `ids` is one person or several.
  notice(ids, kind, more) { for (const id of [ids].flat()) this.ctx.feed?.add(id, kind, more); }
  team(except) { return [this.ctx.managers.operatorId(), ...(this.ctx.devs?.ids() ?? []).filter((id) => this.isDev(id))].filter((id) => id && id !== except); }
  hasTickets(userId) { return this.data.tickets.some((x) => x.userId === userId); }

  async tell(userId, title, text, lang = 'en', page = '/tickets', more = [], button = null) {
    if (!userId) return false;
    const w = words[lang] ?? words.en;
    const embed = new EmbedBuilder().setColor(0xffd27a).setTitle(title.slice(0, 256)).setDescription(text.slice(0, 4000));
    const last = [button, this.ctx.publicUrl && new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(w.open).setURL(`${this.ctx.publicUrl}${page}`)].filter(Boolean);
    const row = last.length && new ActionRowBuilder().addComponents(last);
    try {
      await this.client.users.send(userId, { embeds: [embed], components: [...more, ...(row ? [row] : [])], allowedMentions: { parse: [] } });
      return true;
    } catch (error) { console.error('Could not send a support message:', error.message); return false; }
  }
  // build(t, lang) returns the title and the text, in the language of whoever gets them.
  tellDev(build, userId = this.ctx.managers.operatorId()) { const lang = langOfUser(userId); return this.tell(userId, ...build(teller(lang), lang), lang, '/dev'); }
  // How someone on the team signs in. No code is in here: that one comes when they ask for it.
  async sendLogin(userId, username, { lang = langOfUser(userId), welcome = false } = {}) {
    const login = this.ctx.logins.ensure(userId, username); const t = teller(lang);
    return this.tell(userId, welcome ? t`Welcome to the Haki Dev team` : t`Your Haki Dev login`, `${welcome ? `${t`You can now answer support tickets.`}\n\n` : ''}${t`**Login:** \`${login}\``}\n\n${t`Type it on the sign-in page, and I send you a code here. Each code works once, for 10 minutes. There is no password. If you set up an authenticator app under Your account, its code works too.`}\n\n${t`The login is not a real email address, so nobody can write to it.`}`, lang, '/dev');
  }
  // Without this message, the person who runs Haki can still read the code in their portal.
  async sendCode(userId, code) {
    const lang = langOfUser(userId); const t = teller(lang); const boss = this.ctx.managers.operatorId();
    const arrived = await this.tell(userId, t`Your sign-in code`, `# ${code.slice(0, 4)} ${code.slice(4)}\n${t`It works once, for 10 minutes, on the page where you asked for it.`}\n\n${t`Didn't ask for it? Then ignore it, and never give it to anyone.`}`, lang, '/dev');
    if (!arrived && userId !== boss) this.notice(boss, 'code_stuck', { name: this.staff({ id: userId }).name });
    return arrived;
  }
  async tellTeam(build, except, only = null) {
    return (await Promise.all(this.team(except).filter((id) => !only || only(id)).map((id) => this.tellDev(build, id)))).some(Boolean);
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
  // Who wrote a ticket, for the team only: their Discord username and what they are in the server.
  async opener(userId, guildId) {
    const guild = this.client.guilds.cache.get(guildId);
    const username = await this.client.users.fetch(userId).then((u) => u.username, () => null);
    if (!guild || !this.ctx.serves(guild)) return { username, role: null };
    const role = guild.ownerId === userId ? 'owner' : await this.ctx.managers.get(guild, userId).then((x) => (x ? 'admin' : 'member'), () => null);
    return { username, role };
  }
  // Tickets from before 3.40 have no username yet. A few at a time, and each only once.
  async learn() {
    const old = this.data.tickets.filter((x) => !x.username && !this.asked.has(x.id)).slice(0, 50);
    if (!old.length) return;
    for (const x of old) this.asked.add(x.id);
    await Promise.all(old.map(async (x) => { const found = await this.opener(x.userId, x.guildId); if (found.username) Object.assign(x, found); }));
    this.save();
  }
  handle(ticket) { return ticket.username ? `@${ticket.username}` : ticket.userName; }
  // "@username · Owner, Server" in a private message to the team.
  from(ticket, t) {
    const place = [{ owner: t`Owner`, admin: t`Admin`, member: t`Member` }[ticket.role], ticket.guildName].filter(Boolean).join(', ');
    return `**${escapeMarkdown(this.handle(ticket))}**${place ? ` · ${escapeMarkdown(place)}` : ''}`;
  }
  async open(user, guild, { kind, text, lang, via }) {
    const about = await this.opener(user.id, guild?.id);
    if (!KINDS.includes(kind)) throw new UserError('Pick what it is about.');
    const message = clean(text, 2000);
    if (!this.isDev(user.id)) {
      if (this.data.tickets.filter((x) => x.userId === user.id && !over(x)).length >= (this.beta(guild?.id) ? MAX_BETA : MAX_OPEN)) throw new UserError('You already have a lot of open tickets. Wait for an answer first.', 'too_many_open');
      this.checkPace(user.id);
    }
    const now = Date.now();
    const ticket = {
      id: this.data.next, kind, status: 'open', userId: user.id, userName: user.name, ...about, guildId: guild?.id ?? null, guildName: guild?.name ?? null, lang: lang === 'fr' ? 'fr' : 'en',
      at: now, updated: now, seen: { user: now, dev: 0 }, steps: [{ status: 'open', at: now }], notes: [], ...(via === VIA ? { via } : {}),
      messages: [{ dev: false, by: user.name, text: message, at: now }],
    };
    const early = this.beta(guild?.id);
    const w = words[ticket.lang];
    ticket.messages.push({ dev: true, auto: true, by: 'Haki', text: w.auto(ticket.id), at: now });
    this.data.next += 1;
    this.data.tickets.push(ticket);
    this.save();
    this.notice(this.team(user.id), 'ticket_new', { ticket: ticket.id, name: this.handle(ticket) });
    const free = this.crew.data.auto ? this.crew.pick(ticket) : null;
    if (free) { this.crew.data.shifts[free].given = now; this.crew.file.save(); this.give(ticket, free); }
    const told = await this.tellTeam((t, l) => [t`New ticket ${ticket.id}: ${words[l][kind]}`, `${early ? `${t`🧪 Beta server`}\n` : ''}${t`From ${this.from(ticket, t)}\n\n${message}`}`], user.id, free && ((id) => id !== free && this.isLead(id) && !this.ctx.managers.isOperator(id))) || Boolean(free);
    if (!this.isDev(user.id)) await this.tell(user.id, w.got(ticket.id), `${w.auto(ticket.id)}\n\n**${w.status}:** ${w.names.open}\n\n${w.how}`, ticket.lang, '/tickets', [], answerButton(ticket));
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
    const about = ticket.userId === user.id ? await this.opener(user.id, ticket.guildId) : null;
    // Only the team opens a finished ticket again.
    if (ticket.status === 'closed' || (ticket.userId === user.id && over(ticket))) throw new UserError('This ticket is finished. Open a new one.', 'ticket_closed');
    const message = clean(text, 2000);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    if (!dev && !this.isDev(user.id)) this.checkPace(user.id);
    if (ticket.messages.length >= 200) throw new UserError('This ticket is full. Open a new one.', 'too_many');
    const now = Date.now(); const me = dev ? this.profile(user) : { name: user.name };
    ticket.messages.push({ dev, by: me.name, ...(dev ? { title: me.title } : {}), text: message, at: now });
    if (dev) { this.ctx.devs?.note(user.id, 'reply', id); this.take(ticket, user.id); ticket.helper = user.id; }
    // An escalated ticket stays with the person in charge until they answer.
    const stays = ticket.status === 'escalated' && !(dev && this.isLead(user.id));
    if (!stays) this.move(ticket, dev ? (['progress', 'waiting'].includes(status) ? status : 'waiting') : ticket.status === 'waiting' ? 'progress' : ticket.status);
    if (about?.username) Object.assign(ticket, { username: about.username, role: about.role ?? ticket.role });
    ticket.updated = now; ticket.seen[dev ? 'dev' : 'user'] = now;
    this.save();
    if (dev) this.notice(ticket.userId, 'ticket_reply', { ticket: id, name: me.name }); else this.notice(this.team(user.id), 'ticket_answer', { ticket: id, name: this.handle(ticket) });
    const w = words[ticket.lang];
    const told = dev ? await this.tell(ticket.userId, w.answered(ticket.id, me.name), `${message}\n\n**${me.name}** · ${wordIn(me.title, ticket.lang)}\n**${w.status}:** ${w.names[ticket.status]}\n\n${w.how}`, ticket.lang, '/tickets', [], answerButton(ticket))
      : await this.tellTeam((t) => [t`Ticket ${ticket.id}: new answer from ${escapeMarkdown(this.handle(ticket))}`, message], user.id, ticket.assignee && ((to) => to === ticket.assignee || this.isLead(to)));
    return { told };
  }
  // The person closes their own ticket. The team sets any status, and can leave a note that only the team sees.
  async status(user, { id, status, note }) {
    const ticket = this.find(id, user.id);
    const dev = this.isDev(user.id) && ticket.userId !== user.id;
    if (!(dev ? STATUSES.filter((x) => x !== 'escalated') : ['closed']).includes(status)) throw new UserError('Pick a status from the list.');
    const why = dev && note ? clean(note, 1000) : null;
    if (why) {
      const at = Date.now(); const by = this.staff(user).name;
      ticket.notes.push({ kind: 'close', by, text: why, at });
      this.data.lessons = [...this.data.lessons.filter((x) => x.id !== ticket.id), { id: ticket.id, kind: ticket.kind, words: wordsOf(ticket.messages.filter((m) => !m.dev).map((m) => m.text).join(' ')), note: why, by, at }].slice(-MAX_LESSONS);
    }
    if (dev && status === 'progress') this.take(ticket, user.id);
    const moved = this.move(ticket, status, dev ? this.profile(user).name : ticket.userName);
    ticket.seen[dev ? 'dev' : 'user'] = Date.now();
    this.save();
    if (!moved) return {};
    if (dev) { this.ctx.devs?.note(user.id, status === 'open' ? 'reopened' : over(ticket) ? 'fixed' : 'status', id); await this.tellStatus(ticket); }
    else this.notice(this.team(user.id), 'ticket_over', { ticket: id, name: this.handle(ticket) });
    if (!dev) await this.tellTeam((t) => [t`Ticket ${ticket.id} closed by ${escapeMarkdown(this.handle(ticket))}`, ticket.messages[0].text], user.id);
    return {};
  }
  // Whoever works on a ticket has it. The person who runs Haki only gets one by choosing it.
  take(ticket, userId) { if (!ticket.assignee && !this.ctx.managers.isOperator(userId)) ticket.assignee = userId; }
  // Who takes care of a ticket. `by` is null when Haki chose.
  give(ticket, to, by = null) {
    ticket.assignee = to; if (to) ticket.seen.dev = Math.min(ticket.seen.dev, ticket.updated - 1);
    this.save();
    if (!to || to === by?.id) return;
    this.notice(to, 'ticket_assigned', { ticket: ticket.id });
    this.tellDev((t) => [t`Ticket ${ticket.id} is yours`, `${by ? t`**${this.staff(by).name}** gave it to you.` : t`You are available, so Haki gave it to you.`}\n\n${ticket.messages[0].text}`], to);
  }
  // Anyone on the team can take a ticket or pass on their own. Leads can give any ticket to anyone.
  assign(user, { id, to }) {
    const ticket = this.find(id, user.id); const lead = this.isLead(user.id);
    if (!this.isDev(user.id) || (ticket.userId === user.id && !lead)) throw new UserError('Only the team can do that.', 'gone');
    if (over(ticket)) throw new UserError('This ticket is already finished.', 'ticket_closed');
    const next = to ? String(to) : null;
    if (next && !this.team().includes(next)) throw new UserError('That person is not on the team.', 'gone');
    if (next && this.ctx.managers.isOperator(next) && next !== user.id) throw new UserError('Only they can give tickets to themselves. Pass it on instead.', 'boss_only');
    if (!lead && ticket.assignee && ticket.assignee !== user.id) throw new UserError('Someone else has this ticket. Ask them or a lead.', 'not_yours');
    if (ticket.assignee !== next) { this.give(ticket, next, user); this.ctx.devs?.note(user.id, 'assign', `${id}${next ? `: ${this.staff({ id: next }).name}` : ''}`); }
    return {};
  }
  tellStatus(ticket) { this.notice(ticket.userId, 'ticket_status', { ticket: ticket.id, status: ticket.status }); const w = words[ticket.lang]; return this.tell(ticket.userId, `Ticket ${ticket.id}: ${w.names[ticket.status]}`, `${w.changed[ticket.status]}${this.mayRate(ticket) ? `\n\n${w.rate}` : ''}\n\n${over(ticket) ? w.signOff : w.how}`, ticket.lang, '/tickets', this.mayRate(ticket) ? [stars(ticket.id)] : [], answerButton(ticket)); }
  // How long the person has been waiting for the team, or null when it's their turn or the ticket is over.
  waiting(ticket) {
    if (over(ticket) || ticket.status === 'waiting') return null;
    const answered = ticket.messages.findLastIndex((m) => m.dev && !m.auto);
    return ticket.messages.slice(answered + 1).find((m) => !m.dev)?.at ?? ticket.steps.at(-1).at;
  }
  // Whoever opened a finished ticket can say how the help was, once a person helped them.
  mayRate(ticket) { return over(ticket) && Boolean(ticket.helper) && ticket.helper !== ticket.userId; }
  rate(user, { id, stars: given, comment }) {
    const ticket = this.find(id, user.id);
    if (ticket.userId !== user.id || !this.mayRate(ticket)) throw new UserError('You can rate a ticket once it is finished.', 'no_rate');
    if (!Number.isInteger(given) || given < 1 || given > 5) throw new UserError('Pick a number from the list.');
    const text = typeof comment === 'string' && comment.trim() ? clean(comment, 500) : ticket.rating?.comment ?? '';
    ticket.rating = { stars: given, comment: text, at: Date.now() };
    this.save(); this.portal.rate(ticket.id, ticket.helper, given);
    return {};
  }
  // An answer from a private message. Only whoever opened the ticket can do this, also when they are on the team.
  async answerFrom(userId, id, text) {
    const ticket = this.find(id, userId);
    if (ticket.userId !== userId) throw new UserError('That ticket no longer exists.', 'gone');
    await this.reply({ id: userId, name: ticket.userName }, { id, text });
  }
  // The "Answer" button under a private message, and the window it opens.
  async answerPress(i) {
    const t = inInteraction(i); const [, step, sent] = i.customId.split(':'); const id = Number(sent ?? step);
    try {
      const ticket = this.find(id, i.user.id);
      if (over(ticket)) throw new UserError('This ticket is finished. Open a new one.', 'ticket_closed');
      if (step !== 'send') {
        await i.showModal(new ModalBuilder().setCustomId(`sup:send:${id}`).setTitle(t`Ticket ${id}`).addLabelComponents(new LabelBuilder().setLabel(t`Your answer`)
          .setTextInputComponent(new TextInputBuilder().setCustomId('text').setStyle(TextInputStyle.Paragraph).setMaxLength(2000))));
        return;
      }
      await i.deferReply();
      const text = i.fields.getTextInputValue('text');
      await this.answerFrom(i.user.id, id, text);
      await i.editReply({ content: `${t`📨 Your answer is in ticket ${id}.`}\n>>> ${text.trim().slice(0, 1800)}`, allowedMentions: { parse: [] } });
    } catch (e) {
      const content = e instanceof UserError ? translate(e.message, localeOf(i)) : t`Something went wrong. The details are in the window where the bot is running.`;
      if (!(e instanceof UserError)) console.error('Could not answer a ticket from Discord:', e.message);
      await (i.replied || i.deferred ? i.editReply({ content }) : i.reply({ content })).catch(() => {});
    }
  }
  // A Discord reply to a message about a ticket. Returns true when it was one.
  async takeReply(message) {
    if (!message.reference || message.reference.type === MessageReferenceType.Forward) return false;
    const before = await message.fetchReference().catch(() => null);
    const id = before?.author?.id === this.client.user.id ? ticketOf(before) : null;
    if (!id) return false;
    const { author } = message; const ticket = this.data.tickets.find((x) => x.id === id && x.userId === author.id);
    const lang = ticket?.lang ?? langOfUser(author.id); const t = teller(lang);
    const say = (content) => message.channel.send({ content, allowedMentions: { parse: [] } });
    const files = message.attachments?.size > 0; const text = message.content.trim();
    try {
      if (files && !text) { await say(t`Only text fits in a ticket, so I couldn't pass on your file. Tell us in words what it shows.`); return true; }
      await this.answerFrom(author.id, id, text);
      await say(`${t`📨 Your answer is in ticket ${id}.`}${files ? `\n${t`Only text fits in a ticket, so your file stayed here.`}` : ''}`);
    } catch (e) {
      if (!(e instanceof UserError)) console.error('Could not answer a ticket from Discord:', e.message);
      await say(e instanceof UserError ? wordIn(e.message, lang) : t`Something went wrong. The details are in the window where the bot is running.`);
    }
    return true;
  }
  // The stars under a private message.
  async rateButton(i) {
    const [, id, given] = i.customId.split(':'); const t = inInteraction(i);
    try {
      this.rate({ id: i.user.id }, { id: Number(id), stars: Number(given) });
      await i.update({ components: i.message.components.filter((r) => !r.components.some((c) => String(c.customId).startsWith('rate:'))) });
      await i.followUp({ content: `${'⭐'.repeat(Number(given))}\n${t`Thank you! You can add a comment under **Support** in the dashboard.`}` });
    } catch (e) {
      const content = e instanceof UserError ? translate(e.message, localeOf(i)) : t`Something went wrong. The details are in the window where the bot is running.`;
      if (!(e instanceof UserError)) console.error('Could not save a rating:', e.message);
      await (i.replied || i.deferred ? i.followUp({ content }) : i.reply({ content })).catch(() => {});
    }
  }
  // Someone passes a ticket on to the leads. The note and the files stay inside the team, and the others see it in the chat.
  async escalate(user, { id, note, files = [] }) {
    const ticket = this.find(id, user.id);
    if (!this.isDev(user.id) || this.isBoss(user.id) || ticket.userId === user.id || !Array.isArray(files) || files.length > 10) throw new UserError('Only a dev can pass a ticket on.', 'gone');
    if (ticket.status === 'escalated' || over(ticket)) throw new UserError('This ticket can\'t be passed on now.', 'no_escalate');
    const why = clean(note, 1000); const { name } = this.staff(user);
    this.crew.post(user, { room: 'team', text: why, files, ticket: ticket.id, kind: 'escalated' });
    ticket.notes.push({ kind: 'escalate', by: name, text: why, at: Date.now(), ...(files.length ? { files: files.map(String) } : {}) });
    this.move(ticket, 'escalated', this.profile(user).name); // the person sees this one
    const boss = this.ctx.managers.operatorId(); const leads = this.leads(user.id);
    // A lead who is at work gets it, and otherwise the person who runs Haki.
    ticket.assignee = leads.find((x) => x !== boss && this.crew.shift(x).status === 'available') ?? boss;
    ticket.seen.dev = 0; // new again, for the person in charge
    this.save();
    this.ctx.devs?.note(user.id, 'escalate', id);
    const to = [...new Set([boss, ticket.assignee])].filter((x) => x && x !== user.id);
    this.notice(to, 'ticket_escalated', { ticket: id, name });
    const told = (await Promise.all(to.map((x) => this.tellDev((t) => [t`Ticket ${ticket.id} needs you`, `${t`**${name}** passed it on: ${why}\n\n**The ticket:** ${ticket.messages[0].text}`}${files.length ? `\n\n${t`📎 Files are attached. You can see them in the dev portal.`}` : ''}`], x)))).some(Boolean);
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
  isNew(ticket, userId) { return ticket.updated > ticket.seen[ticket.userId === userId ? 'user' : 'dev']; }
  // The server's own picture. Without one, pages show its first letter.
  iconOf(guildId) { return this.client.guilds?.cache.get(guildId)?.iconURL?.({ size: 128, extension: 'png' }) ?? null; }
  listFor(userId) {
    const all = this.isDev(userId);
    return this.data.tickets.filter((x) => all || x.userId === userId).sort((a, b) => b.updated - a.updated)
      .map(({ seen, userId: author, lang, assignee, helper: _helper, warned: _warned, username, role, ...x }) => ({ ...x, guildIcon: x.guildId ? this.iconOf(x.guildId) : undefined, handle: all ? this.handle({ username, userName: x.userName }) : undefined, role: all ? role ?? undefined : undefined, lang: all ? lang : undefined, beta: all ? this.beta(x.guildId) : undefined, since: all ? this.waiting({ ...x, userId: author }) : undefined, canRate: author === userId && this.mayRate({ ...x, userId: author, helper: _helper }), rating: author === userId || this.isLead(userId) || _helper === userId ? x.rating : undefined, assignee: all ? assignee ?? null : undefined, notes: all ? x.notes.map((n) => (n.files ? { ...n, files: this.crew.about(n.files) } : n)) : undefined, similar: all && !over(x) ? this.similar(x) : undefined, messages: x.messages.map(({ who, ...m }) => (all && who ? { ...m, by: who } : all && !m.dev && author !== userId ? { ...m, by: this.handle({ username, userName: x.userName }) } : m)), mine: author === userId, fresh: this.isNew({ seen, updated: x.updated, userId: author }, userId) }));
  }
  // What the portal needs besides the tickets.
  tools(userId) {
    return {
      replies: this.portal.replies(), trained: this.portal.trained(userId), practice: LESSONS.length, score: this.portal.score(userId), late: this.ctx.watch?.data.late ?? 24,
      ...(this.isBoss(userId) ? { switches: readSwitches(), watch: this.ctx.watch?.read() ?? null } : {}),
    };
  }
  unread(userId) { return this.data.tickets.filter((x) => (x.userId === userId || this.isDev(userId)) && this.isNew(x, userId)).length; }

  // Servers that test Haki. The leads mark them.
  beta(guildId) { return isBeta(this.ctx.settings, guildId); }
  setBeta(user, { guildId, on }) {
    const guild = this.client.guilds.cache.get(String(guildId));
    if (!this.isLead(user.id)) throw new UserError('Only a lead can do that.', 'gone');
    if (!guild || !this.ctx.serves(guild)) throw new UserError('Haki is no longer in that server.', 'gone');
    if (markBeta(this.ctx.settings, guild.id, on)) this.ctx.devs?.note(user.id, on === true ? 'beta_on' : 'beta_off', guild.name);
    return {};
  }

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
    // Nobody reaches further than the server allowed, or than their place on the team.
    const now = this.record(guild.id); const reach = lower(now.level ?? (this.ctx.managers.isOperator(now.askedBy) ? 'full' : 'basic'), this.levelOf(userId));
    const position = admins.length ? Math.min(...admins) : guild.members.me.roles?.highest.position ?? Infinity;
    return { id: userId, name: this.nameOf({ id: userId }), member: { roles: { highest: { position } } }, support: true, reach, may: (action) => allows(reach, action) };
  }
  guests(userId) { return [...this.client.guilds.cache.values()].filter((g) => this.guest(g, userId)); }
  // First someone on top of the team agrees, then the server. The person who runs Haki asks the server directly.
  async ask(user, { guildId, reason, level = 'basic' }) {
    if (!this.can(user.id, 'servers')) throw new UserError('Only the person who runs Haki can do that.', 'gone');
    const why = clean(reason, 500);
    if (rank(checkReach(level)) > rank(this.levelOf(user.id))) throw new UserError('That is more than your place on the team allows.', 'reach_high');
    const guild = this.askable(guildId);
    if (this.ctx.managers.isOperator(user.id)) return this.request(guild, user, { why, level });
    if (this.data.reviews.some((x) => x.status === 'open' && x.guildId === guild.id)) throw new UserError('Someone already asked. Wait for the answer.', 'asked');
    this.ctx.devs?.note(user.id, 'ask', guild.name);
    const { name } = this.staff(user); const at = Math.max(Date.now(), ...this.data.reviews.map((x) => x.id + 1));
    this.data.reviews.push({ id: at, guildId: guild.id, guildName: guild.name, by: user.id, name, reason: why, level, at, status: 'open' });
    this.save();
    const leads = this.leads(user.id);
    this.notice(leads, 'review_new', { name, guild: guild.id });
    const told = (await Promise.all(leads.map((id) => this.tellDev((t, l) => [t`${name} wants to open ${guild.name}`, `${t`**Reason:** ${why}\n**Level of access:** ${words[l].levels[level]}`}\n\n${t`Say yes or no in the dev portal, under **Servers with Haki**. The server's owner is only asked after your yes.`}`], id)))).some(Boolean);
    return { told, review: true };
  }
  // The server, when it can be asked now.
  askable(guildId) {
    const guild = this.client.guilds.cache.get(String(guildId));
    if (!guild || !this.ctx.serves(guild)) throw new UserError('Haki is no longer in that server.', 'gone');
    const now = this.record(guild.id);
    if (now?.status === 'on') throw new UserError('You already have access.', 'has_access');
    if (now?.status === 'asked') throw new UserError('You already asked. Wait for their answer.', 'asked');
    if (now?.status === 'refused' && now.answeredAt > Date.now() - DAY) throw new UserError('They refused less than a day ago. Ask again tomorrow.', 'refused');
    return guild;
  }
  async review(user, { id, ok, level, note }) {
    const x = this.data.reviews.find((y) => y.id === id && y.status === 'open');
    if (!this.isLead(user.id) || !x) throw new UserError('That request is no longer open.', 'gone');
    if (x.by === user.id) throw new UserError('Someone else has to approve your own request.', 'own_review');
    if (ok !== true) {
      const why = typeof note === 'string' ? note.trim().slice(0, 300) : '';
      this.decide(x, 'no', user);
      this.notice(x.by, 'review_no', { name: x.guildName });
      await this.tellDev((t) => [t`No access to ${x.guildName}`, `${t`**${this.staff(user).name}** said no to your request.`}${why ? `\n> ${why.replaceAll('\n', '\n> ')}` : ''}`], x.by);
      return {};
    }
    if (!this.can(x.by, 'servers')) { this.decide(x, 'no', user); throw new UserError('That person may no longer open servers.', 'gone'); }
    const reach = lower(lower(checkReach(level ?? x.level), x.level), this.levelOf(x.by));
    const guild = this.askable(x.guildId);
    this.decide(x, 'yes', user, reach);
    this.notice(x.by, 'review_yes', { name: x.guildName });
    this.ctx.devs?.note(user.id, 'approve', `${x.name}, ${x.guildName}`);
    return this.request(guild, { id: x.by }, { why: x.reason, level: reach });
  }
  decide(x, status, user, level = x.level) {
    Object.assign(x, { status, level, decidedBy: this.staff(user).name, decidedAt: Date.now() });
    const done = this.data.reviews.filter((y) => y.status !== 'open').slice(-MAX_REVIEWS);
    this.data.reviews = this.data.reviews.filter((y) => y.status === 'open' || done.includes(y));
    this.save();
  }
  // Leads see every request, the others only their own.
  reviews(userId) { const lead = this.isLead(userId); return this.data.reviews.filter((x) => lead || x.by === userId).slice(-30).reverse().map(({ by, ...x }) => ({ ...x, guildIcon: this.iconOf(x.guildId), mine: by === userId })); }
  async request(guild, user, { why, level }) {
    this.data.access[guild.id] = { status: 'asked', reason: why, level, askedBy: user.id, who: this.nameOf(user), askedAt: Date.now(), log: this.record(guild.id)?.log ?? [] };
    this.save();
    this.notice(guild.ownerId, 'access_asked', { name: guild.name, guild: guild.id });
    const lang = this.data.tickets.findLast((x) => x.guildId === guild.id && x.via !== VIA)?.lang ?? langOfUser(guild.ownerId, guild);
    const w = words[lang];
    return { told: await this.tell(guild.ownerId, w.ask(guild.name, this.nameOf(user)), `${w.askText(why, w.levels[level])}\n\n${w.signIn}`, lang) };
  }
  // The answer of the server's owner or an admin.
  async allow(guild, { days, backup, level, agreed }, by) {
    const now = this.record(guild.id);
    if (now?.status !== 'asked') throw new UserError('That request is no longer open.', 'gone');
    if (![1, 3, 7].includes(days)) throw new UserError('Pick 1, 3 or 7 days.');
    if (agreed !== true) throw new UserError('Read and accept the conditions first.', 'not_agreed');
    const most = REACH.includes(now.level) ? now.level : 'basic'; // the server can give less than asked, never more
    const reach = lower(checkReach(level ?? most), most);
    if (backup === true) this.ctx.backups.add(guild, 'hand', by.name); // before the access starts
    this.data.access[guild.id] = { ...now, status: 'on', level: reach, agreedAt: Date.now(), by: by.name, answeredAt: Date.now(), until: Date.now() + days * DAY };
    this.save();
    this.notice(now.askedBy ?? this.ctx.managers.operatorId(), 'access_yes', { name: guild.name });
    const own = this.backupsOf(guild).own;
    await this.tellDev((t, l) => [t`You can open ${guild.name}`, `${t`**Level of access:** ${words[l].levels[reach]}`}\n${days === 1 ? t`${by.name} allowed it for one day.\n${''}` : t`${by.name} allowed it for ${days} days.\n${''}`}${own ? t`They made a backup.` : t`**They did not make a backup.** Ask them for one before you change anything.`}`], now.askedBy);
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
    for (const x of this.data.reviews) if (x.by === userId && x.status === 'open') Object.assign(x, { status: 'no', decidedBy: DEV, decidedAt: Date.now() });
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
    return { status: now.status, level: REACH.includes(now.level) ? now.level : this.ctx.managers.isOperator(now.askedBy) ? 'full' : 'basic', who: now.who ?? DEV, reason: now.reason, askedAt: now.askedAt, by: now.by ?? null, until: now.until ?? null, log: now.log.slice(-50).reverse(), backup: this.backupsOf(guild) };
  }
  servers(ownIds, viewer) {
    return [...this.client.guilds.cache.values()].filter((g) => g.available !== false && this.ctx.serves(g)).map((g) => {
      const now = this.record(g.id);
      return { id: g.id, name: g.name, icon: this.iconOf(g.id), members: g.memberCount, mine: ownIds.has(g.id), beta: progressOf(this.ctx, g.id), notes: this.portal.notesFor(viewer, g.id), waiting: this.data.reviews.some((x) => x.status === 'open' && x.guildId === g.id), level: now?.level ?? null, status: now?.status ?? null, until: now?.until ?? null, backup: this.backupsOf(g) };
    }).sort((a, b) => Boolean(b.beta) - Boolean(a.beta) || a.name.localeCompare(b.name));
  }
  forget(isHere) {
    for (const id of Object.keys(this.data.access)) if (!isHere(id)) delete this.data.access[id];
    this.data.reviews = this.data.reviews.filter((x) => isHere(x.guildId));
    this.save();
  }
}
