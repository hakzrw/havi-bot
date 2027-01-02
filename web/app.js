import { nextTheme, theme } from '/theme.js';
import { accountPages } from '/account.js';
import { charts as makeCharts } from '/charts.js';
import { peoplePages } from '/people.js';
import { clubPages } from '/club.js';
import { movePages } from '/move.js';
import { dropdowns } from '/menus.js';
import { doorPages } from '/door.js';
import { suggestEmojis } from '/emojis.js';
import { formatName, isJoined, placeOf, planNames, STYLES, UserError, usesEmoji, withNew } from '/names.js';
import { funPages } from '/fun.js';
import { lifePages } from '/life.js';
import { topicsFor } from '/niches.js';
import { noticeArea } from '/notices.js';
import { scene } from '/scene.js';
import { readyPart } from '/ready.js';
import { sampler } from '/samples.js';
import { shieldPages } from '/shield.js';
import { supportPages } from '/support.js';
import { CHANNEL_PERMS, GROUPS, LEFT_ALONE, levelOf, PERM_GROUPS, pick as word, PRESETS, ROLE_PERMS, TEMPLATES } from '/templates.js';
import { EN as EN2, FR as FR2 } from '/text.js';

const EN = {
  upHost: 'Haki runs online. New versions install themselves.', noVolume: 'Haki has no storage yet, so it forgets its settings, history and timers at every update. In Railway, add a volume to the havi-bot service.',signText: 'To sign in, use /dashboard in a server you own or manage, or write "dashboard" to Haki. Each person sees only the servers where they are the owner or an admin.',
  upTitle: 'Updates', upText: 'Haki looks for a new version every 5 minutes, installs it and restarts by itself. Your token and data stay as they are.', upOff: 'Automatic updates aren\'t set up in this copy.', upCheck: 'Check now', upNone: 'You have the latest version.', upYes: 'Version {v} is being installed. This page reconnects by itself.', version: 'Version', e_update: 'Couldn\'t check for updates. Try again later.',
  g_protect: 'Protect', moderation: 'Moderation', automod: 'AutoMod', settings: 'Settings', hidden: 'Hidden from the bot', giveAccess: 'Give the bot full access', accessText: 'The bot needs the Administrator permission to see hidden channels and do everything on this page. The button opens Discord, where you approve it.',
  find: 'Find', noMember: 'Nobody found.', a_warn: 'Warn', a_timeout: 'Timeout', a_untimeout: 'End timeout', a_kick: 'Kick', a_ban: 'Ban', a_unban: 'Unban', reason: 'Reason (the person sees it)', minutes: 'How long', m10: '10 minutes', h1: '1 hour', d1: '1 day', d7: '1 week', wipe: 'Also delete their messages', w0: 'No', w1: 'From the last hour', w24: 'From the last day', w168: 'From the last week',
  history: 'History', noCases: 'No warnings or punishments yet.', by: 'by', notTold: 'Done, but the bot couldn\'t send them a DM about it.', timedOut: 'Timed out', banId: 'Ban by user ID',
  amHelp: 'These filters block messages before anyone sees them. They run inside Discord, so they work even when the bot is off. Admins are never blocked.', f_invites: 'Invites to other servers', f_words: 'Your blocked words', f_profanity: 'Bad language, sexual content and slurs', f_spam: 'Spam', f_mentions: 'Messages that mention more than 8 people', turnOn: 'Turn on', turnOff: 'Turn off', on: 'On', off: 'Off', taken: 'Handled by another rule', wordsHelp: 'One word per line. Use *word* to also match it inside longer words.', otherRules: 'Rules from Discord or other bots', amNone: 'The bot can\'t manage AutoMod yet. Give it full access first.',
  logTitle: 'Log channel', logHelp: 'The bot writes each punishment and AutoMod alert there. Pick a private channel.', logNone: 'No log channel', dmTitle: 'Control the server by DM', dmText: 'Right-click the bot in your server and choose Message, then write help. It obeys the owner and admins, each for their own servers.', aiTitle: 'AI helper in DMs', aiText: 'With an Anthropic API key, you can write to the bot normally. It makes changes for you and helps you solve problems. Anthropic charges your account for use, and receives what you write plus the server details needed to answer, such as channel names and moderation cases.', aiKey: 'API key', aiSpend: 'Create a key and set a spending limit', aiOn: 'The AI helper is on.', aiRemove: 'Turn off and remove the key',
  e_owner: 'Nobody can do that to the server owner.', e_self: 'That isn\'t possible for you or the bot.', e_not_member: 'That person isn\'t in the server.', e_bot_outranked: 'The bot can\'t do that to this person. They may be an admin, or their role is above the bot\'s. In Server Settings, Roles, drag the bot\'s role higher.', e_bad_minutes: 'A timeout lasts from 1 minute to 28 days.', e_no_words: 'Add at least one word first.', e_automod_taken: 'Another rule already does this, and Discord allows only one.', e_bad_key: 'Anthropic didn\'t accept that key.', e_key_check: 'Couldn\'t reach Anthropic to check the key. Try again.',
  home: 'Home', g_channels: 'Channels', g_talk: 'Messages', allChannels: 'All channels', online: 'is online', ping: 'Ping', status: 'Server status', allGood: 'Haki has its permissions', allGoodText: 'The bot has every permission it needs.', notGood: 'Some permissions are missing', open: 'Open',
  statMembers: 'Members', statChannels: 'Channels', statTimers: 'Timers running', statLocked: 'Locked channels', quick: 'Quick actions', writeNews: 'Write an announcement', next: 'Closing soon', search: 'Page, action or channel', nothing: 'Nothing found.', auto: 'Theme: like your device', dark: 'Theme: dark', light: 'Theme: light',
  channels: 'Channels', temp: 'Temporary', announce: 'Announcements', members: 'members', newChannel: 'New channel', newCategory: 'New category',
  noCategory: 'Without a category', emptyCategory: 'No channels here yet.', edit: 'Edit', lock: 'Lock', unlock: 'Unlock', del: 'Delete', cancel: 'Cancel', save: 'Save', create: 'Create',
  locked: 'Locked', private: 'Private', voice: 'Voice', announcement: 'Announcement', text: 'Text', name: 'Name', emoji: 'Emoji', type: 'Type', category: 'Category', topic: 'Topic (optional)',
  isPrivate: 'Private: only the people you choose can see it', result: 'It will be named', editChannel: 'Edit channel', deleteTitle: 'Delete this channel?',
  deleteText: 'Every message in it is erased too. This can\'t be undone.', newTemp: 'New temporary channel', tempEmpty: 'No channel has a timer right now.', tempHelp: 'These channels close by themselves. The bot has to be running when the time comes. If it is off, it closes them when it next starts.',
  until: 'Open until', ending: 'When the time is up', endLock: 'Lock it and keep the messages', endDelete: 'Delete it and its messages', keep: 'Remove timer', makeTemp: 'Make temporary', changeTimer: 'Change timer', useExisting: 'Use an existing channel', whichChannel: 'Channel', oldToo: 'Every message in this channel will be deleted at that time, including the old ones.', timerNote: 'Haki posts the closing time in the channel. You can cancel the timer until then.', willLock: 'Locks', willDelete: 'Deleted',
  postIn: 'Post in', message: 'Message', placeholder: '# Title\n\nYour message', notify: 'Notify', nobody: 'Nobody', everyone: '@everyone', here: '@here (online now)', post: 'Post', postPing: 'Post and notify', preview: 'Preview', noPost: 'The bot can\'t post in any text channel yet.',
  quiet: 'Nobody will be notified, even though your text mentions them. To notify people, choose it under Notify.',
  done: 'Done.', posted: 'Posted.', notIn: 'The bot isn\'t in a server yet', notInText: 'Add it, then come back to this page.', add: 'Add to my server', offline: 'The bot isn\'t running. Start it again, and this page will reconnect.', session: 'This page was opened without its private link. Use the link in the bot window.',
  loading: 'Loading…',
  e_custom_emoji: 'Discord doesn\'t allow custom server emojis in channel names. Pick a standard one.', e_one_emoji: 'Pick exactly one emoji.', e_empty_name: 'Give it a name with letters or numbers.', e_long_name: 'That name is too long.', e_long_text: 'That text is too long.', e_empty_text: 'Write something first.', e_voice_lock: 'A voice channel can only be deleted when the time is up.', e_no_access: 'Haki can\'t manage that channel. Give its role access first.', e_needed_channel: 'Discord needs that channel for your Community server, so it can\'t be deleted.', e_bad_time: 'Pick a closing time in the future, within a year.', e_gone: 'That no longer exists. The page has been refreshed.',
  e_rate_limit: 'Discord only allows a couple of changes per channel every 10 minutes. Try again in {n} min.', e_bot_permission: 'Discord says the bot doesn\'t have permission for that.', e_rejected: 'Discord didn\'t accept that.', e_unknown: 'Something went wrong. The details are in the bot window.', e_unknownOnline: 'Something went wrong. Try again. If it keeps happening, open a ticket under Support.', offlineOnline: 'Haki isn\'t answering right now. This page reconnects by itself.', e_invalid: 'That didn\'t work.',
};
const FR = {
  upHost: 'Haki tourne en ligne. Les nouvelles versions s\'installent toutes seules.', noVolume: 'Haki n\'a pas encore de stockage, donc il oublie ses réglages, son historique et ses minuteurs à chaque mise à jour. Dans Railway, ajoute un espace de stockage (« Volume ») au service havi-bot.',
  upTitle: 'Mises à jour', upText: 'Haki cherche une nouvelle version toutes les 5 minutes, l\'installe et redémarre tout seul. Ton jeton et tes données ne changent pas.', upOff: 'Les mises à jour automatiques ne sont pas configurées dans cette copie.', upCheck: 'Vérifier maintenant', upNone: 'Tu as la dernière version.', upYes: 'La version {v} s\'installe. Cette page se reconnecte toute seule.', version: 'Version', e_update: 'Impossible de vérifier les mises à jour. Réessaie plus tard.',
  g_protect: 'Protection', moderation: 'Modération', automod: 'AutoMod', settings: 'Réglages', hidden: 'Caché au bot', giveAccess: 'Donner l\'accès complet au bot', accessText: 'Le bot a besoin de la permission Administrateur pour voir les salons cachés et tout faire sur cette page. Le bouton ouvre Discord, où tu l\'autorises.',
  find: 'Chercher', noMember: 'Personne trouvé.', a_warn: 'Avertir', a_timeout: 'Exclure temporairement', a_untimeout: 'Lever l\'exclusion', a_kick: 'Expulser', a_ban: 'Bannir', a_unban: 'Débannir', reason: 'Raison (la personne la voit)', minutes: 'Durée', m10: '10 minutes', h1: '1 heure', d1: '1 jour', d7: '1 semaine', wipe: 'Supprimer aussi ses messages', w0: 'Non', w1: 'De la dernière heure', w24: 'Du dernier jour', w168: 'De la dernière semaine',
  history: 'Historique', noCases: 'Aucun avertissement ni sanction pour le moment.', by: 'par', notTold: 'C\'est fait, mais le bot n\'a pas pu lui envoyer de message privé.', timedOut: 'Exclu temporairement', banId: 'Bannir par identifiant',
  amHelp: 'Ces filtres bloquent les messages avant que quelqu\'un les voie. Ils tournent dans Discord, donc ils marchent même quand le bot est éteint. Les admins ne sont jamais bloqués.', f_invites: 'Invitations vers d\'autres serveurs', f_words: 'Tes mots interdits', f_profanity: 'Grossièretés, contenu sexuel et insultes', f_spam: 'Messages indésirables', f_mentions: 'Messages qui mentionnent plus de 8 personnes', turnOn: 'Activer', turnOff: 'Désactiver', on: 'Activé', off: 'Désactivé', taken: 'Géré par une autre règle', wordsHelp: 'Un mot par ligne. Utilise *mot* pour le bloquer aussi à l\'intérieur d\'autres mots.', otherRules: 'Règles de Discord ou d\'autres bots', amNone: 'Le bot ne peut pas encore gérer AutoMod. Donne-lui d\'abord l\'accès complet.',
  logTitle: 'Salon du journal', logHelp: 'Le bot y écrit chaque sanction et alerte AutoMod. Choisis un salon privé.', logNone: 'Pas de journal', dmTitle: 'Contrôler le serveur par message privé', dmText: 'Fais un clic droit sur le bot dans ton serveur, choisis Message, puis écris aide. Il obéit au propriétaire et aux admins, chacun pour ses serveurs.', aiTitle: 'Assistant IA en message privé', aiText: 'Avec une clé API Anthropic, tu peux écrire au bot normalement. Il fait les changements pour toi et t\'aide à résoudre des problèmes. Anthropic facture l\'utilisation sur ton compte et reçoit ce que tu écris, avec les infos du serveur utiles à la réponse, comme les noms des salons et les sanctions.', aiKey: 'Clé API', aiSpend: 'Créer une clé et fixer une limite de dépenses', aiOn: 'L\'assistant IA est activé.', aiRemove: 'Désactiver et retirer la clé',
  e_owner: 'Personne ne peut faire ça au propriétaire du serveur.', e_self: 'Ce n\'est pas possible pour toi ni pour le bot.', e_not_member: 'Cette personne n\'est pas sur le serveur.', e_bot_outranked: 'Le bot ne peut pas faire ça à cette personne. Elle est peut-être admin, ou son rôle est au-dessus de celui du bot. Dans Paramètres du serveur, Rôles, monte le rôle du bot.', e_bad_minutes: 'Une exclusion dure de 1 minute à 28 jours.', e_no_words: 'Ajoute d\'abord au moins un mot.', e_automod_taken: 'Une autre règle le fait déjà, et Discord n\'en permet qu\'une.', e_bad_key: 'Anthropic n\'a pas accepté cette clé.', e_key_check: 'Impossible de joindre Anthropic pour vérifier la clé. Réessaie.',
  home: 'Accueil', g_channels: 'Salons', g_talk: 'Messages', allChannels: 'Tous les salons', online: 'est en ligne', ping: 'Latence', status: 'État du serveur', allGood: 'Haki a ses permissions', allGoodText: 'Le bot a toutes les permissions nécessaires.', notGood: 'Il manque des permissions', open: 'Ouvrir',
  statMembers: 'Membres', statChannels: 'Salons', statTimers: 'Minuteurs actifs', statLocked: 'Salons verrouillés', quick: 'Actions rapides', writeNews: 'Écrire une annonce', next: 'Bientôt fermés', search: 'Page, action ou salon', nothing: 'Aucun résultat.', auto: 'Thème : comme ton appareil', dark: 'Thème : sombre', light: 'Thème : clair',
  channels: 'Salons', temp: 'Temporaires', announce: 'Annonces', members: 'membres', newChannel: 'Nouveau salon', newCategory: 'Nouvelle catégorie',
  noCategory: 'Sans catégorie', emptyCategory: 'Aucun salon ici pour le moment.', edit: 'Modifier', lock: 'Verrouiller', unlock: 'Déverrouiller', del: 'Supprimer', cancel: 'Annuler', save: 'Enregistrer', create: 'Créer',
  locked: 'Verrouillé', private: 'Privé', voice: 'Vocal', announcement: 'Annonces', text: 'Texte', name: 'Nom', emoji: 'Emoji', type: 'Type', category: 'Catégorie', topic: 'Sujet (facultatif)',
  isPrivate: 'Privé : seules les personnes choisies le voient', result: 'Il s\'appellera', editChannel: 'Modifier le salon', deleteTitle: 'Supprimer ce salon ?',
  deleteText: 'Tous ses messages seront effacés aussi. C\'est définitif.', newTemp: 'Nouveau salon temporaire', tempEmpty: 'Aucun salon n\'a de minuteur pour le moment.', tempHelp: 'Ces salons se ferment tout seuls. Le bot doit être allumé à ce moment-là. S\'il est éteint, il les ferme à son prochain démarrage.',
  until: 'Ouvert jusqu\'au', ending: 'À la fin', endLock: 'Le verrouiller et garder les messages', endDelete: 'Le supprimer avec ses messages', keep: 'Retirer le minuteur', makeTemp: 'Rendre temporaire', changeTimer: 'Changer le minuteur', useExisting: 'Utiliser un salon existant', whichChannel: 'Salon', oldToo: 'Tous les messages de ce salon seront supprimés à ce moment-là, même les anciens.', timerNote: 'Haki publie l\'heure de fermeture dans le salon. Tu peux annuler le minuteur jusque-là.', willLock: 'Verrouillage', willDelete: 'Suppression',
  postIn: 'Publier dans', message: 'Message', placeholder: '# Titre\n\nTon message', notify: 'Notifier', nobody: 'Personne', everyone: '@everyone', here: '@here (en ligne)', post: 'Publier', postPing: 'Publier et notifier', preview: 'Aperçu', noPost: 'Le bot ne peut encore écrire dans aucun salon textuel.',
  quiet: 'Personne ne sera notifié, même si ton texte les mentionne. Pour notifier, choisis-le dans Notifier.',
  done: 'C\'est fait.', posted: 'C\'est publié.', notIn: 'Le bot n\'est encore dans aucun serveur', notInText: 'Ajoute-le, puis reviens sur cette page.', add: 'Ajouter à mon serveur', offline: 'Le bot est éteint. Relance-le et cette page se reconnectera.', session: 'Cette page a été ouverte sans son lien privé. Utilise le lien affiché dans la fenêtre du bot.',
  loading: 'Chargement…',
  e_custom_emoji: 'Discord n\'accepte pas les emojis personnalisés dans les noms de salon. Choisis un emoji standard.', e_one_emoji: 'Choisis un seul emoji.', e_empty_name: 'Donne-lui un nom avec des lettres ou des chiffres.', e_long_name: 'Ce nom est trop long.', e_long_text: 'Ce texte est trop long.', e_empty_text: 'Écris d\'abord un message.', e_voice_lock: 'Un salon vocal ne peut être que supprimé à la fin.', e_no_access: 'Haki ne peut pas gérer ce salon. Donne d\'abord l\'accès à son rôle.', e_needed_channel: 'Discord a besoin de ce salon pour ton serveur Communauté, il ne peut donc pas être supprimé.', e_bad_time: 'Choisis une heure de fermeture à venir, dans l\'année.', e_gone: 'Ça n\'existe plus. La page a été actualisée.',
  e_rate_limit: 'Discord limite les modifications à quelques-unes par salon toutes les 10 minutes. Réessaie dans {n} min.', e_bot_permission: 'Discord indique que le bot n\'a pas la permission de faire ça.', e_rejected: 'Discord a refusé.', e_unknown: 'Un problème est survenu. Les détails sont dans la fenêtre du bot.', e_unknownOnline: 'Un problème est survenu. Réessaie. Si ça continue, ouvre un ticket sous Assistance.', offlineOnline: 'Haki ne répond pas pour le moment. Cette page se reconnecte toute seule.', e_invalid: 'Ça n\'a pas marché.',
};
const EMOJIS = ['💬', '📢', '🎂', '🎉', '🙏', '📖', '🎮', '🎬', '🎵', '📸', '🍿', '❓', '📌', '👋', '🔊', '🌙', '💡', '❤️'];

