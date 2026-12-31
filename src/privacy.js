// /mydata: what Haki keeps about someone on a server, as a file, and a button to delete it.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { VIA } from './beta.js';
import { sorry } from './desk.js';
import { inInteraction } from './lang.js';
import { levelOf } from './levels.js';
import { lifeOf } from './life.js';

const DAY = 24 * 3_600_000;
const has = (list, id) => (list ?? []).includes(id);
export function dataOf(guild, userId, ctx) {
  const life = lifeOf(ctx, guild); const own = Object.hasOwn(life.people ?? {}, userId) ? life.people[userId] : null; const when = (at) => new Date(at).toISOString();
  return {
    server: guild.name, userId,
    levelAndCoins: own && { name: own.name ?? null, points: own.xp, level: levelOf(own.xp).level, coins: own.coins },
    birthday: life.birthdays[userId] ?? null,
    invites: life.invited[userId] ?? null, invitedBy: life.from[userId] ?? null,
    giveaways: life.giveaways.filter((g) => has(g.entries, userId) || has(g.won, userId)).map((g) => ({ prize: g.prize, won: has(g.won, userId) })),
    suggestions: Object.values(life.ideas ?? {}).filter((x) => x.by === userId).map((x) => ({ text: x.text, at: when(x.at), state: x.state })),
    votes: Object.values(life.ideas ?? {}).filter((x) => has(x.up, userId) || has(x.down, userId)).map((x) => ({ suggestion: x.text, vote: has(x.up, userId) ? 'for' : 'against' })),
    feedback: (ctx.support?.data.tickets ?? []).filter((x) => x.via === VIA && x.userId === userId && x.guildId === guild.id).map((x) => ({ ticket: x.id, text: x.messages[0].text, at: when(x.at) })),
    applications: Object.entries(life.applied ?? {}).filter(([k]) => k.endsWith(`:${userId}`)).map(([, x]) => ({ state: x.state, at: when(x.at) })),
    // Written by the Haki team about the server, so its owner may know that they exist.
    ...(userId === guild.ownerId && ctx.portal?.data.notes[guild.id]?.length ? { notesOfTheHakiTeamAboutThisServer: ctx.portal.data.notes[guild.id].length } : {}),
    moderation: ctx.cases.data.filter((c) => c.guildId === guild.id && c.userId === userId).map((c) => ({ case: c.id, action: c.action, reason: c.reason, at: when(c.at) })),
  };
}
// Everything except moderation cases, which belong to the server's team, and what stops someone from cheating the daily waits.
export function deleteData(guild, userId, ctx) {
  const life = lifeOf(ctx, guild); const own = life.people?.[userId];
  if (own) { delete life.people[userId]; if (own.daily > Date.now() - DAY) life.people[userId] = { xp: 0, coins: 0, said: 0, daily: own.daily }; }
  delete life.birthdays[userId]; delete life.invited[userId]; delete life.from[userId]; for (const [k, by] of Object.entries(life.from)) if (by === userId) delete life.from[k];
  for (const g of life.giveaways) for (const k of ['entries', 'won']) if (g[k]) g[k] = g[k].filter((x) => x !== userId);
  for (const [k, x] of Object.entries(life.ideas ?? {})) { if (x.by === userId) delete life.ideas[k]; else for (const v of ['up', 'down']) x[v] = x[v].filter((id) => id !== userId); }
  for (const [k, x] of Object.entries(life.applied ?? {})) if (k.endsWith(`:${userId}`) && x.state !== 'waiting' && x.at < Date.now() - DAY) delete life.applied[k];
  ctx.life.save();
}
const row = (...x) => new ActionRowBuilder().addComponents(x); const b = (id, label, style) => new ButtonBuilder().setCustomId(`my:${id}`).setLabel(label).setStyle(style);
export async function handleMyData(i, ctx) {
  const t = inInteraction(i); const { guild, user } = i; const step = i.isButton?.() ? i.customId.split(':')[1] : 'show';
  try {
    if (step === 'show') {
      const link = ctx.publicUrl && ctx.legal ? `\n${ctx.publicUrl}/privacy` : '';
      await i.reply({ flags: MessageFlags.Ephemeral, content: `${t`This file is everything I keep about you on **${guild.name}**. Only you see this message.`}${link}`, files: [{ attachment: Buffer.from(JSON.stringify(dataOf(guild, user.id, ctx), null, 2)), name: 'haki-my-data.json' }], components: [row(b('ask', t`Delete my data`, ButtonStyle.Danger))] });
    } else if (step === 'ask') await i.reply({ flags: MessageFlags.Ephemeral, content: t`Delete your level, coins, birthday, invites, giveaway entries, suggestions and votes on this server? This can't be undone. The moderation history stays, because it belongs to the server's team.`, components: [row(b('yes', t`Delete my data`, ButtonStyle.Danger))] });
    else if (step === 'yes') { deleteData(guild, user.id, ctx); await i.update({ content: t`Done. I deleted your data on this server.`, components: [] }); }
  } catch (e) { await sorry(i, e); }
}
