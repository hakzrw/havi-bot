// Channel names. Each server picks a style: haven ├・🎬・movies, simple 🎬・movies, plain movies.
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

export function parseName(full) {
  const match = full.match(/^├・(.+?)・(.+)$/u) ?? full.match(/^((?:[0-9#*]\ufe0f?\u20e3)|[^\p{L}\p{N}]+?)・(.+)$/u);
  return match ? { emoji: match[1], name: match[2] } : { emoji: null, name: full };
}

// Voice channels may keep capitals and spaces, except in the haven style.
export function formatName(emojiInput, nameInput, style = 'haven', voice = false) {
  const emoji = style === 'plain' ? '' : checkEmoji(emojiInput);
  const bare = parseName(nameInput.trim()).name;
  const name = voice && style !== 'haven' ? bare.trim() : bare
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!/[\p{L}\p{N}]/u.test(name)) throw new UserError('Please give the channel a name with letters or numbers in it.', 'empty_name');
  const full = `${style === 'haven' ? '├・' : ''}${emoji ? `${emoji}・` : ''}${name}`;
  if (full.length > 100) throw new UserError('That name is too long. Discord allows 100 characters.', 'long_name');
  return full;
}
