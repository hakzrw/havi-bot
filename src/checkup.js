// "Test my server": looks on Discord at everything that is turned on, and sends the person who asked an example of what members see. Nobody else notices.
import { PermissionFlagsBits as P } from 'discord.js';
import { attach, rankCard, welcomeCard } from './cards.js';
import { readIdeas, readStars } from './club.js';
import { readDesk, readMenus } from './desk.js';
import { DANGER, filled, readDoor, readWelcome } from './door.js';
import { readForms } from './forms.js';
import { langOfUser, teller } from './lang.js';
import { readCoins, readLevels } from './levels.js';
import { readBirthday, readInvites } from './life.js';
import { readLogs } from './logs.js';
import { readNews } from './news-channel.js';
import { readGuard } from './protect.js';
import { readRooms } from './rooms.js';
import { readShield } from './shield.js';
import { readAlerts } from './social.js';

export async function checkup(guild, ctx) {
  const { settings, by } = ctx; const me = guild.members.me; const list = [];
  // Each check answers with what is wrong, or with nothing.
  const room = (id, bits = P.ViewChannel | P.SendMessages | P.EmbedLinks) => { const c = guild.channels.cache.get(id); return !c ? 'channel' : c.permissionsFor(me)?.has(bits) ? null : 'write'; };
  const role = (id) => { const r = guild.roles.cache.get(id); return !r ? 'role' : !r.editable ? 'above' : r.permissions.bitfield & DANGER ? 'power' : null; };
  const message = async (channelId, id) => {
    const wrong = room(channelId); if (wrong) return wrong;
    try { await guild.channels.cache.get(channelId).messages?.fetch({ message: id, force: true }); return id ? null : 'message'; } catch (e) { return e.code === 10008 ? 'message' : 'unknown'; }
  };
  const joins = () => (ctx.seesJoins ? null : 'joins'); const reads = () => (ctx.seesMessages ? null : 'reads');
  const look = async (what, on, ...tests) => { if (!on) return; let why = null; for (const test of tests) { why = await test(); if (why) break; } list.push({ what, ok: !why, why }); };

  const door = readDoor(settings, guild); const welcome = readWelcome(settings, guild); const desk = readDesk(settings, guild); const levels = readLevels(settings, guild); const coins = readCoins(settings, guild);
  const guard = readGuard(settings, guild.id); const shield = readShield(settings, guild); const birthday = readBirthday(settings, guild); const ideas = readIdeas(settings, guild); const stars = readStars(settings, guild);
  await look('verify', door.on, () => (door.broken ? 'broken' : null), () => role(door.roleId), () => message(door.verifyId, door.messageId));
  await look('rules', door.rulesMessageId, () => message(door.rulesId, door.rulesMessageId));
  await look('welcome', welcome.on || welcome.bye, () => room(welcome.channelId), () => ((welcome.on && !door.on) || welcome.bye ? joins() : null));
  await look('desk', desk.on, () => message(desk.channelId, desk.messageId), () => (desk.roleIds.some((id) => guild.roles.cache.has(id)) || !desk.roleIds.length ? null : 'role'));
  for (const m of readMenus(settings, guild)) await look('menus', true, () => message(m.channelId, m.messageId), () => (m.roles.length ? null : 'role'), ...m.roles.map((r) => () => role(r.id)));
  for (const f of readForms(settings, guild)) await look('forms', f.open, () => message(f.channelId, f.messageId), () => room(f.reviewId));
  await look('levels', levels.on, () => (levels.where === 'channel' ? room(levels.channelId) : null), ...levels.rewards.map((r) => () => role(r.roleId)));
  await look('coins', coins.on, ...coins.shop.map((x) => () => role(x.roleId)));
  await look('birthdays', birthday.on, () => room(birthday.channelId), () => (birthday.roleId ? role(birthday.roleId) : null));
  await look('ideas', ideas.on, () => room(ideas.channelId)); await look('stars', stars.on, () => room(stars.channelId));
  const invites = readInvites(settings, guild); await look('invites', invites.on, () => room(invites.channelId), joins);
  const rooms = readRooms(settings, guild); await look('rooms', rooms.on, () => room(rooms.channelId, P.ViewChannel | P.Connect | P.MoveMembers | P.ManageChannels));
  await look('guard', ['raid', 'age', 'bots'].some((k) => guard[k].on), joins);
  await look('moderation', shield.scam || shield.links, reads);
  const logs = readLogs(settings, guild); await look('logs', logs.on, () => room(settings.data[guild.id]?.logChannelId));
  for (const a of readAlerts(settings, guild)) await look('social', true, () => room(a.channelId));
  const news = readNews(settings, guild); await look('social', news.on, () => room(news.channelId));

  // The examples. The entrance and the tickets are buttons, which only work in the server itself.
  const t = teller(langOfUser(by.id, guild)); const member = by.member ?? await guild.members.fetch(by.id).catch(() => null); let sent = null;
  if (member && !by.support) {
    const quiet = { allowedMentions: { parse: [] } }; const messages = [];
    if (welcome.on) messages.push({ content: filled(welcome.text, { id: member.id, displayName: member.displayName, user: member.user, guild }).slice(0, 2000), ...(welcome.card ? attach(await welcomeCard(guild, member), 'welcome') : {}) });
    if (levels.on) messages.push({ content: levels.text.replaceAll('{user}', `<@${member.id}>`).replaceAll('{name}', member.displayName).replaceAll('{level}', '5').slice(0, 2000), ...(levels.card ? attach(await rankCard(guild, member, { level: 5, rest: 240, next: 475, place: 1 }), 'level') : {}) });
    if (birthday.on) messages.push({ content: birthday.text.replaceAll('{user}', `<@${member.id}>`).replaceAll('{name}', member.displayName).replaceAll('{server}', guild.name).slice(0, 2000) });
    try {
      if (messages.length) { await guild.client.users.send(by.id, { content: t`🧪 The test of **${guild.name}**. This is what your members see:`, ...quiet }); for (const m of messages) await guild.client.users.send(by.id, { ...m, ...quiet }); sent = messages.length; }
    } catch (e) { console.error('Could not send the examples:', e.message); sent = false; }
  }
  const missing = !me.permissions.has(P.Administrator);
  settings.data[guild.id] = { ...settings.data[guild.id], tested: { at: Date.now(), bad: list.filter((x) => !x.ok).length } }; settings.save();
  return { list, sent, missing };
}
