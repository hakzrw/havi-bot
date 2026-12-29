// Who may manage which server: its owner, and members with the Administrator permission. Nobody else.
import { PermissionFlagsBits as P } from 'discord.js';

const YES = 60_000;
const NO = 5 * 60_000;

export class Managers {
  constructor(client, ctx) { this.client = client; this.ctx = ctx; this.cache = new Map(); }

  // The person who created the bot. Only they can use the AI key and see updates.
  operatorId() {
    const owner = this.client.application?.owner;
    return owner?.ownerId ?? owner?.id ?? this.client.guilds.cache.get(this.ctx.settings.data._home)?.ownerId ?? null;
  }
  isOperator(userId) { return Boolean(userId) && this.operatorId() === userId; }

  // Returns { id, name, member } or null.
  async get(guild, userId) {
    if (!guild || !userId || guild.available === false || !this.ctx.serves(guild)) return null;
    const key = `${guild.id}:${userId}`;
    const hit = this.cache.get(key);
    if (hit && hit.until > Date.now() && hit.owner === guild.ownerId) return hit.value;
    const member = await guild.members.fetch({ user: userId, force: true }).catch((error) => {
      if (error.code === 10007 || error.code === 10013) return null;
      throw error;
    });
    const value = guild.ownerId === userId || member?.permissions.has(P.Administrator) ? { id: userId, name: member?.displayName ?? 'Owner', member } : null;
    if (this.cache.size > 20_000) this.cache.clear();
    this.cache.set(key, { value, owner: guild.ownerId, until: Date.now() + (value ? YES : NO) });
    return value;
  }

  async guilds(userId) {
    const all = [...this.client.guilds.cache.values()];
    const found = await Promise.all(all.map((g) => this.get(g, userId).catch(() => null)));
    return all.filter((_, i) => found[i]);
  }

  forget(guildId) { for (const key of this.cache.keys()) if (key.startsWith(`${guildId}:`)) this.cache.delete(key); }
}
