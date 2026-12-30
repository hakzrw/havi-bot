// Looks at one picture: a short fingerprint that survives resizing, and the words in it. Everything happens on this machine and nothing is kept.
// Both libraries load on first use, so Haki also runs where they can't be installed.
import path from 'node:path';
import { createRequire } from 'node:module';

const MAX_BYTES = 10 * 1024 * 1024;
const IDLE = 2 * 60_000;
let sharp; let worker = null; let idle = null;
const load = async () => { sharp ??= (await import('sharp').then((m) => { m.default.concurrency(1); m.default.cache(false); return m.default; }).catch((e) => { console.error('Pictures can\'t be checked here:', e.message); return null; })); return sharp; };
const open = (make, data) => make(data, { limitInputPixels: 40_000_000, pages: 1 }).flatten({ background: '#ffffff' });

// 512 bits: which neighbour is clearly brighter, across and down. Small differences don't count, because saving a picture again changes them.
const SIDE = 16; const CLEAR = 6;
export async function fingerprint(data) {
  const make = await load(); if (!make) return null;
  const read = (w, h) => open(make, data).greyscale().resize(w, h, { fit: 'fill' }).raw().toBuffer();
  const [a, b] = [await read(SIDE + 1, SIDE), await read(SIDE, SIDE + 1)]; let bits = 0n;
  const put = (on) => { bits = (bits << 1n) | (on ? 1n : 0n); };
  for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) { const at = y * (SIDE + 1) + x; put(a[at] + CLEAR < a[at + 1]); }
  for (let y = 0; y < SIDE; y += 1) for (let x = 0; x < SIDE; x += 1) put(b[y * SIDE + x] + CLEAR < b[(y + 1) * SIDE + x]);
  return bits.toString(16).padStart(SIDE * SIDE / 2, '0');
}
export function apart(a, b) { let x = BigInt(`0x${a}`) ^ BigInt(`0x${b}`); let n = 0; while (x) { n += Number(x & 1n); x >>= 1n; } return n; }
// A plain or nearly plain picture has a fingerprint that fits a lot of others.
export const telling = (hash) => apart(hash, '0') >= 48;
export const same = (a, b) => telling(a) && telling(b) && apart(a, b) <= 24;

async function reader() {
  if (!worker) {
    const { createWorker } = await import('tesseract.js'); const at = path.dirname(createRequire(import.meta.url).resolve('@tesseract.js-data/eng/package.json'));
    worker = createWorker('eng', 1, { langPath: path.join(at, '4.0.0_best_int'), cacheMethod: 'none', gzip: true, errorHandler: (e) => console.error('Could not read a picture:', e) });
    worker.catch(() => { worker = null; });
  }
  return worker;
}
export async function stopReading() { clearTimeout(idle); const w = worker; worker = null; await (await w?.catch(() => null))?.terminate(); }

export async function words(data) {
  const make = await load(); if (!make) return '';
  const { width = 1000 } = await make(data, { limitInputPixels: 40_000_000 }).metadata();
  const clear = open(make, data).greyscale().normalise().resize({ width: Math.min(1600, Math.max(1000, width)), height: 2400, fit: 'inside' });
  const plain = await clear.clone().png().toBuffer();
  clearTimeout(idle);
  try { return (await (await reader()).recognize(plain)).data.text; } finally { idle = setTimeout(() => stopReading().catch(() => {}), IDLE); idle.unref(); }
}

// One at a time, and never a long line of them.
let last = Promise.resolve(); let line = 0;
export function inTurn(work) { if (line >= 25) return Promise.resolve(null); line += 1; const mine = last.then(work); last = mine.catch(() => {}).then(() => { line -= 1; }); return mine; }

export async function download(url, fetcher = fetch) {
  const { hostname, protocol } = new URL(url);
  if (protocol !== 'https:' || !/(?:^|\.)(?:discordapp\.com|discordapp\.net)$/.test(hostname)) return null;
  const res = await fetcher(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok || Number(res.headers.get('content-length')) > MAX_BYTES) return null;
  const data = Buffer.from(await res.arrayBuffer()); return data.length > MAX_BYTES ? null : data;
}

const NAMES = /\bmr\s?\.?\s?beast\b|\bmrbeast|\belon\s?musk\b|\bandrew\s?tate\b/;
const STRONG = [/\bcasinos?\b/, /\b(?:promo|bonus|activation|activate)\s?codes?\b|\bcode\s?promo\b|\bactivate\s(?:the\s|your\s)?(?:code|bonus)\b/, /\bwithdraw(?:al|als|n)?\b|\bretrait\b/, /\b(?:crypto\w*|bitcoin|btc|usdt|ethereum)\b/, /\bfree\s(?:credits?|money|spins?)\b/, /\bdeposit(?:s|ed)?\b/];
const WEAK = [/\bgiv(?:e|ing)\s?-?away\b|\bgiveaways?\b/, /\bclaim(?:ed)?\b|\breward\b/, /\$\s?\d[\d.,]{2,}/, /\bselected\b|\bcongratulations\b/, /\bregist(?:er|ration)\b/];
// "sure" only when a famous name stands beside two signs of a scam, one of them strong.
export function judge(text, known = false) {
  const x = String(text).toLowerCase().replace(/\s+/g, ' '); const name = NAMES.test(x);
  const strong = STRONG.filter((r) => r.test(x)).length; const all = strong + WEAK.filter((r) => r.test(x)).length;
  // Two posts can look alike from afar. A picture the mods called a scam before still needs a sign of one in its words.
  if (known) return strong || (name && all) ? 'sure' : 'unsure';
  if (name && strong && all >= 2) return 'sure';
  return (strong && all >= 3) || (strong >= 2) || (name && all >= 2) ? 'unsure' : null;
}
