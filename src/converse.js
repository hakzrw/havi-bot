// Carries out requests written in everyday words, and asks for what is missing. The AI helper isn't needed for this.
import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from 'discord.js';
import { TYPE_NAMES } from './actions.js';
import { langIn } from './lang.js';
import { ownerName, readGroups } from './groups.js';
import { styleOf } from './handlers.js';
import { parseName } from './names.js';
import { channelIn, kindIn, nameIn, understand } from './talk.js';

const WAIT = 15 * 60_000;
const drafts = new Map(); // one unfinished request per person

const EN = {
  name: 'Sure. What should the channel be called?', names: 'Sure. What should they be called?', category: 'Sure. What should the category be called?',
  kind: 'Should **{x}** stay, or be temporary?\nPress a button, or write how long, such as `5 days`.', length: 'How long should **{x}** stay open?\nPress a button, or write it, such as `5 days`.',
  channel: 'Which channel do you mean? Write its name.', noChannel: "I can't find a channel with that name. Write `channels` to see them all, or `cancel` to stop.", twins: 'Several channels have that name. Mention the right one with #, or use the dashboard.',
  forever: 'Permanent', d1: '24 hours', d3: '3 days', d7: '1 week', cancel: 'Cancel', cancelled: 'Okay, I stopped there.', old: 'That question is no longer open. Tell me again what you need.',
  made: 'Done! I created {x}.', stays: 'It stays until you delete it.', stayMany: 'They stay until you delete them.', locks: 'It locks {t}, and its messages stay.', locksMany: 'They lock {t}, and their messages stay.', goes: 'It is deleted {t}.', goesMany: 'They are deleted {t}.',
  private: 'Only {g} and admins can see it.', admins: 'Only admins can see it.', noGroup: 'No role belongs to {g} yet, so I left it out. You can add one in the dashboard, under Roles.',
  noCategory: "I couldn't find the category **{x}**, so it is outside the categories.", community: 'That kind of channel needs a Community server, so I made a text channel.',
  timer: '{x} is now temporary. It {e} {t}.', willLock: 'locks', willGo: 'is deleted', lock: '{x} is locked. Members can read it but not write.', unlock: '{x} is open again.', keep: '{x} no longer has a timer.', rename: 'Renamed to **{x}**.', newName: 'What should the new name be?',
  madeCategory: 'Done! I created the category **{x}**.', backup: 'Backed up. You can restore or download it in the dashboard, under Backups.',
  startover: 'You can do that in the dashboard, under **Backups**. It shows you what will happen and asks you to confirm. Write `dashboard` to get your link.',
  later: "I can't open a channel at a later time yet. Write to me again when it should start, or leave out the start and I'll make it now.",
  hello: 'Hi! Tell me what you need, for example `create a channel for my birthday for 24 hours`. Write `help` to see everything.', thanks: "You're welcome!",
  lost: "I didn't understand that. You can write things like:\n• `create a channel for movie night for 3 days`\n• `make a private channel for planning only for the staff`\n• `lock general`\nWrite `help` to see everything.",
};
const FR = {
  name: "D'accord. Comment doit s'appeler le salon ?", names: "D'accord. Comment doivent-ils s'appeler ?", category: "D'accord. Comment doit s'appeler la catégorie ?",
  kind: 'Est-ce que **{x}** doit rester, ou être temporaire ?\nAppuie sur un bouton, ou écris une durée, comme `5 jours`.', length: 'Combien de temps **{x}** doit-il rester ouvert ?\nAppuie sur un bouton, ou écris-le, comme `5 jours`.',
  channel: 'De quel salon parles-tu ? Écris son nom.', noChannel: 'Je ne trouve pas de salon avec ce nom. Écris `salons` pour les voir tous, ou `annule` pour arrêter.', twins: 'Plusieurs salons portent ce nom. Mentionne le bon avec #, ou utilise le tableau de bord.',
  forever: 'Permanent', d1: '24 heures', d3: '3 jours', d7: '1 semaine', cancel: 'Annuler', cancelled: "D'accord, j'arrête là.", old: "Cette question n'est plus ouverte. Redis-moi ce qu'il te faut.",
  made: "C'est fait ! J'ai créé {x}.", stays: "Il reste jusqu'à ce que tu le supprimes.", stayMany: "Ils restent jusqu'à ce que tu les supprimes.", locks: 'Il se verrouille {t}, et ses messages restent.', locksMany: 'Ils se verrouillent {t}, et leurs messages restent.', goes: 'Il est supprimé {t}.', goesMany: 'Ils sont supprimés {t}.',
  private: 'Seuls {g} et les admins peuvent le voir.', admins: 'Seuls les admins peuvent le voir.', noGroup: "Aucun rôle ne fait partie de {g} pour le moment, donc je l'ai laissé de côté. Tu peux en ajouter un dans le tableau de bord, sous Rôles.",
  noCategory: "Je n'ai pas trouvé la catégorie **{x}**, donc il est hors catégorie.", community: "Ce type de salon demande un serveur Communauté, donc j'ai créé un salon textuel.",
  timer: '{x} est maintenant temporaire. Il {e} {t}.', willLock: 'se verrouille', willGo: 'est supprimé', lock: '{x} est verrouillé. Les membres peuvent le lire, mais pas y écrire.', unlock: '{x} est de nouveau ouvert.', keep: "{x} n'a plus de minuteur.", rename: 'Renommé en **{x}**.', newName: 'Quel est le nouveau nom ?',
  madeCategory: "C'est fait ! J'ai créé la catégorie **{x}**.", backup: 'Sauvegarde faite. Tu peux la restaurer ou la télécharger dans le tableau de bord, sous Sauvegardes.',
  startover: 'Tu peux le faire dans le tableau de bord, sous **Sauvegardes**. Il te montre ce qui va se passer et te demande de confirmer. Écris `tableau de bord` pour recevoir ton lien.',
  later: "Je ne peux pas encore ouvrir un salon plus tard. Réécris-moi quand il doit commencer, ou enlève le début et je le crée maintenant.",
  hello: "Salut ! Dis-moi ce qu'il te faut, par exemple `crée un salon pour mon anniversaire pendant 24 heures`. Écris `aide` pour tout voir.", thanks: 'Avec plaisir !',
  lost: "Je n'ai pas compris. Tu peux écrire par exemple :\n• `crée un salon pour la soirée film pendant 3 jours`\n• `crée un salon privé pour l'organisation réservé à l'équipe`\n• `verrouille general`\nÉcris `aide` pour tout voir.",
};
const GROUP_NAMES = { en: { admin: 'admins', staff: 'staff', event: 'the event team', moderator: 'moderators', trial: 'trial mods', member: 'members' }, fr: { admin: 'les admins', staff: "l'équipe", event: "l'équipe événements", moderator: 'les modérateurs', trial: "les modérateurs à l'essai", member: 'les membres' } };
const words = (lang) => (lang === 'fr' ? FR : EN);
const stamp = (at) => `<t:${Math.floor(at / 1000)}:F>`;
const fill = (text, values) => text.replace(/\{(\w)\}/g, (_, k) => values[k] ?? '');

