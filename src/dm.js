// Lets the server owner control the server by writing to the bot. Everyone else is ignored.
import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags } from 'discord.js';
import { actions, TYPE_NAMES } from './actions.js';
import { explainAi, TOOL_ACTIONS } from './assistant.js';
import { answerButton, converse, draftGuild, lost } from './converse.js';
import { explain, styleOf, symbolNote } from './handlers.js';
import { langIn, langOfUser, setUserLang, teller, wordIn } from './lang.js';
import { findMembers, getAutomod } from './moderation.js';
import { suggestEmojis } from './emojis.js';
import { parseName, UserError, usesEmoji } from './names.js';
import { readTiktok, videoLink } from './tiktok.js';
import { takeMail } from './modmail.js';
import { GREETING, newsMessage } from './whats-new.js';

const CONFIRM = new Set(['delete', 'moderate', 'clear', 'announce', 'tiktok']);
const CONFIRM_TIME = 10 * 60_000;
const stamp = (at) => `<t:${Math.floor(at / 1000)}:F>`;
const pending = new Map();
const outcomes = new Map(); // what happened to confirmed actions, for the assistant
const queues = new Map();

const HELP = { en: `**Just tell me what you need**
"Create a channel for my birthday for 24 hours", "lock general", "make movie night temporary". I ask if something is missing. I understand French too.

**Or use a short command**
\`dashboard\` sends you a link to the dashboard
\`servers\` lists your servers, and \`server 2\` switches to the second one
\`channels\` lists your channels
\`create 🎬 movie night\` makes a channel
\`temp 🎂 24h esthers birthday\` makes one that locks after 24 hours
\`timer general 24h\` makes an existing channel temporary, \`keep general\` cancels that
\`lock general\` · \`unlock general\` · \`delete general\`
\`rename general > 💬 main chat\`
\`announce general > Hello everyone!\` posts a message
Send me a TikTok link to announce the video
\`warn name reason\` · \`timeout name 10m reason\` · \`kick name reason\` · \`ban name reason\`
\`news\` shows what's new in this version
\`lost phone\` helps if you can't get your two-factor code
\`support\` tells you how to contact the person who runs me
I ask you to confirm before I delete, post or punish.`,
fr: `**Dis-moi simplement ce qu'il te faut**
« Crée un salon pour mon anniversaire pendant 24 heures », « verrouille général », « rends soirée film temporaire ». Je demande s'il manque quelque chose. Je comprends aussi l'anglais.

**Ou utilise une commande courte**
\`tableau de bord\` t'envoie un lien vers le tableau de bord
\`serveurs\` montre tes serveurs, et \`serveur 2\` passe au deuxième
\`salons\` montre tes salons
\`créer 🎬 soirée film\` crée un salon
\`temporaire 🎂 24h anniversaire esther\` en crée un qui se verrouille après 24 heures
\`minuteur général 24h\` rend un salon existant temporaire, \`garder général\` annule ça
\`verrouiller général\` · \`déverrouiller général\` · \`supprimer général\`
\`renommer général > 💬 discussion\`
\`annoncer général > Bonjour tout le monde !\` publie un message
Envoie-moi un lien TikTok pour annoncer la vidéo
\`avertir nom raison\` · \`exclure nom 10m raison\` · \`expulser nom raison\` · \`bannir nom raison\`
\`nouveautés\` montre ce qui a changé dans cette version
\`téléphone perdu\` t'aide si tu n'as plus ton code de double authentification
\`assistance\` t'explique comment contacter la personne qui s'occupe de moi
Je te demande de confirmer avant de supprimer, de publier ou de sanctionner.` };
// The French words for the short commands.
const FRENCH_COMMANDS = { créer: 'create', creer: 'create', temporaire: 'temp', minuteur: 'timer', garder: 'keep', verrouiller: 'lock', déverrouiller: 'unlock', deverrouiller: 'unlock', supprimer: 'delete', renommer: 'rename', annoncer: 'announce', avertir: 'warn', exclure: 'timeout', expulser: 'kick', bannir: 'ban' };

