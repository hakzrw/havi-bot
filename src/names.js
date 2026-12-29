// Channel names. Each server picks one of the styles below, or its own format: { before, between, after, emoji },
// for example { before: '「', between: '」', after: '', emoji: true } for 「🎬」movies.
// Connected styles also have a first and a last symbol, so the channels of a category look joined: ╭ ├ ├ ╰.
// The dashboard page uses this file too.
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;

// Until 3.21 the bot had another name. Rules, messages and files from then still carry it.
export const OLD_NAME = 'Havi';
export const oldName = (text) => text.replaceAll('Haki', OLD_NAME);

export class UserError extends Error {
  constructor(message, code = 'invalid') {
    super(message);
    this.code = code;
  }
}

export function checkEmoji(input) {
  const emoji = input.trim();
  if (/^<a?:\w+:\d+>$/.test(emoji)) {
    throw new UserError('Discord does not allow custom server emojis in channel names. Please pick a standard emoji.', 'custom_emoji');
  }
  const count = [...new Intl.Segmenter().segment(emoji)].length;
  if (count !== 1 || !EMOJI.test(emoji)) throw new UserError('Please give exactly one emoji, for example 🎂.', 'one_emoji');
  return emoji;
}

const joined = (first, before, last, between = '・') => ({ first, before, last, between, after: '', emoji: true });
const same = (before, between, emoji = true) => ({ before, between, after: '', emoji });
const PARTS = {
  curved: joined('╭・', '├・', '╰・'),
  square: joined('┌・', '├・', '└・'),
  bold: joined('┏・', '┣・', '┗・'),
  double: joined('╔・', '╠・', '╚・'),
  corner: joined('╭「', '├「', '╰「', '」'),
  arrow: joined('╭➤', '├➤', '╰➤'),
  dotted: joined('╭┈', '┊┈', '╰┈'),
  stars: joined('✦・', '⋆・', '✧・'),
  haven: same('├・', '・'),
  petals: same('꒰', '꒱・'),
  simple: same('', '・'),
  plain: same('', '', false),
};
export const STYLES = Object.keys(PARTS);
export const isJoined = (style) => (PARTS[style] ?? style).first !== undefined;
export const usesEmoji = (style) => (PARTS[style] ?? style).emoji;

