// Modmail: a member writes to Haki in private, and the team answers from one private channel. Only what the team sends with "Answer" reaches the member.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, EmbedBuilder, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits as P, TextInputBuilder, TextInputStyle } from 'discord.js';
import { findRoles, planAccess } from './build.js';
import { isTeam, sorry, ticketCategory } from './desk.js';
import { createChannel, styleOf } from './handlers.js';
import { inGuild, inInteraction, langOfUser, teller, translate } from './lang.js';
import { isOff, PAUSED } from './switches.js';
import { UserError } from './names.js';
import { keepTranscript } from './transcript.js';

const GOLD = 0xffd27a; const BLUE = 0x6ea8fe;
const MARK = /^✉️ <@(\d{15,22})>( · 🔒)?$/;
export const isMail = (channel) => MARK.test(channel?.topic ?? '');
const row = (...x) => new ActionRowBuilder().addComponents(x);
const button = (id, label, emoji, style = ButtonStyle.Secondary) => new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style);
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };

export function readMail(settings, guild) {
  const list = [...guild.channels.cache.values()].filter((c) => c.type === ChannelType.GuildText && isMail(c)).map((c) => { const [, userId, closed] = c.topic.match(MARK); return { channelId: c.id, name: c.name, who: guild.members.cache?.get(userId)?.displayName ?? null, open: !closed }; });
  return { on: false, roleIds: [], ...settings.data[guild.id]?.mail, list };
}
export async function setMail(guild, body, { settings }) { set(settings, guild, { mail: { on: body.on === true, roleIds: findRoles(guild, body.roleIds ?? []) } }); }
const roomOf = (guild, userId) => guild.channels.cache.find((c) => c.type === ChannelType.GuildText && c.topic?.match(MARK)?.[1] === userId && !c.topic.endsWith('🔒'));

const last = new Map(); const making = new Map(); const waiting = new Map(); // someone chose no server yet
const files = (message) => [...(message.attachments?.values() ?? [])].slice(0, 5);
const answerRow = (g) => row(button('mail:answer', g`Answer`, '✍️', ButtonStyle.Primary), button('mail:close', g`Close`, '🔒'));

async function roomFor(guild, user, ctx) {
  const old = roomOf(guild, user.id); if (old) return old; const key = `${guild.id}:${user.id}`;
  if (!making.has(key)) making.set(key, (async () => {
    const g = inGuild(guild); const { roleIds } = readMail(ctx.settings, guild); const team = roleIds.filter((r) => guild.roles.cache.has(r)); const reason = g`Message from ${user.username}`;
    const category = await ticketCategory(guild, ctx.settings.data[guild.id]?.desk?.categoryId, [...new Set([...team, ...(ctx.settings.data[guild.id]?.desk?.roleIds ?? [])])], reason);
    const channel = await createChannel(guild, { emoji: '📬', name: `mail-${user.username.replace(/[^\p{L}\p{N}-]+/gu, '-').slice(0, 40) || user.id}`, topic: `✉️ <@${user.id}>`, type: ChannelType.GuildText, category, isPrivate: true, reason, style: styleOf(guild, ctx.settings) });
    await channel.permissionOverwrites.set(planAccess(channel, 'private', team));
    await channel.send({ content: team.map((r) => `<@&${r}>`).join(' ') || undefined, allowedMentions: { roles: team }, embeds: [new EmbedBuilder().setColor(GOLD).setTitle(g`📬 A private message for the team`).setDescription(g`${`<@${user.id}>`} (${user.username}) wrote to Haki. Press "Answer" to reply. What you write in this channel stays here.`)], components: [answerRow(g)] });
    return channel;
  })().finally(() => making.delete(key)));
  return making.get(key);
}
async function deliver(guild, user, text, attached, ctx) {
  const channel = await roomFor(guild, user, ctx); const g = inGuild(guild);
  await channel.send({ embeds: [new EmbedBuilder().setColor(BLUE).setAuthor({ name: user.username, iconURL: user.displayAvatarURL?.() }).setDescription(text.slice(0, 4000) || '📎')], files: attached.filter((f) => f.size <= 8 * 1024 * 1024).map((f) => ({ attachment: f.url, name: f.name })), components: [answerRow(g)], allowedMentions: { parse: [] } });
}

