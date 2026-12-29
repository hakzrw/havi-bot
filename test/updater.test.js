import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { isNewer, readPointer, Updater } from '../src/updater.js';

const launcher = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'launcher.js');

// A tiny stand-in for Havi: "good" ends normally, "bad" crashes.
function folder() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'upd-'));
  const put = (name, text) => { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), text); };
  put('package.json', '{"version":"1.0.0","type":"module"}');
  put('src/index.js', 'console.log("old runs")');
  put('.env', 'DISCORD_TOKEN=secret');
  put('data/cases.json', '[1]');
  put('update-source.json', '{"url":"note"}');
  for (const name of ['discord.js', '@anthropic-ai/sdk']) put(`node_modules/${name}/package.json`, '{"version":"1.0.0"}');
  return { root, read: (name) => fs.readFileSync(path.join(root, name), 'utf8'), put };
}
function site(version, files, { tamper = false } = {}) {
  const raw = Buffer.from(JSON.stringify({ version, notes: 'New things', files: { 'package.json': `{"version":"${version}","type":"module"}`, 'src/index.js': 'console.log("new runs")', ...files } }));
  const sha = crypto.createHash('sha256').update(raw).digest('hex');
  return async (url) => (url === 'note' ? Buffer.from(`\ufeffHAVI ${version} https://drive.google.com/x ${sha}\r\n`) : tamper ? Buffer.concat([raw, Buffer.from(' ')]) : raw);
}
const launch = (root) => {
  fs.copyFileSync(launcher, path.join(root, 'launcher.js'));
  return spawnSync(process.execPath, ['launcher.js'], { cwd: root, encoding: 'utf8', timeout: 50_000 });
};

test('versions and the note are read correctly', () => {
  assert.ok(isNewer('2.10.0', '2.9.9') && !isNewer('2.1.0', '2.1.0') && !isNewer('1.9.0', '2.0.0'));
  assert.throws(() => readPointer('<html>Sign in</html>'));
});

test('an update replaces code, keeps secrets and reports once', async () => {
  const { root, read } = folder();
  assert.equal(await new Updater(root, site('1.1.0', { 'web/new.css': 'a' })).check(), '1.1.0');
  assert.match(launch(root).stdout, /new runs/);
  assert.deepEqual([read('.env'), read('data/cases.json'), read('web/new.css')], ['DISCORD_TOKEN=secret', '[1]', 'a']);
  const after = new Updater(root, site('1.1.0', {}));
  assert.match(after.confirm(), /1\.1\.0\.\nNew things/);
  assert.equal(after.confirm(), null);
  assert.equal(await after.check(), null);
});

test('unsafe or damaged updates are refused', async () => {
  for (const name of ['.env', 'data/x.js', '../x.js', 'src/../../x.js', 'launcher.js', 'Start bot.bat', 'src\\x.js', 'update-source.json']) {
    const { root, read } = folder();
    await assert.rejects(new Updater(root, site('1.1.0', { [name]: 'x' })).check(), /should not/);
    assert.match(read('src/index.js'), /old/);
  }
  const { root, read } = folder();
  await assert.rejects(new Updater(root, site('1.1.0', {}, { tamper: true })).check(), /damaged/);
  assert.match(read('src/index.js'), /old/);
});

test('a broken update goes back and is not tried again', async () => {
  const { root, read } = folder();
  const broken = site('1.1.0', { 'src/index.js': 'syntax error here', 'src/extra.js': '1' });
  await new Updater(root, broken).check();
  assert.match(launch(root).stdout, /Going back[\s\S]*old runs/);
  assert.ok(!fs.existsSync(path.join(root, 'src/extra.js')) && read('package.json').includes('1.0.0'));
  const back = new Updater(root, broken);
  assert.match(back.confirm(), /went back/);
  assert.equal(await back.check(), null);
});

test('no internet is not blamed on the update', async () => {
  const { root, read } = folder();
  await new Updater(root, site('1.1.0', { 'src/index.js': 'process.exit(76)' })).check();
  assert.equal(launch(root).status, 1);
  assert.match(read('src/index.js'), /76/);
});
