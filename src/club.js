// Things members do together: polls, suggestions and the starboard.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, MessageFlags, PermissionFlagsBits as P } from 'discord.js';
import { clean, postable, sorry } from './desk.js';
import { createChannel, styleOf } from './handlers.js';
import { inGuild, inInteraction, langOfGuild, langOfUser, teller } from './lang.js';
import { lifeOf } from './life.js';
import { checkEmoji, UserError } from './names.js';

const GOLD = 0xffd27a;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };
const row = (...x) => new ActionRowBuilder().addComponents(x);

// Polls are Discord's own, so the votes, the bars and the end work without Haki.
export async function startPoll(guild, body, ctx) {
  const channel = postable(guild, body.channelId); const question = clean(body.question, 300); if (!question) throw new UserError('Write something first.', 'empty_text');
  const answers = (Array.isArray(body.answers) ? body.answers : []).map((a) => clean(a, 55)).filter(Boolean);
  if (answers.length < 2 || answers.length > 10) throw new UserError('Give 2 to 10 answers.', 'poll_answers');
  if (!Number.isInteger(body.hours) || body.hours < 1 || body.hours > 768) throw new UserError('A poll lasts from 1 hour to 32 days.', 'poll_hours');
  const message = await channel.send({ poll: { question: { text: question }, answers: answers.map((text) => ({ text })), duration: body.hours, allowMultiselect: body.many === true } });
  const life = lifeOf(ctx, guild); life.polls = [{ id: message.id, channelId: channel.id, question, endsAt: Date.now() + body.hours * 3_600_000 }, ...(life.polls ?? [])].slice(0, 15); ctx.life.save();
  return { url: message.url };
}
const pollIn = async (guild, id, ctx) => {
  const poll = (lifeOf(ctx, guild).polls ?? []).find((p) => p.id === id); const message = await guild.channels.cache.get(poll?.channelId)?.messages.fetch(id).catch(() => null);
  if (!message) throw new UserError('That no longer exists.', 'gone'); return { poll, message };
};
export async function endPoll(guild, { id }, ctx) { const { poll, message } = await pollIn(guild, id, ctx); await message.poll.end(); poll.endsAt = Date.now(); ctx.life.save(); }
export async function forgetPoll(guild, { id }, ctx) { const life = lifeOf(ctx, guild); life.polls = (life.polls ?? []).filter((p) => p.id !== id); ctx.life.save(); }
export async function pollCommand(i, ctx) {
  const t = inInteraction(i);
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    const { url } = await startPoll(i.guild, { channelId: i.channelId, question: i.options.getString('question', true), answers: i.options.getString('answers', true).split(/[;|]/), hours: i.options.getInteger('hours') ?? 24, many: i.options.getBoolean('several') === true }, ctx);
    await i.editReply(t`Posted: ${url}`);
  } catch (e) { await sorry(i, e); }
}

// The chosen channel, or a new one where only Haki posts.
const roomFor = (guild, body, { settings, by }, emoji, en, fr) => (body.channelId ? postable(guild, body.channelId) : createChannel(guild, { emoji, name: langOfGuild(guild) === 'fr' ? fr : en, type: ChannelType.GuildText, reason: inGuild(guild)`Changed by ${by.name}`, style: styleOf(guild, settings),
  extra: { permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [P.SendMessages] }, { id: guild.client.user.id, allow: [P.ViewChannel, P.SendMessages] }] } }));

