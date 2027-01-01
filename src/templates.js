// Ready-made server setups. Names are "English|French". The dashboard page uses this file too.
// Access: open, readonly (only staff post), private (only staff see).
const START = ['Start here|Pour commencer', 'readonly', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces']]];
const STAFF = ['Staff|Équipe', 'private', [['text', '🔒', 'staff-chat|discussion-équipe'], ['text', '🧾', 'logs|journal']]];
const HELP = ['Help|Aide', 'open', [['forum', '❓', 'questions|questions'], ['text', '💡', 'suggestions|suggestions']]];
const chat = (...more) => ['Chat|Discussion', 'open', [['text', '💬', 'general|général'], ['text', '📸', 'photos|photos'], ...more]];
const voice = (...rooms) => ['Voice|Vocal', 'open', rooms.map(([emoji, name]) => ['voice', emoji, name])];
const ROLES = [['Admin|Admin', '#e0457b', 'admin'], ['Moderator|Modérateur', '#6d28d9', 'moderator'], ['Member|Membre', '#3b82f6', 'member']];

export const TEMPLATES = {
  community: { emoji: '🏡', name: 'Community|Communauté', roles: ROLES, categories: [START, chat(['text', '🎉', 'events|événements']), voice(['🔊', 'Lounge|Salon'], ['🎵', 'Music|Musique']), HELP, STAFF] },
  support: { emoji: '🆘', name: 'Support server|Serveur d\'assistance', roles: [ROLES[0], ['Dev|Développeur', '#f59e0b', 'moderator'], ...ROLES.slice(1)], categories: [
    ['Info|Infos', 'readonly', [['text', '👋', 'welcome|bienvenue'], ['text', '📜', 'rules|règles'], ['announcement', '📢', 'announcements|annonces'], ['announcement', '🚀', 'updates|mises-à-jour'], ['text', '🎬', 'tiktok|tiktok']]],
    ['Support|Assistance', 'open', [['text', '❓', 'faq|faq', 'readonly'], ['text', '🆘', 'help|aide'], ['text', '🐛', 'bug-reports|problèmes'], ['text', '💡', 'suggestions|suggestions']]],
    ['Community|Communauté', 'open', [['text', '💬', 'general|général'], ['text', '🖼️', 'showcase|vitrine'], ['voice', '🔊', 'Lounge|Salon']]],
    ['Team|Équipe', 'private', [['text', '🔒', 'dev-chat|discussion-développeurs'], ['text', '🎫', 'ticket-talk|discussion-tickets']]]] },
  gaming: { emoji: '🎮', name: 'Gaming|Jeux vidéo', roles: [...ROLES, ['Streamer|Streameur', '#a855f7', 'member']], categories: [START, chat(['text', '🎬', 'clips|clips'], ['text', '🤝', 'find-a-team|trouver-une-équipe']), voice(['🎮', 'Squad 1|Équipe 1'], ['🎮', 'Squad 2|Équipe 2'], ['🔊', 'Lounge|Salon']), STAFF] },
  friends: { emoji: '🛋️', name: 'Friends|Entre amis', roles: [['Friend|Ami', '#f59e0b', 'member']], categories: [chat(['text', '😂', 'memes|memes'], ['text', '📅', 'plans|sorties']), voice(['🔊', 'Hangout|Détente'], ['🍿', 'Movie night|Soirée film'])] },
  study: { emoji: '📚', name: 'Study group|Groupe d\'étude', roles: [['Teacher|Professeur', '#e0457b', 'moderator'], ['Student|Élève', '#3b82f6', 'member']], categories: [START, ['Study|Étude', 'open', [['text', '📝', 'homework|devoirs'], ['text', '📎', 'resources|ressources'], ['forum', '❓', 'questions|questions']]], voice(['📖', 'Study room 1|Salle d\'étude 1'], ['📖', 'Study room 2|Salle d\'étude 2']), STAFF] },
  faith: { emoji: '🕊️', name: 'Faith group|Groupe de foi', roles: ROLES, categories: [START, ['Fellowship|Communion', 'open', [['text', '💬', 'general|général'], ['text', '🙏', 'prayer-requests|demandes-de-prière'], ['text', '📖', 'daily-verse|verset-du-jour'], ['text', '✨', 'testimonies|témoignages']]], voice(['🙏', 'Prayer room|Salle de prière'], ['🔊', 'Lounge|Salon']), STAFF] },
  business: { emoji: '💼', name: 'Shop or project|Boutique ou projet', roles: [['Team|Équipe', '#e0457b', 'moderator'], ['Customer|Client', '#22a06b', 'member']], categories: [START, chat(['text', '⭐', 'reviews|avis']), ['Support|Assistance', 'open', [['forum', '🛠️', 'support|assistance'], ['text', '❓', 'faq|faq', 'readonly']]], voice(['📞', 'Meeting|Réunion']), STAFF] },
};
// Whoever sets up the server gets the first three roles.
const TOP = [['Founder|Fondateur', '#ffd27a', 'top'], ['Owner|Propriétaire', '#f5b942', 'top'], ROLES[0]];
for (const plan of Object.values(TEMPLATES)) plan.roles = [...TOP, ...plan.roles.filter((r) => r !== ROLES[0])];
export const pick = (text, lang) => text.split('|')[lang === 'fr' ? 1 : 0];

// Permissions that can be set per channel, in the order the dashboard shows them.
export const CHANNEL_PERMS = ['ViewChannel', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'AttachFiles', 'EmbedLinks', 'AddReactions', 'UseExternalEmojis', 'MentionEveryone', 'ReadMessageHistory', 'UseApplicationCommands', 'Connect', 'Speak', 'Stream', 'UseVAD', 'MuteMembers', 'MoveMembers', 'ManageMessages', 'ManageThreads', 'ManageChannels', 'CreateInstantInvite'];
// Permissions of a whole role, sorted the way the role window shows them.
export const PERM_GROUPS = {
  basics: ['ViewChannel', 'CreateInstantInvite', 'ChangeNickname'],
  messages: ['SendMessages', 'ReadMessageHistory', 'AttachFiles', 'EmbedLinks', 'AddReactions', 'UseExternalEmojis', 'UseExternalStickers', 'SendVoiceMessages', 'SendPolls', 'UseApplicationCommands', 'UseExternalApps', 'SendTTSMessages', 'MentionEveryone'],
  threads: ['CreatePublicThreads', 'CreatePrivateThreads', 'SendMessagesInThreads'],
  voice: ['Connect', 'Speak', 'Stream', 'UseVAD', 'UseSoundboard', 'UseExternalSounds', 'UseEmbeddedActivities', 'RequestToSpeak', 'SetVoiceChannelStatus', 'PrioritySpeaker'],
  events: ['CreateEvents', 'ManageEvents', 'CreateGuildExpressions', 'ManageGuildExpressions'],
  moderation: ['ManageMessages', 'PinMessages', 'BypassSlowmode', 'ManageThreads', 'MuteMembers', 'DeafenMembers', 'MoveMembers', 'ManageNicknames', 'ModerateMembers', 'KickMembers', 'BanMembers'],
  server: ['ManageChannels', 'ManageRoles', 'ManageGuild', 'ManageWebhooks', 'ViewAuditLog', 'ViewGuildInsights', 'ViewCreatorMonetizationAnalytics'],
  full: ['Administrator'],
};
export const ROLE_PERMS = Object.values(PERM_GROUPS).flat();
// The levels below say nothing about these, so picking a level leaves them as they are.
const EXTRAS = ['UseExternalStickers', 'SendVoiceMessages', 'SendPolls', 'UseExternalApps', 'SendTTSMessages', 'CreatePrivateThreads', 'UseSoundboard', 'UseExternalSounds', 'UseEmbeddedActivities', 'RequestToSpeak', 'SetVoiceChannelStatus', 'CreateEvents', 'CreateGuildExpressions'];
const STAFF_EXTRAS = ['PinMessages', 'BypassSlowmode', 'DeafenMembers', 'PrioritySpeaker', 'ManageEvents'];
const TOP_EXTRAS = ['ManageGuildExpressions', 'ViewGuildInsights', 'ViewCreatorMonetizationAnalytics'];
export const LATER_PERMS = [...EXTRAS, ...STAFF_EXTRAS, ...TOP_EXTRAS];
export const LEFT_ALONE = { member: EXTRAS, moderator: [...EXTRAS, ...STAFF_EXTRAS], admin: LATER_PERMS };
const MEMBER = ['ViewChannel', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'AttachFiles', 'EmbedLinks', 'AddReactions', 'UseExternalEmojis', 'ReadMessageHistory', 'UseApplicationCommands', 'Connect', 'Speak', 'Stream', 'UseVAD', 'ChangeNickname', 'CreateInstantInvite'];
// The level a list of permissions belongs to, or "custom".
export const levelOf = (list) => Object.keys(PRESETS).find((k) => { const own = list.filter((p) => !LEFT_ALONE[k].includes(p)); return own.length === PRESETS[k].length && PRESETS[k].every((p) => own.includes(p)); }) ?? 'custom';
export const PRESETS = {
  member: MEMBER,
  moderator: [...MEMBER, 'ManageMessages', 'ManageThreads', 'MuteMembers', 'MoveMembers', 'ManageNicknames', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ViewAuditLog'],
  admin: ['Administrator'],
};
// Groups of roles, highest first. "also" lists other names that mean the same.
export const GROUPS = {
  owner: { emoji: '👑', name: 'Owner|Propriétaire', color: '#ffd27a', permissions: MEMBER, also: ['founder', 'fondateur'] },
  admin: { emoji: '🛡️', name: 'Admin|Admin', color: '#e0457b', permissions: PRESETS.admin, also: ['administrator', 'administrateur', 'co owner'] },
  staff: { emoji: '🧰', name: 'Staff|Équipe', color: '#f59e0b', permissions: [...MEMBER, 'ManageMessages', 'ManageThreads', 'MuteMembers'], also: ['team', 'équipe'] },
  event: { emoji: '🎉', name: 'Event team|Équipe événements', color: '#22a06b', permissions: [...MEMBER, 'MentionEveryone', 'ManageThreads', 'MoveMembers'], also: ['event', 'event staff', 'event manager', 'events team', 'événement', 'animateur'] },
  moderator: { emoji: '🔨', name: 'Moderator|Modérateur', color: '#6d28d9', permissions: PRESETS.moderator, also: ['mod', 'head mod', 'senior mod'] },
  trial: { emoji: '🌱', name: 'Trial mod|Modérateur à l\'essai', color: '#a98bff', permissions: [...MEMBER, 'ManageMessages', 'MuteMembers', 'ModerateMembers'], also: ['trial moderator', 'trial', 'trainee mod', 'helper', 'modo test', 'modérateur test'] },
  member: { emoji: '👤', name: 'Member|Membre', color: '#3b82f6', permissions: MEMBER, also: ['verified', 'vérifié', 'normal member', 'user'] },
};