// The server's own text, as it can appear in a channel name. Discord writes text channel names in lowercase, with dashes and without most ASCII signs.
function ownText(value, voice) {
  if (voice) return value;
  return value.toLowerCase().replace(/\|/g, '│').replace(/\s+/g, '-').replace(/[!-,./:-@[-^`{}~]/g, '').replace(/-{2,}/g, '-');
}

// Checks a format that somebody typed.
export function checkStyle(style) {
  if (typeof style === 'string' && STYLES.includes(style)) return style;
  const { before, between, after, emoji, first, last } = style ?? {};
  const ends = first !== undefined || last !== undefined ? { first, last } : {};
  const parts = [before, between, after, ...Object.values(ends)];
  if (typeof emoji !== 'boolean' || parts.some((p) => typeof p !== 'string')) throw new UserError('Unknown style.');
  if (parts.some((p) => p.length > 20 || /[\p{Cc}\u200b\u2028\u2029]/u.test(p))) throw new UserError('Keep each part to 20 characters or fewer.', 'long_style');
  return { before, between: emoji ? between : '', after, emoji, ...ends };
}

function parseOwn(full, { before, between, after, emoji }) {
  if (!before && !between && !after && !emoji) return null;
  if (full.length <= before.length + after.length || !full.startsWith(before) || !full.endsWith(after)) return null;
  const inner = full.slice(before.length, full.length - after.length);
  if (!emoji) return { emoji: null, name: inner };
  const [first] = new Intl.Segmenter().segment(inner);
  const name = inner.slice(first.segment.length + between.length);
  return name && EMOJI.test(first.segment) && inner.startsWith(between, first.segment.length) ? { emoji: first.segment, name } : null;
}

// Reads a name that was made with this exact style, or returns null.
function parseStyle(full, style) {
  const parts = PARTS[style] ?? style;
  for (const voice of [true, false]) { // the exact text first
    for (const before of new Set([parts.before, parts.first ?? parts.before, parts.last ?? parts.before])) {
      const found = parseOwn(full, { emoji: parts.emoji, before: ownText(before, voice), between: ownText(parts.between, voice), after: ownText(parts.after, voice) });
      if (found) return found;
    }
  }
  return null;
}

// Splits a channel name into its emoji and its plain name. It also understands names made by hand or before the server changed its style.
export function parseName(full, style = 'haven') {
  const own = parseStyle(full, style);
  if (own) return own;
  // Skip decoration such as ╭・ or 「, then read the emoji and what separates it from the name.
  let at = 0;
  for (const { segment } of new Intl.Segmenter().segment(full)) {
    if (EMOJI.test(segment)) {
      const name = full.slice(at + segment.length).replace(/^[^\p{L}\p{N}]+/u, '');
      if (name) return { emoji: segment, name };
      break;
    }
    if (/[\p{L}\p{N}]/u.test(segment)) break;
    at += segment.length;
  }
  const lines = full.match(/^[\u2500-\u257f][^\p{L}\p{N}]*(.+)$/u);
  if (lines) return { emoji: null, name: lines[1] };
  const match = full.match(/^([^\p{L}\p{N}]+?)・(.+)$/u);
  return match ? { emoji: match[1], name: match[2] } : { emoji: null, name: full };
}

function compose(parts, emoji, name, voice, place) {
  const own = (text) => ownText(text, voice);
  return `${own(parts[place] ?? parts.before)}${emoji}${own(parts.between)}${name}${own(parts.after)}`.trim();
}

// Voice channels may keep capitals and spaces, except in the haven style. The place is first, middle or last in the category.
export function formatName(emojiInput, nameInput, style = 'haven', voice = false, place = 'middle') {
  const parts = PARTS[style] ?? style;
  const emoji = parts.emoji ? checkEmoji(emojiInput) : '';
  const bare = parseName(nameInput.trim(), style).name;
  const name = voice && style !== 'haven' ? bare.trim() : bare
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/[\p{L}\p{N}]/u.test(name)) throw new UserError('Please give the channel a name with letters or numbers in it.', 'empty_name');
  const full = compose(parts, emoji, name, voice, place);
  if (full.length > 100) throw new UserError('That name is too long. Discord allows 100 characters.', 'long_name');
  return full;
}

// The functions below work on a list of { id, name, voice, parentId }, in the order Discord shows them: voice channels come last.
const inside = (list, item) => list.filter((c) => (c.parentId ?? null) === (item.parentId ?? null));
export function placeOf(list, item) {
  const group = inside(list, item);
  const at = group.findIndex((c) => c.id === item.id);
  return at === 0 ? 'first' : at === group.length - 1 ? 'last' : 'middle';
}
// Discord puts a new channel under the others of its kind.
export function withNew(list, item) {
  const rest = list.filter((c) => c.id !== item.id);
  const at = item.voice ? rest.length : rest.filter((c) => !c.voice).length;
  return [...rest.slice(0, at), item, ...rest.slice(at)];
}
// Which channels need another name. Normally only those that already use the style and have the wrong symbol for their place; with all, every channel.
export function planNames(list, style, suggest = null) {
  const parts = PARTS[style] ?? style;
  if (!suggest && !isJoined(style)) return [];
  const plan = [];
  for (const c of list) {
    const now = suggest ? parseName(c.name, style) : parseStyle(c.name, style);
    if (!now) continue;
    const to = compose(parts, parts.emoji ? now.emoji ?? suggest(now.name, c) : '', now.name, c.voice, placeOf(list, c));
    if (to !== c.name && to.length <= 100) plan.push({ id: c.id, from: c.name, to });
  }
  return plan;
}
