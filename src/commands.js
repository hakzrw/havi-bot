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

// Commands that every member may use
const open = (name, description) => new SlashCommandBuilder().setName(name).setDescription(description).setContexts(InteractionContextType.Guild);
const MONTHS = [['January', 'janvier'], ['February', 'février'], ['March', 'mars'], ['April', 'avril'], ['May', 'mai'], ['June', 'juin'], ['July', 'juillet'], ['August', 'août'], ['September', 'septembre'], ['October', 'octobre'], ['November', 'novembre'], ['December', 'décembre']];

const built = [
  // Everyone may use this one.
  new SlashCommandBuilder().setName('new').setDescription("See what Haki can do and what's new").setContexts(InteractionContextType.Guild),
  open('help', 'See what you can do on this server'),
  open('feedback', 'Tell the people who make Haki about a bug or an idea')
    .addStringOption((o) => o.setName('about').setDescription('What is it?').setRequired(true).addChoices({ name: 'A bug', value: 'bug' }, { name: 'An idea', value: 'idea' }))
    .addStringOption((o) => o.setName('message').setDescription('What happened, or what would you like?').setMaxLength(1500).setRequired(true)),
  open('ticket', 'Open a private ticket for the team of this server'),
  open('modmail', 'Write a private message to the team of this server'),
  open('suggest', 'Suggest an idea to this server').addStringOption((o) => o.setName('idea').setDescription('Your idea').setMaxLength(1500).setRequired(true)),
  open('mydata', 'See or delete what Haki keeps about you on this server'),
  open('birthday', 'Birthdays on this server')
    .addSubcommand((s) => s.setName('set').setDescription('Save your birthday, without the year')
      .addIntegerOption((o) => o.setName('day').setDescription('The day, from 1 to 31').setMinValue(1).setMaxValue(31).setRequired(true))
      .addIntegerOption((o) => o.setName('month').setDescription('The month').setRequired(true).addChoices(...MONTHS.map(([name], n) => ({ name, value: n + 1 })))))
    .addSubcommand((s) => s.setName('list').setDescription('See the next birthdays'))
    .addSubcommand((s) => s.setName('remove').setDescription('Remove your birthday')),
  open('invites', 'See how many people someone invited').addUserOption((o) => o.setName('member').setDescription('Who. You, if you leave this out')),
  open('rank', 'See your level').addUserOption((o) => o.setName('member').setDescription('Who. You, if you leave this out')),
  open('top', 'See the most active members'),
  open('daily', 'Get your coins of the day'),
  open('balance', 'See how many coins you have'),
  open('shop', 'Buy roles with your coins'),
  open('pay', 'Give coins to someone').addUserOption((o) => o.setName('member').setDescription('Who gets them').setRequired(true)).addIntegerOption((o) => o.setName('amount').setDescription('How many').setMinValue(1).setMaxValue(10_000_000).setRequired(true)),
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
  base('poll', 'Start a poll in this channel', P.ManageMessages)
    .addStringOption((o) => o.setName('question').setDescription('What do you want to ask?').setMaxLength(300).setRequired(true))
    .addStringOption((o) => o.setName('answers').setDescription('2 to 10 answers, with ; between them').setMaxLength(800).setRequired(true))
    .addIntegerOption((o) => o.setName('hours').setDescription('How many hours it lasts. 24 if you leave this out').setMinValue(1).setMaxValue(768))
    .addBooleanOption((o) => o.setName('several').setDescription('People may pick more than one answer')),
  base('cases', 'See the moderation history of a member', P.ModerateMembers).addUserOption(userOpt),
];

