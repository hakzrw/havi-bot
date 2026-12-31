// Turns one feature off on every server at once, while the rest of Haki goes on. Nobody loses a setting.
import { UserError } from './names.js';

// What each feature owns: buttons and commands on Discord, and actions of the dashboard.
export const FEATURES = {
  door: { kinds: ['door'], actions: ['door'] },
  welcome: { kinds: [], actions: ['welcome'] },
  desk: { kinds: ['tkt', '/ticket'], actions: ['desk', 'transcripts'] },
  mail: { kinds: ['mail', '/modmail'], actions: ['mail'] },
  forms: { kinds: ['app'], actions: ['formsave', 'formdelete'] },
  menus: { kinds: ['rm'], actions: ['menusave', 'menudelete'] },
  ideas: { kinds: ['idea', '/suggest'], actions: ['ideas'] },
  polls: { kinds: ['/poll'], actions: ['poll', 'pollend', 'pollforget'] },
  stars: { kinds: [], actions: ['stars'] },
  rooms: { kinds: ['room'], actions: ['rooms'] },
  birthdays: { kinds: ['/birthday'], actions: ['birthdays', 'birthdayadd', 'birthdayremove'] },
  giveaways: { kinds: ['gw'], actions: ['giveaway', 'giveawayend', 'giveawayredraw', 'giveawaydelete'] },
  levels: { kinds: ['/rank', '/top'], actions: ['levels', 'levelsreset'] },
  coins: { kinds: ['buy', '/daily', '/balance', '/shop', '/pay'], actions: ['coins', 'coinsgive'] },
  invites: { kinds: ['/invites'], actions: ['invites'] },
  schedule: { kinds: [], actions: ['schedule', 'scheduledelete'] },
  social: { kinds: [], actions: ['alertsave', 'alertdelete', 'tiktok', 'tiktoksave', 'tiktoklink'] },
  guard: { kinds: [], actions: ['guard', 'secure'] },
  shield: { kinds: ['shd'], actions: ['shield'] },
  logs: { kinds: [], actions: ['logs'] },
  feedback: { kinds: ['/feedback'], actions: [] },
};
export const featureOf = (kind) => Object.keys(FEATURES).find((f) => FEATURES[f].kinds.includes(kind)) ?? null;
export const featureOfAction = (action) => Object.keys(FEATURES).find((f) => FEATURES[f].actions.includes(action)) ?? null;

export const PAUSED = 'This feature is taking a short break while we repair it. Your settings are safe. Try again later.';

let file = null;
export const useSwitches = (x) => { file = x; };
export const isOff = (feature) => Boolean(feature && file && Object.hasOwn(file.data.off ?? {}, feature));
export const allOff = () => Object.keys(file?.data.off ?? {});
export function setSwitch({ feature, on, why }, by) {
  if (!Object.hasOwn(FEATURES, String(feature))) throw new UserError('Unknown choice.');
  const { [feature]: _, ...rest } = file.data.off ?? {};
  file.data.off = on === true ? rest : { ...rest, [feature]: { at: Date.now(), by, why: String(why ?? '').trim().slice(0, 200) } };
  file.save();
}
export const readSwitches = () => Object.keys(FEATURES).map((id) => ({ id, off: file?.data.off?.[id] ?? null }));
export const stopIfOff = (feature) => { if (isOff(feature)) throw new UserError(PAUSED, 'paused'); };
