// The pictures Haki draws: the level card and the welcome card. The letters are shapes, so no font has to be installed.
// Without the picture library, or when anything goes wrong, there is no card and the message goes out without it.
import { inGuild } from './lang.js';
import { LETTERS } from './letters.js';

const W = 900; const H = 260;
let sharp; const load = async () => { sharp ??= await import('sharp').then((m) => m.default, () => null); return sharp; };

const known = (text) => [...text.normalize('NFC')].filter((c) => LETTERS[c]);
const lengthOf = (text, size) => known(text).reduce((n, c) => n + LETTERS[c][0], 0) * size / 1000;
function cut(text, size, room) { let chars = known(text); if (lengthOf(text, size) <= room) return chars.join(''); while (chars.length && lengthOf(`${chars.join('')}…`, size) > room) chars = chars.slice(0, -1); return `${chars.join('').trimEnd()}…`; }
// from: 'start' or 'end'
function write(text, x, y, size, color, from = 'start') {
  let at = 0; const shapes = known(text).map((c) => { const [width, d] = LETTERS[c]; const out = d ? `<path transform="translate(${at})" d="${d}"/>` : ''; at += width; return out; }).join('');
  return `<g fill="${color}" transform="translate(${from === 'end' ? x - lengthOf(text, size) : x} ${y}) scale(${size / 1000})">${shapes}</g>`;
}
// Names with letters Haki can't draw, such as emojis or Japanese, become the username, which never has those.
export function nameOn(member) {
  const wanted = [...String(member.displayName ?? '').normalize('NFC')]; const good = known(wanted.join('')).join('').replace(/\s+/g, ' ').trim();
  const letters = wanted.filter((c) => /[\p{L}\p{N}]/u.test(c));
  return letters.length && letters.every((c) => LETTERS[c]) ? good : member.user?.username ?? (good || '?');
}

async function faceOf(member) {
  const url = member.user?.displayAvatarURL?.({ size: 256, extension: 'png', forceStatic: true });
  if (!url?.startsWith('https://cdn.discordapp.com/')) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) }); const data = Buffer.from(await res.arrayBuffer());
    if (!res.ok || data.length > 2_000_000) return null;
    return `data:image/png;base64,${(await sharp(data).resize(256, 256).png().toBuffer()).toString('base64')}`;
  } catch { return null; }
}
const face = (picture, name) => `<circle cx="130" cy="130" r="86" fill="#ffd27a"/><circle cx="130" cy="130" r="79" fill="#7c4dff"/>${picture ? `<clipPath id="c"><circle cx="130" cy="130" r="79"/></clipPath><image href="${picture}" x="51" y="51" width="158" height="158" clip-path="url(#c)"/>` : write(name[0].toUpperCase(), 130 - lengthOf(name[0].toUpperCase(), 84) / 2, 160, 84, '#fff')}`;
// The night, the sea and the lighthouse
const scene = (inside) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs><linearGradient id="n" x2="1" y2="1"><stop stop-color="#2b1c6b"/><stop offset="1" stop-color="#1b3f94"/></linearGradient><linearGradient id="l"><stop stop-color="#ffd27a" stop-opacity="0"/><stop offset="1" stop-color="#ffd27a" stop-opacity=".34"/></linearGradient><clipPath id="r"><rect width="${W}" height="${H}" rx="32"/></clipPath></defs><g clip-path="url(#r)"><rect width="${W}" height="${H}" fill="url(#n)"/>`
  + '<path d="M834 62L520 6v84z" fill="url(#l)"/><path d="M700 222q50-26 100 0t100 0v60H560q70-60 140-60z" fill="#141b52"/><path d="M818 76h32l9 150h-50z" fill="#f4f0ff"/><path d="M815 112h38l2 34h-43zM810 182h48l2 34h-52z" fill="#7c4dff"/><path d="M820 76V56l14-15 14 15v20z" fill="#ffd27a"/><path d="M812 74h44v7h-44z" fill="#4a2fb0"/><path d="M0 238q75-22 150 0t150 0 150 0 150 0 150 0 150 0v40H0z" fill="#ffffff" opacity=".07"/>'
  + `${inside}</g></svg>`;
const draw = async (svg) => sharp(Buffer.from(svg)).png().toBuffer();
async function card(make, member) {
  if (!await load()) return null;
  try { const name = nameOn(member); return await draw(scene(face(await faceOf(member), name) + make(name))); } catch (e) { console.error('Could not draw a card:', e.message); return null; }
}

export const rankCard = (guild, member, { level, rest, next, place }) => card((name) => {
  const t = inGuild(guild); const room = 520; const full = Math.max(22, Math.min(1, rest / next) * room);
  return `${write(cut(name, 46, room), 250, 104, 46, '#fff')}${write([t`Level ${level}`, place ? `#${place}` : ''].filter(Boolean).join('  ·  '), 250, 150, 28, '#ffd27a')}<rect x="250" y="176" width="${room}" height="22" rx="11" fill="#fff" opacity=".2"/><rect x="250" y="176" width="${full}" height="22" rx="11" fill="#ffd27a"/>${write(`${rest} / ${next}`, 250 + room, 226, 20, '#d9d3f5', 'end')}`;
}, member);
export const welcomeCard = (guild, member) => card((name) => {
  const t = inGuild(guild); const room = 520;
  return `${write(t`Welcome`, 250, 88, 28, '#ffd27a')}${write(cut(name, 54, room), 250, 146, 54, '#fff')}${write(cut(t`Member number ${guild.memberCount}`, 26, room), 250, 192, 26, '#d9d3f5')}`;
}, member);

// alt: what someone who can't see the picture hears.
export const attach = (data, name, alt) => (data ? { files: [{ attachment: data, name: `${name}.png`, ...(alt ? { description: alt } : {}) }] } : {});
// Sends with the card, and without it if Discord refuses the picture.
export async function sendWith(channel, message, data, name) {
  if (!data) return channel.send(message);
  try { return await channel.send({ ...message, ...attach(data, name) }); } catch (e) { console.error('Could not send a card:', e.message); return channel.send(message); }
}