const known = (guild, style) => ({
  channels: [...guild.channels.cache.values()].filter((c) => TYPE_NAMES[c.type]).map((c) => ({ id: c.id, name: parseName(c.name, style).name })),
  categories: [...guild.channels.cache.values()].filter((c) => c.type === ChannelType.GuildCategory).map((c) => ({ id: c.id, name: c.name })),
});

function ask(io, draft, waiting) {
  const t = words(draft.request.lang);
  Object.assign(draft, { waiting, id: crypto.randomBytes(6).toString('hex'), expires: Date.now() + WAIT });
  drafts.set(io.user.id, draft);
  const { request } = draft;
  const label = (request.names ?? []).map((n) => n).join(', ') || request.found?.[0]?.name || '';
  if (!['kind', 'length'].includes(waiting)) return io.send({ content: waiting === 'name' ? t[request.intent === 'category' ? 'category' : request.intent === 'rename' ? 'newName' : request.many ? 'names' : 'name'] : t.channel });
  const make = (value, text, style = ButtonStyle.Primary) => new ButtonBuilder().setCustomId(`talk:${draft.id}:${value}`).setLabel(text).setStyle(style);
  return io.send({ content: fill(t[waiting], { x: label }), allowedMentions: { parse: [] }, components: [new ActionRowBuilder().addComponents(
    ...(waiting === 'kind' ? [make('perm', t.forever, ButtonStyle.Success)] : []), make('24', t.d1), make('72', t.d3), make('168', t.d7), make('cancel', t.cancel, ButtonStyle.Secondary))] });
}

