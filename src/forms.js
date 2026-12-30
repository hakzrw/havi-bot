// Applications: a button opens a form, the team reads the answers in a private channel and says yes or no.
import crypto from 'node:crypto';
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, LabelBuilder, MessageFlags, ModalBuilder, PermissionFlagsBits as P, TextInputBuilder, TextInputStyle } from 'discord.js';
import { checkRole } from './build.js';
import { clean, postable, sorry } from './desk.js';
import { explain } from './handlers.js';
import { inGuild, inInteraction, langOfUser, localeOf, teller } from './lang.js';
import { lifeOf } from './life.js';
import { UserError } from './names.js';
import { privateRoom } from './transcript.js';

const GOLD = 0xffd27a; const AGAIN = 24 * 3_600_000;
const set = (settings, guild, change) => { settings.data[guild.id] = { ...settings.data[guild.id], ...change }; settings.save(); };
const row = (...x) => new ActionRowBuilder().addComponents(x);
const drop = async (guild, form) => { await guild.channels.cache.get(form?.channelId)?.messages?.fetch(form.messageId).then((m) => m.delete()).catch(() => {}); };

export const readForms = (settings, guild) => (settings.data[guild.id]?.forms ?? []).map((f) => ({ ...f, broken: !guild.channels.cache.has(f.channelId) || !guild.channels.cache.has(f.reviewId), roleId: guild.roles.cache.has(f.roleId) ? f.roleId : null }));
export async function saveForm(guild, body, ctx) {
  const { settings, by } = ctx; const list = settings.data[guild.id]?.forms ?? []; const old = list.find((f) => f.id === body.id);
  if (!old && list.length >= 10) throw new UserError('That is the limit. Delete an old one first.', 'limit');
  const title = clean(body.title, 100); if (!title) throw new UserError('Write something first.', 'empty_text');
  const questions = (Array.isArray(body.questions) ? body.questions : []).map((q) => clean(q, 45)).filter(Boolean);
  if (!questions.length || questions.length > 5) throw new UserError('Ask 1 to 5 questions.', 'questions');
  const channel = postable(guild, body.channelId); const review = privateRoom(guild, body.reviewId); let roleId = null;
  if (body.roleId) { const role = checkRole(guild, body.roleId, by); if (role.id === guild.id || role.permissions.has(P.Administrator)) throw new UserError('That role has full power. Give it by hand.', 'role_admin'); roleId = role.id; }
  const form = { id: old?.id ?? crypto.randomBytes(4).toString('hex'), title, text: clean(body.text, 1500), questions, channelId: channel.id, reviewId: review.id, roleId, open: body.open !== false };
  const t = inGuild(guild);
  const message = { embeds: [new EmbedBuilder().setColor(GOLD).setTitle(`📋 ${title}`).setDescription(form.text || t`Want to join? Press the button and answer a few questions.`)], components: [row(new ButtonBuilder().setCustomId(`app:go:${form.id}`).setLabel(form.open ? t`Apply` : t`Closed`).setEmoji('📋').setStyle(form.open ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(!form.open))], allowedMentions: { parse: [] } };
  const there = old?.channelId === channel.id ? await channel.messages?.fetch(old.messageId).catch(() => null) : null;
  if (there) { await there.edit(message); form.messageId = there.id; } else { form.messageId = (await channel.send(message)).id; if (old) await drop(guild, old); }
  set(settings, guild, { forms: old ? list.map((f) => (f === old ? form : f)) : [...list, form] });
}
export async function deleteForm(guild, { id }, { settings }) { const list = settings.data[guild.id]?.forms ?? []; await drop(guild, list.find((f) => f.id === id)); set(settings, guild, { forms: list.filter((f) => f.id !== id) }); }

export async function handleForm(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i; const g = inGuild(guild); const [, step, id, extra] = i.customId.split(':'); const quiet = (content) => i.reply({ content, flags: MessageFlags.Ephemeral });
  try {
    const form = readForms(ctx.settings, guild).find((f) => f.id === id); const life = lifeOf(ctx, guild); life.applied ??= {}; const mine = life.applied[`${id}:${user.id}`];
    if (step === 'go' || step === 'send') {
      if (!form?.open) { await quiet(t`This form is closed.`); return; }
      if (mine?.state === 'waiting') { await quiet(t`The team is still reading your answers.`); return; }
      if (mine && Date.now() - mine.at < AGAIN) { await quiet(t`You can apply again ${`<t:${Math.floor((mine.at + AGAIN) / 1000)}:R>`}.`); return; }
    }
    if (step === 'go') {
      await i.showModal(new ModalBuilder().setCustomId(`app:send:${id}`).setTitle(form.title.slice(0, 45)).addLabelComponents(form.questions.map((q, n) => new LabelBuilder().setLabel(q).setTextInputComponent(new TextInputBuilder().setCustomId(`q${n}`).setStyle(TextInputStyle.Paragraph).setMaxLength(900))))); return;
    }
    if (step === 'send') {
      await i.deferReply({ flags: MessageFlags.Ephemeral }); const room = guild.channels.cache.get(form.reviewId); if (!room?.send) throw new UserError('The team can\'t get your answers right now. Tell them, and try again later.', 'gone');
      life.applied[`${id}:${user.id}`] = { state: 'waiting', at: Date.now() };
      try {
        await room.send({ embeds: [new EmbedBuilder().setColor(GOLD).setTitle(`📋 ${form.title}`).setDescription(`<@${user.id}> (${user.username})`).addFields(form.questions.map((q, n) => ({ name: q, value: i.fields.getTextInputValue(`q${n}`).trim().slice(0, 1000) || '…' })))], allowedMentions: { parse: [] },
          components: [row(new ButtonBuilder().setCustomId(`app:yes:${id}:${user.id}`).setLabel(g`Accept`).setEmoji('✅').setStyle(ButtonStyle.Success), new ButtonBuilder().setCustomId(`app:no:${id}:${user.id}`).setLabel(g`Decline`).setEmoji('✖️').setStyle(ButtonStyle.Danger))] });
      } catch (e) { delete life.applied[`${id}:${user.id}`]; throw e; }
      ctx.life.save(); await i.editReply(t`📋 Sent! The team will answer you in a private message.`); return;
    }
    // The team decides. Whoever hands out a role must be allowed to do so in Discord too.
    const yes = step === 'yes' || step === 'yesdone';
    if (!i.memberPermissions.has(P.ManageRoles)) { await quiet(t`Only someone who can manage roles decides this.`); return; }
    if (step === 'yes' || step === 'no') {
      await i.showModal(new ModalBuilder().setCustomId(`app:${step}done:${id}:${extra}`).setTitle(yes ? t`Accept` : t`Decline`).addLabelComponents(new LabelBuilder().setLabel(t`A message for them (optional)`).setTextInputComponent(new TextInputBuilder().setCustomId('note').setStyle(TextInputStyle.Paragraph).setMaxLength(1000).setRequired(false)))); return;
    }
    await i.deferUpdate(); const note = i.fields.getTextInputValue('note').trim(); const key = `${id}:${extra}`;
    if (life.applied[key] && life.applied[key].state !== 'waiting') return; // someone else was faster
    const member = await guild.members.fetch(extra).catch(() => null);
    if (yes && form?.roleId) {
      if (!member) throw new UserError('That person is not in the server.', 'not_member');
      const role = checkRole(guild, form.roleId, { id: user.id, member: i.member }); await member.roles.add(role, g`Application accepted by ${user.username}`);
    }
    life.applied[key] = { state: yes ? 'yes' : 'no', at: Date.now() }; for (const [k, x] of Object.entries(life.applied)) if (x.state !== 'waiting' && Date.now() - x.at > 30 * AGAIN) delete life.applied[k]; ctx.life.save();
    const theirs = teller(langOfUser(extra, guild)); const title = form?.title ?? i.message.embeds[0]?.title?.replace(/^📋 /, '') ?? '';
    const told = member && await member.user.send({ content: `${yes ? theirs`🎉 **${guild.name}** accepted your application: ${title}.` : theirs`**${guild.name}** declined your application: ${title}.`}${note ? `\n> ${note.replaceAll('\n', '\n> ')}` : ''}`, allowedMentions: { parse: [] } }).then(() => true, () => false);
    await i.editReply({ embeds: [EmbedBuilder.from(i.message.embeds[0]).setColor(yes ? 0x5ec28a : 0xff6b78).addFields({ name: yes ? g`✅ Accepted by ${user.username}` : g`✖️ Declined by ${user.username}`, value: `${note || '\u200b'}${told ? '' : `\n${g`I could not send them a private message.`}`}` })], components: [] });
  } catch (e) {
    if (i.deferred && i.customId.includes('done')) await i.followUp({ content: explain(e, localeOf(i)), flags: MessageFlags.Ephemeral }).catch(() => {}); else await sorry(i, e);
  }
}
