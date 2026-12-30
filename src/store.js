// Remembers temporary channels on disk, so timers survive a restart.
import { readSafely, writeSafely } from './json-file.js';

export class TempStore {
  constructor(file) {
    this.file = file;
    this.items = readSafely(file, {});
  }
  save() { writeSafely(this.file, JSON.stringify(this.items, null, 2)); }
  get(id) { return this.items[id]; }
  set(id, item) { this.items[id] = item; this.save(); }
  remove(id) {
    if (!this.items[id]) return false;
    delete this.items[id];
    this.save();
    return true;
  }
  due(now = Date.now()) {
    return Object.entries(this.items).filter(([, item]) => item.expiresAt <= now);
  }
}
