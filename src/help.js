// /help: what someone can do on this server, and only what is turned on. /feedback: a bug or an idea for the Haki team, as a ticket.
import { EmbedBuilder, MessageFlags } from 'discord.js';
import { isBeta, saidSomething, VIA } from './beta.js';
import { readIdeas } from './club.js';
import { commands } from './commands.js';
import { readDesk, sorry } from './desk.js';
import { inInteraction, localeOf } from './lang.js';
import { readCoins, readLevels } from './levels.js';
import { readBirthday, readInvites } from './life.js';
import { readMail } from './modmail.js';
import { UserError } from './names.js';
import { featureOf, isOff } from './switches.js';

const ALWAYS = () => true;
const levels = (s, g) => readLevels(s, g).on; const coins = (s, g) => readCoins(s, g).on;
// The commands for everyone, and when they are of use.
const FOR_ALL = {
  ticket: (s, g) => readDesk(s, g).on, modmail: (s, g) => readMail(s, g).on, suggest: (s, g) => readIdeas(s, g).on, birthday: (s, g) => readBirthday(s, g).on, invites: (s, g) => readInvites(s, g).on,
  rank: levels, top: levels, daily: coins, balance: coins, shop: coins, pay: coins, feedback: ALWAYS, mydata: ALWAYS, new: ALWAYS,
};
const all = commands.map((c) => c.toJSON());

export function helpMessage(guild, { settings, lang, t, permissions }) {
  const about = (c) => (lang === 'fr' ? c.description_localizations.fr : c.description);
  const line = (c) => `**/${c.name}** · ${about(c)}`; const running = (c) => !isOff(featureOf(`/${c.name}`));
  const mine = Object.keys(FOR_ALL).filter((name) => FOR_ALL[name](settings, guild)).map((name) => all.find((c) => c.name === name)).filter(running);
  const team = all.filter((c) => c.default_member_permissions && permissions?.has(BigInt(c.default_member_permissions)) && running(c));
  const embed = new EmbedBuilder().setColor(0xffd27a).setTitle(t`What you can do here`).setDescription(mine.map(line).join('\n').slice(0, 4000));
  if (team.length) embed.addFields({ name: t`For the team of this server`, value: team.map((c) => `\`/${c.name}\``).join(' ') });
  if (isBeta(settings, guild.id)) embed.setFooter({ text: t`🧪 This server tries Haki early. Something odd, or an idea? Write /feedback.` });
  return { embeds: [embed] };
}
export async function handleHelp(i, ctx) {
  try { await i.reply({ ...helpMessage(i.guild, { settings: ctx.settings, lang: localeOf(i), t: inInteraction(i), permissions: i.memberPermissions }), flags: MessageFlags.Ephemeral }); } catch (e) { await sorry(i, e); }
}

const last = new Map();
export async function handleFeedback(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i;
  try {
    await i.deferReply({ flags: MessageFlags.Ephemeral });
    if (!ctx.support) throw new UserError('The Haki team can\'t get messages from here.');
    if (last.get(user.id) > Date.now() - 30_000) throw new UserError('Your last message just left. Try again in a moment.');
    const { id } = await ctx.support.open({ id: user.id, name: i.member.displayName ?? user.username }, guild, { kind: i.options.getString('about', true) === 'idea' ? 'request' : 'problem', text: i.options.getString('message', true), lang: localeOf(i), via: VIA });
    if (last.size > 5000) last.clear();
    last.set(user.id, Date.now()); saidSomething(ctx.settings, guild.id);
    await i.editReply({ content: `${t`💌 Thank you! It went to the people who make Haki, as ticket ${id}. They answer you in a private message.`}${ctx.publicUrl ? `\n${t`You can follow it here:`} <${ctx.publicUrl}/tickets>` : ''}` });
  } catch (e) { await sorry(i, e); }
}
