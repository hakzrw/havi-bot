import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { Client, Events, GatewayIntentBits, OAuth2Scopes, Partials, PermissionFlagsBits as P } from 'discord.js';
import { Assistant } from './assistant.js';
import { Backups } from './backups.js';
import { commands } from './commands.js';
import { openInBrowser, startDashboard } from './dashboard.js';
import { closeExpired, handle } from './handlers.js';
import { makeSignIn, sees } from './discord-sign-in.js';
import { Health } from './health.js';
import { handleDesk, handleMenu, isTicket, sorry } from './desk.js';
import { handleGiveaway, invited, memberCommand, rememberInvites, tickLife, uninvited } from './life.js';
import { countMessage, handleBuy, levelCommand, tally } from './levels.js';
import { tellNews } from './news-channel.js';
import { checkAlerts } from './social.js';
import { checkTiktok } from './tiktok-link.js';
import { goOn, handleDoor, joined, sayGoodbye } from './door.js';
import { greetOwner, handleButton, handleDirectMessage } from './dm.js';
import { JsonFile } from './json-file.js';
import { Managers } from './managers.js';
import { makeServes, place, setEnvLine } from './online.js';
import { onJoin } from './protect.js';
import { onArrive, onAudit, onBulk, onDelete, onEdit, onLeave, onVoice } from './logs.js';
import { onCensor } from './censor.js';
import { handleMail, isMail, mailButton } from './modmail.js';
import { handleForm } from './forms.js';
import { handleFeedback, handleHelp } from './help.js';
import { handleIdea, onStar, pollCommand, suggest } from './club.js';
import { handleRoom, isRoom, onRoom, tickVoice, tidyRooms } from './rooms.js';
import { readLegal } from './legal.js';
import { handleMyData } from './privacy.js';
import { Growth } from './growth.js';
import { featureOf, isOff, stopIfOff, useSwitches } from './switches.js';
import { tellAlert, Watch } from './watch.js';
import { resumeEmpty } from './empty.js';
import { onLink } from './links.js';
import { handleShield, lookNow, onPicture, onStatus } from './shield.js';
import { sortRemoved } from './removed.js';
import { Sessions } from './sessions.js';
import { TempStore } from './store.js';
import { Feed } from './feed.js';
import { Devs } from './devs.js';
import { Logins } from './logins.js';
import { Support } from './support.js';
import { TwoFactor } from './two-factor.js';
import { Updater } from './updater.js';
import { langOfUser, teller, translate, useSettings } from './lang.js';
import { lastMessages, newsMessage } from './whats-new.js';
import { handlePatch } from './patch-notes.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { online, dataDir, keepsData, publicUrl, port, envFile } = place(root);

async function getToken() {
  if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
  if (process.env.DISCORD_TOKEN) return process.env.DISCORD_TOKEN.trim();
  if (!process.stdin.isTTY) {
    console.error('DISCORD_TOKEN is not set.');
    process.exit(76);
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const token = (await rl.question('Paste your bot token here and press Enter: ')).trim();
  rl.close();
  setEnvLine(envFile, 'DISCORD_TOKEN', token);
  return token;
}

const token = await getToken();
const seen = await sees(token);
const store = new TempStore(path.join(dataDir, 'temp-channels.json'));
const ctx = {
  store,
  cases: new JsonFile(path.join(dataDir, 'cases.json'), []),
  life: new JsonFile(path.join(dataDir, 'life.json'), {}),
  tiktok: new JsonFile(path.join(dataDir, 'tiktok.json'), {}),
  settings: new JsonFile(path.join(dataDir, 'settings.json'), {}),
  assistant: new Assistant(process.env.ANTHROPIC_API_KEY),
  sessions: new Sessions(new JsonFile(path.join(dataDir, 'sessions.json'), {})),
  online, publicUrl, keepsData, dataDir,
  legal: readLegal(process.env),
  seesJoins: seen.joins, seesMessages: seen.messages, seesStatuses: seen.statuses,
};
ctx.health = new Health(new JsonFile(path.join(dataDir, 'errors.json'), []), ctx);
ctx.health.watch();
const switches = new JsonFile(path.join(dataDir, 'switches.json'), {}); useSwitches(switches);
ctx.backups = new Backups(path.join(dataDir, 'backups'), ctx.settings);
// Saved by a workspace that was removed in 3.31.3. Nothing reads these files anymore.
for (const name of ['hexi.json', 'hexi.json.tmp']) try { fs.rmSync(path.join(dataDir, name), { force: true }); } catch (e) { console.error('Could not delete an old file:', e.message); }
const updater = new Updater(root);
if (online) updater.source = null; // the host installs new versions from GitHub by itself
async function checkForUpdate() {
  const version = await updater.check();
  if (!version) return null;
  console.log(`Version ${version} is ready. Restarting...`);
  setTimeout(() => process.exit(75), 1500); // launcher.js starts the new version
  return version;
}
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildInvites, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildModeration, GatewayIntentBits.GuildMessageReactions, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.AutoModerationExecution,
    ...(ctx.seesJoins ? [GatewayIntentBits.GuildMembers] : []), ...(ctx.seesMessages ? [GatewayIntentBits.MessageContent] : []), ...(ctx.seesStatuses ? [GatewayIntentBits.GuildPresences] : [])],
  partials: [Partials.Channel, Partials.GuildMember, Partials.Message, Partials.Reaction], // needed to receive direct messages, and stars on older messages
  // Say so instead of hanging when a channel was renamed too often.
  rest: { rejectOnRateLimit: (r) => r.method === 'PATCH' && r.route === '/channels/:id' },
});

