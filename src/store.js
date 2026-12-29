// Remembers temporary channels on disk, so timers survive a restart.
import fs from 'node:fs';
import path from 'node:path';

export class TempStore {
  constructor(file) {
    this.file = file;
    this.items = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  }
  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.items, null, 2));
    fs.renameSync(tmp, this.file);
  }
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
