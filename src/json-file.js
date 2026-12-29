// A small JSON file on disk, written safely.
import fs from 'node:fs';
import path from 'node:path';

export class JsonFile {
  constructor(file, initial) {
    this.file = file;
    this.data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : initial;
  }
  // For things that change all the time: writes them together, a little later.
  soon() { this.timer ??= setTimeout(() => this.save(), 20_000); this.timer.unref?.(); }
  save() {
    clearTimeout(this.timer); this.timer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data, null, 2));
    fs.renameSync(`${this.file}.tmp`, this.file);
  }
}