Object.assign(EN, EN2); Object.assign(FR, FR2);
let lang = localStorage.lang ?? (navigator.language.startsWith('fr') ? 'fr' : 'en');
let view = 'home'; let triesOpen = false;
// Where this tab was before a refresh. Any other way to this page starts fresh.
const back = (() => { try { const x = sessionStorage.place; delete sessionStorage.place; const was = JSON.parse(x); return was?.pressed || performance.getEntriesByType('navigation')[0]?.type === 'reload' ? was : null; } catch { return null; } })();
let state = null; let started = null; let shown = ''; let problem = null; let guildId = localStorage.guild;
// French puts a space before these signs, and a line must not break there.
const say = (k) => (lang === 'fr' ? (FR[k] ?? k).replace(/ (?=[?!:;»])|(?<=«) /g, '\u00a0') : EN[k] ?? k);
// Online there is no bot window to look at.
const t = (k) => say(state?.online && ['e_unknown', 'offline'].includes(k) ? `${k}Online` : k);
const $ = (id) => document.getElementById(id);
const guild = () => state?.guilds.find((g) => g.id === state.selected);
// A visitor from the Haki team only gets what the server allowed. Haki checks this again for each action.
const may = (action) => !guild()?.may || guild().may.includes(action);
const LOCKED = { members: 'memberlist', moderation: 'moderate', automod: 'automod', guard: 'guard', announce: 'announce', schedule: 'schedule', logs: 'logs', polls: 'poll', move: 'moveroles' };
const isVoice = (type) => type === 'voice' || type === 'stage';
const when = (ms) => new Intl.DateTimeFormat(lang, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(ms);

// Builds elements. Text from Discord is always added as text, never as HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  if (/^row( |$)/.test(props.className ?? '')) dress(el);
  return el;
}
// A row is a card. It starts with a colored square: the page's sign, in green for on and grey for off. Edit, rename and delete are icons.
const TONES = { g: ['verify', 'rules', 'welcome', 'members', 'support', 'devs', 'training', 'growth'], y: ['announce', 'schedule', 'polls', 'social', 'stars', 'coins', 'giveaways', 'updates', 'levels'], p: ['ideas', 'birthdays', 'menus', 'invites', 'alertset'], b: ['guard', 'moderation', 'automod', 'logs', 'backups', 'servers', 'temp', 'me', 'errors'] };
const toneOf = (v) => Object.keys(TONES).find((k) => TONES[k].includes(v)) ?? 'v';
const square = (sign, tone) => h('span', { className: `sq q-${tone}`, 'aria-hidden': 'true' }, sign);
function dress(el) {
  const first = el.firstElementChild; const acts = el.querySelector(':scope>.acts');
  if (first?.classList.contains('what') && ICONS[view]) {
    const tag = first.querySelector(':scope>.tag'); const has = (c) => tag?.classList.contains(c);
    el.prepend(square(icon(view), has('good') ? 'g' : has('shut') ? 'o' : tag?.textContent === t('off') ? 'n' : toneOf(view)));
  }
  for (const b of acts?.querySelectorAll('button') ?? []) {
    const sign = b.childElementCount || b.classList.contains('main') ? null : { [t('edit')]: ['pencil', 'roles'], [t('rename')]: ['pencil', 'roles'], [t('del')]: ['bin', 'bin'] }[b.textContent];
    if (sign) { b.replaceChildren(icon(sign[0]), h('span', {}, b.textContent)); b.className = `tile1 t-${sign[1]}`; }
  }
}
const ICONS = {
  fold: 'M9 6l6 6-6 6',
  g_team: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.500a3 3 0 010 5M18 14a6 6 0 013 5', g_haki: 'M9 21l1.500-11h3L15 21zM10 10V7h4v3M12 3v1.500M5 7l3 1M19 7l-3 1',
  replies: 'M4 5h16v11h-9l-4 4v-4H4zM9 10.500h6M12 7.500v6', training: 'M3 9l9-4 9 4-9 4zM7 11v5c3 2 7 2 10 0v-5M21 9v5', growth: 'M4 19h16M5 15l5-5 4 3 6-7M15 6h5v5', activity: 'M8 6h12M8 12h12M8 18h12M4 6v.010M4 12v.010M4 18v.010', switches: 'M8 7h8a4 4 0 010 8H8a4 4 0 010-8zM16 9.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3z', alertset: 'M6 16v-5a6 6 0 0112 0v5l1.500 2h-15zM10 20.500h4',
  // The menu's sections
  g_channels: 'M5 9h15M4 15h15M10 4L8 20M16 4l-2 16', g_build: 'M4 5h11v5H4zM15 7h5v5h-8v3M10.500 15h3v6h-3z', g_door: 'M4 20V6l8-3v18zM12 6h7v14h-7M9 12v.010', g_life: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.500a3 3 0 010 5M18 14a6 6 0 013 5',
  g_talk: 'M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6', g_protect: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z',
  move: 'M4 8h13l-3-3M20 16H7l3 3',
  polls: 'M4 5h10v4H4zM4 11h16v4H4zM4 17h6v3H4z', ideas: 'M9 17a6 6 0 116 0v2H9zM10 21.500h4', stars: 'M12 4l2.500 5 5.500.800-4 3.900 1 5.500-5-2.700-5 2.700 1-5.500-4-3.900 5.500-.800z', rooms: 'M12 4a3 3 0 013 3v4a3 3 0 01-6 0V7a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v3M9 20h6',
  forms: 'M6 4h12v17H6zM9 2.500h6v3H9zM9 11l1.500 1.500L13 10M9 16h6',
  logs: 'M5 3h14v18H5zM9 8h.010M12 8h4M9 12h.010M12 12h4M9 16h.010M12 16h4',
  members: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0M18 4.500a3 3 0 010 5.500', again: 'M20 11a8 8 0 00-14.500-3.500L3 10M3 4v6h6M4 13a8 8 0 0014.500 3.500L21 14M21 20v-6h-6', phone: 'M6 3h3l2 5-2.500 1.500a11 11 0 006 6L16 13l5 2v3a3 3 0 01-3 3A15 15 0 013 6a3 3 0 013-3z', video: 'M3 7h12v10H3zM15 11l6-3v8l-6-3z', novideo: 'M3 7h12v10H3zM15 11l6-3v8l-6-3zM3 3l18 18', hang: 'M3 14c5-5 13-5 18 0l-2.500 3-4-1.500v-3a12 12 0 00-5 0v3l-4 1.500z', mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4', muted: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4M4 4l16 16', screen: 'M3 5h18v11H3zM8 20h8M12 13V8M9.500 10.500L12 8l2.500 2.500', shrink: 'M6 17h12', grow: 'M5 5h14v14H5z', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  escalate: 'M12 20V5M6 11l6-6 6 6', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9v.010', sound: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0zM19 16a2.500 2.500 0 11-5 0 2.500 2.500 0 015 0z', file: 'M7 3h7l4 4v14H7zM14 3v4h4', note: 'M5 4h14v11l-5 5H5zM14 20v-5h5M9 9h6', send: 'M4 12l16-8-5 16-3-7z',
  ticks: 'M1.500 12.500l4.500 4.500L15.500 7.500M11 16l1 1L22 7.500',
  unlock: 'M6 11h12v9H6zM8.500 11V7.500a3.500 3.500 0 016.700-1.400M12 14.500v2', broom: 'M20.500 3.500l-7 7M10.500 8.500l5 5M10.500 8.500C8.500 10.800 6 12 3 12.300L11.700 21c.3-3 1.500-5.500 3.800-7.500M7.300 16.600l2.200-2.200',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 017 0v3', pin: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', reply: 'M9 7L4 12l5 5M4 12h10a6 6 0 016 6v1', pencil: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  menu: 'M4 7h16M4 12h16M4 17h16', dots: 'M5 12h.01M12 12h.01M19 12h.01',
  support: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5', dev: 'M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14',
  tickets: 'M4 7h16v3.500a1.500 1.500 0 000 3V17H4v-3.500a1.500 1.500 0 000-3zM14 7v10', servers: 'M4 5h16v6H4zM4 13h16v6H4zM8 8v.010M8 16v.010', devs: 'M9 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM2.500 20c.5-4 3-6 6.500-6s6 2 6.500 6M18 8v6M15 11h6', chat: 'M4 5h12v9H9l-3 3v-3H4zM18 9h2v9h-2v3l-3-3h-4v-2', bell: 'M6 16v-5a6 6 0 0112 0v5l1.500 2h-15zM10 20.500h4', updates: 'M12 7v5l3.500 2M4.500 9A8 8 0 1112 20a8 8 0 01-7.500-5M4 4v5h5', me: 'M12 11a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM5 20c.5-4 3.500-6 7-6s6.500 2 7 6', errors: 'M12 4l9 16H3zM12 10v4M12 17v.010',
  check: 'M5 12.500l4.500 4.500L19 7.500', close: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', channels: 'M5 9h15M4 15h15M10 4L8 20M16 4l-2 16', temp: 'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z', announce: 'M4 10v4h3l9 5V5l-9 5zM19 9a4 4 0 010 6',
  social: 'M6 14a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM17 8a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM17 21a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM8.300 10.500l6.500-3.800M8.300 12.700l6.500 4.600',
  desk: 'M4 7h16v3.500a1.500 1.500 0 000 3V17H4v-3.500a1.500 1.500 0 000-3zM14 7v10', menus: 'M4 6h9M4 12h9M4 18h9M17 5l1.500 1.500L21 4M17 11l1.500 1.500L21 10M17 17l1.500 1.500L21 16', birthdays: 'M4 20h16v-7H4zM7 13v-3h10v3M12 10V7M12 4v.010M4 16.500c2 1.500 3.500-1.500 5.500 0s3 1.500 5 0 3.500 1.500 5.500 0', giveaways: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-4 0-5-4-2.500-4S12 7 12 7s0-4 2.500-4S16 7 12 7', invites: 'M4 6h16v12H4zM4 7l8 6 8-6', schedule: 'M12 7v5l3 2M12 20a8 8 0 100-16 8 8 0 000 16z',
  levels: 'M4 20v-5h4v5M10 20V10h4v10M16 20V5h4v15', coins: 'M12 20a8 8 0 100-16 8 8 0 000 16zM14.500 9.500c-.5-1-1.500-1.500-2.500-1.500-3 0-3 3.800 0 4s3 4 0 4c-1 0-2-.5-2.500-1.500M12 6.500V8M12 16v1.500',
  verify: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', rules: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4', welcome: 'M4 20V6l8-3v18zM12 6h7v14h-7M9 12v.010',
  search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', setups: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', roles: 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.500a3 3 0 010 5M18 14a6 6 0 013 5', guard: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4', moderation: 'M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z', backups: 'M4 12a8 8 0 108-8 8 8 0 00-6 2.700M4 4v4h4M12 8v4l3 2', automod: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 9l3 3-3 3-3-3z', settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', clock: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 8v4.500l3 2', auto: 'M12 4a8 8 0 100 16 8 8 0 000-16zM12 4v16M12 8h3.500M12 12h7.500M12 16h3.500', dark: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z', light: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'i'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]); svg.append(path);
  return svg;
}
// On a phone the menu slides in, and closes after a choice.
function showMenu(on) {
  document.body.classList.toggle('menu', on); $('menu').setAttribute('aria-expanded', String(on)); $('page').inert = on;
  if (on) $('nav').querySelector('[aria-current=page]')?.focus(); else if (document.activeElement?.closest?.('aside')) document.activeElement.blur();
}
function showFind(on) { document.body.classList.toggle('search', on); $('look').setAttribute('aria-expanded', String(on)); if (on) $('search').focus(); }
// Shows the buttons of a row on a phone. Wider screens always show them.
const openRows = new Set();
const more = (id, name) => h('button', { type: 'button', className: 'more', 'aria-expanded': String(openRows.has(id)), 'aria-label': `${t('more')}: ${name}`, onclick: (e) => { const on = !openRows.has(id); if (on) openRows.add(id); else openRows.delete(id); e.currentTarget.setAttribute('aria-expanded', String(on)); } }, icon('dots'));
const go = (v) => { view = v; showMenu(false); showFind(false); sift = ''; only = ''; render(); window.scrollTo(0, 0); if (SAFETY.has(v)) loadSafety().then(render); if (HELP.has(v)) help.refresh().then(render); };
const button = (label, onclick, cls = '') => h('button', { type: 'button', className: cls, onclick }, label);
// A colored tile with an icon. Its name shows when you point at it, and stays next to it on a touch screen.
const tile = (pic, label, onclick, color = pic) => h('button', { type: 'button', className: `tile1 t-${color}`, onclick }, icon(pic), h('span', {}, label));
const field = (label, input) => h('label', {}, label, input);
// What a list says about a choice, next to its name. Choices without a line of their own only show the name.
const LINES = new Set(['ping_none', 'ping_everyone', 'ping_here', 'type_text', 'type_voice', 'type_announcement', 'type_forum', 'type_stage', 'after_waiting', 'after_progress', 'shift_available', 'shift_busy', 'shift_meeting', 'shift_break', 'shift_away', 'shift_off', 'shift_own', 'own_available', 'own_busy', 'own_away', 'own_off', 'level_member', 'level_moderator', 'level_admin', 'level_custom', 'perm_default', 'perm_allow', 'perm_deny']);
const LISTS = { 'a-ping': 'ping', 'f-ping': 'ping', 'f-type': 'type', 'k-after': 'after', 'my-shift': 'shift', 'f-own': 'own', 'f-level': 'level', ...Object.fromEntries(CHANNEL_PERMS.map((p) => [`f-${p}`, 'perm'])) };
function aboutChoice(el, { value, textContent, dataset }) {
  if (el.id === 'guild') { const g = state.guilds.find((x) => x.id === value); return { ...(g.icon ? { pic: g.icon } : { letter: g.name[0] }), sub: g.members === undefined ? '' : `${g.members} ${t('members')}` }; }
  if (el.id === 'f-saved' && !value) return { skip: true };
  if (dataset.about) return { sub: dataset.about };
  const g = guild(); const c = value && g?.channels?.find((x) => x.id === value);
  if (c) return { label: c.name || c.fullName, emoji: c.emoji || '', group: g.categories.find((x) => x.id === c.parentId)?.name ?? '', sub: c.topic || t((isVoice(c.type) ? null : { open: 'dd_open', readonly: 'dd_read', private: 'dd_private' }[c.access?.mode]) ?? c.type) };
  const role = value && g?.roles?.find((x) => x.id === value); if (role) return { color: role.color || 'var(--edge)' };
  const key = `${LISTS[el.id]}_${value}`; if (LINES.has(key)) return { sub: t(`dd_${key}`) };
  // "Nadia · Available · Tickets: 2" is a name with a line about it.
  const [label, ...rest] = textContent.split(' · '); return rest.length && el.id === 'f-to' ? { label, sub: rest.join(' · ') } : {};
}
const lists = dropdowns({ h, t: (k) => t(k), icon, about: aboutChoice });
const select = (id, options, value) => h('select', { id }, options.map(([v, label]) => h('option', { value: v, selected: v === value }, label)));

