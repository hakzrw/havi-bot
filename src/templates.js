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
  gaming: { emoji: '🎮', name: 'Gaming|Jeux vidéo', roles: [...ROLES, ['Streamer|Streameur', '#a855f7', 'member']], categories: [START, chat(['text', '🎬', 'clips|clips'], ['text', '🤝', 'find-a-team|trouver-une-équipe']), voice(['🎮', 'Squad 1|Équipe 1'], ['🎮', 'Squad 2|Équipe 2'], ['🔊', 'Lounge|Salon']), STAFF] },
  friends: { emoji: '🛋️', name: 'Friends|Entre amis', roles: [['Friend|Ami', '#f59e0b', 'member']], categories: [chat(['text', '😂', 'memes|memes'], ['text', '📅', 'plans|sorties']), voice(['🔊', 'Hangout|Détente'], ['🍿', 'Movie night|Soirée film'])] },
  study: { emoji: '📚', name: 'Study group|Groupe d\'étude', roles: [['Teacher|Professeur', '#e0457b', 'moderator'], ['Student|Élève', '#3b82f6', 'member']], categories: [START, ['Study|Étude', 'open', [['text', '📝', 'homework|devoirs'], ['text', '📎', 'resources|ressources'], ['forum', '❓', 'questions|questions']]], voice(['📖', 'Study room 1|Salle d\'étude 1'], ['📖', 'Study room 2|Salle d\'étude 2']), STAFF] },
  faith: { emoji: '🕊️', name: 'Faith group|Groupe de foi', roles: ROLES, categories: [START, ['Fellowship|Communion', 'open', [['text', '💬', 'general|général'], ['text', '🙏', 'prayer-requests|demandes-de-prière'], ['text', '📖', 'daily-verse|verset-du-jour'], ['text', '✨', 'testimonies|témoignages']]], voice(['🙏', 'Prayer room|Salle de prière'], ['🔊', 'Lounge|Salon']), STAFF] },
  business: { emoji: '💼', name: 'Shop or project|Boutique ou projet', roles: [['Team|Équipe', '#e0457b', 'moderator'], ['Customer|Client', '#22a06b', 'member']], categories: [START, chat(['text', '⭐', 'reviews|avis']), ['Support|Assistance', 'open', [['forum', '🛠️', 'support|assistance'], ['text', '❓', 'faq|faq', 'readonly']]], voice(['📞', 'Meeting|Réunion']), STAFF] },
};
export const pick = (text, lang) => text.split('|')[lang === 'fr' ? 1 : 0];

// Permissions that can be set per channel, in the order the dashboard shows them.
export const CHANNEL_PERMS = ['ViewChannel', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'AttachFiles', 'EmbedLinks', 'AddReactions', 'UseExternalEmojis', 'MentionEveryone', 'ReadMessageHistory', 'UseApplicationCommands', 'Connect', 'Speak', 'Stream', 'UseVAD', 'MuteMembers', 'MoveMembers', 'ManageMessages', 'ManageThreads', 'ManageChannels', 'CreateInstantInvite'];
export const ROLE_PERMS = [...new Set([...CHANNEL_PERMS, 'ChangeNickname', 'ManageNicknames', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ManageRoles', 'ManageGuild', 'ManageWebhooks', 'ViewAuditLog', 'Administrator'])];
const MEMBER = ['ViewChannel', 'SendMessages', 'SendMessagesInThreads', 'CreatePublicThreads', 'AttachFiles', 'EmbedLinks', 'AddReactions', 'UseExternalEmojis', 'ReadMessageHistory', 'UseApplicationCommands', 'Connect', 'Speak', 'Stream', 'UseVAD', 'ChangeNickname', 'CreateInstantInvite'];
export const PRESETS = {
  member: MEMBER,
  moderator: [...MEMBER, 'ManageMessages', 'ManageThreads', 'MuteMembers', 'MoveMembers', 'ManageNicknames', 'ModerateMembers', 'KickMembers', 'BanMembers', 'ViewAuditLog'],
  admin: ['Administrator'],
};