ctx.serves = makeServes(client, ctx.settings);
ctx.managers = new Managers(client, ctx);
useSettings(ctx.settings, client);
const SAFETY_NEWS = {
  on: (t) => t`Two-factor sign-in is now **on** for your Haki dashboard. Not you? Someone has access to your Discord account: change your Discord password.`,
  off: (t) => t`Two-factor sign-in is now **off** for your Haki dashboard. Not you? Change your Discord password, then turn it on again under **Settings**.`,
  shut: (t) => t`Someone typed several wrong authenticator codes for your Haki team login, so I stopped accepting them. Sign in once with a **Discord code**, and the app works again.`,
  recovery: (t) => t`Someone signed in to your Haki dashboard, or changed two-factor sign-in, with one of your **recovery codes**. Not you? Change your Discord password.`,
};
if (online) ctx.twoFactor = new TwoFactor(new JsonFile(path.join(dataDir, 'two-factor.json'), {}, { strict: true }), { keepsData, tell: (id, key) => client.users.send(id, SAFETY_NEWS[key](teller(langOfUser(id)))).catch((e) => console.error('Could not send a security message:', e.message)) });
if (online) ctx.devs = new Devs(new JsonFile(path.join(dataDir, 'devs.json'), {}), client, ctx, { keepsData });
if (online) ctx.feed = new Feed(new JsonFile(path.join(dataDir, 'notices.json'), {}), updater.version);
if (online) ctx.logins = new Logins(new JsonFile(path.join(dataDir, 'logins.json'), {}));
if (online) ctx.support = new Support(new JsonFile(path.join(dataDir, 'support.json'), {}), client, ctx);
if (online) ctx.growth = new Growth(new JsonFile(path.join(dataDir, 'growth.json'), {}), client, ctx);
if (online) ctx.watch = new Watch(new JsonFile(path.join(dataDir, 'watch.json'), {}), ctx, { version: updater.version, tell: (kind, more) => tellAlert(ctx.support, kind, more).catch((e) => console.warn('Could not send an alert:', e.message)) });
const register = (guild) => guild.commands.set(commands)
  .then(() => console.log(`Commands are ready in ${guild.name}.`))
  .catch((e) => console.error(`Could not add commands in ${guild.name}:`, e.message));

const forgetRemoved = () => sortRemoved(ctx, (id) => client.guilds.cache.has(id));