// Servers where this person can write to the team.
async function serversOf(client, userId, ctx) {
  const all = [...client.guilds.cache.values()].filter((guild) => ctx.serves(guild) && readMail(ctx.settings, guild).on);
  return (await Promise.all(all.map(async (guild) => ((await guild.members.fetch(userId).catch(() => null)) ? guild : null)))).filter(Boolean);
}
// A DM from someone who has no server to manage. Returns true when it was for a team.
export async function takeMail(message, client, ctx) {
  const { author } = message; const servers = await serversOf(client, author.id, ctx); if (!servers.length) return false;
  if (isOff('mail')) { await message.channel.send(translate(PAUSED, langOfUser(author.id, servers[0]))); return true; }
  const t = teller(langOfUser(author.id, servers[0])); const now = Date.now(); const text = message.content.trim(); const attached = files(message);
  if (!text && !attached.length) return true;
  const times = (last.get(author.id) ?? []).filter((at) => now - at < 60_000); if (times.length >= 12) return true; last.set(author.id, [...times, now]); if (last.size > 10_000) last.clear();
  const open = servers.filter((guild) => roomOf(guild, author.id));
  if (open.length === 1) { await deliver(open[0], author, text, attached, ctx); await message.react?.('✅').catch(() => {}); return true; }
  // The first message asks before it goes anywhere.
  const old = waiting.get(author.id); if (waiting.size > 5000) waiting.clear();
  waiting.set(author.id, { text: [old && now - old.at < 600_000 ? old.text : '', text].filter(Boolean).join('\n').slice(0, 4000), attached: [...(old?.attached ?? []), ...attached].slice(0, 5), at: now });
  if (old && now - old.at < 600_000) return true; // the question is already there
  const list = (open.length ? open : servers).slice(0, 24);
  const buttons = [...list.map((guild) => new ButtonBuilder().setCustomId(`mail:send:${guild.id}`).setLabel(guild.name.slice(0, 80)).setEmoji('📨').setStyle(ButtonStyle.Primary)), button('mail:drop', t`Cancel`, '✖️')];
  await message.channel.send({ content: t`Do you want to send this to the team of a server? They will see your name and your messages.`, components: Array.from({ length: Math.ceil(buttons.length / 5) }, (_, n) => row(...buttons.slice(n * 5, n * 5 + 5))) });
  return true;
}
// Buttons in the DM
export async function mailButton(i, client, ctx) {
  const [, step, guildId] = i.customId.split(':'); const t = inInteraction(i); const kept = waiting.get(i.user.id);
  if (step === 'reply') { await i.showModal(writing(t, `mail:say:${guildId}`)); return; }
  if (step === 'say') {
    await i.deferReply(); const guild = client.guilds.cache.get(guildId); const ok = guild && ctx.serves(guild) && readMail(ctx.settings, guild).on && await guild.members.fetch(i.user.id).catch(() => null);
    if (!ok) { await i.editReply(t`You can't write to that team any more.`); return; }
    const text = i.fields.getTextInputValue('text').trim(); await deliver(guild, i.user, text, [], ctx); await i.editReply({ content: `${t`📨 Sent to the team of **${guild.name}**.`}\n> ${text.replaceAll('\n', '\n> ').slice(0, 1700)}`, allowedMentions: { parse: [] } }); return;
  }
  await i.deferUpdate(); waiting.delete(i.user.id);
  if (step !== 'send') { await i.editReply({ content: t`Cancelled.`, components: [] }); return; }
  const guild = (await serversOf(client, i.user.id, ctx)).find((x) => x.id === guildId);
  if (!guild || !kept) { await i.editReply({ content: t`That request has expired. Write your message again.`, components: [] }); return; }
  await deliver(guild, i.user, kept.text, kept.attached, ctx);
  await i.editReply({ content: t`📨 Sent to the team of **${guild.name}**. Their answer comes here, and you can keep writing.`, components: [] });
}
const writing = (t, id) => new ModalBuilder().setCustomId(id).setTitle(t`Your answer`).addLabelComponents(new LabelBuilder().setLabel(t`Message`).setTextInputComponent(new TextInputBuilder().setCustomId('text').setStyle(TextInputStyle.Paragraph).setMaxLength(1800)));

