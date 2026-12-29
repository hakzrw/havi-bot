import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { Client, Events, GatewayIntentBits, OAuth2Scopes, Partials, PermissionFlagsBits as P } from 'discord.js';
import { Assistant } from './assistant.js';
import { commands } from './commands.js';
import { openInBrowser, startDashboard } from './dashboard.js';
import { closeExpired, handle } from './handlers.js';
import { greetOwner, handleButton, handleDirectMessage } from './dm.js';
import { JsonFile } from './json-file.js';
import { makeServes, place, setEnvLine } from './online.js';
import { Sessions } from './sessions.js';
import { TempStore } from './store.js';
import { Updater } from './updater.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { online, dataDir, keepsData, publicUrl, port, envFile } = place(root);

const readNews = () => { try { return `\n${JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).news ?? ''}`; } catch { return ''; } };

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
const store = new TempStore(path.join(dataDir, 'temp-channels.json'));
const ctx = {
  store,
  cases: new JsonFile(path.join(dataDir, 'cases.json'), []),
  settings: new JsonFile(path.join(dataDir, 'settings.json'), {}),
  assistant: new Assistant(process.env.ANTHROPIC_API_KEY),
  sessions: new Sessions(new JsonFile(path.join(dataDir, 'sessions.json'), {})),
  online, publicUrl,
};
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
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages],
  partials: [Partials.Channel], // needed to receive direct messages
  // Say so instead of hanging when a channel was renamed too often.
  rest: { rejectOnRateLimit: (r) => r.method === 'PATCH' && r.route === '/channels/:id' },
});

ctx.serves = makeServes(client, ctx.settings);
const register = (guild) => guild.commands.set(commands)
  .then(() => console.log(`Commands are ready in ${guild.name}.`))
  .catch((e) => console.error(`Could not add commands in ${guild.name}:`, e.message));

client.once(Events.ClientReady, async () => {
  await client.application.fetch().catch(() => {}); // tells ctx.serves who created the bot
  console.log(`Logged in as ${client.user.tag}. Keep this window open to keep the bot online.`);
  // Administrator lets the bot see and manage hidden channels. Discord shows it to the owner for approval.
  const invite = (guild) => client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands], permissions: [P.Administrator], ...(guild ? { guild, disableGuildSelect: true } : {}),
  });
  if (client.guilds.cache.size === 0) console.log(`\nAdd the bot to your server with this link:\n${invite()}\n`);
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) await register(guild);
  try {
    const url = await startDashboard({
      client, ctx, invite, updates: { version: updater.version, on: Boolean(updater.source), check: checkForUpdate }, dataDir, online, publicUrl, keepsData, ...(online ? { port } : {}),
      saveKey: (key) => { setEnvLine(envFile, 'ANTHROPIC_API_KEY', key); ctx.assistant.setKey(key); },
    });
    if (online) console.log(url ? `Dashboard: ${url} (write "dashboard" to Havi in a DM to sign in)` : 'The dashboard has no web address yet.');
    else console.log(`\nDashboard (works only on this computer, keep the link private):\n${url}\n`);
    if (!online && process.stdout.isTTY) openInBrowser(url);
  } catch (e) {
    console.error('The dashboard could not start, but the bot still works:', e.message);
  }
  let busy = false;
  const tick = async () => {
    if (busy) return;
    busy = true;
    try { await closeExpired(client, store); } catch (e) { console.error(e); } finally { busy = false; }
  };
  await tick();
  setInterval(tick, 30_000);
  for (const guild of client.guilds.cache.values()) if (ctx.serves(guild)) await greetOwner(guild, ctx);
  let news = updater.confirm();
  const { _version: before } = ctx.settings.data;
  if (before !== updater.version) {
    ctx.settings.data._version = updater.version;
    ctx.settings.save();
    if (online && before) news = `I updated myself to version ${updater.version}.${readNews()}`;
  }
  if (online && !keepsData) console.error('No volume is attached, so Havi forgets its settings, history and timers at every update.');
  if (news) {
    console.log(news);
    const owners = new Set(client.guilds.cache.filter(ctx.serves).map((g) => g.ownerId));
    for (const id of owners) await client.users.send(id, news).catch((e) => console.error('Could not send the update news:', e.message));
  }
  const look = () => checkForUpdate().catch((e) => console.error('Could not check for updates:', e.message));
  if (updater.source) { setTimeout(look, 15_000); setInterval(look, 5 * 60_000); }
});
client.on(Events.GuildCreate, async (guild) => { if (!ctx.serves(guild)) return; await register(guild); await greetOwner(guild, ctx); });
client.on(Events.MessageCreate, (message) => handleDirectMessage(message, client, ctx));
client.on(Events.ChannelDelete, (channel) => store.remove(channel.id));
client.on(Events.InteractionCreate, (i) => {
  if (i.guild && !ctx.serves(i.guild)) return;
  const work = i.isButton() && i.customId.startsWith('dm:') ? handleButton(i, client, ctx) : handle(i, store, ctx);
  work.catch((e) => console.error('Could not finish a request:', e.message));
});

// Hosts send this before they replace Havi with a new version.
process.on('SIGTERM', () => { client.destroy().finally(() => process.exit(0)); });

try {
  await client.login(token);
} catch (error) {
  if (error.code === 'TokenInvalid' || error.status === 401) {
    console.error(online ? 'Discord did not accept that token. Put a new one in the DISCORD_TOKEN variable of your host.' : 'Discord did not accept that token. Delete the .env file in this folder, start Havi again and paste a new token.');
  } else {
    console.error('Could not connect to Discord:', error.message);
  }
  process.exit(76); // tells the launcher that an update is not to blame
}
