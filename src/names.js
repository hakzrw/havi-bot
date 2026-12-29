// Channel names. Each server picks a style: haven ├・🎬・movies, simple 🎬・movies, plain movies,
// or its own format: { before, between, after, emoji }, for example { before: '「', between: '」', after: '', emoji: true } for 「🎬」movies.
// The dashboard page uses this file too.
export const STYLES = ['haven', 'simple', 'plain'];
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;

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

const PARTS = { haven: { before: '├・', between: '・', after: '', emoji: true }, simple: { before: '', between: '・', after: '', emoji: true }, plain: { before: '', between: '', after: '', emoji: false } };
export const usesEmoji = (style) => (PARTS[style] ?? style).emoji;

// The server's own text, as it can appear in a channel name. Discord writes text channel names in lowercase, with dashes and without most ASCII signs.
function ownText(value, voice) {
  if (voice) return value;
  return value.toLowerCase().replace(/\|/g, '│').replace(/\s+/g, '-').replace(/[!-,./:-@[-^`{}~]/g, '').replace(/-{2,}/g, '-');
}

// Checks a format that somebody typed.
export function checkStyle(style) {
  if (STYLES.includes(style)) return style;
  const { before, between, after, emoji } = style ?? {};
  const parts = [before, between, after];
  if (typeof emoji !== 'boolean' || parts.some((p) => typeof p !== 'string')) throw new UserError('Unknown style.');
  if (parts.some((p) => p.length > 20 || /[\p{Cc}\u200b\u2028\u2029]/u.test(p))) throw new UserError('Keep each part to 20 characters or fewer.', 'long_style');
  return { before, between: emoji ? between : '', after, emoji };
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

// Splits a channel name into its emoji and its plain name. It also understands names made before the server changed its style.
export function parseName(full, style = 'haven') {
  if (typeof style === 'object') {
    for (const voice of [true, false]) { // the exact text first
      const found = parseOwn(full, { ...style, before: ownText(style.before, voice), between: ownText(style.between, voice), after: ownText(style.after, voice) });
      if (found) return found;
    }
  }
  const match = full.match(/^├・(.+?)・(.+)$/u) ?? full.match(/^((?:[0-9#*]\ufe0f?\u20e3)|[^\p{L}\p{N}]+?)・(.+)$/u);
  return match ? { emoji: match[1], name: match[2] } : { emoji: null, name: full };
}

// Voice channels may keep capitals and spaces, except in the haven style.
export function formatName(emojiInput, nameInput, style = 'haven', voice = false) {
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
  const own = (text) => ownText(text, voice);
  const full = `${own(parts.before)}${emoji}${own(parts.between)}${name}${own(parts.after)}`.trim();
  if (full.length > 100) throw new UserError('That name is too long. Discord allows 100 characters.', 'long_name');
  return full;
}