async function create(io, request) {
  const { guild, ctx, act } = io; const t = words(request.lang); const notes = [];
  const community = guild.features.includes('COMMUNITY');
  let { type } = request;
  if (!community && ['forum', 'stage', 'announcement'].includes(type)) { type = 'text'; notes.push(t.community); }
  const groups = request.groups.length ? readGroups(guild, ctx.settings, await ownerName(guild)) : {};
  const roleIds = []; const shown = [];
  for (const key of request.groups) {
    if (groups[key].length) { roleIds.push(...groups[key]); shown.push(GROUP_NAMES[request.lang][key]); }
    else if (key !== 'admin') notes.push(fill(t.noGroup, { g: GROUP_NAMES[request.lang][key] }));
  }
  if (request.private) notes.unshift(shown.filter((x) => x !== GROUP_NAMES[request.lang].admin).length ? fill(t.private, { g: shown.join(', ') }) : t.admins);
  if (request.category && !request.category.id) notes.push(fill(t.noCategory, { x: request.category.name }));
  const expiresAt = request.temporary ? Date.now() + request.hours * 3_600_000 : null;
  const voice = ['voice', 'stage'].includes(type); const ending = voice ? 'delete' : 'lock';
  const made = [];
  for (const name of request.names) {
    const { channelId } = await act('create', { name, emoji: '', type, categoryId: request.category?.id ?? '', topic: '', private: request.private, roleIds: [...new Set(roleIds)], ...(expiresAt && type === 'text' ? { expiresAt, ending } : {}) });
    if (expiresAt && type !== 'text') await act('timer', { channelId, expiresAt, ending });
    made.push(channelId);
  }
  const many = made.length > 1 ? 'Many' : '';
  const length = expiresAt ? fill(t[(voice ? 'goes' : 'locks') + many], { t: stamp(expiresAt) }) : t[many ? 'stayMany' : 'stays'];
  await io.say([`${fill(t.made, { x: made.map((id) => `<#${id}>`).join(', ') })} ${length}`, ...notes].join('\n'));
}

// Does the request, or asks for the first thing that is missing.
async function go(io, draft) {
  const { request } = draft; const t = words(request.lang); const { act, say, perform } = io;
  drafts.delete(io.user.id);
  if (['later', 'startover'].includes(request.intent)) { await say(t[request.intent]); return; }
  if (request.intent === 'backup') { await act('backup', {}); await say(t.backup); return; }
  if (request.intent === 'create') {
    if (!request.names.length) { await ask(io, draft, 'name'); return; }
    if (request.mine) { const who = await io.nameOf(); request.names = request.names.map((n) => (/^(?:birthday|bday|anniversaire)$/i.test(n) ? (request.lang === 'fr' ? `anniversaire de ${who}` : `${who}'s birthday`) : n)); request.mine = false; }
    if (request.temporary === undefined) { await ask(io, draft, 'kind'); return; }
    if (request.temporary && !request.hours) { await ask(io, draft, 'length'); return; }
    await create(io, request);
    return;
  }
  if (request.intent === 'category') {
    if (!request.name) { await ask(io, draft, 'name'); return; }
    await act('category', { name: request.name }); await say(fill(t.madeCategory, { x: request.name }));
    return;
  }
  if (request.intent === 'moderate') {
    const member = await io.member(request.who);
    await perform('moderate', { action: request.action, userId: member.id, reason: request.reason, ...(request.minutes ? { minutes: request.minutes } : {}) });
    return;
  }
  // Everything below is about a channel that exists.
  if (!request.found.length) { await ask(io, draft, 'channel'); return; }
  if (request.found.length > 1) { await say(t.twins); return; }
  const [{ id }] = request.found; const channel = io.guild.channels.cache.get(id); const x = `<#${id}>`;
  if (request.intent === 'delete') { await perform('delete', { channelId: id }); return; }
  if (request.intent === 'timer') {
    if (!request.hours) { await ask(io, draft, 'length'); return; }
    const ending = [ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(channel.type) ? 'delete' : 'lock';
    const body = { channelId: id, expiresAt: Date.now() + request.hours * 3_600_000, ending };
    if (ending === 'delete') { await perform('timer', body); return; }
    await act('timer', body); await say(fill(t.timer, { x, e: t.willLock, t: stamp(body.expiresAt) }));
    return;
  }
  if (request.intent === 'rename') {
    if (!request.name) { await ask(io, draft, 'name'); return; }
    await io.rename(channel, request.name); await say(fill(t.rename, { x: channel.name }));
    return;
  }
  await act(request.intent, { channelId: id }); await say(fill(t[request.intent], { x }));
}

const CANCEL = /^(?:cancel|stop|never ?mind|forget it|annuler?|laisse tomber|arr[êe]te)[ .!]*$/i;
const HELLO = /^(?:hi|hey|hello|yo|bonjour|salut|coucou)(?:\s+ha[kv]i)?[ .!]*$/i;
const THANKS = /^(?:thanks?|thank you|thx|merci)(?:\s+.{0,20})?$/i;

// Returns false if the text isn't something this file understands.
export async function converse(io, text) {
  let draft = drafts.get(io.user.id);
  if (draft && (draft.expires < Date.now() || draft.guildId !== io.guild.id)) { drafts.delete(io.user.id); draft = null; }
  if (draft && CANCEL.test(text.trim())) { drafts.delete(io.user.id); await io.say(words(draft.request.lang).cancelled); return true; }
  const about = known(io.guild, styleOf(io.guild, io.ctx.settings));
  const request = understand(text, about); const lang = langIn(text) ?? io.lang ?? 'en';
  if (request) request.lang = lang;
  if (draft) {
    const now = draft.request; const t = words(now.lang);
    if (draft.waiting === 'name' && !(request && request.intent !== now.intent && request.found?.length)) {
      const name = request?.intent === 'create' && request.names.length ? request.names[0] : nameIn(text);
      if (!/[\p{L}\p{N}]/u.test(name)) { await ask(io, draft, 'name'); return true; }
      if (now.intent === 'create') {
        now.names = now.many ? name.split(/\s*,\s*|\s+(?:and|et)\s+/i).filter(Boolean).slice(0, 10) : [name];
        if (now.temporary === undefined || !now.hours) Object.assign(now, kindIn(text));
      } else now.name = name;
      await go(io, draft); return true;
    }
    if (['kind', 'length'].includes(draft.waiting) && !request) {
      const kind = kindIn(text);
      if (kind.temporary === undefined || (draft.waiting === 'length' && !kind.hours)) { await ask(io, draft, draft.waiting); return true; }
      Object.assign(now, kind); await go(io, draft); return true;
    }
    if (draft.waiting === 'channel' && !request) {
      now.found = channelIn(text, about.channels);
      if (now.found.length) await go(io, draft); else await io.say(t.noChannel);
      return true;
    }
  }
  if (request) { request.many = request.intent === 'create' && /\b(?:channels|salons|rooms)\b/i.test(text); await go(io, { request, guildId: io.guild.id }); return true; }
  if (HELLO.test(text.trim())) { await io.say(words(lang).hello); return true; }
  if (THANKS.test(text.trim())) { await io.say(words(lang).thanks); return true; }
  return false;
}
export const lost = (lang) => words(lang).lost;

// The answer to a question, given with a button.
export async function answerButton(io, id, value, close) {
  const draft = drafts.get(io.user.id);
  if (!draft || draft.id !== id || draft.expires < Date.now()) { await close(words(io.lang).old); return; }
  const t = words(draft.request.lang);
  if (value === 'cancel') { drafts.delete(io.user.id); await close(t.cancelled); return; }
  Object.assign(draft.request, value === 'perm' ? { temporary: false } : { temporary: true, hours: Number(value) });
  await close({ perm: t.forever, 24: t.d1, 72: t.d3, 168: t.d7 }[value] ?? value);
  await go(io, draft);
}
export const draftGuild = (userId) => drafts.get(userId)?.guildId ?? null;
