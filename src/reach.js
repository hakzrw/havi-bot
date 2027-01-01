// How far someone from the Haki team can reach into a server that let them in: look, set up, or everything an admin can do.
import { PermissionFlagsBits as P } from 'discord.js';
import { DANGER } from './door.js';
import { UserError } from './names.js';

export const REACH = ['basic', 'senior', 'full'];
export const rank = (level) => REACH.indexOf(level);
export const lower = (a, b) => (rank(a) < rank(b) ? a : b);
export const checkReach = (level) => { if (!REACH.includes(level)) throw new UserError('Pick a level from the list.'); return level; };

// Support can never do these. Only the server's own people can.
export const NOT_SUPPORT = new Set(['restore', 'rebuild', 'backupdelete', 'allow', 'refuse', 'endsupport', 'tiktoklink', 'levelsreset', 'empty', 'emptyplan', 'betatry']);
// Everything that is not in this list needs the highest level.
const SENIOR = new Set(['create', 'edit', 'lock', 'unlock', 'timer', 'keep', 'category', 'catedit', 'access', 'perms', 'names', 'style', 'rolesave', 'groups', 'language', 'template', 'backup',
  'door', 'rules', 'welcome', 'desk', 'transcripts', 'mail', 'pollend', 'pollforget', 'ideas', 'stars', 'rooms', 'formsave', 'formdelete', 'menusave', 'menudelete', 'birthdays', 'giveaway', 'giveawayend', 'giveawayredraw', 'giveawaydelete', 'levels', 'coins', 'news', 'logs', 'alertsave', 'alertdelete', 'tiktoksave', 'invites', 'invitemake']);
export const allows = (level, action) => !NOT_SUPPORT.has(action) && (level === 'full' || (level === 'senior' && SENIOR.has(action)));

const no = () => new UserError('Your access to this server does not include that.', 'reach');
// Stops what the level does not include, also when it hides inside an allowed action.
export function checkAction(level, action, body, guild) {
  if (NOT_SUPPORT.has(action)) throw new UserError('Only the people of that server can do that.', 'support_no');
  if (!allows(level, action)) throw no();
  if (level === 'full') return;
  if (['create', 'timer'].includes(action) && body.ending === 'delete') throw no(); // it would delete the channel later
  if (action === 'rolesave') {
    const power = (bits) => bits & (DANGER | P.ManageEvents | P.ManageGuildExpressions | P.ViewGuildInsights | P.ViewCreatorMonetizationAnalytics);
    const asked = (Array.isArray(body.permissions) ? body.permissions : []).reduce((all, p) => all | (Object.hasOwn(P, p) ? P[p] : 0n), 0n);
    if (power(asked) || power(guild.roles.cache.get(String(body.roleId))?.permissions.bitfield ?? 0n)) throw no();
  }
}

// What the state of a server leaves out for this level: details about its members, and messages that are not posted yet.
export function cover(details, level) {
  if (level === 'full') return details;
  const none = (part) => ({ ...part, list: [], top: [] });
  return {
    ...details, birthday: none(details.birthday), invites: none(details.invites), levels: none(details.levels), coins: none(details.coins),
    giveaways: details.giveaways.map((g) => ({ ...g, won: [] })), scheduled: [], backups: details.backups.slice(0, 1).map(({ by, ...b }) => b),
  };
}
