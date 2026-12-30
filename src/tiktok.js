// Announces a TikTok video. Discord shows the video itself from the link, so nothing is fetched here.
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from 'discord.js';
import { announcement } from './handlers.js';
import { inGuild } from './lang.js';
import { UserError } from './names.js';
import { sawVideo } from './tiktok-link.js';

const POSTABLE = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const PINGS = ['none', 'everyone', 'here'];

// Returns { url, account }, or null. Tracking codes in the link are left out.
export function videoLink(text) {
  const found = String(text ?? '').match(/https:\/\/(?:www\.|m\.|vm\.|vt\.)?tiktok\.com\/[^\s<>]+/i)?.[0];
  if (!found || !URL.canParse(found)) return null;
  const { hostname, pathname } = new URL(found);
  const long = pathname.match(/^\/@([\w.]{1,30})\/(video|photo)\/(\d{5,25})\/?$/);
  if (long) return { url: `https://www.tiktok.com/@${long[1]}/${long[2]}/${long[3]}`, account: long[1].toLowerCase(), raw: found };
  const short = /^v[mt]\./i.test(hostname) ? pathname.match(/^\/(\w{5,20})\/?$/) : pathname.match(/^\/t\/(\w{5,20})\/?$/);
  if (!short) return null;
  return { url: `https://${hostname.toLowerCase()}${short[0].replace(/\/$/, '')}/`, account: null, raw: found };
}
export function checkAccount(value) {
  const name = String(value ?? '').trim().replace(/^https:\/\/(www\.)?tiktok\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '').toLowerCase();
  if (name && !/^[a-z0-9_.]{2,30}$/.test(name)) throw new UserError('That is not a TikTok name.', 'bad_tiktok');
  return name;
}
export const readTiktok = (settings, guild) => ({ account: '', ping: 'none', channelId: [...guild.channels.cache.values()].find((c) => POSTABLE.includes(c.type) && /tiktok/i.test(c.name))?.id ?? null, ...settings.data[guild.id]?.tiktok });

export async function postTiktok(guild, body, ctx) {
  const { settings } = ctx;
  const video = videoLink(body.url);
  if (!video) throw new UserError('That is not a link to a TikTok video.', 'bad_video');
  const saved = readTiktok(settings, guild);
  if (!body.own && saved.account && video.account && video.account !== saved.account) throw new UserError('That video is from another TikTok account.', 'other_tiktok');
  const channel = guild.channels.cache.get(String(body.channelId ?? saved.channelId));
  if (!channel || !POSTABLE.includes(channel.type)) throw new UserError('Pick a text channel.', 'no_tiktok_channel');
  const text = String(body.text ?? '').trim();
  if (text.length > 1500) throw new UserError('That text is too long.', 'long_text');
  const ping = PINGS.includes(body.ping) ? body.ping : saved.ping;
  const link = (label, url) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(label).setURL(url);
  const account = (body.own && video.account) || saved.account || video.account; const t = inGuild(guild);
  const row = new ActionRowBuilder().addComponents(link(t`Watch on TikTok`, video.url), ...(account ? [link(`@${account}`, `https://www.tiktok.com/@${account}`)] : []));
  const message = await channel.send({ ...announcement(`🎬 **${text || t`New TikTok!`}**\n${video.url}`.replace(/\*\*([^\n]*)\n([\s\S]*)\*\*\n(https)/, '**$1**\n$2\n$3'), ping), components: [row] });
  sawVideo(ctx, guild, video.url);
  return { url: message.url, name: channel.name };
}
export function saveTiktok(guild, body, { settings }) {
  const channel = guild.channels.cache.get(String(body.channelId));
  if (!channel || !POSTABLE.includes(channel.type)) throw new UserError('Pick a text channel.', 'no_tiktok_channel');
  settings.data[guild.id] = { ...settings.data[guild.id], tiktok: { account: checkAccount(body.account), channelId: channel.id, ping: PINGS.includes(body.ping) ? body.ping : 'none' } };
  settings.save();
}