// The server this person is talking about: the one they picked, or their first.
async function currentGuild(userId, ctx) {
  const mine = await ctx.managers.guilds(userId);
  return { mine, guild: mine.find((g) => g.id === ctx.settings.data._dm?.[userId]) ?? mine[0] ?? null };
}
export const zoneOf = (settings, userId) => settings.data._zones?.[userId] ?? settings.data._zone ?? null;
const plain = (name) => name.toLowerCase().trim().replace(/^#/, '').replace(/\s+/g, '-');

function channelByName(guild, text, style) {
  const id = text.match(/^<#(\d+)>$/)?.[1];
  const list = [...guild.channels.cache.values()].filter((c) => TYPE_NAMES[c.type]);
  const hits = list.filter((c) => (id ? c.id === id : c.name === text.trim() || parseName(c.name, style).name.toLowerCase().replace(/\s+/g, '-') === plain(text)));
  if (!hits.length) throw new UserError(`I can't find a channel called "${text.slice(0, 100)}". Write \`channels\` to see them.`);
  if (hits.length > 1) throw new UserError('Several channels have that name. Rename one of them first, or use the dashboard.');
  return hits[0];
}

async function memberByName(guild, text) {
  const list = await findMembers(guild, text);
  const exact = list.filter((m) => m.username === text.toLowerCase().replace(/^@/, '') || m.id === text);
  const pick = exact.length === 1 ? exact[0] : list.length === 1 ? list[0] : null;
  if (!pick) throw new UserError(list.length ? `Which one? ${list.map((m) => m.username).join(', ')}` : `I can't find a member called "${text.slice(0, 100)}".`);
  return pick;
}

// The emoji may be left out. Haki then picks one that fits the name.
const splitEmoji = (text) => {
  const [emoji, ...rest] = text.trim().split(/\s+/);
  return rest.length && !/[\p{L}\p{N}]/u.test(emoji.replace(/^[0-9#*]\ufe0f?\u20e3$/, '')) || emoji.startsWith('<') ? { emoji, name: rest.join(' ') } : { emoji: '', name: text.trim() };
};

// Short commands are read as before, even when they contain a word such as "channel".
const isCommand = (text) => text.startsWith('!') || />/.test(text.replace(/<[^>]*>/g, '')) || /^(?:(?:timer|minuteur)\s|(?:create|cr[ée]er)\s+(?:\p{Extended_Pictographic}|<)|(?:temp|temporaire)\s+(?:\S+\s+)?\d+\s*[hdj]\s)/iu.test(text);

// Turns a typed command into [action, body], or null if it isn't one.
export async function parseCommand(guild, text, style) {
  const [, said, rest] = text.trim().match(/^!?(\S+)\s*([\s\S]*)$/) ?? [];
  const word = FRENCH_COMMANDS[said?.toLowerCase()] ?? said;
  const arrow = () => { const at = rest.indexOf('>', rest.startsWith('<#') ? rest.indexOf('>') + 1 : 0); return at < 0 ? null : [rest.slice(0, at).trim(), rest.slice(at + 1).trim()]; };
  switch (word?.toLowerCase()) {
    case 'create': return ['create', { ...splitEmoji(rest), type: 'text' }];
    case 'temp': {
      const m = rest.match(/^(?:(\S+)\s+)?(\d+)\s*(h|d|j)\s+(.+)$/i);
      if (!m) throw new UserError('Write it like this: `temp 🎂 24h esthers birthday`');
      return ['create', { emoji: m[1] ?? '', name: m[4], expiresAt: Date.now() + m[2] * (m[3].toLowerCase() === 'h' ? 1 : 24) * 3_600_000, ending: 'lock' }];
    }
    case 'timer': {
      const m = rest.match(/^(.+?)\s+(\d+)\s*(h|d|j)(?:\s+(delete|lock|supprimer|verrouiller))?$/i);
      if (!m) throw new UserError('Write it like this: `timer general 24h`. Add `delete` at the end to delete the channel instead of locking it.');
      return ['timer', { channelId: channelByName(guild, m[1], style).id, expiresAt: Date.now() + m[2] * (m[3].toLowerCase() === 'h' ? 1 : 24) * 3_600_000, ending: ['delete', 'supprimer'].includes(m[4]?.toLowerCase()) ? 'delete' : 'lock' }];
    }
    case 'lock': case 'unlock': case 'delete': case 'keep': return [word.toLowerCase(), { channelId: channelByName(guild, rest, style).id }];
    case 'rename': {
      const parts = arrow();
      if (!parts) throw new UserError('Write it like this: `rename general > 💬 main chat`');
      const channel = channelByName(guild, parts[0], style);
      const next = splitEmoji(parts[1]);
      if (!next.emoji && usesEmoji(style)) next.emoji = parseName(channel.name, style).emoji ?? suggestEmojis(next.name, TYPE_NAMES[channel.type])[0];
      return ['edit', { channelId: channel.id, ...next, topic: channel.topic ?? '', categoryId: channel.parentId }];
    }
    case 'announce': {
      const parts = arrow();
      if (!parts) throw new UserError('Write it like this: `announce general > Hello everyone!`');
      return ['announce', { channelId: channelByName(guild, parts[0], style).id, text: parts[1], ping: 'none' }];
    }
    case 'warn': case 'timeout': case 'kick': case 'ban': {
      const action = word.toLowerCase();
      const m = rest.match(action === 'timeout' ? /^(\S+)\s+(\d+)\s*(m|h|d|j)\b\s*([\s\S]*)$/i : /^(\S+)()()\s*([\s\S]*)$/);
      if (!m) throw new UserError(`Write it like this: \`${action} name ${action === 'timeout' ? '10m ' : ''}reason\``);
      const factor = { m: 1, h: 60, d: 1440, j: 1440 }[m[3].toLowerCase()];
      return ['moderate', { action, userId: (await memberByName(guild, m[1])).id, reason: m[4], ...(action === 'timeout' ? { minutes: m[2] * factor } : {}) }];
    }
    default: return null;
  }
}

function listChannels(guild, t) {
  const all = [...guild.channels.cache.values()].sort((a, b) => a.rawPosition - b.rawPosition);
  const names = (id) => all.filter((c) => TYPE_NAMES[c.type] && (c.parentId ?? null) === id).map((c) => c.name);
  const groups = [[t`No category`, names(null)], ...all.filter((c) => c.type === ChannelType.GuildCategory).map((c) => [c.name, names(c.id)])];
  return groups.filter(([, n]) => n.length).map(([title, n]) => `**${title}**\n${n.join('\n')}`).join('\n\n') || t`There are no channels yet.`;
}

// Written by this code, not by the AI, so the owner always confirms what will really happen.
async function describe(guild, action, body, lang) {
  const t = teller(lang); const ping = body.ping && body.ping !== 'none' ? body.ping : null;
  const name = body.channelId ? `#${guild.channels.cache.get(body.channelId)?.name ?? t`unknown`}` : '';
  if (action === 'delete') return t`Delete **${name}** and all its messages? This can't be undone.`;
  if (action === 'timer') return t`Delete **${name}** and all its messages, old ones too, ${stamp(body.expiresAt)}? You can cancel the timer until then.`;
  if (action === 'clear') return body.userId ? t`Delete the last ${body.amount} messages in **${name}** from <@${body.userId}>? This can't be undone.` : t`Delete the last ${body.amount} messages in **${name}**? This can't be undone.`;
  if (action === 'announce') return ['everyone', 'here'].includes(ping) ? t`Post this in **${name}** and notify **@${ping}**?\n\n${body.text}` : t`Post this in **${name}**?\n\n${body.text}`;
  if (action === 'tiktok') { const what = `${body.text ? `\n${body.text}` : ''}\n<${body.url}>`; return ping ? t`Announce this TikTok in **${name}** and notify **@${ping}**?\n${what}` : t`Announce this TikTok in **${name}**?\n${what}`; }
  const user = await guild.client.users.fetch(String(body.userId)).catch(() => null);
  if (!user) throw new UserError("I can't find that person.");
  const what = wordIn(body.action, lang); const who = `${user.username} (<@${user.id}>)`; const why = body.reason || t`No reason given`;
  return body.action === 'timeout' ? t`**${what}** ${who} for ${body.minutes} minutes?\nReason: ${why}` : t`**${what}** ${who}?\nReason: ${why}`;
}

function done(action, result, body, lang, note = '') {
  const t = teller(lang);
  if (action === 'create') return t`Created **${result.name}** <#${result.channelId}>.` + note;
  if (action === 'timer') return body.ending === 'delete' ? t`<#${body.channelId}> is now temporary. It will be deleted ${stamp(body.expiresAt)}.` : t`<#${body.channelId}> is now temporary. It will be locked ${stamp(body.expiresAt)}.`;
  if (['announce', 'tiktok'].includes(action)) return t`Posted: ${result.url}`;
  if (action === 'clear') return t`Deleted ${result.deleted} messages.`;
  if (action === 'moderate') return t`${result.userName} ${wordIn(`was ${result.past}`, lang)}. Case ${result.caseId}.` + (result.told || body.action.startsWith('un') ? '' : t` I could not send them a DM about it.`);
  return t`Done.`;
}

async function withPerson(guild, user, ctx) {
  const by = await ctx.managers.get(guild, user.id);
  if (!by) throw new UserError('You are no longer an admin of that server.');
  return { ...ctx, by };
}

async function perform(guild, user, channel, action, body, ctx, lang) {
  const t = teller(lang);
  if (!CONFIRM.has(action) && !(action === 'timer' && body.ending === 'delete')) return done(action, await actions[action](guild, body, await withPerson(guild, user, ctx)), body, lang, symbolNote(guild, ctx, lang));
  const id = crypto.randomUUID();
  const description = (await describe(guild, action, body, lang)).slice(0, 4096);
  pending.set(id, { userId: user.id, guildId: guild.id, action, body, lang, expires: Date.now() + CONFIRM_TIME });
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`dm:yes:${id}`).setLabel(t`Yes, do it`).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`dm:no:${id}`).setLabel(t`Cancel`).setStyle(ButtonStyle.Secondary),
  );
  await channel.send({ embeds: [new EmbedBuilder().setDescription(description).setColor(0x6d28d9)], components: [row] });
  return null;
}

export async function handleButton(i, client, ctx) {
  if (i.customId.startsWith('talk:')) {
    const [, draft, value] = i.customId.split(':');
    await i.deferUpdate();
    const guild = client.guilds.cache.get(draftGuild(i.user.id)); const lang = langOfUser(i.user.id);
    const send = (m) => i.followUp(m);
    const close = (picked) => i.editReply({ content: `${i.message?.content?.split('\n')[0] ?? ''}\n**${picked}**`.trim(), components: [], allowedMentions: { parse: [] } });
    try { await answerButton(talkIo(guild, i.user, null, ctx, send, lang), draft, value, close); } catch (error) { await send({ content: explain(error, lang) }); }
    return;
  }
  const [, answer, id] = i.customId.split(':');
  const item = pending.get(id); const lang = item?.lang ?? langOfUser(i.user.id); const t = teller(lang);
  pending.delete(id);
  for (const [key, p] of pending) if (p.expires < Date.now()) pending.delete(key);
  const finish = async (text) => {
    if (item) outcomes.set(item.userId, [...(outcomes.get(item.userId) ?? []), `${item.action}: ${text}`].slice(-10));
    await i.editReply({ content: text, components: [], allowedMentions: { parse: [] } });
  };
  await i.deferUpdate();
  const guild = item && client.guilds.cache.get(item.guildId);
  if (!item || item.expires < Date.now() || item.userId !== i.user.id || !guild) { await finish(t`That request has expired. Ask me again.`); return; }
  if (answer !== 'yes') { await finish(t`Cancelled.`); return; }
  try {
    await finish(done(item.action, await actions[item.action](guild, item.body, await withPerson(guild, i.user, ctx)), item.body, lang));
  } catch (error) { await finish(explain(error, lang)); }
}

async function serverForAi(guild, ctx, zone) {
  const all = [...guild.channels.cache.values()];
  const everyone = guild.roles.everyone.id;
  return JSON.stringify({
    name: guild.name, members: guild.memberCount,
    categories: all.filter((c) => c.type === ChannelType.GuildCategory).map((c) => ({ id: c.id, name: c.name })),
    channels: all.filter((c) => TYPE_NAMES[c.type]).map((c) => ({
      id: c.id, ...parseName(c.name, styleOf(guild, ctx.settings)), type: TYPE_NAMES[c.type], categoryId: c.parentId ?? '', topic: c.topic ?? '',
      locked: c.permissionOverwrites.cache.get(everyone)?.deny.has('SendMessages') ?? false, private: c.permissionOverwrites.cache.get(everyone)?.deny.has('ViewChannel') ?? false,
      closesAt: ctx.store.get(c.id) ? new Date(ctx.store.get(c.id).expiresAt).toLocaleString('en-GB', { timeZone: zone ?? 'UTC', timeZoneName: 'short', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null,
    })),
    automod: (await getAutomod(guild).catch(() => null))?.features ?? 'unavailable',
    cases: ctx.cases.data.filter((c) => c.guildId === guild.id).slice(-20),
  });
}

// What a request in everyday words needs from this file.
const talkIo = (guild, user, channel, ctx, send, lang) => ({
  guild, lang, user, ctx, send, say: (content) => send({ content, allowedMentions: { parse: [] } }),
  act: async (action, body) => actions[action](guild, body, await withPerson(guild, user, ctx)),
  perform: (action, body) => perform(guild, user, { send }, action, body, ctx, lang),
  member: (who) => memberByName(guild, who),
  nameOf: async () => (await withPerson(guild, user, ctx)).by.name,
  rename: async (target, name) => actions.edit(guild, { channelId: target.id, name, emoji: usesEmoji(styleOf(guild, ctx.settings)) ? parseName(target.name, styleOf(guild, ctx.settings)).emoji ?? suggestEmojis(name, TYPE_NAMES[target.type])[0] : '', topic: target.topic ?? '', categoryId: target.parentId }, await withPerson(guild, user, ctx)),
});

const sentLogin = new Map();
const sendLink = ({ channel, author }, ctx, t) => channel.send({ content: `${t`Here is your private link to the dashboard. It works once, for 10 minutes. Don't share it.`}\n${ctx.publicUrl}/${ctx.support?.onTeam(author.id) ? 'dev' : 'login'}#${ctx.sessions.createLink(author.id)}`, flags: MessageFlags.SuppressEmbeds });

async function answer(message, client, ctx) {
  if (await ctx.support?.takeReply?.(message)) return;
  const { mine, guild } = await currentGuild(message.author.id, ctx);
  // Works without a server too, because it is about the person's own sign-in.
  const first = message.content.trim().replace(/^!/, '').toLowerCase().normalize('NFC');
  // One language for the whole answer: that of the message, or the last one they used.
  const seen = langIn(message.content);
  if (seen) setUserLang(message.author.id, seen);
  const lang = seen ?? langOfUser(message.author.id, guild); const t = teller(lang); const dashboard = ['dashboard', 'tableau de bord'].includes(first);
  const tell = (content) => message.channel.send({ content, allowedMentions: { parse: [] } });
  if (['lost phone', 'lost my phone', 'téléphone perdu', 'telephone perdu', 'keep phone', 'garder téléphone', 'garder telephone'].includes(first) && ctx.twoFactor) {
    if (/^(?:keep|garder)/.test(first)) { await tell(ctx.twoFactor.keep(message.author.id) ? t`Stopped. Two-factor sign-in stays on.` : t`There is nothing to stop.`); return; }
    const at = ctx.twoFactor.lose(message.author.id);
    if (at && ctx.support?.onTeam(message.author.id)) { await tell(t`No problem: sign in with a Discord code instead. Your authenticator app stops working ${`<t:${Math.floor(at / 1000)}:R>`}. I wait three days in case someone else wrote this. To stop it, write \`keep phone\`.`); return; }
    await tell(at ? t`Do you still have a recovery code? Use it instead of the app's code, and you're in right away.\n\nWithout one, two-factor sign-in goes off ${`<t:${Math.floor(at / 1000)}:R>`}. I wait three days in case someone else wrote this. To stop it, write \`keep phone\` or sign in with a code.` : t`Two-factor sign-in is not on for you.`);
    return;
  }
  // The team has a login name. The code comes when they ask for it on the sign-in page.
  if (['password', 'mot de passe', 'login', 'identifiant', 'code'].includes(first) && ctx.logins && ctx.publicUrl && ctx.support?.onTeam(message.author.id)) {
    const { id, username } = message.author;
    if (sentLogin.get(id) > Date.now() - 60_000) { await tell(t`I just sent it to you. Look at my last message.`); return; }
    sentLogin.set(id, Date.now());
    await ctx.support.sendLogin(id, username, { lang });
    return;
  }
  // A dev may not have a server of their own.
  if (!guild && dashboard && ctx.online && ctx.publicUrl && (ctx.support?.onTeam(message.author.id) || ctx.support?.hasTickets(message.author.id))) { await sendLink(message, ctx, t); return; }
  if (!guild) { await takeMail(message, client, ctx); return; }
  const ai = ctx.assistant.ready && ctx.managers.isOperator(message.author.id); // the AI key is the operator's
  const { channel, author } = message;
  const say = async (text) => { for (let at = 0; at < text.length; at += 1990) await channel.send({ content: text.slice(at, at + 1990), allowedMentions: { parse: [] } }); };
  const text = message.content.trim();
  if (!text) return;
  try {
    const word = first;
    if (['help', 'aide'].includes(word)) { await say(HELP[lang] + (ai ? t`\nYou can also just tell me what you need. To use one of these commands directly, start it with \`!\`.` : '')); return; }
    if (['news', 'nouveautés', 'nouveautes'].includes(word)) { await channel.send(newsMessage({ lang, avatar: client.user?.displayAvatarURL({ size: 256 }), url: ctx.publicUrl, owner: ctx.managers.isOperator(author.id) })); return; }
    if (['servers', 'serveurs'].includes(word)) { await say(mine.map((g, n) => `${n + 1}. ${g.name}${g.id === guild.id ? t` (current)` : ''}`).join('\n')); return; }
    const choice = word.match(/^serve(?:r|ur) (\d+)$/);
    if (choice) {
      const next = mine[choice[1] - 1];
      if (!next) { await say(t`Write \`servers\` to see the numbers.`); return; }
      ctx.settings.data._dm = { ...ctx.settings.data._dm, [author.id]: next.id };
      ctx.settings.save();
      await say(t`We are now talking about **${next.name}**.`);
      return;
    }
    if (dashboard) {
      if (!ctx.online) await say(t`The dashboard is open on the computer where I run.`);
      else if (!ctx.publicUrl) await say(t`My host has not given me a web address yet. In Railway, open my service, then Settings, Networking, Generate Domain.`);
      else {
        await sendLink(message, ctx, t);
      }
      return;
    }
    if (['support', 'assistance'].includes(word) && ctx.support) { await say(t`To ask a question, report a problem or request something, write \`dashboard\` to me, then open **Support** and press **New ticket**.`); return; }
    // A TikTok link is enough: Haki asks, then announces it. Other words become the text.
    const video = videoLink(text);
    if (video && !/^!?annonce[r]?\s|^!?announce\s/i.test(text)) {
      const { channelId, ping } = readTiktok(ctx.settings, guild);
      if (!channelId) { await say(t`Choose the channel for your videos first: in the dashboard, open **Social notifications**.`); return; }
      const result = await perform(guild, author, channel, 'tiktok', { url: video.url, channelId, ping, text: text.replace(video.raw, '').replace(/^!?tiktok\b/i, '').trim() }, ctx, lang);
      if (result) await say(result);
      return;
    }
    if (['channels', 'salons'].includes(word)) { await say(listChannels(guild, t)); return; }
    if (!ai && !isCommand(text) && await converse(talkIo(guild, author, channel, ctx, (m) => channel.send(m), lang), text)) return;
    if (!ai || text.startsWith('!')) {
      const command = await parseCommand(guild, text, styleOf(guild, ctx.settings));
      if (!command) { await say(`${lost(lang)}${ai || !ctx.managers.isOperator(author.id) ? '' : t`\nFor longer or unusual requests, turn on the AI helper in the dashboard, under Settings.`}`); return; }
      const result = await perform(guild, author, channel, ...command, ctx, lang);
      if (result) await say(result);
      return;
    }
    await channel.sendTyping().catch(() => {});
    const typing = setInterval(() => channel.sendTyping().catch(() => {}), 8000);
    const news = outcomes.get(author.id);
    outcomes.delete(author.id);
    try {
      await say(wordIn(await ctx.assistant.reply(author.id, `${news ? `[Results of earlier confirmations: ${news.join('; ')}]\n` : ''}${text}`, zoneOf(ctx.settings, author.id), async (name, input) => {
        if (name === 'get_server') return serverForAi(guild, ctx, zoneOf(ctx.settings, author.id));
        const action = Object.hasOwn(TOOL_ACTIONS, name) ? TOOL_ACTIONS[name] : null;
        if (!action) throw new Error('Unknown tool.');
        const body = { ...input };
        if (['create', 'timer'].includes(action) && body.closesInHours) { body.expiresAt = Date.now() + body.closesInHours * 3_600_000; delete body.closesInHours; }
        try {
          if (action === 'members') return JSON.stringify(await actions.members(guild, body));
          return await perform(guild, author, channel, action, body, ctx, lang) ?? 'Not done yet. Waiting for the owner to press the confirm button.';
        } catch (error) { throw new Error(explain(error)); }
      }), lang));
    } finally { clearInterval(typing); }
  } catch (error) {
    await say(wordIn(explainAi(error), lang) ?? explain(error, lang)).catch((e) => console.error('Could not answer a DM:', e.message));
  }
}

export function handleDirectMessage(message, client, ctx) {
  if (message.guildId || message.author.bot) return Promise.resolve();
  // One at a time, so quick messages are answered in order.
  const next = (queues.get(message.author.id) ?? Promise.resolve()).then(() => answer(message, client, ctx)).catch((e) => console.error(e));
  queues.set(message.author.id, next);
  return next;
}

// Writes to the owner once, so the bot appears in their DM list.
export async function greetOwner(guild, { settings }) {
  if (settings.data[guild.id]?.greeted) return;
  try {
    const lang = langOfUser(guild.ownerId, guild);
    await (await guild.fetchOwner()).send(`${lang === 'fr'
      ? `${GREETING.fr}, ton bot pour **${guild.name}**. Pour commencer, écris-moi \`tableau de bord\` ici, ou utilise \`/dashboard\` sur le serveur. Tu peux choisir une configuration toute prête, gérer les salons, les rôles et les permissions, et activer la protection. D'abord, place mon rôle tout en haut dans Paramètres du serveur, Rôles.`
      : `${GREETING.en}, your bot for **${guild.name}**. To set it up, write \`dashboard\` to me here, or use \`/dashboard\` in the server. You can pick a ready-made setup, manage channels, roles and permissions, and turn on protection. First, drag my role to the top in Server Settings, Roles.`}\n\n${HELP[lang]}`);
    settings.data[guild.id] = { ...settings.data[guild.id], greeted: true };
    settings.save();
  } catch (error) { console.error('Could not send the owner a DM:', error.message); }
}
