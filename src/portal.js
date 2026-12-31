// The tools of the dev portal: the history of the team, saved replies, private notes about servers, ratings and training.
import { UserError } from './names.js';

const DAY = 86_400_000;
const KEEP = 180 * DAY; // the history of the team
const MAX = 3000;
const MAX_REPLIES = 60;
const MAX_NOTES = 30; // about one server
export const LESSONS = ['hello', 'missing', 'angry', 'secret', 'visit', 'stuck']; // the practice tickets, see web/training-text.js
const clean = (value, max, needed = true) => {
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && needed) throw new UserError('Write something first.', 'empty_text');
  if (text.length > max) throw new UserError('That text is too long.', 'long_text');
  return text;
};

// Who on the team did what, and when.
export class Activity {
  constructor(file) { this.file = file; if (!Array.isArray(file.data)) file.data = []; this.seen = new Map(); }
  add(userId, by, what, detail = '', at = Date.now()) {
    this.file.data = [...this.file.data.filter((x) => x.at > at - KEEP), { at, userId, by, what, detail: String(detail ?? '').slice(0, 160) }].slice(-MAX);
    this.file.save();
  }
  // For things that happen again and again, such as looking at a server: once an hour is enough.
  once(userId, by, what, detail) {
    const key = `${userId}:${what}:${detail}`; const now = Date.now();
    if (this.seen.get(key) > now - 3_600_000) return;
    if (this.seen.size > 2000) this.seen.clear();
    this.seen.set(key, now); this.add(userId, by, what, detail, now);
  }
  list() { return this.file.data.slice(-1000).reverse(); }
}

// Ready to use from the first day. The team changes them as it likes.
const FIRST = [
  ['Ask for details', "Hi {name}! Thanks for writing. So that I can help you quickly, can you tell me:\n1. What did you press or write?\n2. What did you expect?\n3. What happened instead?", 'Demander des détails', "Bonjour {name} ! Merci pour ton message. Pour t'aider rapidement, peux-tu me dire :\n1. Sur quoi as-tu appuyé, ou qu'as-tu écrit ?\n2. Qu'est-ce que tu attendais ?\n3. Que s'est-il passé à la place ?"],
  ["Haki can't do something", "Hi {name}! Most of the time, Haki's role is too low. In Discord, open Server Settings, then Roles, and drag Haki's role to the top. Then try again, and tell me if it works.", "Haki n'arrive pas à faire quelque chose", "Bonjour {name} ! Le plus souvent, le rôle de Haki est trop bas. Dans Discord, ouvre Paramètres du serveur, puis Rôles, et glisse le rôle de Haki tout en haut. Réessaie ensuite, et dis-moi si ça marche."],
  ['Open the dashboard', 'Hi {name}! Write /dashboard in your server. Haki gives you a private link that works once, for 10 minutes. Only the owner and the admins of the server get one.', 'Ouvrir le tableau de bord', "Bonjour {name} ! Écris /dashboard sur ton serveur. Haki te donne un lien privé qui marche une seule fois, pendant 10 minutes. Seuls le propriétaire et les admins du serveur en reçoivent un."],
  ["We're looking into it", "Hi {name}! I can see the problem and I'm looking into it. I'll write to you here as soon as I know more. You don't have to do anything.", 'On regarde', "Bonjour {name} ! Je vois le problème et je m'en occupe. Je t'écris ici dès que j'en sais plus. Tu n'as rien à faire."],
  ['Solved', "Great, {name}, I'm glad it works! I'm closing this ticket. If it comes back, open a new ticket and we'll help you.", 'Réglé', "Super, {name}, ça marche ! Je ferme ce ticket. Si ça revient, ouvre un nouveau ticket et on t'aidera."],
];

export class Portal {
  // file: a JsonFile with { replies: [{ id, title, en, fr }], notes: { [guildId]: [{ id, by, userId, text, at }] }, ratings: [{ ticket, to, stars, at }], trained: { [userId]: { [lesson]: at } }, next }
  constructor(file, support) {
    this.file = file; this.support = support;
    file.data = { notes: {}, ratings: [], trained: {}, next: 1, ...file.data };
    file.data.replies ??= FIRST.map(([title, en, titleFr, fr]) => ({ id: file.data.next++, title, titleFr, en, fr }));
    // Before 3.41 an answer opened a solved ticket again. Only this promise is taken out, so what the team wrote stays.
    for (const x of file.data.replies) {
      x.en = x.en?.replace('just answer here and it opens again.', "open a new ticket and we'll help you.");
      x.fr = x.fr?.replace('réponds simplement ici et il se rouvre.', "ouvre un nouveau ticket et on t'aidera.");
    }
  }
  get data() { return this.file.data; }
  note(user, what, detail) { this.support.ctx.devs?.note(user.id, what, detail); }
  check(user) { if (!this.support.isDev(user.id)) throw new UserError('Only the team can do that.', 'gone'); }