client.once(Events.ClientReady, async () => {
  await client.application.fetch().catch(() => {}); // tells ctx.serves who created the bot
  console.log(`Logged in as ${client.user.tag}. Keep this window open to keep the bot online.`);
  // Administrator lets the bot see and manage hidden channels. Discord shows it to the owner for approval.
  const invite = (guild) => client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands], permissions: [P.Administrator], ...(guild ? { guild, disableGuildSelect: true } : {}),
  });
  if (client.guilds.cache.size === 0) console.log(`\nAdd the bot to your server with this link:\n${invite()}\n`);
  forgetRemoved();
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) await register(guild);
  try {
    const url = await startDashboard({
      client, ctx, invite, signIn: process.env.DISCORD_CLIENT_SECRET ? makeSignIn(client.application.id, process.env.DISCORD_CLIENT_SECRET) : null, updates: { version: updater.version, on: Boolean(updater.source), check: checkForUpdate }, dataDir, online, publicUrl, keepsData, ...(online ? { port } : {}),
      saveKey: (key) => { setEnvLine(envFile, 'ANTHROPIC_API_KEY', key); ctx.assistant.setKey(key); },
    });
    if (online) console.log(url ? `Dashboard: ${url} (write "dashboard" to Haki in a DM to sign in)` : 'The dashboard has no web address yet.');
    else console.log(`\nDashboard (works only on this computer, keep the link private):\n${url}\n`);
    if (!online && process.stdout.isTTY) openInBrowser(url);
  } catch (e) {
    console.error('The dashboard could not start, but the bot still works:', e.message);
  }
  if (ctx.growth) ctx.growth.look();
  if (ctx.watch) {
    const last = ctx.health.file.data.at(-1);
    ctx.watch.started(Date.now(), last?.crash ? last.text : null).catch((e) => console.error('Could not look at the last stop:', e.message));
    setInterval(() => ctx.watch.pulse().catch((e) => console.error('Could not check the waiting tickets:', e.message)), 60_000);
  }
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try { await closeExpired(client, store, ctx); await tickLife(client, ctx); } catch (e) { console.error(e); } finally { busy = false; }
  };
  await tick();
  setInterval(tick, 30_000);
  if (ctx.team) setInterval(() => ctx.team.remind().catch((e) => console.error('Could not remind someone of their break:', e.message)), 30_000);
  setInterval(() => tickVoice(client, ctx).catch((e) => console.error('Could not count voice time:', e.message)), 60_000);
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) resumeEmpty(guild, ctx);
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) tidyRooms(guild, ctx).catch((e) => console.error('Could not tidy the voice rooms:', e.message));
  const lookAround = () => { if (isOff('social')) return; checkAlerts(client, ctx).catch((e) => console.error('Could not check the social alerts:', e.message)); checkTiktok(client, ctx).catch((e) => console.error('Could not look at TikTok:', e.message)); };
  setTimeout(lookAround, 10_000); setInterval(lookAround, 4 * 60_000);
  const count = () => { for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) tally(guild, ctx); };
  const tidyFiles = () => { try { ctx.team?.sweep(); } catch (e) { console.error('Could not remove old files:', e.message); } };
  setTimeout(tidyFiles, 60_000); setInterval(tidyFiles, 6 * 60 * 60_000);
  count(); setInterval(count, 60 * 60_000); setInterval(forgetRemoved, 12 * 60 * 60_000);
  const owner = client.application.owner?.ownerId ?? client.application.owner?.id;
  const { _version: before } = ctx.settings.data;
  // Once: the person who runs Haki starts again from the dev sign-in page.
  if (online && owner && !ctx.settings.data._devPage) { ctx.sessions.signOut(owner); ctx.settings.data._devPage = true; ctx.settings.save(); }
  // Without storage, the messages Haki sent earlier are its only memory.
  const past = !keepsData && !before && owner ? await lastMessages(client, owner).catch((e) => { console.error('Could not read earlier messages:', e.message); return null; }) : null;
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild) && !(past?.greeted && guild.ownerId === owner)) await greetOwner(guild, ctx);
  const problem = updater.confirm(); // set when a new version did not start
  const updated = before ? before !== updater.version : Boolean(past?.any && !past.told);
  if (before !== updater.version) {
    if (before) ctx.settings.data._updated = Date.now();
    ctx.settings.data._version = updater.version;
    ctx.settings.save();
  }
  if (online && !keepsData) console.warn('No volume is attached, so Haki forgets its settings, history and timers at every update.');
  if (problem || updated) {
    console.log(problem ?? `Updated to version ${updater.version}.`);
    try {
      const lang = langOfUser(owner);
      if (owner) await client.users.send(owner, problem ? translate(problem, lang) : newsMessage({ lang, avatar: client.user.displayAvatarURL({ size: 256 }), url: publicUrl && `${publicUrl}/dev`, owner: true }));
    } catch (e) { console.error('Could not send the update news:', e.message); }
  }
  // The first login of the person who runs Haki. Without storage it is lost at each start, so the message goes out only with an update; `login` in a DM sends it again.
  if (online && owner && publicUrl && !ctx.logins.get(owner)) {
    try {
      const { username } = await client.users.fetch(owner);
      ctx.logins.ensure(owner, username);
      if (keepsData || updated) await ctx.support.sendLogin(owner, username);
    } catch (e) { console.error('Could not send the dev login:', e.message); }
  }
  // Once, for whoever still had a password.
  if (online && publicUrl) for (const id of ctx.logins.moved.splice(0)) if (ctx.support.onTeam(id)) await ctx.support.sendLogin(id, '');
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) goOn(guild, ctx)?.catch((e) => console.error('Could not finish the entrance:', e.message));
  const invites = (guild) => rememberInvites(guild).catch((e) => console.error('Could not read the invites:', e.message));
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) invites(guild);
  // Not when one is deleted: a used-up invite disappears just before the newcomer arrives.
  client.on(Events.InviteCreate, (x) => { if (x.guild?.invites && ctx.serves(x.guild)) invites(x.guild); });
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild) && !isOff('shield')) lookNow(guild, ctx);
  tellNews(client, ctx);
  // Backs up each server now if it changed while Haki was away, and then after every change.
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) ctx.backups.touch(guild);
  const look = () => checkForUpdate().catch((e) => console.error('Could not check for updates:', e.message));
  if (updater.source) { setTimeout(look, 15_000); setInterval(look, 5 * 60_000); }
});
const changed = (thing) => { const guild = thing.guild ?? thing; if (guild?.roles && ctx.serves(guild) && !isTicket(thing) && !isMail(thing) && !isRoom(thing, ctx)) ctx.backups.touch(guild); };
for (const event of [Events.ChannelCreate, Events.ChannelDelete, Events.GuildRoleCreate, Events.GuildRoleDelete]) client.on(event, changed);
for (const event of [Events.ChannelUpdate, Events.GuildRoleUpdate, Events.GuildUpdate]) client.on(event, (_, now) => changed(now));
client.on(Events.GuildDelete, (guild) => { forgetRemoved(); if (ctx.serves(guild)) ctx.growth?.removed(guild).catch((e) => console.error('Could not note a removal:', e.message)); });
client.on(Events.GuildMemberAdd, (member) => { if (ctx.serves(member.guild)) { tally(member.guild, ctx, 'j'); onArrive(member, ctx); } if (ctx.serves(member.guild)) (isOff('guard') ? Promise.resolve() : onJoin(member, ctx)).catch((e) => console.error('Could not check a new member:', e.message)).then(() => Promise.all([joined(member, ctx), isOff('invites') ? null : invited(member, ctx)])); });
client.on(Events.GuildMemberRemove, (member) => { if (ctx.serves(member.guild)) { tally(member.guild, ctx, 'l'); onLeave(member, ctx); sayGoodbye(member, ctx); if (!isOff('invites')) uninvited(member, ctx); } });
client.on(Events.GuildCreate, async (guild) => {
  ctx.managers.forget(guild.id);
  if (!ctx.serves(guild)) return;
  ctx.growth?.added(guild);
  forgetRemoved(); // it is back, so nothing is on its way out anymore
  await register(guild);
  ctx.backups.touch(guild);
  await greetOwner(guild, ctx);
});
client.on(Events.GuildAuditLogEntryCreate, (entry, guild) => onAudit(entry, guild, ctx));
client.on(Events.AutoModerationActionExecution, (execution) => onCensor(execution, ctx).catch((e) => console.error('Could not warn for bad language:', e.message)));
if (ctx.seesStatuses) client.on(Events.PresenceUpdate, (_, now) => isOff('shield') || onStatus(now, ctx).catch((e) => console.error('Could not check a status:', e.message)));
client.on(Events.MessageDelete, (message) => onDelete(message, ctx));
client.on(Events.MessageUpdate, (old, now) => onEdit(old, now, ctx));
client.on(Events.MessageBulkDelete, (messages, channel) => onBulk(messages, channel, ctx));
client.on(Events.VoiceStateUpdate, (old, now) => { onVoice(old, now, ctx); if (!isOff('rooms')) onRoom(old, now, ctx).catch((e) => console.error('Could not look after a voice room:', e.message)); });
for (const event of [Events.MessageReactionAdd, Events.MessageReactionRemove]) client.on(event, (reaction) => isOff('stars') || onStar(reaction, ctx));
client.on(Events.ShardResume, () => { ctx.health.reconnects += 1; });
client.on(Events.Error, (error) => console.error('Discord connection problem:', error.message));
client.on(Events.MessageCreate, (message) => {
  if (message.guildId) { if (message.guild && ctx.serves(message.guild)) { countMessage(message, ctx).catch((e) => console.error('Could not count a message:', e.message)); if (!isOff('shield')) onLink(message, ctx).then((found) => found ?? onPicture(message, ctx)).catch((e) => console.error('Could not check a picture:', e.message)); } return undefined; }
  if (!message.guildId && !message.author.bot) ctx.health.dms += 1; return handleDirectMessage(message, client, ctx); });