// A number with its word, such as "1 channel". French also uses the singular for 0.
const count = (n, key) => { const [one, more] = t(key).split('|'); return `${n} ${n === 1 || (n === 0 && lang === 'fr') ? one : more}`; };
const plain = (x) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const about = (c) => (c.expiresAt ? `${t(c.ending === 'delete' ? 'willDelete' : 'willLock')}${lang === 'fr' ? ' : ' : ': '}${when(c.expiresAt)}` : c.hidden ? t('hidden') : c.locked ? t('lockedText') : c.topic || t(c.type));

let pingChoice = 'none'; // survives a redraw
let ping = null;
const pingText = () => (ping === null ? '–' : `${ping} ms`);
let only = ''; // the line picked beside the channels
let sift = ''; // the filter on the channels page
let toastTimer;
function toast(message) {
  if (!message) return;
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 5000);
}

const call = (action, body) => post(`/api/guilds/${guild().id}/${action}`, body);
async function post(url, body) {
  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new Error(t('offline')); }
  if (res.status === 401) throw new Error(t('session'));
  const data = await res.json().catch(() => ({ code: 'unknown' }));
  if (!res.ok) {
    // During a restart the host answers instead of Haki, with a number as its code.
    if (typeof data.code !== 'string') throw new Error(t('offline'));
    if (data.code === 'gone') await load();
    const base = t(`e_${data.code}`).replace('{n}', data.minutes);
    throw new Error(data.code === 'rejected' && lang === 'en' ? `${base} ${data.message}` : base);
  }
  if (SAFETY.has(view)) await loadSafety();
  if (!/\/(members|memberlist|rolesortplan|adoptplan|backupplan|emptyplan|invitelist)$/.test(url)) { for (const x of fields()) x.touched = false; await load(); }
  return data;
}

// Tickets are also only read on their own pages.
const PORTAL = new Set(['dev', 'tickets', 'servers', 'errors', 'chat', 'devs', 'updates', 'me', 'replies', 'training', 'growth', 'activity', 'switches', 'alertset']); // only for the person who runs Haki and their devs
const HELP = new Set(['support', ...PORTAL]);

// Cases and AutoMod rules are only read when a page needs them.
const SAFETY = new Set(['moderation', 'automod']);
let safety = null;
async function loadSafety() {
  const asked = guild()?.id;
  try {
    const res = await fetch(`/api/guilds/${asked}/safety`);
    if (res.ok && guild()?.id === asked) safety = { guildId: asked, ...await res.json() };
  } catch { /* load() reports a stopped bot */ }
}

// Runs an action from a button outside a dialog.
async function run(el, action, body) {
  el.disabled = true;
  try { await call(action, body); toast(t('done')); if (SAFETY.has(view)) render(); } catch (e) { toast(e.message); } finally { el.disabled = false; }
}

function openForm(title, fields, submitLabel, submit, danger = false, message = () => t('done')) {
  const error = h('p', { className: 'error', hidden: true, role: 'alert' });
  const ok = h('button', { type: 'submit', className: 'main' }, submitLabel);
  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault();
    ok.disabled = true; error.hidden = true;
    try { await submit(); $('dialog').close(); toast(message()); } catch (err) { error.textContent = err.message; error.hidden = false; } finally { ok.disabled = false; }
  } }, fields, error, h('div', { className: 'end' }, button(t('cancel'), () => $('dialog').close()), ok));
  $('dialog').replaceChildren(h('h1', {}, title), form);
  if (!$('dialog').open) $('dialog').showModal();
  if (danger) form.querySelector('.end button').focus();
}

// The server's channels, as the naming functions want them.
const layout = () => guild().channels.map((c) => ({ id: c.id, name: c.fullName, voice: isVoice(c.type), kind: c.type, parentId: c.parentId }));
const sample = () => (lang === 'fr' ? 'anniversaires' : 'birthdays');
const styleSample = (style) => (isJoined(style) ? [['🎂', sample(), 'first'], ['🎮', lang === 'fr' ? 'jeux' : 'games', 'middle'], ['🎵', lang === 'fr' ? 'musique' : 'music', 'last']].map(([e, n, place]) => formatName(e, n, style, false, place)).join('   ') : formatName('🎂', sample(), style));
const styleSelect = () => {
  const now = guild().style; const own = typeof now === 'object';
  return select('s-style', [...STYLES.map((s) => [s, styleSample(s)]), ...(own ? [['custom', `${t('custom')}: ${styleSample(now)}`]] : [])], own ? 'custom' : now);
};
const renameList = (plan) => plan.map((r) => h('div', { className: 'line' }, `${r.from} → `, h('b', {}, r.to)));

// Shows which neighbours change symbol. They are only renamed if the box stays ticked.
function neighbours(getPlan) {
  const box = h('input', { id: 'f-neighbours', type: 'checkbox', checked: true });
  const list = h('div', { className: 'result' });
  const el = h('div', { hidden: true }, h('label', { className: 'check' }, box, t('neighbours')), list);
  let plan = [];
  return { el, show() { plan = getPlan(); el.hidden = !plan.length; list.replaceChildren(...renameList(plan)); }, value: () => (box.checked ? plan : []) };
}

// Topics that fit the channel's name and what the server is about. One press fills the field.
function topicIdeas(topic, name) {
  const box = h('div', { className: 'chips' });
  const show = () => box.replaceChildren(...topicsFor(name.value, guild().door.niche, lang).filter((x) => x !== topic.value).map((x) => button(x, () => { topic.value = x; show(); }, 'chip')));
  name.addEventListener('input', show); topic.addEventListener('input', show); show();
  return h('div', { className: 'ideas' }, h('p', { className: 'soft' }, t('topicIdeas')), box);
}

function nameFields(channel, voice = () => isVoice(channel?.type), { place = () => 'middle', getStyle = () => guild().style, kind = () => channel?.type, after = () => {} } = {}) {
  const name = h('input', { id: 'f-name', maxLength: 90, required: true, autocomplete: 'off', value: channel?.name ?? '' });
  const emoji = h('input', { id: 'f-emoji', maxLength: 30, autocomplete: 'off', value: channel?.emoji ?? '' });
  let suggesting = !channel?.emoji; // until the person picks one
  const out = h('b');
  const picks = h('div', { className: 'emojis' });
  const emojiField = h('div', {}, field(t('emoji'), emoji), h('p', { className: 'soft' }, t('suggested')), picks);
  let last = null;
  const show = () => {
    emojiField.hidden = !usesEmoji(getStyle());
    const found = suggestEmojis(name.value, kind());
    if (suggesting && (!channel || name.value !== channel.name)) emoji.value = found[0];
    if (last !== found.join()) {
      last = found.join();
      picks.replaceChildren(...[...new Set([...found, ...EMOJIS])].slice(0, 20).map((e) => h('button', { type: 'button', 'aria-label': e, onclick: () => { emoji.value = e; suggesting = false; show(); } }, e)));
    }
    after();
    if (channel && name.value === channel.name && (emoji.value || null) === channel.emoji) { out.textContent = channel.fullName; return; }
    if (!name.value.trim()) { out.textContent = '…'; return; }
    try { out.textContent = formatName(emoji.value, name.value, getStyle(), voice(), place() ?? 'middle'); } catch (e) { out.textContent = e instanceof UserError ? t(`e_${e.code}`) : ''; }
  };
  name.oninput = show; emoji.oninput = () => { suggesting = !emoji.value; show(); };
  return { name, emoji, show, els: [field(t('name'), name), emojiField, h('p', { className: 'result' }, `${t('result')} `, out)] };
}
const categorySelect = (value = '') => select('f-category', [['', t('noCategory')], ...guild().categories.map((c) => [c.id, c.name])], value ?? '');

// The value a date and time field needs, in the person's own time zone.
const localTime = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

// Gives an existing channel a timer, or changes it. Without a channel, it asks which one.
function timerDialog(channel) {
  const free = channel ? [channel] : guild().channels.filter((c) => !c.expiresAt);
  if (!free.length) { toast(t('emptyCategory')); return; }
  const which = select('f-channel', free.map((c) => [c.id, c.fullName]), free[0].id);
  const until = h('input', { id: 'f-until', type: 'datetime-local', required: true, value: localTime(channel?.expiresAt ?? Date.now() + 86_400_000) });
  const ending = select('f-ending', [['lock', t('endLock')], ['delete', t('endDelete')]], channel?.ending ?? 'lock');
  const warning = h('p', { className: 'notice' }, t('oldToo'));
  const show = () => {
    const voice = free.find((c) => c.id === which.value)?.type;
    ending.options[0].disabled = isVoice(voice);
    if (isVoice(voice)) ending.value = 'delete';
    warning.hidden = ending.value !== 'delete';
  };
  which.onchange = show; ending.onchange = show; show();
  openForm(t(channel?.expiresAt ? 'changeTimer' : 'makeTemp'), [
    channel ? h('p', { className: 'result' }, h('b', {}, channel.fullName)) : field(t('whichChannel'), which),
    h('div', { className: 'two' }, field(t('until'), until), field(t('ending'), ending)), warning, h('p', { className: 'soft' }, t('timerNote')),
  ], t('save'), () => call('timer', { channelId: which.value, expiresAt: new Date(until.value).getTime(), ending: ending.value }));
}

function createDialog(temporary, categoryId) {
  const category = categorySelect(categoryId);
  const style = styleSelect();
  const getStyle = () => (style.value === 'custom' ? guild().style : style.value);
  const item = () => ({ id: 'new', name: '', voice: isVoice(type.value), kind: type.value, parentId: category.value || null });
  const near = neighbours(() => planNames(withNew(layout(), item()), getStyle()));
  const topic = h('input', { id: 'f-topic', maxLength: 1024 });
  const hidden = h('input', { id: 'f-private', type: 'checkbox' });
  const who = rolePicker([]); who.el.hidden = true;
  hidden.onchange = () => { who.el.hidden = !hidden.checked; };
  const types = [['text', t('text')], ['voice', t('voice')]];
  if (guild().community) types.push(['announcement', t('announcement')], ['forum', t('forum')], ['stage', t('stage')]);
  const type = select('f-type', types, 'text');
  let topicField;
  const n = nameFields(null, () => isVoice(type.value), { place: () => placeOf(withNew(layout(), item()), item()), getStyle, kind: () => type.value, after: near.show });
  topicField = h('div', {}, field(t('topic'), topic), topicIdeas(topic, n.name));
  n.show();
  category.onchange = n.show; style.onchange = n.show;
  type.onchange = () => { topicField.hidden = isVoice(type.value); n.show(); };
  const until = h('input', { id: 'f-until', type: 'datetime-local', required: temporary, value: localTime(Date.now() + 86_400_000) });
  const ending = select('f-ending', [['lock', t('endLock')], ['delete', t('endDelete')]], 'lock');
  openForm(temporary ? t('newTemp') : t('newChannel'), [
    n.els, field(t('styleTitle'), style), near.el,
    temporary ? h('div', { className: 'two' }, field(t('until'), until), field(t('ending'), ending)) : null,
    h('div', { className: 'two' }, temporary ? null : field(t('type'), type), field(t('category'), category)),
    topicField,
    h('label', { className: 'check' }, hidden, t('isPrivate')), who.el,
  ].flat().filter(Boolean), t('create'), async () => {
    const renames = near.value();
    if (style.value !== 'custom' && style.value !== guild().style) await call('style', { style: style.value });
    await call('create', {
    renames,
    name: n.name.value, emoji: n.emoji.value, type: type.value, categoryId: category.value, topic: topicField.hidden ? '' : topic.value, private: hidden.checked, roleIds: hidden.checked ? who.values() : [],
    ...(temporary ? { expiresAt: new Date(until.value).getTime(), ending: ending.value } : {}),
    });
  });
}

// Settings that depend on the kind of channel.
function extraFields(c) {
  const nsfw = h('input', { id: 'f-nsfw', type: 'checkbox', checked: c.nsfw });
  if (isVoice(c.type)) {
    const limit = h('input', { id: 'f-limit', type: 'number', min: 0, max: c.type === 'voice' ? 99 : 10000, value: String(c.userLimit) });
    const bitrate = h('input', { id: 'f-bitrate', type: 'number', min: 8, max: Math.max(c.bitrate, guild().maxBitrate), value: String(c.bitrate) });
    return { els: [h('div', { className: 'two' }, field(t('userLimit'), limit), field(t('bitrate'), bitrate)), h('label', { className: 'check' }, nsfw, t('nsfw'))], values: () => ({ userLimit: Number(limit.value), bitrate: Number(bitrate.value), nsfw: nsfw.checked }) };
  }
  const steps = [...new Set([0, 5, 10, 30, 60, 300, 900, 3600, 21600, c.slowmode])].sort((a, b) => a - b);
  const slow = select('f-slow', steps.map((s) => [String(s), !s ? t('none') : s < 60 ? `${s} s` : s < 3600 ? `${s / 60} min` : `${s / 3600} h`]), String(c.slowmode));
  return { els: [c.type === 'announcement' ? null : field(t('slowmode'), slow), h('label', { className: 'check' }, nsfw, t('nsfw'))], values: () => ({ slowmode: Number(slow.value), nsfw: nsfw.checked }) };
}

const groupName = (key) => `${GROUPS[key].emoji} ${key === 'owner' && guild().ownerName ? guild().ownerName : word(GROUPS[key].name, lang)}`;
const emptyGroups = () => Object.keys(GROUPS).filter((key) => !guild().groups[key].length);

// Ticks roles one by one, or a whole group at once. Admins are left out, because they always have access.
function rolePicker(chosen) {
  const options = guild().roles.filter((r) => !r.everyone && !r.permissions.includes('Administrator'));
  const boxes = options.map((r) => h('input', { type: 'checkbox', value: r.id, checked: chosen.includes(r.id) }));
  const chips = Object.keys(GROUPS).filter((key) => guild().groups[key].length).map((key) => {
    const mine = boxes.filter((b) => guild().groups[key].includes(b.value));
    const el = button(groupName(key), () => { const on = !mine.every((b) => b.checked); for (const b of mine) b.checked = on; show(); }, 'chip');
    el.disabled = !mine.length; if (!mine.length) el.title = t('adminsAlways');
    return { el, mine };
  });
  const show = () => { for (const { el, mine } of chips) el.setAttribute('aria-pressed', String(mine.every((b) => b.checked))); };
  for (const b of boxes) b.onchange = show;
  show();
  return {
    values: () => boxes.filter((b) => b.checked).map((b) => b.value),
    el: h('fieldset', {}, h('legend', { className: 'label' }, t('whichRoles')), chips.length ? h('div', { className: 'chips', role: 'group', 'aria-label': t('groups') }, chips.map((c) => c.el)) : null,
      options.length ? h('div', { className: 'ticks' }, options.map((r, i) => h('label', { className: 'check' }, boxes[i], r.name))) : h('p', { className: 'soft' }, t('noRoles')), h('p', { className: 'soft' }, t('adminsAlways')),
      emptyGroups().length ? button(t('addDefaults'), () => { $('dialog').close(); defaultsDialog(); }) : null),
  };
}

// Offers one role for every group that has none.
function defaultsDialog() {
  const missing = emptyGroups();
  if (!missing.length) { toast(t('defaultsFine')); return; }
  const boxes = missing.map((key) => h('input', { type: 'checkbox', checked: true, value: key }));
  let made;
  openForm(t('addDefaults'), [h('p', {}, t('defaultsText')), h('div', { className: 'names' }, missing.map((key, i) => h('label', { className: 'check' }, boxes[i], h('span', {}, h('b', {}, groupName(key)), h('span', { className: 'soft' }, ` · ${t(`gd_${key}`)}`)))))], t('create'),
    async () => { made = await call('defaultroles', { groups: boxes.filter((b) => b.checked).map((b) => b.value), lang }); }, false, () => t(made.given ? 'done' : 'ownerNotGiven'));
}
function groupDialog(key) {
  const roles = guild().roles.filter((r) => !r.everyone && !r.managed);
  const boxes = roles.map((r) => h('input', { type: 'checkbox', value: r.id, checked: guild().groups[key].includes(r.id) }));
  openForm(groupName(key), [h('p', { className: 'soft' }, t('groupPick')), roles.length ? h('div', { className: 'ticks' }, roles.map((r, i) => h('label', { className: 'check' }, boxes[i], r.name))) : h('p', { className: 'soft' }, t('noRoles'))], t('save'),
    () => call('groups', { group: key, roleIds: boxes.filter((b) => b.checked).map((b) => b.value) }));
}

// Who can see and use a channel or category, in three simple choices.
function accessDialog(target, isCategory = false) {
  const who = rolePicker(target.access.roleIds); const list = who.el;
  const mode = select('f-mode', [['open', t('mOpen')], ['readonly', t('mRead')], ['private', t('mPrivate')]], target.access.mode);
  const show = () => { list.hidden = mode.value === 'open'; };
  mode.onchange = show; show();
  openForm(t('access'), [h('p', { className: 'result' }, h('b', {}, target.fullName ?? target.name)), field(t('access'), mode), list,
    isCategory && h('p', { className: 'soft' }, t('followers')), button(t('advanced'), () => { $('dialog').close(); permsDialog(target, isCategory); })].filter(Boolean), t('save'),
  () => call('access', { channelId: target.id, mode: mode.value, roleIds: mode.value === 'open' ? [] : who.values() }));
}