// Suggestions
const STATES = { open: '💡', yes: '✅', plan: '🛠️', no: '❌' };
export const readIdeas = (settings, guild) => { const x = { on: false, channelId: null, threads: true, ...settings.data[guild.id]?.ideas }; return { ...x, broken: x.on && !guild.channels.cache.has(x.channelId) }; };
export async function setIdeas(guild, body, ctx) {
  const { settings } = ctx; const channel = body.on ? await roomFor(guild, body, ctx, '💡', 'suggestions', 'suggestions') : null;
  set(settings, guild, { ideas: { on: body.on === true, channelId: channel?.id ?? readIdeas(settings, guild).channelId, threads: body.threads === true } });
}
const stateName = (g, state) => ({ open: g`Open`, yes: g`Accepted`, plan: g`Planned`, no: g`Declined` })[state];
function ideaMessage(guild, idea) {
  const g = inGuild(guild); const over = ['yes', 'no'].includes(idea.state);
  const vote = (id, emoji, list, style) => new ButtonBuilder().setCustomId(`idea:${id}`).setEmoji(emoji).setLabel(String(list.length)).setStyle(style).setDisabled(over);
  return {
    embeds: [new EmbedBuilder().setColor({ open: GOLD, yes: 0x5ec28a, plan: 0x6ea8fe, no: 0xff6b78 }[idea.state]).setTitle(`${STATES[idea.state]} ${stateName(g, idea.state)}`).setDescription(`${idea.text}\n\n${g`Suggested by ${`<@${idea.by}>`}`}`)],
    components: [row(vote('up', '👍', idea.up, ButtonStyle.Success), vote('down', '👎', idea.down, ButtonStyle.Danger), new ButtonBuilder().setCustomId('idea:decide').setEmoji('⚙️').setStyle(ButtonStyle.Secondary))], allowedMentions: { parse: [] },
  };
}
const last = new Map();
const canDecide = (i) => i.memberPermissions?.has(P.ManageMessages);
// The votes live in memory of Haki. If that is lost, the message itself still tells who had the idea.
function ideaOf(life, message) {
  life.ideas ??= {}; const known = life.ideas[message.id]; if (known) return known;
  const embed = message.embeds[0]; const text = embed?.description?.split('\n\n').slice(0, -1).join('\n\n'); const by = embed?.description?.match(/<@(\d{15,22})>$/)?.[1]; if (!text || !by) return null;
  return life.ideas[message.id] = { by, text, up: [], down: [], state: Object.keys(STATES).find((k) => embed.title?.startsWith(STATES[k])) ?? 'open', at: Date.now() };
}
export async function suggest(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral }); const ideas = readIdeas(ctx.settings, guild); const channel = guild.channels.cache.get(ideas.channelId);
    if (!ideas.on || !channel?.send) { await i.editReply(t`This server doesn't take suggestions yet.`); return; }
    const key = `${guild.id}:${user.id}`; if (last.get(key) > Date.now() - 60_000) { await i.editReply(t`One suggestion a minute. Try again in a moment.`); return; }
    const idea = { by: user.id, text: clean(i.options.getString('idea', true), 1500), up: [], down: [], state: 'open', at: Date.now() }; if (last.size > 10_000) last.clear(); last.set(key, Date.now());
    const message = await channel.send(ideaMessage(guild, idea)); const life = lifeOf(ctx, guild); life.ideas ??= {}; life.ideas[message.id] = idea;
    for (const old of Object.keys(life.ideas).sort((a, b) => life.ideas[a].at - life.ideas[b].at).slice(0, -300)) delete life.ideas[old]; ctx.life.save();
    if (ideas.threads) await message.startThread?.({ name: idea.text.replace(/\s+/g, ' ').slice(0, 90) }).catch((e) => console.error('Could not open a thread for a suggestion:', e.message));
    await i.editReply(t`💡 Your suggestion is posted: ${message.url}`);
  } catch (e) { await sorry(i, e); }
}
export async function handleIdea(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i; const [, step, state, messageId] = i.customId.split(':'); const life = lifeOf(ctx, guild); const quiet = (content, more = {}) => i.reply({ content, flags: MessageFlags.Ephemeral, ...more });
  try {
    if (step === 'up' || step === 'down') {
      const idea = ideaOf(life, i.message); if (!idea) throw new UserError('That no longer exists.', 'gone');
      const had = idea[step].includes(user.id); for (const k of ['up', 'down']) idea[k] = idea[k].filter((x) => x !== user.id); if (!had) idea[step].push(user.id);
      ctx.life.soon?.(); await i.update(ideaMessage(guild, idea)); return;
    }
    if (!canDecide(i)) { await quiet(t`Only the team can do that.`); return; }
    if (step === 'decide') {
      const b = (key, label, style) => new ButtonBuilder().setCustomId(`idea:set:${key}:${i.message.id}`).setLabel(label).setEmoji(STATES[key]).setStyle(style);
      await quiet(t`What happens with this suggestion?`, { components: [row(b('yes', t`Accepted`, ButtonStyle.Success), b('plan', t`Planned`, ButtonStyle.Primary), b('no', t`Declined`, ButtonStyle.Danger), b('open', t`Open`, ButtonStyle.Secondary))] }); return;
    }
    if (step === 'set' && Object.hasOwn(STATES, state)) {
      await i.deferUpdate(); const message = await i.channel.messages.fetch(messageId).catch(() => null); const idea = message && ideaOf(life, message); if (!idea) throw new UserError('That no longer exists.', 'gone');
      idea.state = state; ctx.life.save(); await message.edit(ideaMessage(guild, idea)); await i.editReply({ content: t`Done.`, components: [] });
      const theirs = teller(langOfUser(idea.by, guild));
      if (state !== 'open' && idea.by !== user.id) await guild.client.users.send(idea.by, { content: `${STATES[state]} ${theirs`Your suggestion in **${guild.name}** is now: ${stateName(theirs, state)}`}\n${message.url}`, allowedMentions: { parse: [] } }).catch(() => {});
    }
  } catch (e) { await sorry(i, e); }
}

