// Looks for a new version online, checks it, and puts it in place. launcher.js then restarts Havi.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Only these may ever be written. .env, data and the launcher are never touched.
const ALLOWED = /^(?:(?:src|web|test)\/[\w-]+(?:\.[\w-]+)*\.(?:js|css|html|svg)|package\.json|package-lock\.json|README\.md|\.gitignore)$/;
const HOSTS = new Set(['docs.google.com', 'drive.google.com', 'raw.githubusercontent.com']);
const MAX_SIZE = 5_000_000;

const parts = (v) => v.split('.').map(Number);
export function isNewer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i += 1) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

// The online note holds one line: HAVI <version> <file link> <sha256>
export function readPointer(text) {
  const m = text.match(/HAVI\s+(\d+\.\d+\.\d+)\s+(https:\/\/\S+)\s+([0-9a-f]{64})\b/);
  if (!m) throw new Error('the update note could not be read');
  return { version: m[1], url: m[2], sha256: m[3] };
}

export function readBundle(raw, { version, sha256 }) {
  if (crypto.createHash('sha256').update(raw).digest('hex') !== sha256) throw new Error('the download is damaged or was changed');
  const bundle = JSON.parse(raw.toString('utf8'));
  const names = Object.keys(bundle.files ?? {});
  if (bundle.version !== version || !names.includes('package.json') || !names.includes('src/index.js')) throw new Error('the update is incomplete');
  for (const name of names) if (!ALLOWED.test(name) || typeof bundle.files[name] !== 'string') throw new Error(`the update contains a file it should not: ${name}`);
  if (JSON.parse(bundle.files['package.json']).version !== version) throw new Error('the update has the wrong version number');
  return bundle;
}

async function download(url) {
  if (!HOSTS.has(new URL(url).hostname)) throw new Error('the update link points somewhere unexpected');
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000), cache: 'no-store' });
  if (!res.ok) throw new Error(`the update site answered ${res.status}`);
  const raw = Buffer.from(await res.arrayBuffer());
  if (raw.length > MAX_SIZE) throw new Error('the update is too large');
  return raw;
}

export class Updater {
  constructor(root, fetcher = download) {
    this.root = root;
    this.fetcher = fetcher;
    this.stateFile = path.join(root, 'data', 'update.json');
    this.version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
    try { this.source = JSON.parse(fs.readFileSync(path.join(root, 'update-source.json'), 'utf8')).url || null; } catch { this.source = null; }
  }
  state() { try { return JSON.parse(fs.readFileSync(this.stateFile, 'utf8')); } catch { return {}; } }
  save(state) {
    fs.mkdirSync(path.dirname(this.stateFile), { recursive: true });
    fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2));
  }

  // Returns the new version once it is in place, or null if there is none.
  async check() {
    if (!this.source) return null;
    const pointer = readPointer((await this.fetcher(this.source)).toString('utf8'));
    const state = this.state();
    if (!isNewer(pointer.version, this.version) || state.bad?.includes(pointer.version)) return null;
    this.install(readBundle(await this.fetcher(pointer.url), pointer), state);
    return pointer.version;
  }

  install(bundle, state) {
    const backup = {};
    for (const name of Object.keys(bundle.files)) {
      const file = path.join(this.root, name);
      backup[name] = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    }
    // Saved before anything changes, so the launcher can always go back.
    this.save({ ...state, pending: bundle.version, from: this.version, notes: String(bundle.notes ?? '').slice(0, 1500), backup });
    for (const [name, content] of Object.entries(bundle.files)) {
      const file = path.join(this.root, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
  }

  // Called when Havi is running well. Returns news for the owner after an update.
  confirm() {
    const { pending, notes, failed, bad } = this.state();
    if (!pending && !failed) return null;
    this.save({ bad });
    if (pending === this.version) return `I updated myself to version ${pending}.${notes ? `\n${notes}` : ''}`;
    return `Version ${failed ?? pending} did not start, so I went back to version ${this.version}.`;
  }
}