// Every permission of one role, or of all roles in a group, in one channel.
function permsDialog(target, isCategory) {
  const groups = Object.keys(GROUPS).filter((key) => guild().groups[key].length);
  const role = h('select', { id: 'f-role' }, groups.length ? h('optgroup', { label: t('groups') }, groups.map((key) => h('option', { value: key }, groupName(key)))) : null,
    h('optgroup', { label: t('oneRole') }, guild().roles.map((r) => h('option', { value: r.id, selected: r.everyone }, r.name))));
  const ids = () => guild().groups[role.value] ?? [role.value];
  const covers = h('p', { className: 'soft' });
  const table = h('div', { className: 'perms' });
  let picks = [];
  const one = (id, p) => { const o = target.perms[id]; return o?.allow.includes(p) ? 'allow' : o?.deny.includes(p) ? 'deny' : 'default'; };
  const was = (p) => { const all = new Set(ids().map((id) => one(id, p))); return all.size === 1 ? [...all][0] : 'mixed'; };
  const show = () => {
    covers.hidden = !guild().groups[role.value]; covers.textContent = `${t('groupHas')} ${guild().roles.filter((r) => ids().includes(r.id)).map((r) => r.name).join(', ')}`;
    picks = CHANNEL_PERMS.map((p) => [p, select(`f-${p}`, [['default', t('pDefault')], ['allow', t('pAllow')], ['deny', t('pDeny')], ...(was(p) === 'mixed' ? [['mixed', t('pMixed')]] : [])], was(p))]);
    table.replaceChildren(...picks.map(([p, el]) => h('label', {}, h('span', {}, t(`p_${p}`)), el)));
  };
  role.onchange = show; show();
  const value = { allow: true, deny: false, default: null };
  openForm(t('advanced'), [h('p', { className: 'result' }, h('b', {}, target.fullName ?? target.name)), field(t('forWhom'), role), covers, table, isCategory && h('p', { className: 'soft' }, t('followers'))].filter(Boolean), t('save'),
    () => call('perms', { channelId: target.id, roleIds: ids(), changes: Object.fromEntries(picks.filter(([p, el]) => el.value !== was(p)).map(([p, el]) => [p, value[el.value]])) }));
}

function editDialog(channel) {
  const category = categorySelect(channel.parentId);
  const me = () => ({ ...layout().find((c) => c.id === channel.id), parentId: category.value || null });
  const moved = () => (category.value || null) !== channel.parentId;
  const after = () => (moved() ? withNew(layout(), me()) : layout());
  const near = neighbours(() => (moved() ? planNames(after(), guild().style).filter((r) => r.id !== channel.id) : []));
  const n = nameFields(channel, undefined, { place: () => placeOf(after(), me()), after: near.show });
  category.onchange = n.show; n.show();
  const topic = h('input', { id: 'f-topic', maxLength: 1024, value: channel.topic });
  const extra = extraFields(channel);
  openForm(t('editChannel'), [n.els, field(t('category'), category), near.el, isVoice(channel.type) ? null : h('div', {}, field(t('topic'), topic), topicIdeas(topic, n.name)), extra.els].flat().filter(Boolean), t('save'),
    () => call('edit', { channelId: channel.id, name: n.name.value, emoji: n.emoji.value, categoryId: category.value, topic: topic.value, ...extra.values(), renames: near.value() }));
}

function deleteDialog(channel) {
  const near = neighbours(() => planNames(layout().filter((c) => c.id !== channel.id), guild().style)); near.show();
  openForm(t('deleteTitle'), [h('p', { className: 'result' }, h('b', {}, channel.fullName)), h('p', {}, t('deleteText')), near.el], t('del'), () => call('delete', { channelId: channel.id, renames: near.value() }), true);
}

// Deletes all messages, and the channel stays.
async function emptyDialog(channel) {
  let plan; try { plan = await call('emptyplan', { channelId: channel.id }); } catch (e) { toast(e.message); return; }
  if (!plan.count && !plan.more) { toast(t(plan.kept ? 'em_onlyKept' : 'em_empty')); return; }
  const copy = h('input', { id: 'f-copy', type: 'checkbox', disabled: !state.reads }); let result;
  openForm(t('em_title'), [h('p', { className: 'result' }, h('b', {}, channel.fullName), h('br'), t(plan.more ? 'em_many' : 'em_count').replace('{n}', plan.count)),
    h('p', { className: 'notice bad' }, `⚠️ ${t('em_warn')}`), plan.kept ? h('p', { className: 'soft' }, t('em_kept')) : null, plan.old ? h('p', { className: 'soft' }, t('em_old')) : null,
    h('label', { className: 'check' }, copy, t('em_copy')), h('p', { className: 'soft' }, t(state.reads ? 'em_copyHow' : 'em_noCopy'))].filter(Boolean), t('em_go'),
  async () => { result = await call('empty', { channelId: channel.id, copy: copy.checked }); }, true, () => (result.going ? t('em_going') : t('em_done').replace('{n}', result.deleted)));
}
const emptyNotice = (g) => g.emptying.map((x) => h('div', { className: 'notice', role: 'status' }, h('p', {}, t('em_busy').replace('{c}', g.channels.find((c) => c.id === x.channelId)?.fullName ?? '').replace('{n}', x.deleted)), may('emptystop') && button(t('em_stop'), (e) => run(e.currentTarget, 'emptystop', { channelId: x.channelId }))));

// Lists the new names of existing channels. Only ticked ones are renamed.
function namesDialog(all) {
  const plan = planNames(layout(), guild().style, all ? (name, c) => suggestEmojis(name, c.kind)[0] : null);
  if (!plan.length) { toast(t('namesFine')); return; }
  const boxes = plan.map((r) => h('input', { type: 'checkbox', checked: true, 'aria-label': r.from }));
  let made;
  openForm(t('namesTitle'), [h('p', {}, t('namesText')), h('p', { className: 'soft' }, t('namesLimit')),
    h('div', { className: 'result names' }, plan.map((r, i) => h('label', { className: 'check' }, boxes[i], h('span', {}, `${r.from} → `, h('b', {}, r.to)))))], t('namesGo'),
  async () => { made = await call('names', { renames: plan.filter((_, i) => boxes[i].checked) }); }, false,
  () => t('namesDone').replace('{n}', made.renamed) + (made.failed ? ` ${t('namesFailed').replace('{n}', made.failed)}` : ''));
}

function categoryDialog() {
  const name = h('input', { id: 'f-name', maxLength: 100, required: true, autocomplete: 'off' });
  openForm(t('newCategory'), [field(t('name'), name)], t('create'), () => call('category', { name: name.value }));
}

function renameCategory(cat) {
  const name = h('input', { id: 'f-name', maxLength: 100, required: true, autocomplete: 'off', value: cat.name });
  openForm(t('editCat'), [field(t('name'), name)], t('save'), () => call('catedit', { channelId: cat.id, name: name.value }));
}

function channelRow(c) {
  return h('div', { className: 'row six' },
    square(icon(isVoice(c.type) ? 'rooms' : c.type === 'announcement' ? 'announce' : c.type === 'forum' ? 'chat' : 'channels'), c.private ? 'v' : c.type === 'announcement' ? 'y' : isVoice(c.type) ? 'g' : 'b'),
    h('div', { className: 'what' }, h('b', {}, c.fullName),
      c.type !== 'text' && h('span', { className: 'tag' }, t(c.type)), c.private && h('span', { className: 'tag' }, t('private')), c.locked && h('span', { className: 'tag shut' }, t('locked')), c.hidden && h('span', { className: 'tag' }, t('hidden')),
      c.expiresAt && h('span', { className: 'tag time' }, when(c.expiresAt)),
      c.topic && h('small', {}, c.topic)),
    h('div', { className: 'acts' }, tile('pencil', t('edit'), () => editDialog(c)),
      tile('roles', t('access'), () => accessDialog(c)),
      !isVoice(c.type) && tile(c.locked ? 'unlock' : 'lock', t(c.locked ? 'unlock' : 'lock'), (e) => run(e.currentTarget, c.locked ? 'unlock' : 'lock', { channelId: c.id }), 'lock'),
      tile('temp', t(c.expiresAt ? 'changeTimer' : 'makeTemp'), () => timerDialog(c)),
      may('empty') && !isVoice(c.type) && c.type !== 'forum' && tile('broom', t('em_do'), () => emptyDialog(c)),
      may('delete') && tile('bin', t('del'), () => deleteDialog(c))));
}

// The card beside a list. Each line shows how many there are, and picking it shows only those.
function beside(title, lines) {
  return h('section', { className: 'side1' }, h('div', { className: 'cat flat' }, h('h2', {}, title, ' ', h('small', {}, t('sd_tap')))), h('div', { className: 'sets', role: 'group', 'aria-label': title }, lines.map((x) => h('button', { type: 'button', className: 'set pick', disabled: !x.n && !x.on, 'aria-pressed': String(x.on), onclick: x.pick }, h('b', {}, x.title), x.text && h('small', {}, x.text), h('em', {}, String(x.n))))));
}
// Gives an element a role's color, and a shade of it that stays readable as text on a light and on a dark page.
function inColor(el, hex) {
  const rgb = [1, 3, 5].map((i) => parseInt((hex || '#99aab5').slice(i, i + 2), 16));
  const light = (c) => c.reduce((sum, v, i) => sum + [0.2126, 0.7152, 0.0722][i] * ((v / 255) <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), 0);
  const shade = (to, page) => { for (let n = 0; ; n += 0.05) { const c = rgb.map((v) => Math.round(v + (to - v) * n)); const [a, b] = [light(c), page].sort((x, y) => y - x); if (n >= 1 || (a + 0.05) / (b + 0.05) >= 4.6) return `rgb(${c.join(' ')})`; } };
  el.style.setProperty('--r', `rgb(${rgb.join(' ')})`); el.style.setProperty('--rl', shade(0, 0.86)); el.style.setProperty('--rd', shade(255, 0.03));
  return el;
}
const heading = (title, ...actions) => h('div', { className: 'head' }, h('h1', {}, title), h('div', {}, actions));

function moderateDialog(action, person, after) {
  const id = h('input', { id: 'f-user', required: true, inputMode: 'numeric', pattern: '[0-9]{15,22}', autocomplete: 'off' });
  const reason = h('input', { id: 'f-reason', maxLength: 400, required: action === 'warn', autocomplete: 'off' });
  const minutes = select('f-minutes', [['10', t('m10')], ['60', t('h1')], ['1440', t('d1')], ['10080', t('d7')]], '10');
  const wipe = select('f-wipe', [['0', t('w0')], ['1', t('w1')], ['24', t('w24')], ['168', t('w168')]], '0');
  let told = true;
  openForm(t(`a_${action}`), [
    person ? h('p', { className: 'result' }, h('b', {}, person.username)) : field(t('banId'), id),
    action === 'timeout' && field(t('minutes'), minutes), action === 'ban' && field(t('wipe'), wipe), !action.startsWith('un') && field(t('reason'), reason),
  ].filter(Boolean), t(`a_${action}`), async () => {
    const result = await call('moderate', { action, userId: person?.id ?? id.value, reason: reason.value, minutes: Number(minutes.value), deleteHours: Number(wipe.value) });
    told = result.told || action.startsWith('un');
    render(); after?.();
  }, ['kick', 'ban'].includes(action), () => (told ? t('done') : t('notTold')));
}

function wordsDialog(words) {
  const area = h('textarea', { id: 'f-words', rows: 10, value: words.join('\n') });
  openForm(t('f_words'), [h('p', { className: 'soft' }, t('wordsHelp')), field(t('f_words'), area)], t('save'), async () => {
    const list = area.value.split('\n').map((w) => w.trim()).filter(Boolean);
    await call('automod', { feature: 'words', on: list.length > 0, ...(list.length ? { words: list } : {}) });
    render();
  });
}

const quickActions = () => (may('create') ? [
  ['setups', t('setUp'), () => go('setups')], ['plus', t('newChannel'), () => createDialog(false)], ['temp', t('newTemp'), () => createDialog(true)],
  ['announce', t('writeNews'), () => go('announce')], ['plus', t('newCategory'), categoryDialog],
] : []).filter(([i]) => i !== 'announce' || may('announce'));

// The lighthouse at dusk, behind the top of Home. It stays in the page, so a new drawing of the page doesn't restart it.
const harbour = scene({ h }).el; harbour.classList.add('harbour'); harbour.hidden = true; $('page').prepend(harbour);

// What this server could use now. A hidden one stays away for 30 days, or until it stops being true and comes back.
const HIDE_TIME = 30 * 86_400_000;
const hiddenTips = () => { try { return JSON.parse(localStorage.hiddenTips) ?? {}; } catch { return {}; } };
function hideTip(g, id) { const all = hiddenTips(); all[g.id] = { ...all[g.id], [id]: Date.now() }; localStorage.hiddenTips = JSON.stringify(all); }
function suggestions(g) {
  const wrong = planNames(layout(), g.style).length;
  const all = [
    people.isNew(g) && may('adopt') && { id: 'adopt', icon: 'setups', title: t('ad_card'), text: t('ad_tip'), label: t('ad_start'), act: () => people.takeOver() },
    ...g.channels.filter((c) => c.expiresAt && c.expiresAt < Date.now() + 86_400_000).sort((a, b) => a.expiresAt - b.expiresAt).slice(0, 1)
      .map((c) => ({ id: `timer-${c.id}-${c.expiresAt}`, icon: 'temp', title: t('tipTimer').replace('{c}', c.name), text: about(c), label: t('changeTimer'), act: () => timerDialog(c) })),
    wrong > 0 && { id: 'names', icon: 'channels', title: t('tipNames').replace('{n}', count(wrong, 'nNames')), text: t('tipNamesText'), label: t('namesReview'), act: () => namesDialog(false) },
  ].filter(Boolean);
  const saved = hiddenTips(); const mine = saved[g.id] ?? {};
  const keep = Object.fromEntries(Object.entries(mine).filter(([id, at]) => at > Date.now() - (id.startsWith('step-') ? 12 : 1) * HIDE_TIME && (id.startsWith('step-') || all.some((x) => x.id === id))));
  if (Object.keys(keep).length !== Object.keys(mine).length) localStorage.hiddenTips = JSON.stringify({ ...saved, [g.id]: keep });
  return all.filter((x) => !keep[x.id]);
}

