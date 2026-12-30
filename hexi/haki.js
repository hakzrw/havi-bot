// The only file of this folder that knows Haki. To move the folder out, write another one of these.
import { UserError } from '../src/names.js';

export function hakiDesk(client, ctx) {
  const { support, managers, devs } = ctx;
  const { team } = ctx;
  const operator = (id) => managers.isOperator(id);
  const userName = (id) => { const u = client.users?.cache?.get(id); return u?.displayName ?? u?.username; };
  const raw = (id, userId) => support.find(id, userId);
  return {
    fail: (message, code) => new UserError(message, code),
    onTeam: (id) => support.isDev(id),
    here: (id) => team.here(id),
    async user(id) {
      const [own] = await managers.guilds(id);
      return { id, name: (own && (await managers.get(own, id))?.name) || await client.users.fetch(id).then((u) => u.username, () => '?') };
    },
    me: (id) => ({ id, ...support.staff({ id, name: userName(id) }), boss: operator(id), lead: support.isLead(id), servers: support.can(id, 'servers'), ai: ctx.assistant.ready && support.can(id, 'ai'), level: support.levelOf(id) }),
    staffName: (id) => support.staff({ id, name: userName(id) }).name,
    staff: () => support.team(),
    // Every ticket, with what the list for the team leaves out.
    tickets: (id) => { const full = new Map(support.data.tickets.map((x) => [x.id, x])); return support.listFor(id).map((x) => { const { userId, guildId, lang } = full.get(x.id); return { ...x, userId, guildId, lang }; }); },
    all: () => support.data.tickets,
    ticket: raw,
    people: (id) => team.people(id),
    chat: (id, room) => team.chat(id, room),
    teamFresh: (id) => team.fresh(id, 'team'),
    unread: (id) => team.unread(id),
    auto: () => team.data.auto,
    setAuto: (on) => team.setAuto(on),
    // Only for those who may ask to open servers.
    async servers(id) {
      if (!support.can(id, 'servers')) return [];
      const own = new Set((await managers.guilds(id)).map((g) => g.id));
      return support.servers(own).map((s) => {
        const g = client.guilds.cache.get(s.id);
        return { id: s.id, name: s.name, members: s.members, mine: s.mine, waiting: s.waiting, status: s.status, level: s.level, until: s.until, backup: s.backup.last, owner: userName(g.ownerId) ?? null, since: g.joinedTimestamp ?? null, icon: g.iconURL?.({ size: 64, extension: 'png' }) ?? null, open: s.mine || Boolean(support.guest(g, id)) };
      });
    },
    act: {
      reply: (user, body) => support.reply(user, body), status: (user, body) => support.status(user, body), assign: (user, body) => support.assign(user, body),
      escalate: (user, body) => support.escalate(user, body), suggest: (user, body) => support.suggest(user, body), ask: (user, body) => support.ask(user, body),
      see: (user, body) => { support.see(user, body); return {}; },
      say: (user, body) => team.say(user, body), unsay: (user, body) => team.unsay(user, body), heard: (user, body) => team.heard(user, body), shift: (user, body) => team.setShift(user, body),
    },
    log: (id, what, detail) => devs?.note(id, what, detail),
    // A Discord message to someone on the team, in their language.
    tellMention: (to, by, ticket, text) => support.tellDev((t, lang) => (lang === 'fr' ? [`${by} t'a mentionné dans le ticket ${ticket}`, text] : [`${by} mentioned you in ticket ${ticket}`, text]), to),
  };
}
