// Settings for running on a host such as Railway instead of the owner's computer.
import fs from 'node:fs';
import path from 'node:path';

export function place(root, env = process.env) {
  const online = Boolean(env.RAILWAY_ENVIRONMENT || env.RAILWAY_ENVIRONMENT_NAME || env.HAVI_ONLINE);
  const volume = env.RAILWAY_VOLUME_MOUNT_PATH || env.DATA_DIR || null;
  const address = env.HAVI_URL || (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : null);
  const dataDir = online && volume ? volume : path.join(root, 'data');
  return {
    online, dataDir,
    // Without a volume, a host forgets everything at each update.
    keepsData: !online || Boolean(volume),
    publicUrl: online && address ? new URL(address).origin : null,
    port: Number(env.PORT) || 8080,
    envFile: online ? path.join(dataDir, '.env') : path.join(root, '.env'),
  };
}

export function setEnvLine(file, name, value) {
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith(`${name}=`)) : [];
  if (value) lines.push(`${name}=${value}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${lines.join('\n')}\n`, { mode: 0o600 });
}

// Remembers the first server, whose channel names keep the ├・emoji・name style.
// Everyone may add Haki, unless HAVI_PRIVATE is set: then it serves only servers of the home server's owner.
export function makeServes(client, settings, env = process.env) {
  return (guild) => {
    if (!guild) return false;
    let home = client.guilds.cache.get(settings.data._home);
    if (!home) {
      home = client.guilds.cache.find((g) => g.ownerId === client.application?.owner?.id);
      if (home) { settings.data._home = home.id; settings.save(); }
    }
    return !env.HAVI_PRIVATE || guild.id === home?.id || guild.ownerId === home?.ownerId;
  };
}