const views = {
  home(g) {
    const timers = g.channels.filter((c) => c.expiresAt).sort((a, b) => a.expiresAt - b.expiresAt);
    const today = (at) => new Date(at).toDateString() === new Date().toDateString(); const clock = (at) => new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit' }).format(at);
    const start = { test: () => ready.test(), welcome: () => go('welcome'), levels: () => go('levels'), ticket: () => go('desk'), temp: () => go('temp') };
    const tick = (x) => button(t(x.done ? 'bt_undo' : 'bt_tick'), (e) => run(e.currentTarget, 'betatry', { task: x.id, done: !x.done }));
    const nextTry = g.beta?.find((x) => !x.done);
    // What waits for a person: tickets nobody took, the open steps, ideas, and the next thing to try.
    const needs = [
      state.help?.unread > 0 && !state.team && { icon: 'support', hot: true, title: t('h_answer'), text: t('h_answerText'), act: button(t('open'), () => go('support')) },
      ...g.desk.list.filter((x) => x.open && !x.taken).map((x) => ({ icon: 'tickets', hot: true, title: t('h_ticket').replace('{w}', x.who ?? x.name), text: x.subject || t('h_ticketText'), act: button(t('open'), () => go('desk')) })),
      ...ready.todo(g),
      ...suggestions(g).slice(0, 3).map((x) => ({ icon: x.icon, title: x.title, text: x.text, act: button(x.label, x.act), hide: { label: `${t('tipHide')}: ${x.title}`, title: t('tipHide'), act: () => { hideTip(g, x.id); render(); } } })),
      nextTry && { icon: 'check', title: t(`bt_${nextTry.id}`), text: t(`bt_${nextTry.id}Text`), act: start[nextTry.id] ? button(t('open'), start[nextTry.id]) : nextTry.byHand && tick(nextTry) },
    ].filter(Boolean);
    const item = (x, n = -1) => {
      if (x.act) x.act.classList.toggle('main', n === 0); // one main button, on what comes first
      return h('div', { className: x.hot ? 'row item hot' : 'row item' }, icon(x.icon), h('div', { className: 'what' }, h('b', {}, x.title), h('p', { className: 'soft' }, x.text)),
        h('div', { className: 'acts' }, x.act, x.hide && h('button', { type: 'button', className: 'bare', 'aria-label': x.hide.label, title: x.hide.title, onclick: x.hide.act }, icon('close'))));
    };
    // What a server that tests Haki can try. Haki ticks some by itself. The ring opens to show all of them.
    const tries = (list) => { const done = list.filter((x) => x.done).length; const left = list.length - done;
      return h('details', { id: 'beta', className: 'card', open: triesOpen, ontoggle: (e) => { triesOpen = e.currentTarget.open; } }, h('summary', {}, charts.ring(done, list.length), h('div', {}, h('b', {}, t('bt_title')), h('p', { className: 'soft' }, left ? t('bt_left').replace('{n}', left) : t('bt_all')))),
        list.map((x) => h('div', { className: 'row' }, h('span', { className: x.done ? 'step done' : 'step', 'aria-hidden': 'true' }, x.done ? '✓' : ''), h('div', { className: 'what' }, h('b', {}, t(`bt_${x.id}`)), x.done && h('span', { className: 'tag good' }, t('bt_done')), x.done ? null : h('p', { className: 'soft' }, t(`bt_${x.id}Text`))),
          h('div', { className: 'acts' }, !x.done && start[x.id] && button(t('open'), start[x.id]), x.byHand && tick(x))))); };
    const games = g.giveaways.filter((x) => !x.done); const [next] = g.scheduled;
    const running = [
      ...timers.slice(0, 4).map((c) => ({ icon: 'temp', title: c.fullName, text: about(c), act: button(t('edit'), () => editDialog(c)) })),
      ...(timers.length > 4 ? [{ icon: 'temp', title: count(timers.length - 4, 'h_more'), text: t('tempTitle'), act: button(t('h_all'), () => go('temp')) }] : []),
      ...games.map((x) => ({ icon: 'giveaways', title: x.prize, text: t('h_ends').replace('{d}', when(x.endsAt)), act: button(t('open'), () => go('giveaways')) })),
      ...(next ? [{ icon: 'announce', title: count(g.scheduled.length, 'h_planned'), text: t('h_next').replace('{m}', next.text.split('\n')[0].slice(0, 60)).replace('{d}', when(next.at)), act: may('schedule') && button(t('h_all'), () => go('schedule')) }] : []),
    ];
    const stopped = g.done.filter((x) => x.kind === 'guard' && today(x.at)); const [safe] = g.backups.filter((b) => b.kind === 'auto' && today(b.at)); const said = (k, what) => t(k).replace('{c}', what ?? '?');
    const done = [
      stopped.length && { icon: 'guard', text: t('h_guard').replace('{n}', count(stopped.length, 'h_accounts')), at: stopped[0].at },
      ...g.done.filter((x) => x.kind !== 'guard' && today(x.at)).slice(0, 6).map((x) => ({ icon: x.kind === 'closed' ? 'temp' : 'announce', text: said(`h_${x.kind}`, x.what), at: x.at })),
      ...g.giveaways.filter((x) => x.done && today(x.endsAt)).map((x) => ({ icon: 'giveaways', text: said('h_drew', x.prize), at: x.endsAt })),
      safe && { icon: 'backups', text: t('h_backup'), at: safe.at },
    ].filter(Boolean).sort((a, b) => b.at - a.at);
    const title = (k, n, ...more) => h('div', { className: 'title' }, h('h2', {}, t(k), n ? h('small', {}, String(n)) : null), more);
    const kinds = ['text', 'voice', 'announcement', 'forum', 'stage'].map((k) => [t(k), g.channels.filter((c) => c.type === k).length]).filter(([, n]) => n);
    const fact = (label, value, more) => h('div', {}, h('dt', {}, label, more && h('small', {}, more)), h('dd', {}, value));
    const hour = new Date().getHours(); const hello = t(hour >= 5 && hour < 12 ? 'h_morning' : hour >= 12 && hour < 18 ? 'h_afternoon' : 'h_evening');
    const quick = quickActions();
    return [h('div', { className: 'home' },
      h('div', { className: 'hello' }, h('h1', {}, `${hello}, ${g.owner ?? g.name}`), h('p', {}, needs.length ? t('h_lead').replace('{n}', count(needs.length, 'h_things')) : t('h_leadNone')),
        h('span', { className: 'chip' }, h('i', { className: 'dot' }), t('h_watch').replace('{n}', count(g.channels.length, 'nChannels')))),
      quick.length > 0 && h('section', { className: 'quick' }, h('h2', {}, t('quick')), h('div', {}, quick.map(([i, label, act]) => h('button', { type: 'button', onclick: act }, icon(i), h('span', {}, label))))),
      h('div', { id: 'above' }),
      h('div', { className: 'lists' },
        h('section', {}, title('h_needs', needs.length), needs.map(item), ready.progress(g)),
        h('section', {}, title('h_running', timers.length + games.length + g.scheduled.length, may('create') && h('button', { type: 'button', className: 'bare add', 'aria-label': t('newTemp'), title: t('newTemp'), onclick: () => createDialog(true) }, icon('plus'))), running.length ? running.map((x) => item(x)) : h('p', { className: 'soft none' }, t('h_runningNone'))),
        h('section', {}, title('h_done', done.length), done.length ? done.map((x) => h('div', { className: 'row did' }, icon(x.icon), h('span', { className: 'what' }, x.text), h('time', {}, clock(x.at)))) : h('p', { className: 'soft none' }, t('h_doneNone')))),
      h('div', { className: 'numbers' },
        charts.days(t('ch_messages'), g.days.map((d) => ({ day: d.day, value: d.m }))),
        g.beta && tries(g.beta),
        charts.days(t('ch_members'), g.days.map((d) => ({ day: d.day, value: d.c, more: d.j || d.l ? `+${d.j} −${d.l}` : '' })), { kind: 'line', headline: charts.number(g.members) }),
        h('dl', { className: 'tally' }, fact(t('ch_channels'), charts.number(g.channels.length), kinds.map(([k, n]) => `${k} ${n}`).join(', ')), fact(t('statTickets'), charts.number(g.desk.list.filter((x) => x.open).length)), fact(t('statTimers'), charts.number(timers.length)), fact(t('statPlanned'), charts.number(g.scheduled.length)), fact(t('statLocked'), charts.number(g.channels.filter((c) => c.locked).length)), fact(t('ping'), h('span', { id: 'ping' }, pingText())))),
    )];
  },
  channels(g) {
    const kinds = { open: (c) => !c.locked && !c.private, locked: (c) => c.locked, private: (c) => c.private, timed: (c) => c.expiresAt };
    if (only && !g.channels.some(kinds[only])) only = '';
    const group = (title, id, q) => {
      const all = g.channels.filter((c) => c.parentId === id && (!only || kinds[only](c)));
      const list = q && !plain(title).includes(q) ? all.filter((c) => plain(c.fullName).includes(q)) : all;
      if ((!id || q || only) && !list.length) return null;
      const cat = g.categories.find((c) => c.id === id);
      return h('section', { className: 'card group' }, h('div', { className: 'cat' }, h('h2', {}, title, h('small', {}, count(list.length, 'nChannels'))), cat && more(cat.id, cat.name), cat && h('div', { className: 'acts' }, tile('pencil', t('rename'), () => renameCategory(cat)), tile('roles', t('access'), () => accessDialog(cat, true)), may('catdelete') && tile('bin', t('del'), () => openForm(t('deleteCat'), [h('p', { className: 'result' }, h('b', {}, cat.name)), h('p', {}, t('deleteCatText'))], t('del'), () => call('catdelete', { channelId: cat.id }), true)))), list.length ? list.map(channelRow) : h('p', { className: 'soft' }, t('emptyCategory')));
    };
    const box = h('div');
    const filter = h('input', { id: 'c-filter', type: 'search', className: 'sift', autocomplete: 'off', value: sift, placeholder: t('sift'), 'aria-label': t('sift') });
    const draw = () => {
      sift = filter.value; const q = plain(sift.trim());
      const found = [group(t('noCategory'), null, q), ...g.categories.map((c) => group(c.name, c.id, q))].filter(Boolean);
      box.replaceChildren(...(found.length || !q ? found : [h('div', { className: 'empty' }, t('siftNone'))]));
    };
    filter.oninput = draw; draw();
    const signs = { '': '#️⃣', open: '🟢', locked: '🔒', private: '🙈', timed: '⏳' };
    const side = beside(t('sd_glance'), Object.keys(signs).map((k) => ({ id: k, on: only === k, title: `${signs[k]} ${t(`sd_${k || 'all'}`)}`, text: t(`sd_${k || 'all'}Text`), n: k ? g.channels.filter(kinds[k]).length : g.channels.length, pick: () => { only = k; render(); } })));
    return [h('div', { className: 'head' }, h('h1', {}, t('channels')), filter, h('div', {}, button(t('newCategory'), categoryDialog), button(t('newChannel'), () => createDialog(false), 'main'))),
      planNames(layout(), g.style).length ? h('div', { className: 'notice' }, h('p', {}, t('namesWrong')), button(t('namesReview'), () => namesDialog(false), 'btn')) : null, h('div', { className: 'ladder wide' }, box, side)];
  },
  temp(g) {
    const list = g.channels.filter((c) => c.expiresAt).sort((a, b) => a.expiresAt - b.expiresAt);
    return [heading(t('temp'), button(t('useExisting'), () => timerDialog()), button(t('newTemp'), () => createDialog(true), 'main')), h('p', { className: 'soft' }, t('tempHelp')), h('br'),
      list.length ? h('section', { className: 'card' }, list.map((c) => h('div', { className: 'row' }, square(icon('temp'), c.locked ? 'o' : 'g'),
        h('div', { className: 'what' }, h('b', {}, c.fullName), h('small', {}, about(c))),
        h('div', { className: 'acts' }, button(t('changeTimer'), () => timerDialog(c)), button(t('keep'), (e) => run(e.currentTarget, 'keep', { channelId: c.id })), may('delete') && button(t('del'), () => deleteDialog(c), 'danger')))))
        : h('div', { className: 'empty' }, t('tempEmpty'))];
  },
  announce(g) {
    const targets = g.channels.filter((c) => ['text', 'announcement'].includes(c.type) && c.canPost);
    if (!targets.length) return [heading(t('announce')), h('div', { className: 'empty' }, t('noPost'))];
    const saved = localStorage.announceChannel ?? targets.find((c) => c.type === 'announcement')?.id;
    const channel = select('a-channel', targets.map((c) => [c.id, c.fullName]), saved);
    const ping = select('a-ping', [['none', t('nobody')], ['everyone', t('everyone')], ['here', t('here')]], pingChoice);
    const quiet = h('p', { className: 'result', role: 'status' }, t('quiet'));
    const area = h('textarea', { id: 'a-text', rows: 14, maxLength: 1980, required: true, placeholder: t('placeholder'), value: localStorage.draft ?? '' });
    const count = h('span', { className: 'count' });
    const body = h('div', { className: 'body' });
    const post = h('button', { type: 'submit', className: 'main' });
    const error = h('p', { className: 'error', hidden: true, role: 'alert' });
    const show = () => {
      pingChoice = ping.value; localStorage.draft = area.value; localStorage.announceChannel = channel.value;
      count.textContent = `${area.value.length} / 1980`;
      post.textContent = ping.value === 'none' ? t('post') : `${t('postPing')} @${ping.value}`;
      quiet.hidden = ping.value !== 'none' || !/@(everyone|here)/.test(area.value);
      const tag = `@${ping.value}`;
      const text = ping.value === 'none' || area.value.includes(tag) ? area.value : `${tag}\n${area.value}`;
      body.replaceChildren(h('b', {}, state.bot.name), h('span', { className: 'app' }, 'APP'), ...markdown(text));
    };
    area.oninput = show; ping.onchange = show; channel.onchange = show; show();
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); post.disabled = true; error.hidden = true;
      try {
        await call('announce', { channelId: channel.value, ping: ping.value, text: area.value });
        area.value = ''; ping.value = 'none'; show(); toast(t('posted'));
      } catch (err) { error.textContent = err.message; error.hidden = false; } finally { post.disabled = false; }
    } }, h('div', { className: 'two' }, field(t('postIn'), channel), field(t('notify'), ping)), h('div', {}, count, field(t('message'), area)), quiet, error, h('div', { className: 'end' }, post));
    return [heading(t('announce')), h('div', { className: 'card compose' }, form, h('div', {}, h('p', { className: 'label' }, t('preview')), h('br'), h('div', { className: 'preview' }, h('img', { src: state.bot.avatar, alt: '' }), body)))];
  },
};

// Announces a TikTok video from its link.
let videoText = { url: '', text: '' };
function tiktokCard(g, targets) {
  const { account, channelId, ping } = g.tiktok; const channel = targets.find((c) => c.id === channelId);
  const url = h('input', { id: 'c-filter', type: 'url', required: true, maxLength: 300, placeholder: 'https://www.tiktok.com/...', value: videoText.url, autocomplete: 'off', oninput: (e) => { videoText.url = e.target.value; } });
  const text = h('input', { id: 'm-find', maxLength: 300, value: videoText.text, placeholder: t('tk_textHint'), oninput: (e) => { videoText.text = e.target.value; } });
  const setup = () => {
    const name = h('input', { id: 'f-account', maxLength: 60, value: account, placeholder: t('tk_name'), autocomplete: 'off', spellcheck: false });
    const where = select('f-channel', targets.map((c) => [c.id, c.fullName]), channelId); const who = select('f-ping', [['none', t('nobody')], ['everyone', t('everyone')], ['here', t('here')]], ping);
    openForm('TikTok', [field(t('tk_account'), name), field(t('postIn'), where), field(t('notify'), who)], t('save'), () => call('tiktoksave', { account: name.value, channelId: where.value, ping: who.value }));
  };
  const go2 = h('button', { type: 'submit', className: 'main' }, ping === 'none' ? t('post') : `${t('postPing')} @${ping}`);
  const error = h('p', { className: 'error', hidden: true, role: 'alert' });
  const form = h('form', { onsubmit: async (e) => {
    e.preventDefault(); go2.disabled = true; error.hidden = true;
    try { await call('tiktok', { url: url.value, text: text.value, channelId, ping }); videoText = { url: '', text: '' }; url.value = ''; text.value = ''; toast(t('posted')); } catch (err) { error.textContent = err.message; error.hidden = false; } finally { go2.disabled = false; }
  } }, h('div', { className: 'two' }, field(t('tk_link'), url), field(t('tk_text'), text)), error, h('div', { className: 'end' }, go2));
  // Automatic alerts, once the owner of the TikTok account allows it.
  const link = g.tiktokLink; const signIn = async (e) => { const el = e.currentTarget; el.disabled = true; try { location.href = (await call('tiktoklink', {})).url; } catch (err) { toast(err.message); el.disabled = false; } };
  const auto = !g.tiktokAuto ? h('div', {}, h('p', { className: 'soft' }, t(state.operator ? 'tk_autoOwner' : 'tk_autoOff').replace('{a}', `${state.address}/auth/tiktok`)), state.operator && h('div', { className: 'acts' }, h('a', { className: 'btn', href: 'https://developers.tiktok.com/apps/', target: '_blank', rel: 'noreferrer' }, t('tk_apps'))))
    : h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, link ? link.name : t('tk_auto')), h('span', { className: link && !link.lost ? 'tag good' : 'tag' }, t(link && !link.lost ? 'on' : 'off')), h('p', { className: 'soft' }, t(link?.lost ? 'tk_lost' : link ? channel ? 'tk_autoOn' : 'tk_noChannel' : 'tk_autoHelp'))),
      h('div', { className: 'acts' }, (!link || link.lost) && may('tiktoklink') && button(t('tk_connect'), signIn, 'main'), link && button(t('tk_drop'), (e) => run(e.currentTarget, 'tiktokunlink', {}))));
  return h('section', { className: 'card stack' }, h('div', { className: 'head' }, h('h2', {}, `🎬 TikTok${account ? ` · @${account}` : ''}`), button(t('tk_setup'), setup)),
    h('p', { className: 'soft' }, channel ? t('tk_help').replace('{c}', channel.fullName) : t('tk_noChannel')), channel && form, auto);
}

