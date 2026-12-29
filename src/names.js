// Every channel is named ├・emoji・channel-name.
const PREFIX = '├・';
const SEP = '・';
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
  const match = full.match(/^├・(.+?)・(.+)$/u);
  return match ? { emoji: match[1], name: match[2] } : { emoji: null, name: full };
}

export function formatName(emojiInput, nameInput) {
  const emoji = checkEmoji(emojiInput);
  const name = parseName(nameInput.trim()).name
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!name) throw new UserError('Please give the channel a name with letters or numbers in it.', 'empty_name');
  const full = `${PREFIX}${emoji}${SEP}${name}`;
  if (full.length > 100) throw new UserError('That name is too long. Discord allows 100 characters.', 'long_name');
  return full;
}