// Buttons and /modmail in the server
export async function handleMail(i, ctx) {
  const t = inInteraction(i); const { guild, channel, user } = i; const g = inGuild(guild); const quiet = (content, more = {}) => i.reply({ content, flags: MessageFlags.Ephemeral, ...more });
  try {
    const step = i.isChatInputCommand?.() ? 'start' : i.customId.split(':')[1]; const mail = readMail(ctx.settings, guild);
    if (step === 'start') { if (mail.on) await i.showModal(writing(t, 'mail:first')); else await quiet(t`This server has no private messages to the team.`); return; }
    if (step === 'first') { await i.deferReply({ flags: MessageFlags.Ephemeral }); if (!mail.on) return; await deliver(guild, user, i.fields.getTextInputValue('text').trim(), [], ctx); await i.editReply(t`📨 Sent to the team of **${guild.name}**. Their answer comes to you as a private message.`); return; }
    const who = channel?.topic?.match(MARK)?.[1]; if (!who || !isTeam(i, mail)) { await quiet(t`Only the team can do that.`); return; }
    const theirs = teller(langOfUser(who, guild));
    if (step === 'answer') await i.showModal(writing(t, 'mail:back'));
    else if (step === 'back') {
      await i.deferReply(); const text = i.fields.getTextInputValue('text').trim();
      const sent = await guild.client.users.send(who, { embeds: [new EmbedBuilder().setColor(GOLD).setAuthor({ name: theirs`The team of ${guild.name}` }).setDescription(text)], components: [row(button(`mail:reply:${guild.id}`, theirs`Answer`, '✍️', ButtonStyle.Primary))], allowedMentions: { parse: [] } }).then(() => true, () => false);
      await i.editReply({ embeds: [new EmbedBuilder().setColor(sent ? GOLD : 0xff6b78).setAuthor({ name: i.member.displayName ?? user.username }).setDescription(text)], content: sent ? '' : g`⚠️ This did not arrive. They don't accept private messages.`, allowedMentions: { parse: [] } });
    } else if (step === 'close') {
      if (channel.topic.endsWith('🔒')) { await quiet(t`This conversation is already closed.`); return; }
      await i.deferReply(); await channel.setTopic(`✉️ <@${who}> · 🔒`, g`Conversation closed`);
      await i.editReply({ content: g`🔒 Closed by ${`<@${user.id}>`}. A new message from them opens a new channel.`, allowedMentions: { parse: [] }, components: [row(button('mail:delete', g`Delete`, '🗑️', ButtonStyle.Danger))] });
      await guild.client.users.send(who, { content: theirs`🔒 The team of **${guild.name}** closed your conversation. You can write again at any time.`, allowedMentions: { parse: [] } }).catch(() => {});
    } else if (step === 'delete') await quiet(t`Delete this conversation and all its messages?`, { components: [row(new ButtonBuilder().setCustomId('mail:gone').setLabel(t`Delete`).setStyle(ButtonStyle.Danger))] });
    else if (step === 'gone') { await i.deferUpdate(); await keepTranscript(channel, channel.name, ctx, i.member.displayName ?? user.username); await channel.delete(g`Conversation closed`); }
  } catch (e) { if (!(e instanceof UserError)) console.error('Modmail:', e.message); await sorry(i, e); }
}