// Discord shows these to people who use it in French. The commands keep one name, so everyone can explain them to each other.
export const FRENCH = {
  'See what you can do on this server': 'Voir ce que tu peux faire sur ce serveur', 'Tell the people who make Haki about a bug or an idea': 'Signaler un bug ou proposer une idée à l\'équipe de Haki', 'What is it?': 'De quoi s\'agit-il ?', 'A bug': 'Un bug', 'An idea': 'Une idée', 'What happened, or what would you like?': 'Que s\'est-il passé, ou que voudrais-tu ?',
  'Write a private message to the team of this server': 'Écrire un message privé à l\'équipe de ce serveur', 'See or delete what Haki keeps about you on this server': 'Voir ou supprimer ce que Haki garde sur toi sur ce serveur', 'Suggest an idea to this server': 'Proposer une idée à ce serveur', 'Your idea': 'Ton idée', 'Start a poll in this channel': 'Lancer un sondage dans ce salon',
  'What do you want to ask?': 'Que veux-tu demander ?', '2 to 10 answers, with ; between them': '2 à 10 réponses, séparées par ;', 'How many hours it lasts. 24 if you leave this out': 'Combien d\'heures il dure. 24 si tu ne choisis rien', 'People may pick more than one answer': 'On peut choisir plusieurs réponses',
  'See your level': 'Voir ton niveau', 'See the most active members': 'Voir les membres les plus actifs', 'Get your coins of the day': 'Recevoir tes pièces du jour', 'See how many coins you have': 'Voir combien de pièces tu as', 'Buy roles with your coins': 'Acheter des rôles avec tes pièces', 'Give coins to someone': 'Donner des pièces à quelqu\'un', 'Who gets them': 'Qui les reçoit', 'How many': 'Combien',
  ...Object.fromEntries(MONTHS), 'Open a private ticket for the team of this server': 'Ouvrir un ticket privé pour l\'équipe de ce serveur', 'Birthdays on this server': 'Les anniversaires sur ce serveur', 'Save your birthday, without the year': 'Enregistrer ton anniversaire, sans l\'année', 'The day, from 1 to 31': 'Le jour, de 1 à 31', 'The month': 'Le mois', 'See the next birthdays': 'Voir les prochains anniversaires', 'Remove your birthday': 'Supprimer ton anniversaire', 'See how many people someone invited': 'Voir combien de personnes quelqu\'un a invitées', 'Who. You, if you leave this out': 'Qui. Toi, si tu ne choisis personne',
  'Channel name, such as movie night': 'Nom du salon, comme soirée film', 'One standard emoji. Leave it out and I pick one that fits the name': 'Un emoji standard. Sans réponse, j\'en choisis un qui va avec le nom',
  'Short description shown at the top': 'Courte description affichée en haut', 'Category to put it in': 'Catégorie où le mettre', 'Hide it from everyone except you and admins': 'Le cacher à tout le monde, sauf toi et les admins', 'Which channel': 'Quel salon',
  'How many hours it stays open': 'Combien d\'heures il reste ouvert', 'What happens at the end. Lock if you leave this out': 'Ce qui se passe à la fin. Verrouillé si tu ne choisis rien', 'Lock it and keep the messages': 'Le verrouiller et garder les messages', 'Delete it and its messages': 'Le supprimer avec ses messages',
  'Who. You can also paste a user ID': 'Qui. Tu peux aussi coller un identifiant', 'Why. The person sees this': 'Pourquoi. La personne le voit',
  "See what Haki can do and what's new": 'Voir ce que Haki sait faire et les nouveautés', 'Get a private link to set up and manage this server': 'Recevoir un lien privé pour configurer et gérer ce serveur',
  'Create and manage channels': 'Créer et gérer les salons', 'Create a channel': 'Créer un salon', 'Text if you leave this out': 'Textuel si tu ne choisis rien', Text: 'Textuel', Voice: 'Vocal', Announcement: 'Annonces', Forum: 'Forum', Stage: 'Conférence',
  'Rename a channel': 'Renommer un salon', 'New emoji. Leave out to keep the current one': 'Nouvel emoji. Sans réponse, l\'actuel reste', 'Change the description of a channel': 'Changer la description d\'un salon', 'Move a channel to another category': 'Déplacer un salon dans une autre catégorie',
  'Stop members from posting in a channel': 'Empêcher les membres d\'écrire dans un salon', 'Let members post in a channel again': 'Laisser de nouveau les membres écrire dans un salon', 'Delete a channel, after asking you to confirm': 'Supprimer un salon, après ta confirmation',
  'Channels that close by themselves': 'Des salons qui se ferment tout seuls', 'Create a text channel that closes after a while': 'Créer un salon textuel qui se ferme après un moment', 'Make an existing channel temporary, or change its timer': 'Rendre un salon existant temporaire, ou changer son minuteur', 'Cancel the timer so the channel stays open': 'Annuler le minuteur pour que le salon reste ouvert',
  'Create categories': 'Créer des catégories', 'Create a category': 'Créer une catégorie', 'Category name': 'Nom de la catégorie',
  'Write an announcement and post it as the bot': 'Écrire une annonce et la publier au nom du bot', 'Who to notify. Nobody if you leave this out': 'Qui notifier. Personne si tu ne choisis rien', Nobody: 'Personne', '@everyone': '@everyone', '@here': '@here',
  'Warn a member': 'Avertir un membre', 'Stop a member from talking for a while': 'Empêcher un membre d\'écrire pendant un moment', 'How long, in minutes': 'Combien de temps, en minutes', 'End a timeout early': 'Mettre fin plus tôt à une exclusion', 'Remove a member. They can come back with an invite': 'Retirer un membre. Il peut revenir avec une invitation',
  'Ban someone': 'Bannir quelqu\'un', 'Also delete their messages from the last hours': 'Supprimer aussi ses messages des dernières heures', 'Lift a ban': 'Lever un bannissement', 'Delete recent messages in this channel': 'Supprimer les messages récents de ce salon', 'How many, up to 100': 'Combien, jusqu\'à 100', 'Only from this person': 'Seulement ceux de cette personne', 'See the moderation history of a member': 'Voir l\'historique de modération d\'un membre',
};
const OPTIONS = { about: 'sujet', message: 'message', idea: 'idée', question: 'question', answers: 'réponses', several: 'plusieurs', day: 'jour', month: 'mois', name: 'nom', emoji: 'emoji', topic: 'sujet', category: 'catégorie', private: 'privé', channel: 'salon', hours: 'heures', ending: 'fin', member: 'membre', reason: 'raison', type: 'type', ping: 'notifier', minutes: 'minutes', delete_hours: 'heures_supprimées', amount: 'nombre' };
const SUBCOMMAND = 1;
const localize = (x) => ({
  ...x, description_localizations: { fr: FRENCH[x.description] },
  ...(x.type > SUBCOMMAND && OPTIONS[x.name] ? { name_localizations: { fr: OPTIONS[x.name] } } : {}),
  ...(x.choices ? { choices: x.choices.map((c) => ({ ...c, name_localizations: { fr: FRENCH[c.name] } })) } : {}),
  ...(x.options ? { options: x.options.map(localize) } : {}),
});
// The top level has type 1 too, so its name never changes.
export const commands = built.map((c) => ({ toJSON: () => localize(c.toJSON()) }));
