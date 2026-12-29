// Starts Haki, installs what it needs, restarts it after an update and goes back if an update fails.
// Updates never change this file, so keep it small.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// A host installs and restarts Haki by itself, so there it only needs to start.
if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_ENVIRONMENT_NAME || process.env.HAVI_ONLINE) {
  await import('./src/index.js');
  await new Promise(() => {});
}

const root = path.dirname(fileURLToPath(import.meta.url));
const stateFile = path.join(root, 'data', 'update.json');
const UPDATED = 75;
const SETUP = 76; // no connection or a wrong token, which is not the fault of an update

const readState = () => { try { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch { return {}; } };
const run = (command, args, options = {}) => new Promise((resolve) => {
  const child = spawn(command, args, { cwd: root, stdio: 'inherit', ...options });
  child.on('error', () => resolve(1));
  child.on('exit', (code, signal) => resolve(signal ? 0 : code));
});
// On Windows npm is a .cmd file, which needs a shell.
const install = () => run('npm install --omit=dev --no-fund --no-audit', [], { shell: true });

function goBack() {
  const { pending, backup, bad = [] } = readState();
  if (!pending || !backup) return false;
  console.log(`Version ${pending} did not start. Going back to the previous version.`);
  for (const [name, content] of Object.entries(backup)) {
    const file = path.join(root, name);
    if (content === null) fs.rmSync(file, { force: true });
    else fs.writeFileSync(file, content);
  }
  fs.writeFileSync(stateFile, JSON.stringify({ bad: [...bad, pending], failed: pending }, null, 2));
  return true;
}

process.on('SIGINT', () => {}); // Ctrl+C reaches Haki, and this file ends after it
let crashes = 0;
let needInstall = !['discord.js', '@anthropic-ai/sdk'].every((name) => fs.existsSync(path.join(root, 'node_modules', name, 'package.json'))) || Boolean(readState().pending);
for (;;) {
  if (needInstall) {
    console.log('Installing what Haki needs. This can take a minute.');
    if (await install() !== 0 && !goBack()) {
      console.log('The install did not work. Check your internet connection and try again.');
      process.exitCode = 1;
      break;
    }
    needInstall = false;
  }
  const started = Date.now();
  const code = await run(process.execPath, [path.join('src', 'index.js')]);
  if (code === UPDATED) { needInstall = true; continue; }
  if (code === 0 || code === SETUP) { process.exitCode = code ? 1 : 0; break; }
  if (goBack()) { needInstall = true; continue; }
  crashes = Date.now() - started > 600_000 ? 1 : crashes + 1;
  if (crashes > 3) { console.log('Haki keeps stopping. Send the text above to Claude, without your token.'); process.exitCode = 1; break; }
  console.log('Haki stopped unexpectedly. Starting it again in 5 seconds.');
  await new Promise((resolve) => { setTimeout(resolve, 5000); });
}