client.on(Events.ChannelDelete, (channel) => store.remove(channel.id));
client.on(Events.InteractionCreate, (i) => {
  if (i.guild && !ctx.serves(i.guild)) return;
  if (i.isChatInputCommand()) ctx.health.commands += 1;
  const kind = i.isButton() || i.isModalSubmit() || i.isStringSelectMenu() ? i.customId.split(':')[0] : i.isChatInputCommand() ? `/${i.commandName}` : null;
  if (i.guild) ctx.growth?.useKind(kind);
  if (isOff(featureOf(kind))) { try { stopIfOff(featureOf(kind)); } catch (e) { sorry(i, e); } return; }
  if (!i.guild && kind === 'why' && ctx.growth) { ctx.growth.answer(i).catch((e) => console.error('Could not save an answer:', e.message)); return; }
  if (!i.guild && kind === 'sup' && ctx.support) { ctx.support.answerPress(i); return; }
  if (!i.guild && kind === 'rate' && ctx.support) { ctx.support.rateButton(i); return; }
  if (kind === 'patch' && i.isButton()) { handlePatch(i, ctx).catch((e) => console.error('Could not show the patch notes:', e.message)); return; }
  const inside = i.inCachedGuild() ? { '/help': handleHelp, '/feedback': handleFeedback, my: handleMyData, '/mydata': handleMyData, idea: handleIdea, '/suggest': suggest, '/poll': pollCommand, room: handleRoom, mail: handleMail, '/modmail': handleMail, app: handleForm, door: handleDoor, shd: handleShield, tkt: handleDesk, '/ticket': handleDesk, rm: handleMenu, gw: handleGiveaway, '/birthday': memberCommand, '/invites': memberCommand, buy: handleBuy, '/rank': levelCommand, '/top': levelCommand, '/daily': levelCommand, '/balance': levelCommand, '/shop': levelCommand, '/pay': levelCommand }[kind] : null;
  const work = i.isButton() && /^(?:dm|talk)$/.test(kind) ? handleButton(i, client, ctx) : !i.guild && kind === 'mail' ? mailButton(i, client, ctx) : inside ? inside(i, ctx) : handle(i, store, ctx);
  work.catch((e) => console.error('Could not finish a request:', e.message));
});

// Hosts send this before they replace Haki with a new version.
process.on('SIGTERM', () => { ctx.life.save(); ctx.team?.file.save(); ctx.growth?.file.save(); ctx.watch?.stopped(); client.destroy().finally(() => process.exit(0)); });

try {
  await client.login(token);
} catch (error) {
  if (error.code === 'TokenInvalid' || error.status === 401) {
    console.error(online ? 'Discord did not accept that token. Put a new one in the DISCORD_TOKEN variable of your host.' : 'Discord did not accept that token. Delete the .env file in this folder, start Haki again and paste a new token.');
  } else {
    console.error('Could not connect to Discord:', error.message);
  }
  process.exit(76); // tells the launcher that an update is not to blame
}
