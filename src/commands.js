import { ChannelType, InteractionContextType, PermissionFlagsBits as P, SlashCommandBuilder } from 'discord.js';

const MANAGED = [ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement, ChannelType.GuildForum, ChannelType.GuildStageVoice];
const TEXT = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

const nameOpt = (o) => o.setName('name').setDescription('Channel name, such as movie night').setRequired(true).setMaxLength(90);
const emojiOpt = (o) => o.setName('emoji').setDescription('One standard emoji. Leave it out and I pick one that fits the name');
const topicOpt = (o) => o.setName('topic').setDescription('Short description shown at the top').setMaxLength(1024);
const categoryOpt = (o) => o.setName('category').setDescription('Category to put it in').addChannelTypes(ChannelType.GuildCategory);
const privateOpt = (o) => o.setName('private').setDescription('Hide it from everyone except you and admins');
const channelOpt = (types, required = true) => (o) =>
  o.setName('channel').setDescription('Which channel').addChannelTypes(...types).setRequired(required);

const hoursOpt = (o) => o.setName('hours').setDescription('How many hours it stays open').setMinValue(1).setMaxValue(720).setRequired(true);
const endingOpt = (o) => o.setName('ending').setDescription('What happens at the end. Lock if you leave this out').addChoices(
  { name: 'Lock it and keep the messages', value: 'lock' }, { name: 'Delete it and its messages', value: 'delete' });
const userOpt = (o) => o.setName('member').setDescription('Who. You can also paste a user ID').setRequired(true);
const reasonOpt = (o) => o.setName('reason').setDescription('Why. The person sees this').setMaxLength(400);

const base = (name, description, permission) => new SlashCommandBuilder()
  .setName(name).setDescription(description)
  .setDefaultMemberPermissions(permission)
  .setContexts(InteractionContextType.Guild);

export const commands = [
  // Everyone may use this one.
  new SlashCommandBuilder().setName('new').setDescription("See what Havi can do and what's new").setContexts(InteractionContextType.Guild),
  base('dashboard', 'Get a private link to set up and manage this server', P.Administrator),

  base('channel', 'Create and manage channels', P.ManageChannels)
    .addSubcommand((s) => s.setName('create').setDescription('Create a channel')
      .addStringOption(nameOpt).addStringOption(emojiOpt)
      .addStringOption((o) => o.setName('type').setDescription('Text if you leave this out').addChoices(
        { name: 'Text', value: 'text' }, { name: 'Voice', value: 'voice' }, { name: 'Announcement', value: 'announcement' }, { name: 'Forum', value: 'forum' }, { name: 'Stage', value: 'stage' }))
      .addChannelOption(categoryOpt).addStringOption(topicOpt).addBooleanOption(privateOpt))
    .addSubcommand((s) => s.setName('rename').setDescription('Rename a channel')
      .addChannelOption(channelOpt(MANAGED)).addStringOption(nameOpt)
      .addStringOption((o) => o.setName('emoji').setDescription('New emoji. Leave out to keep the current one')))
    .addSubcommand((s) => s.setName('topic').setDescription('Change the description of a channel')
      .addChannelOption(channelOpt(TEXT)).addStringOption((o) => topicOpt(o).setRequired(true)))
    .addSubcommand((s) => s.setName('move').setDescription('Move a channel to another category')
      .addChannelOption(channelOpt(MANAGED)).addChannelOption((o) => categoryOpt(o).setRequired(true)))
    .addSubcommand((s) => s.setName('lock').setDescription('Stop members from posting in a channel')
      .addChannelOption(channelOpt(TEXT)))
    .addSubcommand((s) => s.setName('unlock').setDescription('Let members post in a channel again')
      .addChannelOption(channelOpt(TEXT)))
    .addSubcommand((s) => s.setName('delete').setDescription('Delete a channel, after asking you to confirm')
      .addChannelOption(channelOpt(MANAGED))),

  base('temp', 'Channels that close by themselves', P.ManageChannels)
    .addSubcommand((s) => s.setName('create').setDescription('Create a text channel that closes after a while')
      .addStringOption(nameOpt).addIntegerOption(hoursOpt)
      .addStringOption(emojiOpt)
      .addStringOption(endingOpt)
      .addChannelOption(categoryOpt).addStringOption(topicOpt).addBooleanOption(privateOpt))
    .addSubcommand((s) => s.setName('convert').setDescription('Make an existing channel temporary, or change its timer')
      .addChannelOption(channelOpt(MANAGED)).addIntegerOption(hoursOpt).addStringOption(endingOpt))
    .addSubcommand((s) => s.setName('keep').setDescription('Cancel the timer so the channel stays open')
      .addChannelOption(channelOpt(MANAGED))),

  base('category', 'Create categories', P.ManageChannels)
    .addSubcommand((s) => s.setName('create').setDescription('Create a category')
      .addStringOption((o) => o.setName('name').setDescription('Category name').setRequired(true).setMaxLength(100))),

  base('announce', 'Write an announcement and post it as the bot', P.ManageGuild)
    .addChannelOption(channelOpt(TEXT))
    .addStringOption((o) => o.setName('ping').setDescription('Who to notify. Nobody if you leave this out').addChoices(
      { name: 'Nobody', value: 'none' }, { name: '@everyone', value: 'everyone' }, { name: '@here', value: 'here' })),

  base('warn', 'Warn a member', P.ModerateMembers).addUserOption(userOpt).addStringOption((o) => reasonOpt(o).setRequired(true)),
  base('timeout', 'Stop a member from talking for a while', P.ModerateMembers).addUserOption(userOpt)
    .addIntegerOption((o) => o.setName('minutes').setDescription('How long, in minutes').setMinValue(1).setMaxValue(40320).setRequired(true)).addStringOption(reasonOpt),
  base('untimeout', 'End a timeout early', P.ModerateMembers).addUserOption(userOpt).addStringOption(reasonOpt),
  base('kick', 'Remove a member. They can come back with an invite', P.KickMembers).addUserOption(userOpt).addStringOption(reasonOpt),
  base('ban', 'Ban someone', P.BanMembers).addUserOption(userOpt).addStringOption(reasonOpt)
    .addIntegerOption((o) => o.setName('delete_hours').setDescription('Also delete their messages from the last hours').setMinValue(0).setMaxValue(168)),
  base('unban', 'Lift a ban', P.BanMembers).addUserOption(userOpt).addStringOption(reasonOpt),
  base('clear', 'Delete recent messages in this channel', P.ManageMessages)
    .addIntegerOption((o) => o.setName('amount').setDescription('How many, up to 100').setMinValue(1).setMaxValue(100).setRequired(true))
    .addUserOption((o) => o.setName('member').setDescription('Only from this person')),
  base('cases', 'See the moderation history of a member', P.ModerateMembers).addUserOption(userOpt),
];