Object.assign(views, {
  moderation(g) {
    const cases = safety?.cases;
    const banned = new Set(); const seen = new Set();
    for (const c of cases ?? []) if (['ban', 'unban'].includes(c.action) && !seen.has(c.userId)) { seen.add(c.userId); if (c.action === 'ban') banned.add(c.id); }
    return [heading(t('moderation'), button(t('members_t'), () => go('members'), 'main')), h('p', { className: 'soft' }, t('pp_history')), h('br'), ...(may('censor') ? shield.cards(g, safety) : []),
      h('section', { className: 'card' }, h('h2', {}, t('history')), !cases ? h('p', {}, t('loading')) : cases.length ? cases.map((c) => h('div', { className: 'row' },
        h('div', { className: 'what' }, h('b', {}, c.userName), h('span', { className: 'tag' }, t(`a_${c.action}`)), h('small', {}, `${when(c.at)} ${t('by')} ${c.by} · ${c.reason}`)),
        banned.has(c.id) && h('div', { className: 'acts' }, button(t('a_unban'), () => moderateDialog('unban', { id: c.userId, username: c.userName }))))) : h('p', { className: 'soft' }, t('noCases')))];
  },
  automod() {
    if (!safety) return [heading(t('automod')), h('p', {}, t('loading'))];
    if (!safety.automod) return [heading(t('automod')), h('div', { className: 'empty' }, t('amNone'))];
    const { features, others } = safety.automod;
    return [heading(t('automod')), h('p', { className: 'soft' }, t('amHelp')), h('br'),
      h('section', { className: 'card' }, Object.entries(features).filter(([key]) => key !== 'censor').map(([key, f]) => h('div', { className: 'row' },
        h('div', { className: 'what' }, h('b', {}, t(`f_${key}`)), h('span', { className: f.on ? 'tag good' : 'tag' }, t(f.on ? 'on' : 'off')), f.takenBy && h('small', {}, `${t('taken')}: ${f.takenBy} (${t(f.takenOn ? 'on' : 'off')})`)),
        !f.takenBy && h('div', { className: 'acts' }, key === 'words' && button(t('edit'), () => wordsDialog(f.words)),
          button(t(f.on ? 'turnOff' : 'turnOn'), (e) => (key === 'words' && !f.on && !f.words.length ? wordsDialog([]) : run(e.currentTarget, 'automod', { feature: key, on: !f.on }))))))),
      others.length ? h('section', { className: 'card' }, h('h2', {}, t('otherRules')), others.map((o) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, o.name), h('span', { className: o.on ? 'tag good' : 'tag' }, t(o.on ? 'on' : 'off')))))) : null];
  },
  settings(g) {
    const channel = select('s-log', [['', t('logNone')], ...g.channels.filter((c) => c.type === 'text' && c.canPost).map((c) => [c.id, c.fullName])], g.logChannelId ?? '');
    channel.onchange = () => run(channel, 'logchannel', { channelId: channel.value });
    const speaks = select('s-lang', [['auto', t('langAuto').replace('{l}', t(g.speaks === 'fr' ? 'langFr' : 'langEn'))], ['en', t('langEn')], ['fr', t('langFr')]], g.lang);
    speaks.onchange = () => run(speaks, 'language', { lang: speaks.value });
    const key = h('input', { id: 's-key', type: 'password', autocomplete: 'off', required: true, placeholder: 'sk-ant-…' });
    const send = async (value, el) => { el.disabled = true; try { await post('/api/key', { key: value }); toast(t('done')); } catch (e) { toast(e.message); } finally { el.disabled = false; } };
    const save = h('button', { type: 'submit', className: 'main' }, t('save'));
    const check = async (e) => {
      const el = e.currentTarget; el.disabled = true;
      try { const { version } = await post('/api/update', {}); toast(version ? t('upYes').replace('{v}', version) : t('upNone')); } catch (err) { toast(err.message); } finally { el.disabled = false; }
    };
    return [heading(t('settings')),
      state.operator && h('section', { className: 'card' }, h('h2', {}, t('upTitle')), h('p', { className: 'soft' }, t(state.online ? 'upHost' : state.updates ? 'upText' : 'upOff')), h('br'),
        h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, `${t('version')} ${state.version}`)), state.updates && button(t('upCheck'), check))),
      state.online && account.devices(),
      account.card(),
      h('section', { className: 'card' }, h('h2', {}, t('logTitle')), h('p', { className: 'soft' }, t('logHelp')), h('br'), field(t('logTitle'), channel), may('logs') && h('div', { className: 'end' }, button(t('logs'), () => go('logs')))),
      h('section', { className: 'card' }, h('h2', {}, t('langTitle')), h('p', { className: 'soft' }, t('langText')), h('br'), field(t('langTitle'), speaks)),
      h('section', { className: 'card' }, h('h2', {}, t('dmTitle')), h('p', { className: 'soft' }, t('dmText'))),
      h('section', { className: 'card' }, h('h2', {}, t('inviteTitle')), h('p', { className: 'soft' }, t('inviteText')), h('br'), h('a', { className: 'btn', href: state.invite, target: '_blank', rel: 'noreferrer' }, t('inviteTitle'))),
      state.operator && h('section', { className: 'card' }, h('h2', {}, t('aiTitle')), h('p', { className: 'soft' }, t('aiText')), h('br'),
        state.assistant ? [h('p', { className: 'live' }, h('span', { className: 'dot' }), t('aiOn')), h('br'), button(t('aiRemove'), (e) => send('', e.currentTarget), 'danger')]
          : h('form', { onsubmit: (e) => { e.preventDefault(); send(key.value.trim(), save); } }, field(t('aiKey'), key), h('div', { className: 'end' }, h('a', { className: 'btn', href: 'https://platform.claude.com/settings/keys', target: '_blank', rel: 'noreferrer' }, t('aiSpend')), save))),
      state.legal && h('p', { className: 'soft' }, h('a', { href: '/privacy', target: '_blank' }, t('lg_privacy')), ' · ', h('a', { href: '/terms', target: '_blank' }, t('lg_terms')))];
  },
});

function roleDialog(role) {
  const start = role?.permissions ?? PRESETS.member;
  const name = h('input', { id: 'f-name', maxLength: 100, required: true, autocomplete: 'off', value: role?.name ?? '' });
  const color = h('input', { id: 'f-color', type: 'color', value: role?.color || '#99aab5' });
  const hoist = h('input', { id: 'f-hoist', type: 'checkbox', checked: role?.hoist ?? false });
  const mentionable = h('input', { id: 'f-mention', type: 'checkbox', checked: role?.mentionable ?? false });
  const list = ROLE_PERMS.filter((p) => !(role?.everyone && p === 'Administrator'));
  const boxes = list.map((p) => h('input', { type: 'checkbox', value: p, checked: start.includes(p) }));
  const chosen = () => boxes.filter((b) => b.checked).map((b) => b.value);
  const matches = () => levelOf(chosen());
  const level = select('f-level', ['member', 'moderator', 'admin', 'custom'].filter((k) => !(role?.everyone && k === 'admin')).map((k) => [k, t(`l_${k}`)]), matches());
  // One closed category for each kind of permission. It says how many are on, and opens to show them.
  const groups = Object.entries(PERM_GROUPS).map(([key, perms]) => ({ key, mine: boxes.filter((b) => perms.includes(b.value)), count: h('small') })).filter((g) => g.mine.length);
  const details = h('div', { className: 'permcats', role: 'group', 'aria-labelledby': 'f-perms' }, h('b', { id: 'f-perms' }, t('permList')),
    groups.map((g) => h('details', {}, h('summary', {}, h('span', {}, t(`pg_${g.key}`)), g.count), g.mine.map((b) => h('label', { className: 'check' }, b, t(`p_${b.value}`))))));
  const warning = h('p', { className: 'notice' }, t('adminWarn'));
  const show = () => {
    warning.hidden = !chosen().includes('Administrator');
    for (const g of groups) { const on = g.mine.filter((b) => b.checked).length; g.count.textContent = t('pg_count').replace('{n}', on).replace('{all}', g.mine.length); g.count.className = on ? 'on' : ''; }
  };
  level.onchange = () => { if (level.value !== 'custom') for (const b of boxes) if (!LEFT_ALONE[level.value].includes(b.value)) b.checked = PRESETS[level.value].includes(b.value); show(); };
  details.onchange = () => { level.value = matches(); show(); };
  show();
  openForm(t(role ? 'editRole' : 'newRole'), [role?.everyone ? h('p', { className: 'result' }, h('b', {}, '@everyone')) : [h('div', { className: 'two' }, field(t('name'), name), field(t('color'), color)),
    h('label', { className: 'check' }, hoist, t('hoist')), h('label', { className: 'check' }, mentionable, t('mentionable'))], field(t('level'), level), warning, details].flat(), t('save'),
  () => call('rolesave', { roleId: role?.id, name: name.value, color: color.value === '#99aab5' ? '' : color.value, hoist: hoist.checked, mentionable: mentionable.checked, permissions: chosen(), shown: list }));
}

// The server's own channel name format, with a preview while typing.
function styleDialog() {
  const now = typeof guild().style === 'object' ? guild().style : { before: '「', between: '」', after: '', emoji: true };
  const part = (id, key) => h('input', { id, maxLength: 20, autocomplete: 'off', value: now[key] });
  const before = part('f-before', 'before'); const between = part('f-between', 'between'); const after = part('f-after', 'after');
  const emoji = h('input', { id: 'f-use', type: 'checkbox', checked: now.emoji });
  const middle = field(t('styleBetween'), between);
  const ends = h('input', { id: 'f-ends', type: 'checkbox', checked: now.first !== undefined });
  const first = h('input', { id: 'f-first', maxLength: 20, autocomplete: 'off', value: now.first ?? '' });
  const last = h('input', { id: 'f-last', maxLength: 20, autocomplete: 'off', value: now.last ?? '' });
  const endFields = h('div', { className: 'two' }, field(t('styleFirst'), first), field(t('styleLast'), last));
  const text = h('b'); const voice = h('b');
  const value = () => ({ before: before.value, between: between.value, after: after.value, emoji: emoji.checked, ...(ends.checked ? { first: first.value, last: last.value } : {}) });
  const show = () => {
    middle.hidden = !emoji.checked; endFields.hidden = !ends.checked;
    text.textContent = styleSample(value()); voice.textContent = formatName('🔊', 'Lounge', value(), true);
  };
  for (const el of [before, between, after, first, last]) el.oninput = show;
  emoji.onchange = show; ends.onchange = () => {
    if (ends.checked && !first.value && !last.value) { first.value = `╭${before.value}`; last.value = `╰${before.value}`; before.value = `├${before.value}`; }
    show();
  }; show();
  openForm(t('styleOwn'), [h('p', { className: 'soft' }, t('styleOwnHelp')), field(t('styleBefore'), before), h('label', { className: 'check' }, ends, t('styleEnds')), endFields, h('label', { className: 'check' }, emoji, t('styleEmoji')), middle, field(t('styleAfter'), after),
    h('p', { className: 'result', role: 'status' }, `${t('text')}: `, text, h('br'), `${t('voice')}: `, voice), h('p', { className: 'soft' }, t('styleSigns'))], t('save'), () => call('style', { style: value() }));
  $('dialog').addEventListener('close', render, { once: true }); // Cancel puts the list back as it was
}

function guardDialog(kind) {
  const now = guild().guard[kind];
  if (kind === 'raid') {
    const count = h('input', { id: 'f-count', type: 'number', min: 3, max: 50, required: true, value: String(now.count) });
    const seconds = h('input', { id: 'f-seconds', type: 'number', min: 5, max: 120, required: true, value: String(now.seconds) });
    const kick = h('input', { id: 'f-kick', type: 'checkbox', checked: now.kick });
    openForm(t('raidTitle'), [h('div', { className: 'two' }, field(t('raidCount'), count), field(t('raidSeconds'), seconds)), h('label', { className: 'check' }, kick, t('raidRemove'))], t('save'), () => call('guard', { kind, on: true, count: Number(count.value), seconds: Number(seconds.value), kick: kick.checked }));
    return;
  }
  const days = h('input', { id: 'f-days', type: 'number', min: 1, max: 90, required: true, value: String(now.days) });
  const what = select('f-what', [['kick', t('ageDoKick')], ['mute', t('ageDoMute')]], now.kick ? 'kick' : 'mute');
  openForm(t('ageTitle'), [h('div', { className: 'two' }, field(t('ageDays'), days), field(t('ageWhat'), what))], t('save'), () => call('guard', { kind, on: true, days: Number(days.value), kick: what.value === 'kick' }));
}

Object.assign(views, {
  setups(g) {
    const own = typeof g.style === 'object';
    const style = styleSelect(); if (!own) style.append(h('option', { value: 'custom' }, `${t('custom')}…`));
    style.onchange = () => (style.value === 'custom' ? styleDialog() : run(style, 'style', { style: style.value }));
    const show = (key) => {
      const plan = TEMPLATES[key]; let made;
      const lines = plan.categories.map(([title, , channels]) => h('div', { className: 'plan' }, h('b', {}, word(title, lang)),
        channels.map(([kind, emoji, name], n) => h('div', {}, formatName(emoji, word(name, lang), g.style, isVoice(kind), n === 0 ? 'first' : n === channels.length - 1 ? 'last' : 'middle'), h('span', { className: 'tag' }, t(!g.community && ['forum', 'announcement'].includes(kind) ? 'text' : kind))))));
      // Existing members can only be let in by Haki when it sees who is there.
      const door = h('input', { id: 'f-door', type: 'checkbox', checked: g.door.on || state.joins || g.members < 3, disabled: !g.door.on && !state.joins && g.members > 2 });
      const safe = h('p', { className: 'notice bad', hidden: !door.disabled }, t('door_everyone'));
      openForm(`${plan.emoji} ${word(plan.name, lang)}`, [h('p', {}, t('setupAsk')), h('p', { className: 'result' }, h('b', {}, `${t('roles')}: `), plan.roles.map(([r]) => word(r, lang)).join(', ')), h('p', { className: 'soft' }, t('setupTop')), h('label', { className: 'check' }, door, t('setupDoor')), safe, ...lines, !g.community && h('p', { className: 'soft' }, t('noForum'))].filter(Boolean), t('useSetup'),
        async () => { made = await call('template', { template: key, lang, door: door.checked }); }, false, () => (made.doorFailed ? `${t('door_failed')} ` : '') + t('setupDone').replace('{c}', made.channels).replace('{k}', made.categories).replace('{r}', made.roles));
    };
    return [heading(t('setups')), people.adoptCard(g), h('h2', {}, t('ad_or')), h('p', { className: 'soft' }, t('setupsHelp')), h('br'), h('section', { className: 'card' }, field(t('styleTitle'), style), h('br'), h('p', { className: 'soft' }, t('styleHelp')), h('br'), h('div', { className: 'acts' }, own && button(t('styleEdit'), styleDialog), button(t('namesUse'), () => namesDialog(true)))),
      h('div', { className: 'tiles' }, Object.entries(TEMPLATES).map(([key, plan]) => h('section', { className: 'card' }, h('h2', {}, `${plan.emoji} ${word(plan.name, lang)}`), h('p', { className: 'soft' }, plan.categories.map(([c]) => word(c, lang)).join(', ')), button(t('open'), () => show(key)))))];
  },
  roles(g) {
    const stuck = g.roles.some((r) => !r.can && !r.managed && !r.everyone);
    const does = (r) => { const all = r.permissions.includes('Administrator'); return [t(`rl_${all ? 'admin' : levelOf(r.permissions)}`), all ? ROLE_PERMS.length : r.permissions.length]; };
    const step = (r) => {
      const [x, n] = does(r); const fill = (key) => t(key).replace('{x}', x).replace('{n}', n).replace('{all}', ROLE_PERMS.length);
      return inColor(h('li', {}, h('span', { className: 'knot', 'aria-hidden': 'true' }), h('div', { className: 'rung' }, h('div', { className: 'what' }, h('b', {}, r.name), h('small', { title: fill('rl_lineLong') }, fill('rl_line'))),
        r.can ? h('div', { className: 'acts', role: 'group', 'aria-label': r.name }, guild().may && !r.everyone && may('rolerename') && tile('note', t('rename'), () => people.rename(r), 'temp'), tile('pencil', t('edit'), () => roleDialog(r), 'roles'),
          !r.everyone && may('roledelete') && tile('bin', t('del'), () => openForm(t('deleteRole'), [h('p', { className: 'result' }, h('b', {}, r.name)), h('p', {}, t('deleteRoleText'))], t('del'), () => call('roledelete', { roleId: r.id }), true))) : h('small', { className: 'soft fixed' }, t('cantRole')))), r.color);
    };
    const set = (key) => {
      const own = g.roles.filter((r) => g.groups[key].includes(r.id)); const extra = own.length - 8;
      return h('button', { type: 'button', className: 'set', onclick: () => groupDialog(key) }, h('b', {}, groupName(key)),
        h('span', { className: 'inset' }, own.length ? own.slice(0, extra > 1 ? 7 : 8).map((r) => inColor(h('span', { className: 'chip1' }, r.name), r.color)) : h('small', {}, t('groupEmpty')), extra > 1 && h('small', {}, `+${extra + 1}`)), icon('pencil'));
    };
    return [heading(t('roles'), h('div', { className: 'acts' }, may('rolesort') && button(t('ro_sort'), people.sort), button(t('newRole'), () => roleDialog(), 'main'))), stuck && h('p', { className: 'notice' }, t('rolesHelp')),
      h('div', { className: 'ladder' }, h('section', {}, h('div', { className: 'cat flat' }, h('h2', {}, t('roles'), ' ', h('small', {}, t('rl_order')))), h('ol', { className: 'rungs' }, g.roles.map(step))),
        h('section', {}, h('div', { className: 'cat flat' }, h('h2', {}, t('groups'), ' ', h('small', {}, t('rl_many')))), h('div', { className: 'sets' }, Object.keys(GROUPS).map(set)), emptyGroups().length ? button(t('addDefaults'), defaultsDialog) : null))];
  },
  guard(g) {
    const { raid, age, bots } = g.guard;
    const line = (kind, title, text, on) => h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, title), h('span', { className: on && state.joins ? 'tag good' : 'tag' }, t(on ? 'on' : 'off')), h('p', { className: 'soft' }, text)),
      h('div', { className: 'acts' }, kind !== 'bots' && button(t('edit'), () => guardDialog(kind)), button(t(on ? 'turnOff' : 'turnOn'), (e) => run(e.currentTarget, 'guard', { kind, on: !on }))));
    const level = select('s-level', [0, 1, 2, 3, 4].map((n) => [String(n), t(`v${n}`)]), String(g.level));
    level.onchange = () => run(level, 'level', { level: Number(level.value) });
    const secure = async (e) => {
      const el = e.currentTarget; el.disabled = true;
      try { const { skipped } = await call('secure', {}); toast(skipped.length ? t('securedSkip').replace('{x}', skipped.map((k) => t(`f_${k}`)).join(', ')) : t('secured')); } catch (err) { toast(err.message); } finally { el.disabled = false; }
    };
    return [heading(t('guard')), !state.joins && h('div', { className: 'notice' }, h('p', {}, t(state.operator ? 'joinsOwner' : 'joinsOther')), state.operator && h('a', { className: 'btn', href: 'https://discord.com/developers/applications', target: '_blank', rel: 'noreferrer' }, t('portal'))),
      h('section', { className: 'card' }, h('h2', {}, t('secureTitle')), h('p', { className: 'soft' }, t('secureText')), h('br'), button(t('secure'), secure, 'main')),
      h('section', { className: 'card' }, h('p', { className: 'soft' }, t('guardHelp')),
        line('raid', t('raidTitle'), t('raidText').replace('{n}', raid.count).replace('{s}', raid.seconds) + (raid.kick ? t('raidKick') : ''), raid.on),
        line('age', t('ageTitle'), t('ageText').replace('{n}', age.days).replace('{x}', t(age.kick ? 'ageKicked' : 'ageMuted')), age.on), line('bots', t('botsTitle'), t('botsText'), bots.on)),
      h('section', { className: 'card' }, h('h2', {}, t('verTitle')), h('p', { className: 'soft' }, t('verText')), h('br'), field(t('verTitle'), level)),
      h('section', { className: 'card' }, h('div', { className: 'row' }, h('div', { className: 'what' }, h('b', {}, t('pauseTitle')), g.paused && h('span', { className: 'tag time' }, t('paused')), h('p', { className: 'soft' }, t('pauseText'))), button(t(g.paused ? 'resume' : 'pause'), (e) => run(e.currentTarget, 'pause', { on: !g.paused }))))];
  },
});

