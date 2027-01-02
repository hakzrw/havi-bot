// Small JSON files on disk, written safely. A second copy lies next to each one, for when the first is damaged.
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';

const read = (file) => { const data = JSON.parse(fs.readFileSync(file, 'utf8')); if (!data || typeof data !== 'object') throw new Error('nothing in it'); return data; };
// strict: rather stop than start without what the file protects.
export function readSafely(file, initial, strict = false) {
  const copy = `${file}.copy`; let why = null;
  for (const one of [file, copy]) {
    if (!fs.existsSync(one)) continue;
    try {
      const data = read(one);
      if (Array.isArray(data) !== Array.isArray(initial)) throw new Error('the wrong kind of content');
      if (why) console.error(`${path.basename(file)} was damaged (${why}). Its safe copy is in use.`);
      return data;
    } catch (e) {
      why ??= e.message;
      // Kept for a look, and out of the way of the next save.
      if (!strict) try { fs.renameSync(one, `${one}.broken`); } catch { /* it is overwritten later */ }
    }
  }
  if (why && strict) throw new Error(`${path.basename(file)} and its copy can't be read (${why}).`);
  if (why) console.error(`${path.basename(file)} was damaged (${why}) and there is no safe copy, so it starts empty.`);
  return initial;
}
// Both copies always hold the same, so nothing that was deleted lives on in the second one.
export function writeSafely(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const one of [file, `${file}.copy`]) { fs.writeFileSync(`${one}.tmp`, text); fs.renameSync(`${one}.tmp`, one); }
}

// Says which file was just saved, for whoever shows what is in it.
export const saved = new EventEmitter().setMaxListeners(0);

export class JsonFile {
  constructor(file, initial, { strict = false } = {}) { this.file = file; this.data = readSafely(file, initial, strict); }
  // For things that change all the time: writes them together, a little later.
  soon() { this.timer ??= setTimeout(() => this.save(), 20_000); this.timer.unref?.(); }
  save() { clearTimeout(this.timer); this.timer = null; writeSafely(this.file, JSON.stringify(this.data, null, 2)); saved.emit('save', this.file); }
}
