// Publishes a new version: raise "version" in package.json, then run
//   node make-update.mjs
// "news" in package.json is what Havi tells the owner.
// and push. Every running Havi picks it up within minutes.
import crypto from 'node:crypto';
import fs from 'node:fs';

const files = {};
for (const dir of ['src', 'web', 'test']) for (const f of fs.readdirSync(dir).sort()) files[`${dir}/${f}`] = fs.readFileSync(`${dir}/${f}`, 'utf8');
for (const f of ['package.json', 'package-lock.json', 'README.md', '.gitignore']) files[f] = fs.readFileSync(f, 'utf8');
const { version, news } = JSON.parse(files['package.json']);
const name = `updates/havi-${version}.json`;
if (fs.existsSync(name)) throw new Error(`${name} exists. Raise the version first.`);
const raw = Buffer.from(JSON.stringify({ version, notes: news ?? '', files }));
fs.mkdirSync('updates', { recursive: true });
fs.writeFileSync(name, raw);
fs.writeFileSync('updates/latest.txt', `HAVI ${version} https://raw.githubusercontent.com/hakzrw/havi-bot/main/${name} ${crypto.createHash('sha256').update(raw).digest('hex')}\n`);
console.log(`Made ${name}`);