// What changed since the backup before it.
function changeText({ change }) {
  if (!change) return '';
  const parts = [];
  for (const key of ['channels', 'roles']) for (const [what, { n, names }] of Object.entries(change[key])) parts.push(`${t(`c_${key}_${what}`)}: ${names.join(', ')}${n > names.length ? ` +${n - names.length}` : ''}`);
  if (change.settings) parts.push(t('c_settings'));
  return parts.join(' · ') || t('c_order');
}
async function restoreDialog(backup) {
  let plan;
  try { plan = await call('backupplan', { id: backup.id }); } catch (e) { toast(e.message); return; }
  const nothing = !plan.newChannels && !plan.newRoles && !plan.changed;
  if (nothing) { toast(t('restoreSame')); return; }
  openForm(t('restoreTitle'), [h('p', { className: 'result' }, h('b', {}, when(backup.at))),
    h('ul', {}, plan.newChannels ? h('li', {}, t('rChannels').replace('{n}', plan.newChannels)) : null, plan.newRoles ? h('li', {}, t('rRoles').replace('{n}', plan.newRoles)) : null, plan.changed ? h('li', {}, t('rChanged').replace('{n}', plan.changed)) : null, plan.extra ? h('li', {}, t('rExtra').replace('{n}', plan.extra)) : null),
    h('p', { className: 'notice' }, t('restoreLimits'))], t('restore'), () => call('restore', { id: backup.id }), false, () => t('started'));
}
function rebuildDialog() {
  const g = guild();
  const what = select('f-template', [...Object.entries(TEMPLATES).map(([key, plan]) => [key, `${plan.emoji} ${word(plan.name, lang)}`]), ['empty', t('rebuildEmpty')]]);
  const name = h('input', { id: 'f-confirm', required: true, autocomplete: 'off' });
  openForm(t('rebuild'), [h('p', { className: 'notice bad' }, t('rebuildWarn').replace('{n}', count(g.channels.length, 'nChannels')).replace('{c}', count(g.categories.length, 'nCategories'))), field(t('rebuildWhat'), what), h('p', { className: 'soft' }, t('rebuildSafe')),
    field(t('rebuildConfirm').replace('{s}', g.name), name)], t('rebuildGo'), () => call('rebuild', { template: what.value, lang, confirm: name.value }), true, () => t('started'));
}
// How far a restore or rebuild is, and how it went.
let seenJob = 0;
function jobNotice(job) {
  if (!job || (job.finished && job.at === seenJob)) return null;
  if (!job.finished) {
    const bar = h('progress', { max: job.total || 1, value: job.done, 'aria-label': t(`job_${job.kind}`) });
    return h('div', { className: 'notice', role: 'status' }, h('p', {}, `${t(`job_${job.kind}`)} ${job.done} / ${job.total}`), bar);
  }
  const r = job.result; const failed = r.failed || r.kept;
  const text = r.error ? t('jobError') : job.kind === 'restore' ? t('restoreDone').replace('{m}', r.made).replace('{c}', r.changed) : t('rebuildDone').replace('{d}', r.deleted).replace('{b}', r.built);
  return h('div', { className: 'notice', role: 'status' }, h('p', {}, text), failed ? h('p', {}, `${t(job.kind === 'restore' ? 'restoreFailed' : 'rebuildKept').replace('{n}', failed)} ${r.names.join(', ')}`) : null, button(t('hide'), () => { seenJob = job.at; render(); }, 'btn'));
}
let allBackups = false;
Object.assign(views, {
  backups(g) {
    const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      const chosen = file.files[0]; if (!chosen) return;
      try {
        let data; try { data = JSON.parse(await chosen.text()); } catch { throw new Error(t('e_bad_file')); }
        await call('backupadd', { file: data }); toast(t('fileAdded'));
      } catch (e) { toast(e.message); }
    } });
    const list = allBackups ? g.backups : g.backups.slice(0, 12);
    return [heading(t('backups'), file, may('backupadd') && button(t('fromFile'), () => file.click()), button(t('backupNow'), (e) => run(e.currentTarget, 'backup', {}), 'main')),
      h('p', { className: 'soft' }, t('backupsHelp')), h('br'), h('div', { className: 'notice' }, `⚠️ ${t('bk_noMessages')}`), state.keepsData === false && h('div', { className: 'notice' }, t('backupsLost')),
      h('section', { className: 'card' }, list.length ? list.map((b) => h('div', { className: 'row' },
        h('div', { className: 'what' }, h('b', {}, when(b.at)), h('span', { className: b.kind === 'auto' ? 'tag' : 'tag good' }, t(`k_${b.kind}`)), h('small', {}, `${count(b.channels, 'nChannels')}, ${count(b.roles, 'nRoles')}`), changeText(b) && h('small', {}, changeText(b))),
        h('div', { className: 'acts' }, g.isOwner && button(t('restore'), () => restoreDialog(b)), may('backupadd') && h('a', { className: 'btn', href: `/api/guilds/${g.id}/backups/${b.id}`, download: '' }, t('download')),
          b.kind !== 'auto' && !g.guest && button(t('del'), (e) => run(e.currentTarget, 'backupdelete', { id: b.id }), 'danger')))) : h('p', { className: 'soft' }, t('backupsNone')),
      g.backups.length > list.length ? button(t('showAll').replace('{n}', g.backups.length), () => { allBackups = true; render(); }) : null),
      h('section', { className: 'card risk' }, h('h2', {}, t('rebuild')), h('p', { className: 'soft' }, t(g.isOwner ? 'rebuildText' : 'e_only_owner')), g.isOwner && h('br'), g.isOwner && button(t('rebuildOpen'), rebuildDialog, 'danger'))];
  },
});

