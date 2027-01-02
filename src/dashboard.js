// The control page. It listens on this computer only, and every request needs the private key.
import { AppDoor } from './app-door.js';
import { readDoor, readWelcome } from './door.js';
import { readTiktok } from './tiktok.js';
import { finishLink, readLink, takeLink, tiktokReady } from './tiktok-link.js';
import { notesOf } from './patch-notes.js';
import { HISTORY } from './history.js';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChannelType, PermissionFlagsBits as P, RateLimitError } from 'discord.js';
import { actions, TYPE_NAMES } from './actions.js';
import { readTranscripts } from './transcript.js';
import { readMail } from './modmail.js';
import { readForms } from './forms.js';
import { describeClub } from './club.js';
import { otherBots } from './mover.js';
import { rankCard, welcomeCard } from './cards.js';
import { describeEmpty } from './empty.js';
import { readRooms } from './rooms.js';
import { readShield } from './shield.js';
import { readLogs } from './logs.js';
import { READS } from './support.js';
import { readBeta } from './beta.js';
import { langOfGuild, setUserLang } from './lang.js';
import { checkKey } from './assistant.js';
import { describeRoles, readAccess, readPerms, VOICE } from './build.js';
import { ownerName, readGroups } from './groups.js';
import { styleOf } from './handlers.js';
import { getAutomod } from './moderation.js';
import { parseName, UserError } from './names.js';
import { readDesk, readMenus } from './desk.js';
import { describeLevels } from './levels.js';
import { readNews } from './news-channel.js';
import { readAlerts, twitchReady } from './social.js';
import { describeLife } from './life.js';
import { readGuard } from './protect.js';
import { checkAction, cover } from './reach.js';
import { JOBS } from './devs.js';
import { allOff, setSwitch } from './switches.js';
import { tellAlert } from './watch.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const FILES = {
  '/': ['../web/index.html', 'text/html'],
  '/app.js': ['../web/app.js', 'text/javascript'],
  '/style.css': ['../web/style.css', 'text/css'],
  '/wall.svg': ['../web/wall.svg', 'image/svg+xml'],
  '/theme.js': ['../web/theme.js', 'text/javascript'],
  '/app.css': ['../web/app.css', 'text/css'],
  '/fonts.css': ['../web/fonts.css', 'text/css'],
  '/scene.js': ['../web/scene.js', 'text/javascript'],
  '/notices.js': ['../web/notices.js', 'text/javascript'],
  '/account.js': ['../web/account.js', 'text/javascript'],
  '/portal.js': ['../web/portal.js', 'text/javascript'],
  '/training-text.js': ['../web/training-text.js', 'text/javascript'],
  '/support.js': ['../web/support.js', 'text/javascript'],
  '/icon.svg': ['../web/icon.svg', 'image/svg+xml'],
  '/welcome': ['../web/welcome.html', 'text/html'],
  '/welcome.js': ['../web/welcome.js', 'text/javascript'],
  '/welcome-text.js': ['../web/welcome-text.js', 'text/javascript'],
  '/welcome.css': ['../web/welcome.css', 'text/css'],
  '/lighthouse.svg': ['../web/lighthouse.svg', 'image/svg+xml'],
  '/login': ['../web/login.html', 'text/html'],
  '/dev': ['../web/login.html', 'text/html'],
  '/tickets': ['../web/login.html', 'text/html'],
  '/privacy': ['../web/legal.html', 'text/html'],
  '/terms': ['../web/legal.html', 'text/html'],
  '/legal.js': ['../web/legal.js', 'text/javascript'],
  '/legal-text.js': ['../web/legal-text.js', 'text/javascript'],
  '/faq': ['../web/faq.html', 'text/html'],
  '/faq.js': ['../web/faq.js', 'text/javascript'],
  '/faq-text.js': ['../web/faq-text.js', 'text/javascript'],
  '/lost.js': ['../web/lost.js', 'text/javascript'],
  '/share.png': ['../docs/share.png', 'image/png'],
  '/login.js': ['../web/login.js', 'text/javascript'],
  '/templates.js': ['templates.js', 'text/javascript'],
  '/samples.js': ['../web/samples.js', 'text/javascript'],
  '/ready.js': ['../web/ready.js', 'text/javascript'],
  '/shield.js': ['../web/shield.js', 'text/javascript'],
  '/move.js': ['../web/move.js', 'text/javascript'],
  '/menus.js': ['../web/menus.js', 'text/javascript'],
  '/club.js': ['../web/club.js', 'text/javascript'],
  '/people.js': ['../web/people.js', 'text/javascript'],
  '/door.js': ['../web/door.js', 'text/javascript'],
  '/life.js': ['../web/life.js', 'text/javascript'],
  '/fun.js': ['../web/fun.js', 'text/javascript'],
  '/call.js': ['../web/call.js', 'text/javascript'],
  '/chat.js': ['../web/chat.js', 'text/javascript'],
  '/reply-swap.js': ['../web/reply-swap.js', 'text/javascript'],
  '/phone-tickets.js': ['../web/phone-tickets.js', 'text/javascript'],
  '/check-help.js': ['../web/check-help.js', 'text/javascript'],
  '/charts.js': ['../web/charts.js', 'text/javascript'],
  '/niches.js': ['niches.js', 'text/javascript'],
  '/text.js': ['../web/text.js', 'text/javascript'],
  '/emojis.js': ['emojis.js', 'text/javascript'],
  '/names.js': ['names.js', 'text/javascript'],
};
const NEEDED = ['ViewChannel', 'ManageChannels', 'ManageRoles', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'MentionEveryone', 'ReadMessageHistory', 'ManageMessages', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ManageGuild', 'Administrator'];

function loadKey(dataDir) {
  const file = path.join(dataDir, 'dashboard-key');
  if (fs.existsSync(file)) {
    const key = fs.readFileSync(file, 'utf8').trim();
    if (/^[0-9a-f]{48}$/.test(key)) return key;
  }
  const key = crypto.randomBytes(24).toString('hex');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(file, key, { mode: 0o600 });
  return key;
}

const sameKey = (a, b) => typeof a === 'string' && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

function describe(channel, store, style) {
  const everyone = channel.permissionOverwrites.cache.get(channel.guild.roles.everyone.id);
  const mine = channel.permissionsFor(channel.guild.members.me);
  const timer = store.get(channel.id);
  return {
    id: channel.id,
    fullName: channel.name,
    ...parseName(channel.name, style),
    type: TYPE_NAMES[channel.type],
    parentId: channel.parentId ?? null,
    topic: channel.topic ?? '',
    access: readAccess(channel),
    perms: readPerms(channel),
    slowmode: channel.rateLimitPerUser ?? 0, nsfw: channel.nsfw ?? false,
    ...(VOICE.has(channel.type) ? { userLimit: channel.userLimit ?? 0, bitrate: Math.round((channel.bitrate ?? 64_000) / 1000) } : {}),
    locked: everyone?.deny.has(P.SendMessages) ?? false,
    private: everyone?.deny.has(P.ViewChannel) ?? false,
    hidden: !mine?.has(P.ViewChannel),
    canPost: mine?.has([P.ViewChannel, P.SendMessages]) ?? false,
    expiresAt: timer?.expiresAt ?? null,
    ending: timer?.action ?? null,
  };
}

const cards = new Map(); // the last cards drawn for the dashboard
const PUBLIC_FILES = new Set(['/welcome', '/welcome.js', '/welcome-text.js', '/welcome.css', '/lighthouse.svg', '/scene.js', '/login', '/dev', '/tickets', '/faq', '/faq.js', '/faq-text.js', '/privacy', '/terms', '/legal.js', '/legal-text.js', '/login.js', '/lost.js', '/theme.js', '/share.png', '/style.css', '/fonts.css', '/icon.svg']);

// Full details of one server only; the others are just names to switch to.
function describeGuild(guild, by, ctx, invite, ownerIs) {
  const { store, settings, backups, support } = ctx;
  const all = [...guild.channels.cache.values()].filter((c) => c.type === ChannelType.GuildCategory || TYPE_NAMES[c.type]);
  const voice = (c) => (VOICE.has(c.type) ? 1 : 0);
  all.sort((a, b) => voice(a) - voice(b) || a.rawPosition - b.rawPosition || (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  const details = {
    members: guild.memberCount,
    access: invite(guild.id),
    desk: readDesk(settings, guild), menus: readMenus(settings, guild), ...describeLife(guild, ctx), ...describeLevels(guild, ctx), alerts: readAlerts(settings, guild), twitch: twitchReady(), tiktokAuto: tiktokReady(), tiktokLink: readLink(ctx, guild), news: readNews(settings, guild),
    tiktok: readTiktok(settings, guild), door: readDoor(settings, guild), welcome: readWelcome(settings, guild), lang: settings.data[guild.id]?.lang ?? 'auto', speaks: langOfGuild(guild),
    transcripts: readTranscripts(settings, guild), mail: readMail(settings, guild), forms: readForms(settings, guild),
    ...describeClub(guild, ctx), bots: otherBots(guild), rooms: readRooms(settings, guild), emptying: describeEmpty(guild, ctx),
    logs: readLogs(settings, guild), shield: readShield(settings, guild),
    logChannelId: settings.data[guild.id]?.logChannelId ?? null, tested: settings.data[guild.id]?.tested ?? null, beta: by.support ? null : readBeta(ctx, guild.id),
    owner: by.name, isOwner: by.id === guild.ownerId, ownerName: ownerIs, groups: readGroups(guild, settings, ownerIs),
    backups: backups?.list(guild.id) ?? [], job: backups?.job(guild.id) ?? null,
    support: support?.forGuild(guild) ?? null, guest: by.support === true, reach: by.reach ?? null, may: by.support ? Object.keys(actions).filter(by.may) : null,
    adopted: Boolean(settings.data[guild.id]?.adopted || settings.data[guild.id]?.niche), sorted: settings.data[guild.id]?.sorted === true, needed: NEEDED,
    community: guild.features.includes('COMMUNITY'),
    missing: NEEDED.filter((name) => !guild.members.me.permissions.has(P[name])),
    style: styleOf(guild, settings),
    maxBitrate: Math.floor((guild.maximumBitrate ?? 96_000) / 1000),
    level: guild.verificationLevel,
    paused: guild.incidentsData?.invitesDisabledUntil > new Date(),
    guard: readGuard(settings, guild.id),
    roles: describeRoles(guild, by),
    categories: all.filter((c) => c.type === ChannelType.GuildCategory).map((c) => ({ id: c.id, name: c.name, access: readAccess(c), perms: readPerms(c) })),
    channels: all.filter((c) => c.type !== ChannelType.GuildCategory).map((c) => describe(c, store, styleOf(guild, settings))),
  };
  return by.support ? cover(details, by.reach) : details;
}

function explain(error) {
  if (error instanceof UserError) return [400, { code: error.code, message: error.message }];
  if (error instanceof RateLimitError) return [429, { code: 'rate_limit', minutes: Math.max(1, Math.ceil(error.retryAfter / 60_000)) }];
  if (error.code === 50013 || error.code === 50001) return [403, { code: 'bot_permission' }];
  if (error.code === 10003) return [404, { code: 'gone' }];
  if (error.code === 50035) return [400, { code: 'rejected', message: error.message.slice(0, 500) }];
  console.error(error);
  return [500, { code: 'unknown' }];
}

// What the pages of the team can ask of its chat.
const CHAT = ['say', 'unsay', 'heard', 'shift', 'times', 'edit', 'react', 'pin', 'typing', 'setChannel', 'dropChannel'];

// A file from the team chat. Browsers ask for parts of audio and video.
function sendFile(req, res, file, missing) {
  if (!file) return missing();
  const [, a, b] = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  const part = Boolean(a || b); const start = a ? Number(a) : b ? Math.max(0, file.size - Number(b)) : 0; const end = a && b ? Math.min(Number(b), file.size - 1) : file.size - 1;
  const headers = {
    'Content-Type': file.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; sandbox",
    'Content-Disposition': `${file.inline ? 'inline' : 'attachment'}; filename="file"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
  };
  if (part && (start > end || start >= file.size)) { res.writeHead(416, { 'Content-Range': `bytes */${file.size}` }); return res.end(); }
  res.writeHead(part ? 206 : 200, { ...headers, 'Content-Length': end - start + 1, ...(part ? { 'Content-Range': `bytes ${start}-${end}/${file.size}` } : {}) });
  return fs.createReadStream(file.path, { start, end }).on('error', () => res.destroy()).pipe(res);
}

async function readBody(req, max = 65_536) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) throw new UserError('That is too long.', 'long_text');
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (body && typeof body === 'object' && !Array.isArray(body)) return body;
  } catch { /* handled below */ }
  throw new UserError('Bad request.');
}

// On the owner's computer the page needs the private key in its link. Online (publicUrl) it needs a sign-in by DM.
export async function startDashboard({ client, ctx, invite, dataDir, saveKey, updates, signIn = null, publicUrl = null, online = false, keepsData = true, port = Number(process.env.DASHBOARD_PORT) || 3210 }) {
  const key = online ? null : loadKey(dataDir);
  const { sessions, settings, serves, managers } = ctx;
  // On the owner's own computer there is no sign-in, so the page shows only the servers of the person who runs Haki.
  const local = (guild) => serves(guild) && managers.isOperator(guild.ownerId);
  // Support is a guest: it only gets in while the server allows it, and the server's own people always come first.
  const manager = async (guild, userId) => (online ? await managers.get(guild, userId) ?? ctx.support?.guest(guild, userId) ?? null : guild && local(guild) ? managers.get(guild, guild.ownerId) : null);
  const operator = (userId) => !online || managers.isOperator(userId);
  const { twoFactor } = ctx;
  // Starts a session, or a pending one that still needs the second code.
  const { logins } = ctx;
  const cookieFor = (name, session, pending) => `${name}=${session}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${pending ? 600 : 5_184_000}`;
  const enter = (userId, name, req) => {
    // Users who turned on two-factor type a second code. The team chooses one way in, and that is enough.
    const team = ctx.support?.onTeam(userId) ?? false; const second = !team && (twoFactor?.on(userId) ?? false);
    if (team) { twoFactor?.reopen(userId); ctx.devs?.note(userId, 'signin'); }
    return { second, cookie: cookieFor(name, sessions.create(userId, second, req.headers['user-agent']), second) };
  };
  // Discord lets only the bot's creator add it while "Public Bot" is off.
  let asked = 0;
  const openToAll = async () => {
    if (process.env.HAVI_PRIVATE) return false;
    if (client.application?.botPublic === false && Date.now() - asked > 60_000) { asked = Date.now(); await client.application.fetch().catch(() => {}); } // it may be on by now
    return client.application?.botPublic !== false;
  };
  const appDoor = online && logins && ctx.support ? new AppDoor(client, ctx) : null;
  let bound;
  const server = http.createServer(async (req, res) => {
    const send = (status, body, headers = {}) => {
      res.writeHead(status, {
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; font-src data:; connect-src 'self'; img-src 'self' https://cdn.discordapp.com; media-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
        ...(online ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}), ...headers,
      });
      res.end(body);
    };
    const page = (file, status = 200) => send(status, fs.readFileSync(path.join(here, file), 'utf8').replaceAll('{address}', publicUrl ?? ''), { 'Content-Type': 'text/html; charset=utf-8' });
    const lost = () => page('../web/lost.html', 404);
    const json = (status, body) => send(status, JSON.stringify(body), { 'Content-Type': 'application/json; charset=utf-8' });
    try {
      // The host checks this to see that Haki is running. It says nothing else.
      // Uptime checks and link previews ask for the headers only. Node leaves out the body by itself.
      if (online && req.method === 'HEAD' && !/^\/(?:api|auth)\//.test(req.url)) req.method = 'GET';
      if (online && req.method === 'GET' && req.url === '/health') return send(200, 'ok', { 'Content-Type': 'text/plain' });
      // For an outside service that watches Haki: also says no when Discord is out of reach.
      if (online && req.method === 'GET' && req.url === '/alive') return send(client.ws.status === 0 ? 200 : 503, client.ws.status === 0 ? 'ok' : 'away', { 'Content-Type': 'text/plain' });
      // Other websites must not be able to reach this page through the browser.
      const origins = online ? [publicUrl] : [`http://localhost:${bound}`, `http://127.0.0.1:${bound}`];
      if (!origins.some((o) => o && new URL(o).host === req.headers.host)) return send(403, 'Forbidden');
      const url = new URL(req.url, `http://${req.headers.host}`);
      if (appDoor && url.pathname.startsWith('/app/')) return await appDoor.handle(req, res, url, { json, readBody });
      const cookieName = online ? '__Host-havi' : `haven_${bound}`;
      const ours = origins.includes(req.headers.origin) && req.headers['content-type']?.startsWith('application/json');
      // The team's own way in. Whoever is signed in goes on at once.
      if (online && req.method === 'GET' && ['/dev', '/tickets'].includes(url.pathname) && sessions.user(req.headers.cookie?.split('; ').find((c) => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1))) return send(303, '', { Location: url.pathname === '/dev' ? '/?page=dev' : '/?page=support' });
      // Without a name, an address and a country these two pages would be worthless, so they wait for them.
      if (online && !ctx.legal && ['/privacy', '/terms'].includes(url.pathname)) return send(303, '', { Location: '/' });
      if (online && req.method === 'GET' && url.pathname === '/api/legal') return json(200, ctx.legal ?? {});
      if (online && req.method === 'GET' && PUBLIC_FILES.has(url.pathname)) {
        const [file, type] = FILES[url.pathname];
        if (type === 'text/html') return page(file);
        return send(200, fs.readFileSync(path.join(here, file)), { 'Content-Type': type === 'image/png' ? type : `${type}; charset=utf-8` });
      }
      if (online && req.method === 'GET' && url.pathname === '/robots.txt') return send(200, 'User-agent: *\nDisallow: /api/\nDisallow: /auth/\n', { 'Content-Type': 'text/plain; charset=utf-8' });
      if (online && req.method === 'GET' && url.pathname === '/favicon.ico') return send(303, '', { Location: '/icon.svg' });
      if (online && req.method === 'GET' && url.pathname === '/api/signin') return json(200, { discord: Boolean(signIn), legal: Boolean(ctx.legal), open: await openToAll() });
      // The public invite. Its address stays the same, so it can be shared anywhere.
      if (online && req.method === 'GET' && url.pathname === '/invite') return send(303, '', { Location: await openToAll() ? invite() : '/' });
      if (online && signIn && req.method === 'GET' && url.pathname === '/auth/start') {
        const state = crypto.randomBytes(24).toString('hex');
        const to = new URL('https://discord.com/oauth2/authorize');
        to.search = new URLSearchParams({ client_id: client.application.id, response_type: 'code', scope: 'identify', redirect_uri: `${publicUrl}/auth/callback`, state, prompt: 'none' });
        return send(303, '', { Location: to.href, 'Set-Cookie': `__Host-havi-state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600` });
      }
      if (online && signIn && req.method === 'GET' && url.pathname === '/auth/callback') {
        const state = req.headers.cookie?.split('; ').find((c) => c.startsWith('__Host-havi-state='))?.slice(18);
        const code = url.searchParams.get('code');
        const id = code && state && sameKey(url.searchParams.get('state'), state) ? await signIn(code, `${publicUrl}/auth/callback`).catch((e) => { console.error('Discord sign-in failed:', e.message); return null; }) : null;
        if (!id) return send(303, '', { Location: '/login?failed=1' });
        const { second, cookie: started } = enter(id, cookieName, req);
        return send(303, '', { Location: second ? '/login?second=1' : '/', 'Set-Cookie': [started, '__Host-havi-state=; Secure; Path=/; Max-Age=0'] });
      }
      if (online && req.method === 'POST' && url.pathname === '/api/login') {
        if (!ours) return send(403, 'Forbidden');
        const id = sessions.redeem((await readBody(req)).token);
        if (!id) return json(401, { code: 'link' });
        const { second, cookie: started } = enter(id, cookieName, req);
        return send(200, JSON.stringify({ ok: true, second }), { 'Content-Type': 'application/json', 'Set-Cookie': started });
      }
      // The team's sign-in: a login name, then a code by Discord DM. The answer never tells whether the name exists.
      if (online && logins && req.method === 'POST' && url.pathname === '/api/devcode') {
        if (!ours) return send(403, 'Forbidden');
        const { ask, userId: to, code } = logins.begin((await readBody(req)).login, (id) => ctx.support.onTeam(id));
        if (to) ctx.support.sendCode(to, code).then((arrived) => logins.told(ask, arrived)).catch((e) => console.error('Could not send a sign-in code:', e.message));
        return json(200, { ok: true, ask });
      }
      if (online && logins && req.method === 'POST' && url.pathname === '/api/devlogin') {
        if (!ours) return send(403, 'Forbidden');
        const body = await readBody(req);
        const id = logins.finish(body.ask, body.code);
        if (!ctx.support.onTeam(id)) throw new UserError('That code is over. Ask for a new one.', 'code_over');
        const { second, cookie: started } = enter(id, cookieName, req);
        return send(200, JSON.stringify({ ok: true, second }), { 'Content-Type': 'application/json', 'Set-Cookie': started });
      }
      // Or the login name with a code from their authenticator app. Every refusal looks the same.
      if (online && logins && twoFactor && req.method === 'POST' && url.pathname === '/api/devapp') {
        if (!ours) return send(403, 'Forbidden');
        const body = await readBody(req); const id = logins.find(body.login);
        if (!id || !ctx.support.onTeam(id) || !twoFactor.opens(id, body.code)) throw new UserError('That login and code don\'t go together.', 'wrong_app');
        return send(200, '{"ok":true}', { 'Content-Type': 'application/json', 'Set-Cookie': enter(id, cookieName, req).cookie });
      }
      if (!online && req.method === 'GET' && url.pathname === '/' && sameKey(url.searchParams.get('key'), key)) {
        return send(303, '', { Location: '/', 'Set-Cookie': `${cookieName}=${key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000` });
      }
      const cookie = req.headers.cookie?.split('; ').find((c) => c.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
      if (online && twoFactor && req.method === 'POST' && url.pathname === '/api/second') {
        if (!ours) return send(403, 'Forbidden');
        const id = sessions.pending(cookie);
        if (!id) return json(401, { code: 'session' });
        twoFactor.check(id, (await readBody(req)).code);
        sessions.drop(cookie); // a new one, so the old value is worth nothing
        twoFactor.keep(id);
        return send(200, '{"ok":true}', { 'Content-Type': 'application/json', 'Set-Cookie': cookieFor(cookieName, sessions.create(id, false, req.headers['user-agent'])) });
      }
      const userId = online ? sessions.user(cookie) : null;
      if (online && !userId) {
        if (req.method === 'GET' && url.pathname === '/') return page(FILES['/welcome'][0]);
        // A file of the dashboard needs a sign-in. Any other address doesn't exist.
        if (req.method === 'GET' && !/^\/(?:api|auth)\//.test(url.pathname) && !Object.hasOwn(FILES, url.pathname)) return lost();
        return json(401, { code: 'session' });
      }
      // Back from TikTok, where someone allowed Haki to see their videos.
      if (online && req.method === 'GET' && url.pathname === '/auth/tiktok') {
        const guild = client.guilds.cache.get(takeLink(url.searchParams.get('state'), userId)); const code = url.searchParams.get('code'); const by = guild && await manager(guild, userId);
        const linked = by && !by.support && code ? await finishLink(guild, code, ctx).then(() => true, (e) => { console.error('Could not connect TikTok:', e.message); return false; }) : false;
        return send(303, '', { Location: `/?page=social&tiktok=${linked ? 'yes' : 'no'}${guild ? `&server=${guild.id}` : ''}` });
      }
      if (!online && !sameKey(cookie, key)) {
        return send(401, /^fr/i.test(req.headers['accept-language'] ?? '') ? 'Ouvre le tableau de bord avec le lien affiché dans la fenêtre de Haki.' : 'Open the dashboard with the link shown in the bot window.', { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      if (req.method === 'GET' && Object.hasOwn(FILES, url.pathname)) {
        const [file, type] = FILES[url.pathname];
        return send(200, fs.readFileSync(path.join(here, file)), { 'Content-Type': `${type}; charset=utf-8` });
      }
      if (req.method === 'GET' && url.pathname === '/api/state') {
        if (online && sessions.visit(cookie)) res.setHeader('Set-Cookie', cookieFor(cookieName, cookie));
        if (ctx.team && online && ctx.support.isDev(userId)) ctx.team.here(userId);
        const own = online ? await managers.guilds(userId) : null;
        const list = online ? [...own, ...(ctx.support?.guests(userId) ?? []).filter((g) => !own.includes(g))] : [...client.guilds.cache.values()].filter(local);
        const chosen = list.find((g) => g.id === url.searchParams.get('guild')) ?? list[0];
        const by = chosen && await manager(chosen, userId);
        if (by?.support) ctx.devs?.note(userId, 'opened', chosen.name);
        const ownerIs = by ? await ownerName(chosen) : null;
        return json(200, {
          paused: allOff(), assistant: ctx.assistant.ready, operator: operator(userId), legal: online && Boolean(ctx.legal), joins: ctx.seesJoins === true, reads: ctx.seesMessages === true, statuses: ctx.seesStatuses === true,
          bot: { name: client.user.username, avatar: client.user.displayAvatarURL({ size: 64, extension: 'png' }) },
          two: twoFactor && online ? twoFactor.status(userId) : null, address: ctx.support?.onTeam(userId) && online ? publicUrl : null, team: ctx.support?.onTeam(userId) && online ? { boss: operator(userId), servers: ctx.support.can(userId, 'servers'), status: ctx.support.can(userId, 'status'), ai: ctx.assistant.ready && ctx.support.can(userId, 'ai'), lead: ctx.support.isLead(userId), level: ctx.support.levelOf(userId), unread: ctx.team.unread(userId), login: logins?.get(userId)?.login ?? null, ...((x) => ({ name: x.name, title: x.title }))(ctx.support.staff({ id: userId, name: client.users.cache?.get(userId)?.displayName ?? client.users.cache?.get(userId)?.username })), first: ctx.support.person(userId)?.first ?? '', surname: ctx.support.person(userId)?.surname ?? '' } : null,
          notices: ctx.feed && online ? ctx.feed.list(userId, ctx.support?.isDev(userId) ?? false) : null, news: online ? { en: notesOf(), fr: notesOf({ lang: 'fr' }) } : null,
          help: ctx.support ? { unread: ctx.support.unread(userId) } : null,
          invite: invite(), ping: client.ws.ping >= 0 ? Math.round(client.ws.ping) : null,
          guilds: list.map((g) => ({ id: g.id, name: g.name, icon: g.iconURL({ size: 64, extension: 'png' }), mine: !own || own.includes(g), ...(!own || own.includes(g) ? { members: g.memberCount } : {}), ...(by && g === chosen ? describeGuild(g, by, ctx, invite, ownerIs) : {}) })),
          selected: by ? chosen.id : null, version: updates.version, updates: updates.on, online, keepsData, zone: settings.data._zones?.[userId ?? 'local'] ?? null, lang: settings.data._langs?.[userId ?? 'local'] ?? null,
        });
      }
      const safety = req.method === 'GET' && url.pathname.match(/^\/api\/guilds\/(\d+)\/safety$/);
      if (safety) {
        const guild = client.guilds.cache.get(safety[1]); const by = guild && await manager(guild, userId);
        if (!by) return json(404, { code: 'gone' });
        if (by.support && by.reach !== 'full') return json(403, { code: 'reach' });
        const cases = ctx.cases.data.filter((c) => c.guildId === guild.id).slice(-100).reverse();
        const automod = await getAutomod(guild).catch((error) => (explain(error)[1].code === 'bot_permission' ? null : Promise.reject(error)));
        return json(200, { cases, automod });
      }
      // The cards as Discord would show them, with the face of whoever looks.
      const drawn = req.method === 'GET' && url.pathname.match(/^\/api\/guilds\/(\d+)\/card\/(level|welcome)$/);
      if (drawn) {
        const guild = client.guilds.cache.get(drawn[1]); const by = guild && await manager(guild, userId);
        if (!by) return json(404, { code: 'gone' });
        const member = by.member ?? { id: by.id, displayName: by.name }; const made = `${drawn[2]} ${guild.id} ${by.id} ${langOfGuild(guild)} ${guild.memberCount}`;
        const old = cards.get(made); const data = old?.until > Date.now() ? old.data : await (drawn[2] === 'level' ? rankCard(guild, member, { level: 5, rest: 240, next: 475, place: 1 }) : welcomeCard(guild, member));
        if (!data) return json(404, { code: 'gone' });
        if (cards.size > 200) cards.clear(); if (data !== old?.data) cards.set(made, { data, until: Date.now() + 10 * 60_000 });
        return send(200, data, { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=600' });
      }
      const download = req.method === 'GET' && url.pathname.match(/^\/api\/guilds\/(\d+)\/backups\/([0-9a-f]{16})$/);
      if (download) {
        const guild = client.guilds.cache.get(download[1]); const by = guild && await manager(guild, userId);
        if (!by) return json(404, { code: 'gone' });
        if (by.support && by.reach !== 'full') return json(403, { code: 'reach' });
        const { data, at } = ctx.backups.get(guild.id, download[2]);
        return send(200, JSON.stringify(data), { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="haki-backup-${new Date(at).toISOString().slice(0, 16).replace(/[T:]/g, '-')}.json"` });
      }
      if (online && twoFactor && req.method === 'POST' && url.pathname.startsWith('/api/two/')) {
        if (!ours) return send(403, 'Forbidden');
        const { code } = await readBody(req);
        switch (url.pathname.slice('/api/two/'.length)) {
          case 'start': return json(200, twoFactor.start(userId, await client.users.fetch(userId).then((u) => u.username, () => 'Discord')));
          case 'finish': {
            const codes = twoFactor.finish(userId, code);
            sessions.signOut(userId); // other devices sign in again, with a code
            return send(200, JSON.stringify({ ok: true, codes }), { 'Content-Type': 'application/json', 'Set-Cookie': cookieFor(cookieName, sessions.create(userId, false, req.headers['user-agent'])) });
          }
          case 'codes': return json(200, { ok: true, codes: twoFactor.renew(userId, code) });
          case 'off': twoFactor.off(userId, code); return json(200, { ok: true });
          case 'keep': twoFactor.keep(userId); return json(200, { ok: true });
          default: return send(404, 'Not found');
        }
      }
      if (req.method === 'POST' && url.pathname === '/api/zone') {
        if (!ours) return send(403, 'Forbidden');
        const { zone, lang } = await readBody(req);
        setUserLang(userId ?? 'local', lang);
        try { new Intl.DateTimeFormat('en', { timeZone: String(zone) }); } catch { throw new UserError('Unknown time zone.'); }
        settings.data._zones = { ...settings.data._zones, [userId ?? 'local']: String(zone) };
        settings.save();
        return json(200, { ok: true });
      }
      if (ctx.feed && online && req.method === 'POST' && url.pathname === '/api/notices/read') {
        if (!ours) return send(403, 'Forbidden');
        const { id, kind } = await readBody(req);
        ctx.feed.read(userId, { ...(id === undefined ? {} : { id }), ...(kind === undefined ? {} : { kind }) });
        return json(200, { ok: true });
      }
      if (online && req.method === 'POST' && url.pathname === '/api/signout') {
        if (!ours) return send(403, 'Forbidden');
        sessions.drop(cookie);
        return send(200, '{"ok":true}', { 'Content-Type': 'application/json', 'Set-Cookie': `${cookieName}=; Secure; Path=/; Max-Age=0` });
      }
      // Where this person is signed in, and a way to end it from here.
      if (online && req.method === 'GET' && url.pathname === '/api/sessions') return json(200, { list: sessions.list(userId, cookie) });
      if (online && req.method === 'POST' && url.pathname === '/api/sessions') {
        if (!ours) return send(403, 'Forbidden');
        const { id } = await readBody(req);
        if (id !== undefined && !/^[0-9a-f]{16}$/.test(id)) throw new UserError('Bad request.');
        sessions.end(userId, cookie, id ?? null);
        return json(200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/key') {
        if (!ours) return send(403, 'Forbidden');
        if (!operator(userId)) return send(403, 'Forbidden');
        const { key: apiKey } = await readBody(req);
        if (apiKey) await checkKey(apiKey);
        saveKey(apiKey || null);
        return json(200, { ok: true });
      }
      if (req.method === 'POST' && url.pathname === '/api/update') {
        if (!ours) return send(403, 'Forbidden');
        if (!operator(userId)) return send(403, 'Forbidden');
        try { return json(200, { version: await updates.check() }); } catch (error) {
          console.error('Could not check for updates:', error.message);
          throw new UserError('Could not check for updates.', 'update');
        }
      }
      if (ctx.support && url.pathname.startsWith('/api/support')) {
        const { support } = ctx;
        const own = await managers.guilds(userId);
        if (req.method === 'GET' && url.pathname === '/api/support' && support.isDev(userId)) await support.learn();
        if (req.method === 'GET' && url.pathname === '/api/support') return json(200, { tickets: support.listFor(userId), dev: support.isDev(userId), ...(support.isDev(userId) ? support.tools(userId) : {}), ai: ctx.assistant.ready, ...(support.isDev(userId) ? { ...ctx.team.chat(userId, url.searchParams.get('room') ?? 'team', Number(url.searchParams.get('at')) || null), channels: ctx.team.channels(userId), ticketRooms: ctx.team.ticketRooms(userId), people: ctx.team.people(userId), auto: ctx.team.data.auto, calls: ctx.team.calls.list(userId) } : { chat: null }), reviews: support.can(userId, 'servers') || support.isLead(userId) ? support.reviews(userId) : null, lessons: support.isDev(userId) ? support.lessons() : null, me: support.isBoss(userId) ? support.profile({ id: userId, name: own[0] ? (await managers.get(own[0], userId))?.name : await client.users.fetch(userId).then((u) => u.username, () => '') }) : null, servers: support.can(userId, 'servers') ? support.servers(new Set(own.map((g) => g.id)), userId) : null, devs: support.isBoss(userId) && ctx.devs ? { codes: (logins?.waiting() ?? []).filter((x) => x.userId !== userId).map(({ userId: id, ...x }) => ({ ...x, name: support.staff({ id }).name })), list: ctx.devs.list(), log: ctx.devs.log(), possible: ctx.devs.keepsData, jobs: JOBS } : null, health: support.can(userId, 'status') ? ctx.health?.read(client, { version: updates.version, signIn: Boolean(signIn), open: await openToAll() }) ?? null : null });
        const what = url.pathname.slice('/api/support/'.length);
        if (req.method === 'GET' && /^file\/[0-9a-f]{32}$/.test(what)) return sendFile(req, res, ctx.team.open(userId, what.slice(5)), () => json(404, { code: 'no_file' }));
        if (req.method === 'GET' && what === 'find') return json(200, ctx.team.search(userId, url.searchParams.get('q')));
        if (req.method === 'POST' && what === 'upload') {
          if (!origins.includes(req.headers.origin) || req.headers['content-type'] !== 'application/octet-stream') return send(403, 'Forbidden');
          return json(200, { ok: true, file: await ctx.team.upload({ id: userId }, url.searchParams.get('name'), req) });
        }
        // Calls: a line that stays open for each page, and what the page answers.
        if (req.method === 'GET' && what === 'live') {
          if (!support.isDev(userId)) return send(403, 'Forbidden');
          return ctx.team.calls.listen(userId, url.searchParams.get('conn'), res, () => sessions.user(cookie) === userId && support.isDev(userId));
        }
        if (req.method === 'POST' && what === 'call') {
          if (!ours) return send(403, 'Forbidden');
          return json(200, { ok: true, ...ctx.team.calls.act({ id: userId, name: support.isBoss(userId) ? await client.users.fetch(userId).then((u) => u.username, () => '') : '' }, await readBody(req)) });
        }
        if (req.method === 'POST' && what === 'auto') {
          if (!ours || !support.isBoss(userId)) return send(403, 'Forbidden');
          const { on } = await readBody(req); ctx.team.setAuto(on); ctx.devs?.note(userId, 'auto', on === true ? 'on' : 'off');
          return json(200, { ok: true });
        }
        // The full history says how Haki was made, so devs don't get it either.
        if (req.method === 'GET' && what === 'updates') return support.isBoss(userId) ? json(200, { version: updates.version, list: HISTORY }) : send(403, 'Forbidden');
        if (req.method === 'GET' && what === 'history') return support.isBoss(userId) ? json(200, { list: ctx.activity?.list() ?? [] }) : send(403, 'Forbidden');
        if (req.method === 'GET' && what === 'growth') return support.isBoss(userId) ? json(200, ctx.growth?.read() ?? {}) : send(403, 'Forbidden');
        // Switches and alerts. Only for the person who runs Haki.
        if (req.method === 'POST' && ['switch', 'watch', 'watchtest', 'askwhy'].includes(what)) {
          if (!ours || !support.isBoss(userId)) return send(403, 'Forbidden');
          const body = await readBody(req); const note = (kind, detail) => ctx.devs?.note(userId, kind, detail);
          if (what === 'watchtest') return json(200, { ok: true, told: await tellAlert(support, 'test') });
          if (what === 'switch') { setSwitch(body, support.staff({ id: userId }).name); note(body.on === true ? 'switch_on' : 'switch_off', body.feature); }
          if (what === 'watch') { ctx.watch?.set(body); note('alerts'); }
          if (what === 'askwhy') { ctx.growth?.setAsk(body.on); note('askwhy', body.on === true ? 'on' : 'off'); }
          return json(200, { ok: true });
        }
        if (req.method === 'POST' && what === 'clearerrors') {
          if (!ours || !support.isBoss(userId)) return send(403, 'Forbidden');
          ctx.health?.clear(); ctx.devs?.note(userId, 'cleared');
          return json(200, { ok: true });
        }
        if (req.method === 'POST' && ctx.devs && ['devadd', 'devchange', 'devremove', 'devreset'].includes(what)) {
          if (!ours || !support.isBoss(userId)) return send(403, 'Forbidden');
          const body = await readBody(req);
          if (what === 'devadd') {
            const { id, name } = await ctx.devs.add(body);
            return json(200, { ok: true, name, told: await support.sendLogin(id, name, { lang: body.lang, welcome: true }) });
          }
          if (what === 'devreset') {
            const dev = ctx.devs.get(body.id);
            if (!dev) throw new UserError('That person is no longer a dev.', 'gone');
            ctx.devs.note(body.id, 'reset'); sessions.signOut(String(body.id)); logins.forget(String(body.id)); if (twoFactor?.on(String(body.id))) twoFactor.drop(String(body.id)); // the app opens the portal by itself, so it goes too
            return json(200, { ok: true, name: dev.name, told: await support.sendLogin(String(body.id), dev.name, { lang: body.lang }) });
          }
          ctx.devs[what === 'devchange' ? 'change' : 'remove'](body);
          if (!ctx.devs.can(body.id, 'servers')) support.endFor(String(body.id));
          ctx.team.calls.tidy();
          if (what === 'devremove') { ctx.portal.leave(String(body.id)); ctx.team.leave(String(body.id)); logins.remove(String(body.id)); sessions.signOut(String(body.id)); }
          return json(200, { ok: true });
        }
        if (req.method === 'POST' && ['open', 'reply', 'status', 'see', 'ask', 'leave', 'escalate', 'suggest', 'profile', 'naming', ...CHAT, 'assign', 'review', 'rate', 'beta', 'saveReply', 'deleteReply', 'addNote', 'deleteNote', 'train'].includes(what)) {
          if (!ours) return send(403, 'Forbidden');
          const body = await readBody(req);
          const at = own.find((g) => g.id === body.guildId) ?? own[0] ?? null;
          const user = { id: userId, name: (at && (await managers.get(at, userId))?.name) || await client.users.fetch(userId).then((u) => u.username, () => '?') };
          if (what === 'profile') {
            if (!support.isBoss(userId)) return send(403, 'Forbidden');
            support.setProfile(user, body);
            return json(200, { ok: true });
          }
          if (what === 'leave') {
            const guild = client.guilds.cache.get(String(body.guildId)); const by = support.guest(guild, userId);
            if (by) await support.end(guild, by);
            return json(200, { ok: true });
          }
          if (['saveReply', 'deleteReply', 'addNote', 'deleteNote', 'train'].includes(what)) return json(200, { ok: true, ...ctx.portal[what](user, body) });
          if (what === 'beta') return json(200, { ok: true, ...support.setBeta(user, body) });
          if (CHAT.includes(what)) return json(200, { ok: true, ...ctx.team[what === 'shift' ? 'setShift' : what](user, body) });
          return json(200, { ok: true, ...(what === 'open' ? await support.open(user, own.find((g) => g.id === body.guildId) ?? null, body) : await support[what](user, body)) });
        }
        return send(404, 'Not found');
      }
      const match = url.pathname.match(/^\/api\/guilds\/(\d+)\/([a-z]+)$/);
      if (req.method === 'POST' && match && Object.hasOwn(actions, match[2])) {
        if (!ours) return send(403, 'Forbidden');
        const guild = client.guilds.cache.get(match[1]);
        const by = guild && await manager(guild, userId);
        if (!by) return json(404, { code: 'gone' });
        const body = await readBody(req, match[2] === 'backupadd' ? 3_000_000 : undefined);
        if (by.support) checkAction(by.reach, match[2], body, guild);
        const target = by.support && (guild.channels.cache.get(body.channelId) ?? guild.roles.cache.get(body.roleId))?.name;
        const result = await actions[match[2]](guild, body, { ...ctx, by });
        if (!by.support) ctx.growth?.useAction(match[2]);
        if (by.support) ctx.support.note(guild, match[2], result?.userName ?? result?.name ?? target ?? body.name, by);
        if (!READS.has(match[2])) ctx.backups?.touch(guild);
        return json(200, { ok: true, ...result });
      }
      return online && req.method === 'GET' && !url.pathname.startsWith('/api/') ? lost() : send(404, 'Not found');
    } catch (error) {
      const [status, body] = explain(error);
      return json(status, body);
    }
  });
  for (let attempt = 0; ; attempt += 1) {
    try {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port === 0 ? 0 : port + attempt, online ? '0.0.0.0' : '127.0.0.1', () => { server.off('error', reject); resolve(); });
      });
      break;
    } catch (error) {
      if (!['EADDRINUSE', 'EACCES'].includes(error.code) || online || attempt >= 9) throw error;
    }
  }
  bound = server.address().port;
  startDashboard.server = server;
  return online ? publicUrl : `http://localhost:${bound}/?key=${key}`;
}

export function openInBrowser(url) {
  const [command, args] = process.platform === 'win32' ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(command, args, { stdio: 'ignore', detached: true });
  child.on('error', () => {}); // the link is printed as well
  child.unref();
}