// The starboard: messages with enough stars get a place of honor.
export const readStars = (settings, guild) => { const x = { on: false, channelId: null, emoji: '⭐', count: 3, ...settings.data[guild.id]?.stars }; return { ...x, broken: x.on && !guild.channels.cache.has(x.channelId) }; };
export async function setStars(guild, body, ctx) {
  const { settings } = ctx; const emoji = checkEmoji(String(body.emoji || '⭐')); if (!Number.isInteger(body.count) || body.count < 1 || body.count > 100) throw new UserError('Pick a number from 1 to 100.', 'bad_amount');
  const channel = body.on ? await roomFor(guild, body, ctx, '⭐', 'starboard', 'tableau-des-étoiles') : null;
  set(settings, guild, { stars: { on: body.on === true, channelId: channel?.id ?? readStars(settings, guild).channelId, emoji, count: body.count } });
}
const bare = (x) => String(x ?? '').replace(/\ufe0f/g, ''); const queue = new Map();
export function onStar(reaction, ctx) {
  const { message } = reaction; const { guild } = message; if (!guild || !ctx.serves(guild)) return Promise.resolve();
  const stars = readStars(ctx.settings, guild); if (!stars.on || bare(reaction.emoji.name) !== bare(stars.emoji) || message.channelId === stars.channelId) return Promise.resolve();
  // One look at a time for one message, or it would be posted twice.
  const key = message.id; const work = (queue.get(key) ?? Promise.resolve()).then(() => star(reaction, stars, ctx)).catch((e) => console.error('Could not update the starboard:', e.message)).finally(() => { if (queue.get(key) === work) queue.delete(key); });
  queue.set(key, work); return work;
}
async function star(reaction, stars, ctx) {
  const message = reaction.message.partial ? await reaction.message.fetch() : reaction.message; const { guild } = message; const board = guild.channels.cache.get(stars.channelId); if (!board?.send || message.author.bot) return;
  // What only some may see stays where it is.
  const all = guild.roles.cache.get(ctx.settings.data[guild.id]?.door?.roleId) ?? guild.roles.everyone; const home = message.channel.isThread?.() ? message.channel.parent : message.channel;
  if (!home?.permissionsFor(all)?.has(P.ViewChannel) || message.channel.type === 12 || (home.nsfw && !board.nsfw)) return;
  const now = await message.reactions.cache.find((r) => bare(r.emoji.name) === bare(stars.emoji))?.fetch().catch(() => null);
  const count = now ? [...(await now.users.fetch()).values()].filter((u) => !u.bot && u.id !== message.author.id).length : 0; // their own star doesn't count
  const life = lifeOf(ctx, guild); life.stars ??= {}; const posted = life.stars[message.id]; if (!posted && count < stars.count) return;
  const image = [...message.attachments.values()].find((f) => f.contentType?.startsWith('image/') && !f.spoiler)?.url;
  const g = inGuild(guild); const content = `${stars.emoji} **${count}** · <#${message.channelId}>`;
  if (posted) { const old = await board.messages.fetch(posted).catch(() => null); if (old) { if (count) await old.edit({ content }); else { await old.delete(); delete life.stars[message.id]; ctx.life.save(); } } return; }
  const embed = new EmbedBuilder().setColor(GOLD).setAuthor({ name: message.member?.displayName ?? message.author.username, iconURL: message.author.displayAvatarURL?.() }).setTimestamp(message.createdTimestamp); if (message.content) embed.setDescription(message.content.slice(0, 4000)); if (image) embed.setImage(image);
  const made = await board.send({ content, embeds: [embed], components: [row(new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(g`Go to the message`).setURL(message.url))], allowedMentions: { parse: [] } });
  life.stars[message.id] = made.id; for (const old of Object.keys(life.stars).slice(0, -500)) delete life.stars[old]; ctx.life.save();
}

export const describeClub = (guild, ctx) => ({ polls: (lifeOf(ctx, guild).polls ?? []).filter((p) => guild.channels.cache.has(p.channelId)), ideas: readIdeas(ctx.settings, guild), stars: readStars(ctx.settings, guild) });