  // Saved replies. Everyone on the team uses them, and the leads write them.
  replies() { return this.data.replies; }
  saveReply(user, { id, title, titleFr, en, fr }) {
    if (!this.support.isLead(user.id)) throw new UserError('Only a lead can change the saved replies.', 'lead_only');
    const now = { title: clean(title, 60, !String(titleFr ?? '').trim()), titleFr: clean(titleFr, 60, false), en: clean(en, 2000, !String(fr ?? '').trim()), fr: clean(fr, 2000, false) };
    const old = this.data.replies.find((x) => x.id === id);
    if (old) Object.assign(old, now);
    else {
      if (this.data.replies.length >= MAX_REPLIES) throw new UserError('That is the limit. Delete an old one first.', 'limit');
      this.data.replies.push({ id: this.data.next, ...now }); this.data.next += 1;
    }
    this.file.save(); this.note(user, 'saved_reply', now.title || now.titleFr);
    return {};
  }
  deleteReply(user, { id }) {
    if (!this.support.isLead(user.id)) throw new UserError('Only a lead can change the saved replies.', 'lead_only');
    const old = this.data.replies.find((x) => x.id === id);
    if (old) { this.data.replies = this.data.replies.filter((x) => x !== old); this.file.save(); this.note(user, 'deleted_reply', old.title || old.titleFr); }
    return {};
  }

  // Private notes about a server, for whoever may ask to open servers. The server's people don't see them.
  mayNote(userId) { return this.support.can(userId, 'servers'); }
  notesFor(userId, guildId) { return this.mayNote(userId) ? (Object.hasOwn(this.data.notes, String(guildId)) ? this.data.notes[guildId] : []).map(({ userId: who, ...x }) => ({ ...x, by: this.support.staffName(who) ?? x.by, mine: who === userId || this.support.isBoss(userId) })) : []; }
  addNote(user, { guildId, text }) {
    const guild = this.support.client.guilds.cache.get(String(guildId));
    if (!this.mayNote(user.id) || !guild || !this.support.ctx.serves(guild)) throw new UserError('Haki is no longer in that server.', 'gone');
    const list = Object.hasOwn(this.data.notes, guild.id) ? this.data.notes[guild.id] : [];
    if (list.length >= MAX_NOTES) throw new UserError('That is the limit. Delete an old one first.', 'limit');
    this.data.notes[guild.id] = [...list, { id: this.data.next, userId: user.id, by: this.support.staff(user).name, text: clean(text, 1000), at: Date.now() }]; this.data.next += 1;
    this.file.save(); this.note(user, 'noted', guild.name);
    return {};
  }
  deleteNote(user, { guildId, id }) {
    const list = Object.hasOwn(this.data.notes, String(guildId)) ? this.data.notes[guildId] : []; const old = list.find((x) => x.id === id);
    if (!old || !this.mayNote(user.id) || (old.userId !== user.id && !this.support.isBoss(user.id))) throw new UserError('Only whoever wrote it can delete it.', 'gone');
    this.data.notes[guildId] = list.filter((x) => x !== old); if (!this.data.notes[guildId].length) delete this.data.notes[guildId];
    this.file.save(); this.note(user, 'unnoted', this.support.client.guilds.cache.get(String(guildId))?.name ?? '');
    return {};
  }
  // With the rest of a server's data, 30 days after Haki was removed.
  servers() { return Object.keys(this.data.notes); }
  forget(guildId) { if (Object.hasOwn(this.data.notes, guildId)) { delete this.data.notes[guildId]; this.file.save(); } }

  // Ratings. The average stays, without the name of whoever gave it.
  rate(ticket, to, stars) {
    this.data.ratings = [...this.data.ratings.filter((x) => x.ticket !== ticket), { ticket, to, stars, at: Date.now() }].slice(-5000);
    this.file.save();
  }
  score(userId) { const own = this.data.ratings.filter((x) => x.to === userId); return own.length ? { count: own.length, stars: Math.round((own.reduce((n, x) => n + x.stars, 0) / own.length) * 10) / 10 } : null; }

  // Practice tickets happen in the browser only. Haki just remembers which ones someone finished.
  trained(userId) { return Object.keys(Object.hasOwn(this.data.trained, userId) ? this.data.trained[userId] : {}); }
  train(user, { lesson }) {
    this.check(user);
    if (!LESSONS.includes(lesson)) throw new UserError('Unknown choice.');
    if (this.trained(user.id).includes(lesson)) return {};
    this.data.trained[user.id] = { ...this.data.trained[user.id], [lesson]: Date.now() }; this.file.save();
    if (this.trained(user.id).length === LESSONS.length) this.note(user, 'trained');
    return {};
  }
  leave(userId) { delete this.data.trained[userId]; this.data.ratings = this.data.ratings.filter((x) => x.to !== userId); this.file.save(); }
}