// A small part of Discord's formatting, enough for a preview.
function inline(text) {
  const parts = []; let last = 0;
  for (const m of text.matchAll(/\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*(.+?)\*|`(.+?)`|(@everyone|@here)/g)) {
    parts.push(text.slice(last, m.index));
    const [tag, value] = [['b', m[1]], ['u', m[2]], ['s', m[3]], ['i', m[4]], ['code', m[5]], ['span', m[6]]].find(([, v]) => v !== undefined);
    parts.push(tag === 'span' ? h('span', { className: 'ping' }, value) : tag === 'code' ? h('code', {}, value) : h(tag, {}, inline(value)));
    last = m.index + m[0].length;
  }
  return [...parts, text.slice(last)];
}
const markdown = (text) => text.split('\n').map((line) => {
  const title = line.match(/^(#{1,3}) (.+)/);
  if (title) return h('h3', { className: `h${title[1].length}` }, inline(title[2]));
  if (line.startsWith('> ')) return h('div', { className: 'line quote' }, inline(line.slice(2)));
  return h('div', { className: 'line' }, inline(line.replace(/^[-*] /, '• ')));
});

// Switches to another server.
function choose(id) {
  showMenu(false);
  guildId = localStorage.guild = id; safety = null; delete localStorage.announceChannel;
  if (HELP.has(view)) { view = 'home'; shown = ''; }
  return load().then(() => { if (SAFETY.has(view)) loadSafety().then(render); });
}
const help = supportPages({ h, icon, charts: () => charts, t, button, field, select, heading, when, count, toast, post, call, openForm, guild, go, choose, redraw: () => render(), isDialogOpen: () => $('dialog').open, state: () => state, account: () => account, inline });
for (const v of HELP) views[v] = help[v];
const ready = readyPart({ h, t, button, count, call, run, go, may, state: () => state, openForm, redraw: () => render(), hidden: (g, id) => (hiddenTips()[g.id]?.[`step-${id}`] ?? 0) > Date.now() - 12 * HIDE_TIME, hide: (g, id) => hideTip(g, `step-${id}`) });
const niche = () => guild().door.niche;
const shield = shieldPages({ h, t, button, field, select, heading, state: () => state, run, call, toast, openForm, render: () => render(), guild });
views.logs = shield.logs;
Object.assign(views, movePages({ h, t, button, field, select, heading, call, openForm, guild, state: () => state, toast, go, when }));
Object.assign(views, clubPages({ h, t, button, field, select, heading, call, run, openForm, guild, state: () => state, when }));
const people = peoplePages({ h, t, button, field, select, heading, call, toast, openForm, guild, state: () => state, lang: () => lang, when, may, moderate: moderateDialog, redraw: () => { if (view === 'members' && !$('dialog').open) render(); }, groupName, styleSample, count, inColor, beside });
views.members = (g) => people.members(g);
Object.assign(views, doorPages({ h, t, button, field, select, heading, call, run, toast, openForm, guild, state: () => state, lang: () => lang, niche, markdown }));
const charts = makeCharts({ h, lang: () => lang });
Object.assign(views, funPages({ h, t, button, tile, icon, inColor, field, select, heading, call, openForm, guild, state: () => state, redraw: () => render(), charts, tiktok: tiktokCard }));
Object.assign(views, lifePages({ h, t, button, field, select, heading, call, run, toast, openForm, guild, state: () => state, lang: () => lang, when, localTime, redraw: () => render() }));
for (const [key, beside] of Object.entries(sampler({ h, t, guild, bot: () => state.bot, markdown }))) { const page = views[key]; views[key] = (g) => beside(page(g)); }
const account = accountPages({ h, t, button, field, when, toast, post, openForm, state: () => state });

// A notification opens the page it is about.
const alerts = noticeArea({ quiet: (x) => view === 'chat' && x.kind.startsWith('team_') && x.kind !== 'team_mention', h, t, $, icon, post, when, state: () => state, open: (x) => {
  if (x.kind === 'update') { if (state.team?.boss) go('updates'); else showNews(); return; }
  if (x.kind.startsWith('team_')) { go('chat'); help.openRoom(x.room ?? 'team'); return; }
  if (x.kind.startsWith('shift_')) { go('dev'); return; }
  if (x.kind === 'code_stuck') { go('devs'); return; }
  if (['access_yes', 'access_no', 'review_new', 'review_yes', 'review_no'].includes(x.kind)) { go('servers'); return; }
  if (x.kind === 'access_asked') { if (state.guilds.some((g) => g.id === x.guild)) guildId = localStorage.guild = x.guild; view = 'support'; load(); help.refresh().then(render); return; }
  const mine = ['ticket_reply', 'ticket_status'].includes(x.kind);
  go(mine ? 'support' : 'tickets');
  help.refresh().then(() => { render(); help.openById(x.ticket); });
} });
function showNews() {
  const n = state.news[lang === 'fr' ? 'fr' : 'en'];
  openForm(`Haki ${state.news.version.replace(/\.0$/, '')}: ${n.title}`, [h('p', {}, n.intro), h('ul', { className: 'plain' }, n.items.map((x) => h('li', {}, x.split('\n').flatMap((line, i) => [i ? h('br') : '', inline(line)].flat()))))], t('two_done'), async () => {}, false, () => '');
}

// Leaves out hidden pages, and titles with nothing under them.
// The menu's sections. One is open at a time, and each browser remembers which. A closed one still shows the page you're on.
const openParts = () => { try { const x = JSON.parse(localStorage.menuOpen); return Array.isArray(x) ? x : []; } catch { return []; } };
function fold(parts) {
  const all = parts.map(([key, ...links]) => [key, links.filter(Boolean)]).filter(([, links]) => links.length);
  // Older versions could keep several open: the last one opened wins.
  const open = openParts().filter((key) => all.some(([x]) => x === key)).at(-1);
  const press = (key) => { localStorage.menuOpen = JSON.stringify(key === open ? [] : [key]); render(); const el = $(`part-${key}`); el?.focus({ preventScroll: true }); el?.closest('.sec').scrollIntoView({ block: 'nearest' }); };
  return all.map(([key, links]) => {
    const on = key === open;
    return h('div', { className: on ? 'sec on' : 'sec' }, h('h2', {}, h('button', { type: 'button', id: `part-${key}`, className: 'part', 'aria-expanded': String(on), onclick: () => press(key) }, icon(key), h('span', {}, t(key)), icon('fold'))),
      ...links.filter((x) => on || x.getAttribute('aria-current') === 'page'));
  });
}
// The menu is as tall as what is open in it. When that is more than the screen, it scrolls with the page until its end shows.
new ResizeObserver(([x]) => x.target.style.setProperty('--tall', `${x.target.offsetHeight}px`)).observe($('side'));
// Someone who may only look gets no buttons.
function onlyLook() {
  for (const el of $('main').querySelectorAll('button,a.btn')) if (!el.closest('.notice,.storm,.plot,.bars')) el.hidden = true;
  for (const el of $('main').querySelectorAll('input,select,textarea')) if (el.type !== 'search') el.disabled = true;
}
// A feature that is switched off for repairs says so on its own page, and on the home page.
const ON_PAGE = { verify: ['door'], desk: ['desk', 'mail'], guard: ['guard', 'shield'] };
function pausedNotice() {
  const off = (state.paused ?? []).filter((x) => view === 'home' || (ON_PAGE[view] ?? [view]).includes(x));
  return off.length ? h('div', { className: 'notice', role: 'status' }, t('sw_paused').replace('{f}', off.map(help.feature).join(', '))) : null;
}
function render() {
  document.documentElement.lang = lang; document.title = `Haki · ${t('title')}`;
  $('theme').replaceChildren(icon(theme())); $('theme').title = t(theme()); $('theme').setAttribute('aria-label', $('theme').title);
  $('again').replaceChildren(icon('again')); $('again').title = t(renewed() ? 'refreshNew' : 'refresh'); $('again').setAttribute('aria-label', $('again').title);
  $('search').placeholder = t('b_find'); $('search').setAttribute('aria-label', t('search'));
  // A stopped bot must not look online.
  for (const id of ['nav', 'foot', 'find', 'bar']) $(id).inert = Boolean(problem);
  const onHome = (on) => { document.body.classList.toggle('onhome', on); harbour.hidden = !on; }; if (problem || !state) onHome(false);
  if (problem) { $('nav').replaceChildren(); $('main').replaceChildren(h('div', { className: 'notice', role: 'alert' }, t(problem))); return; }
  if (!state) { $('main').replaceChildren(h('p', {}, t('loading'))); return; }
  const g = guild();
  if (LOCKED[view] && !may(LOCKED[view])) view = 'home';
  const pic = g?.icon ?? state.bot.avatar;
  const portal = PORTAL.has(view);
  $('menu').replaceChildren(icon('menu'), h('span', {}, portal ? 'Haki Dev' : g?.name ?? state.bot.name)); $('menu').setAttribute('aria-label', t('menu'));
  $('look').replaceChildren(icon('search')); $('look').setAttribute('aria-label', t('search')); $('look').hidden = !g;
  if (portal) $('server').replaceChildren(h('img', { className: 'pic', src: '/icon.svg', alt: '' }), h('div', {}, h('b', {}, state.team?.name ?? 'Haki Dev'), h('small', {}, state.team ? help.position(state.team.title) : t('myPortal')), state.team?.login && h('small', { title: state.team.login }, state.team.login)));
  else $('server').replaceChildren(g && !g.icon ? h('span', { className: 'pic' }, g.name[0]) : h('img', { className: 'pic', src: pic, alt: '' }),
    h('div', {}, state.guilds.length > 1
      ? h('select', { id: 'guild', 'aria-label': t('aServer'), onchange: (e) => choose(e.target.value) }, state.guilds.map((x) => h('option', { value: x.id, selected: x.id === g.id }, x.name)))
      : h('b', {}, g?.name ?? state.bot.name), g && h('small', {}, `${g.members} ${t('members')}`)));
  const link = (v, label, n = 0) => LOCKED[v] && !may(LOCKED[v]) ? null : h('button', { type: 'button', 'aria-current': v === view ? 'page' : 'false', onclick: () => go(v) }, icon(v), label, n > 0 && h('span', { className: 'badge', 'aria-label': `${n} ${t('s_fresh')}` }, String(n)));
  const helpLinks = state.help ? [link('support', t('support'), state.team ? 0 : state.help.unread), state.team && link('dev', t('myPortal'), state.help.unread)].filter(Boolean) : [];
  // The portal has its own menu, with a way back to the person's own servers.
  if (portal) $('nav').replaceChildren(link('dev', t('portal_overview')), link('tickets', t('s_tickets'), state.help?.unread), link('chat', t('chat'), state.team?.unread ?? 0), ...[state.team?.servers && link('servers', t('s_servers'), help.data()?.reviews?.filter((x) => x.status === 'open' && !x.mine && state.team.lead).length ?? 0), ...(state.team?.boss ? [] : [link('replies', t('sr_title')), link('training', t('trn_title')), state.team?.status && link('errors', t('portal_errors'))]), link('me', t('me'))].filter(Boolean),
    ...(state.team?.boss ? fold([
      ['g_team', link('devs', t('devs')), link('activity', t('ac_title')), link('replies', t('sr_title')), link('training', t('trn_title'))],
      ['g_haki', link('growth', t('gr_title')), link('switches', t('sw_title'), help.data()?.switches?.filter((x) => x.off).length ?? 0), link('alertset', t('al_title')), link('errors', t('portal_errors')), link('updates', t('up_title'))],
    ]) : []),
    ...(state.guilds.some((x) => x.mine) ? [h('h2', {}, t('portal_mine')), ...state.guilds.filter((x) => x.mine).map((x) => h('button', { type: 'button', onclick: () => choose(x.id) }, x.icon ? h('img', { className: 'pic', src: x.icon, alt: '' }) : h('span', { className: 'pic', 'aria-hidden': 'true' }, [...x.name][0]?.toUpperCase()), h('span', {}, x.name)))] : []));
  else $('nav').replaceChildren(...(g ? [link('home', t('home')), ...helpLinks, ...fold([
    ['g_channels', link('channels', t('allChannels')), link('temp', t('temp')), link('rooms', t('rooms'))],
    ['g_build', link('setups', t('setups')), link('roles', t('roles')), link('members', t('members_t')), link('move', t('move'))],
    ['g_door', link('verify', t('verify')), link('rules', t('rules')), link('welcome', t('welcome'))],
    ['g_life', link('desk', t('desk')), link('forms', t('forms')), link('ideas', t('ideas')), link('stars', t('stars')), link('menus', t('menus')), link('birthdays', t('birthdays')), link('giveaways', t('giveaways')), link('levels', t('levels')), link('coins', t('coins')), link('invites', t('invites'))],
    ['g_talk', link('announce', t('announce')), link('schedule', t('schedule')), link('polls', t('polls')), link('social', t('social'))],
    ['g_protect', link('guard', t('guard')), link('moderation', t('moderation')), link('automod', t('automod')), link('logs', t('logs')), link('backups', t('backups')), link('settings', t('settings'))],
  ])] : helpLinks));
  $('foot').replaceChildren(h('span', { className: 'live' }, h('span', { className: 'dot' }), `${state.bot.name} ${t('online')}`), button(lang === 'fr' ? 'English' : 'Français', () => { lang = localStorage.lang = lang === 'fr' ? 'en' : 'fr'; render(); help.callText(); tellLang(); }));
  // The bar at the bottom of a phone.
  const spot = (v, label, n = 0) => h('button', { type: 'button', 'aria-current': v === view ? 'page' : 'false', onclick: () => go(v) }, icon(v), h('span', {}, label), n > 0 && h('span', { className: 'badge', 'aria-label': `${n} ${t('s_fresh')}` }, String(n)));
  $('bar').hidden = !g && !portal;
  $('bar').replaceChildren(...(portal ? [spot('dev', t('portal_overview')), spot('tickets', t('s_tickets'), state.help?.unread), spot('chat', t('b_chat'), state.team?.unread)] : [spot('home', t('home')), spot('channels', t('channels')), state.help && spot('support', t('support'), state.team ? 0 : state.help.unread)]).filter(Boolean), h('button', { type: 'button', onclick: () => showMenu(true) }, icon('menu'), h('span', {}, t('b_menu'))));
  // These pages fill the screen, and only their parts scroll.
  document.body.classList.toggle('full', ['chat', 'tickets'].includes(view));
  onHome(Boolean(g) && view === 'home');
  $('where').textContent = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format();
  $('find').hidden = !g;
  alerts.draw();
  $('main').replaceChildren(...[
    account.notice(),
    !HELP.has(view) && help.notice(g), g && !portal && jobNotice(g.job), ...(g && !portal ? emptyNotice(g) : []),
    state.keepsData === false && state.operator && !portal && view !== 'backups' && h('div', { className: 'notice' }, t('noVolume')),
    g && !HELP.has(view) && pausedNotice(),
    g?.missing.length && !HELP.has(view) ? h('div', { className: 'notice' }, h('p', {}, t('accessText')), h('a', { className: 'btn', href: g.access, target: '_blank', rel: 'noreferrer' }, t('giveAccess'))) : null,
    ...(g || HELP.has(view) ? views[view](g).flat() : [state.online ? h('div', { className: 'empty' }, h('h1', {}, t('new_title')), h('p', {}, t('new_text')), h('ol', { className: 'steps3' }, ['new_1', 'new_2', 'new_3'].map((k) => h('li', {}, t(k)))), h('a', { className: 'btn main', href: state.invite, target: '_blank', rel: 'noreferrer' }, t('add')), h('p', { className: 'soft' }, t('new_admin'))) : h('div', { className: 'empty' }, h('h1', {}, t('notIn')), h('p', {}, t('notInText')), h('a', { className: 'btn main', href: state.invite, target: '_blank', rel: 'noreferrer' }, t('add'))), account.card()]),
  ].filter(Boolean));
  // On Home the notices come below the scene.
  if ($('above')) { const home = $('main').querySelector('.home'); while ($('main').firstChild !== home) $('above').append($('main').firstChild); }
  if (g?.guest && !g.may.length && !HELP.has(view)) onlyLook();
}

// `hold` leaves the page as it is, because someone is filling in fields that a new drawing would empty.
async function load(hold = false) {
  try {
    const res = await fetch(`/api/state?guild=${encodeURIComponent(guildId ?? '')}`);
    if (res.status === 401) { if (state?.online || (await res.json().catch(() => ({}))).code === 'session') { location.replace(state?.team || view === 'dev' ? '/dev' : '/login'); return; } problem = 'session'; }
    // The host answers this way while Haki restarts. What is known of the servers stays, so open windows keep working.
    else if (!res.ok) problem = 'offline';
    else {
      const first = !state;
      state = await res.json(); problem = null; started ??= state.version;
      $('again').classList.toggle('new', renewed()); $('again').title = t(renewed() ? 'refreshNew' : 'refresh');
      // The team starts in the portal. Their own servers come after.
      if (first && state.team && view === 'home' && !back) view = 'dev';
      if (!state.team && PORTAL.has(view)) view = 'home';
    }
  } catch { problem = 'offline'; }
  // The ping changes all the time, so it is updated in place.
  ping = state?.ping ?? null; if (state) delete state.ping;
  if ($('ping')) $('ping').textContent = pingText();
  if (HELP.has(view) && !problem) await help.refresh();
  const now = JSON.stringify([state, problem, HELP.has(view) && help.data()]);
  if (help.chatting(view) && !problem) help.hear();
  if (state?.team && !problem) help.listen();
  if (now === shown || (hold && !problem)) return;
  // Redrawing would stop a sound or a film.
  if ([...$('main').querySelectorAll('audio,video')].some((x) => !x.paused && !x.ended)) return;
  // An open list stays open. The page is drawn again on the next change.
  if (lists.isOpen()) return;
  // Redrawing would interrupt typing, so the composer keeps its cursor.
  if (['s-key', 'm-find', 'c-filter', 't-find', 't-tab', 'my-shift', 'k-after', 'f-saved'].includes(document.activeElement?.id)) return; // drawn again on the next change
  if (guild()?.job?.finished === false) setTimeout(() => { if (!$('dialog').open) load(); }, 1500);
  const box = ['a-text', 'team-text', 'k-text', 'ct-find'].includes(document.activeElement?.id) ? document.activeElement : null; const typing = box?.selectionStart;
  shown = now;
  render();
  if (box && $(box.id)) { $(box.id).focus(); $(box.id).setSelectionRange(typing, typing); }
  alerts.pop();
}
// Search: pages, actions and channels.
let found = []; let picked = 0;
function closeSearch() { $('results').hidden = true; $('search').setAttribute('aria-expanded', 'false'); }
function pick(i) { const item = found[i]; if (!item) return; $('search').value = ''; $('search').blur(); closeSearch(); item[2](); }
function showSearch() {
  if (!state || problem || !guild()) return;
  const q = plain($('search').value.trim());
  found = [
    ...[['home', 'home'], ['channels', 'allChannels'], ['temp', 'temp'], ['announce', 'announce'], ['social', 'social'], ['setups', 'setups'], ['roles', 'roles'], ['members', 'members_t'], ['verify', 'verify'], ['rules', 'rules'], ['welcome', 'welcome'], ['desk', 'desk'], ['menus', 'menus'], ['birthdays', 'birthdays'], ['giveaways', 'giveaways'], ['levels', 'levels'], ['coins', 'coins'], ['invites', 'invites'], ['schedule', 'schedule'], ['guard', 'guard'], ['moderation', 'moderation'], ['automod', 'automod'], ['backups', 'backups'], ['settings', 'settings'], ...(state.help ? [['support', 'support']] : []), ...(state.help && state.team ? [['dev', 'myPortal'], ['tickets', 's_tickets'], ['chat', 'chat'], ...(state.team.servers ? [['servers', 's_servers']] : []), ...(state.team.status ? [['errors', 'portal_errors']] : []), ['replies', 'sr_title'], ['training', 'trn_title'], ...(state.team.boss ? [['devs', 'devs'], ['updates', 'up_title'], ['growth', 'gr_title'], ['activity', 'ac_title'], ['switches', 'sw_title'], ['alertset', 'al_title']] : [])] : [])].filter(([v]) => !LOCKED[v] || may(LOCKED[v])).map(([v, k]) => [icon(v), t(k), () => go(v)]),
    ...quickActions().map(([i, label, act]) => [icon(i), label, act]),
    ...(q ? guild().channels.map((c) => [icon('channels'), c.fullName, () => { go('channels'); editDialog(c); }]) : []),
  ].filter(([, label]) => plain(label).includes(q)).slice(0, 12);
  picked = Math.min(picked, Math.max(0, found.length - 1));
  $('results').replaceChildren(...(found.length ? found.map(([i, label], n) => h('button', { type: 'button', role: 'option', id: `r${n}`, tabIndex: -1, 'aria-selected': String(n === picked), onmousedown: (e) => { e.preventDefault(); pick(n); } }, i, label)) : [h('p', {}, t('nothing'))]));
  $('results').hidden = false; $('search').setAttribute('aria-expanded', 'true');
  $('search').setAttribute('aria-activedescendant', found.length ? `r${picked}` : '');
}
$('find').prepend(icon('search'));
$('search').oninput = () => { picked = 0; showSearch(); };
$('search').onfocus = () => { picked = 0; showSearch(); };
$('search').onblur = closeSearch;
$('menu').onclick = () => showMenu(true); $('shade').onclick = () => showMenu(false); $('look').onclick = () => showFind(!document.body.classList.contains('search'));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu')) { showMenu(false); $('menu').focus(); } });
// On a computer the search is in the menu. On a phone it is at the top, and the two buttons that are used less move into the menu.
const phone = matchMedia('(max-width:760px)');
function settle() {
  if (phone.matches) { $('look').after($('find')); $('tools').append($('again'), $('theme')); } else { $('server').after($('find')); $('page').querySelector('header').append($('again'), $('theme')); }
}
settle(); phone.addEventListener('change', () => { showMenu(false); settle(); });
$('search').onkeydown = (e) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); picked = (picked + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % (found.length || 1); showSearch(); }
  else if (e.key === 'Enter') { e.preventDefault(); pick(picked); } else if (e.key === 'Escape') $('search').blur();
};
document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && !$('dialog').open) { e.preventDefault(); $('search').focus(); } });
// The refresh button brings in the newest information where it stands. Only a new version of Haki needs the page to load anew.
// That load starts from what was on screen, so nothing blinks. Fields that can't be kept stay untouched, and the button asks first.
const KEPT = new Set(['k-text', 'k-after', 'c-filter', 'm-find', 'm-role', 'ct-find', 't-find', 't-tab', 'my-shift', 'f-saved', 'ac-who', 'ac-what', 'ac-find', 'guild']);
const kept = (x) => KEPT.has(x.id) || (view === 'announce' && ['a-text', 'a-channel', 'a-ping'].includes(x.id)) || (HELP.has(view) && x.id === 'team-text');
const fields = () => $('main').querySelectorAll('input,textarea,select');
$('main').addEventListener('input', (e) => { e.target.touched = true; });
const writing = () => [...fields()].some((x) => x.touched && !kept(x));
const renewed = () => Boolean(started && state?.version !== started);
let sure = 0; let pressed = false;
$('again').onclick = async () => {
  const el = $('again'); el.disabled = true; el.classList.add('turning'); if (document.activeElement === el) el.blur(); if (phone.matches) showMenu(false);
  const hold = writing(); await Promise.all([load(hold), new Promise((r) => { setTimeout(r, 500); })]);
  if (!problem && renewed() && !((hold || help.busy()) && Date.now() - sure > 8000)) { pressed = true; location.replace(location.pathname + location.search); return; }
  if (!problem && !hold) { if (SAFETY.has(view)) { await loadSafety(); render(); } if (view === 'members') await people.read(); }
  el.disabled = false; el.classList.remove('turning');
  if (!problem && renewed()) { sure = Date.now(); toast(t('refreshSure')); } else toast(t(problem ?? 'refreshed'));
};
addEventListener('pagehide', () => {
  const place = { view, guildId, sift, pingChoice, videoText, pressed, y: scrollY, help: help.keep(), people: people.keep() };
  const save = (x) => { try { sessionStorage.place = JSON.stringify(x); return true; } catch { return false; } };
  // What was on screen only goes along when the button loads the page, and is gone once it is read.
  if (!(pressed && save({ ...place, seen: { state, safety, help: help.data() } }))) save(place);
});
$('theme').onclick = () => { toast(t(nextTheme())); render(); };
// Links in Haki's messages open the support page.
const asked = new URLSearchParams(location.search); const page = asked.get('page');
if (/^\d{5,25}$/.test(asked.get('server') ?? '')) guildId = localStorage.guild = asked.get('server');
if (['support', 'dev', 'social'].includes(page)) { view = page; history.replaceState(null, '', '/'); }
if (back) { ({ sift, pingChoice, videoText } = back); if (views[back.view]) view = back.view; guildId = back.guildId ?? guildId; help.restore(back.help, back.seen?.help); people.restore(back.people); }
// Draws what was on screen before the first paint. When the new version can't read it, the page loads like any other.
if (back?.seen) { try { ({ state, safety } = back.seen); render(); const down = () => window.scrollTo(0, back.y); down(); document.fonts.ready.then(down); } catch { state = null; safety = null; help.restore(back.help, null); render(); } } else render();
await load();
if (back) { if (SAFETY.has(view)) { await loadSafety(); render(); } requestAnimationFrame(() => window.scrollTo(0, back.y)); if (back.pressed && !problem) toast(t('refreshed')); }
if (!back && ['yes', 'no'].includes(asked.get('tiktok'))) toast(t(`tk_${asked.get('tiktok')}`));
if (view === 'support' && state?.operator && state.help) go('tickets');
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
// Haki writes to this person in the language of the page.
function tellLang() { if (state && !problem && zone) post('/api/zone', { zone, lang }).catch(() => {}); }
if (state && (state.zone !== zone || state.lang !== lang)) tellLang();
setInterval(() => { if (!document.hidden && !$('dialog').open) load(writing()); }, 5000);
setInterval(() => { if (help.chatting(view) && !document.hidden && !$('dialog').open) load(); }, 1700);
