// One language at a time: everything Havi writes on Discord is English or French, never a mix.
// The English text in the code is the key. {0}, {1}... stand for the values in it.
import { languageOf } from './talk.js';

let settings = null; let client = null; // the JsonFile with everyone's choices, and the bot
export const useSettings = (file, bot = null) => { settings = file; client = bot; };
const homeOf = (id) => client?.guilds.cache.find((g) => g.ownerId === id) ?? null;
const is = (locale) => (locale ? (String(locale).toLowerCase().startsWith('fr') ? 'fr' : 'en') : null);

// The person's language: what they last used on the dashboard or in a message, otherwise the language of their server.
export const langOfUser = (id, guild = homeOf(id)) => settings?.data._langs?.[id] ?? (guild ? langOfGuild(guild) : 'en');
export function setUserLang(id, lang) {
  if (!settings || !['en', 'fr'].includes(lang) || settings.data._langs?.[id] === lang) return;
  settings.data._langs = { ...settings.data._langs, [id]: lang }; settings.save();
}
// What members of a server read: the choice in the settings, otherwise Discord's own language setting for the server, otherwise the owner's language.
export const langOfGuild = (guild) => settings?.data[guild.id]?.lang ?? (is(guild.preferredLocale) === 'fr' ? 'fr' : settings?.data._langs?.[guild.ownerId] ?? 'en');

const ENGLISH = /(?<![\p{L}])(?:the|my|please|create|make|want|need|delete|remove|lock|unlock|rename|keep|channels?|servers?|help|news|password|lost|phone|hi|hello|hey|thanks?|cancel|warn|kick|announce)(?![\p{L}])/iu;
const FRENCH = /(?<![\p{L}])(?:aide|salons?|serveurs?|nouveaut[ée]s|tableau de bord|assistance|mot de passe|perdu|garder|cr[ée]er|minuteur|renommer|annoncer|avertir|exclure|expulser|bannir|verrouiller|d[ée]verrouiller|supprimer|annuler?|coucou|bonjour|merci)(?![\p{L}])/iu;
// The language of a message, or null when it could be both.
export const langIn = (text) => (FRENCH.test(text) || languageOf(text) === 'fr' ? 'fr' : ENGLISH.test(text) ? 'en' : null);

const fill = (text, values) => text.replace(/\{(\d)\}/g, (_, n) => String(values[n]));
// Use it as a tag: teller('fr')`Created ${channel}.`
export const teller = (lang) => (parts, ...values) => {
  const key = parts.reduce((all, part, n) => `${all}{${n - 1}}${part}`);
  return fill(lang === 'fr' ? FR[key] ?? key : key, values);
};
export const inGuild = (guild) => teller(langOfGuild(guild));
export const inInteraction = (i) => teller(is(i.locale) ?? 'en');
export const localeOf = (i) => is(i.locale) ?? 'en';

// Errors are written in English where they happen, and translated when someone reads them.
let patterns = null;
export function translate(message, lang) {
  if (lang !== 'fr') return message;
  if (Object.hasOwn(FR, message)) return FR[message];
  patterns ??= Object.keys(FR).filter((k) => k.includes('{0}')).sort((a, b) => b.length - a.length)
    .map((k) => [new RegExp(`^${k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '([\\s\\S]*?)')}$`), k]);
  for (const [re, key] of patterns) { const m = message.match(re); if (m) return fill(FR[key], m.slice(1)); }
  return 'Ça n\'a pas marché.';
}

// A single word or name that Havi chose. Anything else stays as it was written.
export const wordIn = (text, lang) => (lang === 'fr' && Object.hasOwn(FR, text) ? FR[text] : text);

export const FR = {
  // Names and channels
  'Created {0}.': 'J\'ai créé {0}.',
  'Created **{0}** <#{1}>.': 'J\'ai créé **{0}** <#{1}>.',
  'Created the category **{0}**.': 'J\'ai créé la catégorie **{0}**.',
  'Renamed it to {0}.': 'Le salon s\'appelle maintenant {0}.',
  'Updated the topic of {0}.': 'J\'ai changé le sujet de {0}.',
  'Moved {0} to **{1}**. Who can see it has not changed.': 'J\'ai déplacé {0} dans **{1}**. Les mêmes personnes peuvent le voir.',
  'Locked {0}. Members can read it but not post.': '{0} est verrouillé. Les membres peuvent le lire, mais pas y écrire.',
  'Unlocked {0}.': '{0} est déverrouillé.',
  'Delete it': 'Le supprimer',
  Cancel: 'Annuler',
  'Delete **{0}** and every message in it? This can\'t be undone.': 'Supprimer **{0}** et tous ses messages ? C\'est définitif.',
  'No answer in 30 seconds, so nothing was deleted.': 'Pas de réponse en 30 secondes, donc rien n\'a été supprimé.',
  'Cancelled. Nothing was deleted.': 'Annulé. Rien n\'a été supprimé.',
  'Deleted **{0}**.': '**{0}** est supprimé.',
  'Created {0}. It will be deleted with its messages {1}.': 'J\'ai créé {0}. Il sera supprimé avec ses messages {1}.',
  'Created {0}. It will be locked, and its messages will stay {1}.': 'J\'ai créé {0}. Il sera verrouillé {1}, et ses messages resteront.',
  '{0} is now temporary. It will be deleted with **all** its messages, old ones too, {1}. To cancel, use `/temp keep`.': '{0} est maintenant temporaire. Il sera supprimé avec **tous** ses messages, même les anciens, {1}. Pour annuler, utilise `/temp keep`.',
  '{0} is now temporary. It will be locked, and its messages will stay, {1}. To cancel, use `/temp keep`.': '{0} est maintenant temporaire. Il sera verrouillé {1}, et ses messages resteront. Pour annuler, utilise `/temp keep`.',
  '{0} will stay open.': '{0} reste ouvert.',
  '{0} has no timer.': '{0} n\'a pas de minuteur.',
  ' One channel now has the wrong symbol for its place. You can fix that in the dashboard, under All channels.': ' Un salon a maintenant le mauvais symbole pour sa place. Tu peux corriger ça dans le tableau de bord, sous Tous les salons.',
  ' {0} channels now have the wrong symbol for their place. You can fix that in the dashboard, under All channels.': ' {0} salons ont maintenant le mauvais symbole pour leur place. Tu peux corriger ça dans le tableau de bord, sous Tous les salons.',
  Announcement: 'Annonce',
  '# Title\n\nYour message': '# Titre\n\nTon message',
  'New announcement': 'Nouvelle annonce',
  'Posted: {0}': 'Publié : {0}',
  '⏳ This channel is open until {0} ({1}).': '⏳ Ce salon est ouvert jusqu\'au {0} ({1}).',
  '🔒 This channel is now closed. Thank you, everyone!': '🔒 Ce salon est maintenant fermé. Merci à toutes et à tous !',
  'New TikTok!': 'Nouvelle vidéo TikTok !',
  'Watch on TikTok': 'Voir sur TikTok',
  'Here is your private link. It works once, for 10 minutes.': 'Voici ton lien privé. Il marche une seule fois, pendant 10 minutes.',
  'The dashboard is open on the computer where I run.': 'Le tableau de bord est ouvert sur l\'ordinateur où je tourne.',
  // Notes in Discord's audit log
  'Requested by {0}': 'Demandé par {0}',
  'Requested in the Havi dashboard': 'Demandé dans le tableau de bord de Havi',
  'Changed by {0}': 'Modifié par {0}',
  'Access changed by {0}': 'Accès modifié par {0}',
  'Permissions changed by {0}': 'Permissions modifiées par {0}',
  'Renamed by {0}': 'Renommé par {0}',
  'Deleted by {0}': 'Supprimé par {0}',
  'Secured by {0}': 'Sécurisé par {0}',
  'AutoMod changed by {0}': 'AutoMod modifié par {0}',
  'Server setup by {0}': 'Serveur configuré par {0}',
  'Server rebuilt by {0}': 'Serveur reconstruit par {0}',
  'Backup restored by {0}': 'Sauvegarde restaurée par {0}',
  'Default roles added by {0}': 'Rôles par défaut ajoutés par {0}',
  'The role of the server owner': 'Le rôle du propriétaire du serveur',
  'Temporary channel ended': 'Fin du salon temporaire',
  'Could not copy the category permissions': 'Impossible de copier les permissions de la catégorie',
  'Only the server owner may add bots': 'Seul le propriétaire du serveur peut ajouter des bots',
  'Joined during a raid': 'Arrivée pendant une attaque',
  'Account younger than {0} days': 'Compte de moins de {0} jours',
  'Verification level': 'Niveau de vérification',
  'Content filter': 'Filtre de contenu',
  // Moderation
  'No reason given': 'Aucune raison donnée',
  '{0} {1}. Case {2}.': '{0} {1}. Dossier {2}.',
  'was warned': 'a reçu un avertissement',
  'was timed out': 'ne peut plus écrire pour le moment',
  'was no longer timed out': 'peut de nouveau écrire',
  'was kicked': 'a été retiré du serveur',
  'was banned': 'a été banni',
  'was unbanned': 'n\'est plus banni',
  warn: 'avertissement', timeout: 'exclusion temporaire', untimeout: 'fin de l\'exclusion', kick: 'expulsion', ban: 'bannissement', unban: 'fin du bannissement',
  ' I could not send them a DM about it.': ' Je n\'ai pas pu lui envoyer de message privé.',
  'You were **warned** in **{0}**.\nReason: {1}': 'Tu as reçu un **avertissement** sur **{0}**.\nRaison : {1}',
  'You were **timed out** in **{0}** for {1} minutes.\nReason: {2}': 'Tu ne peux plus écrire sur **{0}** pendant **{1} minutes**.\nRaison : {2}',
  'You were **kicked** in **{0}**.\nReason: {1}': 'Tu as été **retiré** du serveur **{0}**.\nRaison : {1}',
  'You were **banned** in **{0}**.\nReason: {1}': 'Tu as été **banni** du serveur **{0}**.\nRaison : {1}',
  '**Case {0}** · {1} {2} by {3}.\nReason: {4}': '**Dossier {0}** · {1} {2}, par {3}.\nRaison : {4}',
  '**Case {0}** · {1} {2} for {3} minutes by {4}.\nReason: {5}': '**Dossier {0}** · {1} {2}, pendant {3} minutes, par {4}.\nRaison : {5}',
  '**{0}** · {1} · {2} by {3}: {4}': '**{0}** · {1} · {2} par {3} : {4}',
  '{0} has a clean history.': 'Rien à signaler pour {0}.',
  '{0} cleared {1} messages in <#{2}>.': '{0} a effacé {1} messages dans <#{2}>.',
  '{0} cleared {1} messages in <#{2}> from <@{3}>.': '{0} a effacé {1} messages de <@{3}> dans <#{2}>.',
  'Deleted {0} messages.': 'J\'ai supprimé {0} messages.',
  'Nothing to delete. Pinned messages and messages older than 14 days are kept.': 'Rien à supprimer. Les messages épinglés et ceux de plus de 14 jours restent.',
  'Havi: server invites': 'Havi : invitations', 'Havi: blocked words': 'Havi : mots interdits', 'Havi: bad language': 'Havi : grossièretés', 'Havi: spam': 'Havi : messages indésirables', 'Havi: mass mentions': 'Havi : mentions en masse',
  // Protection
  '🤖 I removed the bot {0}. <@{1}> added it, and only the owner may add bots.': '🤖 J\'ai retiré le bot {0}. <@{1}> l\'a ajouté, et seul le propriétaire peut ajouter des bots.',
  '🤖 I removed the bot {0}. I could not see who added it, and only the owner may add bots.': '🤖 J\'ai retiré le bot {0}. Je n\'ai pas pu voir qui l\'a ajouté, et seul le propriétaire peut ajouter des bots.',
  '🚨 Possible raid: {0} people joined **{1}** within {2} seconds. I paused invites for an hour.': '🚨 Attaque possible : {0} personnes sont arrivées sur **{1}** en {2} secondes. J\'ai suspendu les invitations pendant une heure.',
  '🚨 Possible raid: {0} people joined **{1}** within {2} seconds. I paused invites for an hour and removed them.': '🚨 Attaque possible : {0} personnes sont arrivées sur **{1}** en {2} secondes. J\'ai suspendu les invitations pendant une heure et retiré ces personnes.',
  'Your account is too new to join **{0}**. Try again when it is at least {1} days old.': 'Ton compte est trop récent pour rejoindre **{0}**. Réessaie quand il aura au moins {1} jours.',
  '🌱 {0} has an account younger than {1} days, so I removed them.': '🌱 {0} a un compte de moins de {1} jours, donc je l\'ai retiré du serveur.',
  '🌱 {0} has an account younger than {1} days, so I stopped them from talking for a day.': '🌱 {0} a un compte de moins de {1} jours, donc cette personne ne peut pas écrire pendant un jour.',
  // Direct messages
  'I can\'t find a channel called "{0}". Write `channels` to see them.': 'Je ne trouve pas de salon nommé « {0} ». Écris `salons` pour les voir.',
  'Several channels have that name. Rename one of them first, or use the dashboard.': 'Plusieurs salons portent ce nom. Renommes-en un d\'abord, ou utilise le tableau de bord.',
  'Which one? {0}': 'Qui exactement ? {0}',
  'I can\'t find a member called "{0}".': 'Je ne trouve pas de membre nommé « {0} ».',
  'Write it like this: `temp 🎂 24h esthers birthday`': 'Écris-le comme ça : `temporaire 🎂 24h anniversaire esther`',
  'Write it like this: `timer general 24h`. Add `delete` at the end to delete the channel instead of locking it.': 'Écris-le comme ça : `minuteur général 24h`. Ajoute `supprimer` à la fin pour supprimer le salon au lieu de le verrouiller.',
  'Write it like this: `rename general > 💬 main chat`': 'Écris-le comme ça : `renommer général > 💬 discussion`',
  'Write it like this: `announce general > Hello everyone!`': 'Écris-le comme ça : `annoncer général > Bonjour tout le monde !`',
  'Write it like this: `warn name reason`': 'Écris-le comme ça : `avertir nom raison`',
  'Write it like this: `kick name reason`': 'Écris-le comme ça : `expulser nom raison`',
  'Write it like this: `ban name reason`': 'Écris-le comme ça : `bannir nom raison`',
  'Write it like this: `timeout name 10m reason`': 'Écris-le comme ça : `exclure nom 10m raison`',
  'No category': 'Sans catégorie',
  'There are no channels yet.': 'Il n\'y a pas encore de salons.',
  unknown: 'inconnu',
  'Delete **{0}** and all its messages? This can\'t be undone.': 'Supprimer **{0}** et tous ses messages ? C\'est définitif.',
  'Delete **{0}** and all its messages, old ones too, {1}? You can cancel the timer until then.': 'Supprimer **{0}** et tous ses messages, même les anciens, {1} ? Tu peux annuler le minuteur jusque-là.',
  'Delete the last {0} messages in **{1}**? This can\'t be undone.': 'Supprimer les {0} derniers messages dans **{1}** ? C\'est définitif.',
  'Delete the last {0} messages in **{1}** from <@{2}>? This can\'t be undone.': 'Supprimer les {0} derniers messages de <@{2}> dans **{1}** ? C\'est définitif.',
  'Post this in **{0}**?\n\n{1}': 'Publier ceci dans **{0}** ?\n\n{1}',
  'Post this in **{0}** and notify **@{1}**?\n\n{2}': 'Publier ceci dans **{0}** et notifier **@{1}** ?\n\n{2}',
  'Announce this TikTok in **{0}**?\n{1}': 'Annoncer cette vidéo TikTok dans **{0}** ?\n{1}',
  'Announce this TikTok in **{0}** and notify **@{1}**?\n{2}': 'Annoncer cette vidéo TikTok dans **{0}** et notifier **@{1}** ?\n{2}',
  'I can\'t find that person.': 'Je ne trouve pas cette personne.',
  '**{0}** {1}?\nReason: {2}': '**{0}** : {1} ?\nRaison : {2}',
  '**{0}** {1} for {2} minutes?\nReason: {3}': '**{0}** : {1}, pendant {2} minutes ?\nRaison : {3}',
  '<#{0}> is now temporary. It will be deleted {1}.': '<#{0}> est maintenant temporaire. Il sera supprimé {1}.',
  '<#{0}> is now temporary. It will be locked {1}.': '<#{0}> est maintenant temporaire. Il sera verrouillé {1}.',
  'Done.': 'C\'est fait.',
  'You are no longer an admin of that server.': 'Tu n\'es plus admin de ce serveur.',
  'Yes, do it': 'Oui, vas-y',
  'That request has expired. Ask me again.': 'Cette demande a expiré. Redemande-moi.',
  'Cancelled.': 'Annulé.',
  'Here is your private link to the dashboard. It works once, for 10 minutes. Don\'t share it.': 'Voici ton lien privé vers le tableau de bord. Il marche une seule fois, pendant 10 minutes. Ne le partage pas.',
  'Stopped. Two-factor sign-in stays on.': 'Arrêté. La double authentification reste activée.',
  'There is nothing to stop.': 'Il n\'y a rien à arrêter.',
  'Do you still have a recovery code? Use it instead of the app\'s code, and you\'re in right away.\n\nWithout one, two-factor sign-in goes off {0}. I wait three days in case someone else wrote this. To stop it, write `keep phone` or sign in with a code.': 'As-tu encore un code de secours ? Utilise-le à la place du code de l\'application, et tu entres tout de suite.\n\nSans code, la double authentification se désactive {0}. J\'attends trois jours au cas où quelqu\'un d\'autre aurait écrit ça. Pour arrêter, écris `garder téléphone` ou connecte-toi avec un code.',
  'Two-factor sign-in is not on for you.': 'La double authentification n\'est pas activée pour toi.',
  'I just sent you one. Wait a minute before you ask again.': 'Je viens de t\'en envoyer un. Attends une minute avant de redemander.',
  '\nYou can also just tell me what you need. To use one of these commands directly, start it with `!`.': '\nTu peux aussi simplement me dire ce qu\'il te faut. Pour utiliser directement une de ces commandes, commence par `!`.',
  ' (current)': ' (actuel)',
  'Write `servers` to see the numbers.': 'Écris `serveurs` pour voir les numéros.',
  'We are now talking about **{0}**.': 'Nous parlons maintenant de **{0}**.',
  'My host has not given me a web address yet. In Railway, open my service, then Settings, Networking, Generate Domain.': 'Mon hébergeur ne m\'a pas encore donné d\'adresse web. Dans Railway, ouvre mon service, puis « Settings », « Networking », « Generate Domain ».',
  'To ask a question, report a problem or request something, write `dashboard` to me, then open **Support** and press **New ticket**.': 'Pour poser une question, signaler un problème ou demander quelque chose, écris-moi `tableau de bord`, puis ouvre **Assistance** et appuie sur **Nouveau ticket**.',
  'Sorry, I can\'t help with that one.': 'Désolé, je ne peux pas t\'aider pour ça.',
  'Choose the channel for your videos first: in the dashboard, open **Social notifications**.': 'Choisis d\'abord le salon de tes vidéos : dans le tableau de bord, ouvre **Réseaux sociaux**.',
  '\nFor longer or unusual requests, turn on the AI helper in the dashboard, under Settings.': '\nPour des demandes plus longues ou inhabituelles, active l\'assistant IA dans le tableau de bord, sous Réglages.',
  'That took too many steps, so I stopped. Try asking for one thing at a time.': 'Ça demandait trop d\'étapes, donc j\'ai arrêté. Demande une chose à la fois.',
  'Anthropic no longer accepts the API key. Add a new one in the dashboard, under Settings.': 'Anthropic n\'accepte plus la clé API. Ajoutes-en une nouvelle dans le tableau de bord, sous Réglages.',
  'The AI helper is busy or over its limit. Try again in a minute.': 'L\'assistant IA est occupé ou a atteint sa limite. Réessaie dans une minute.',
  'Your Anthropic account is out of credit. Add some in the Claude Console.': 'Ton compte Anthropic n\'a plus de crédit. Ajoutes-en dans la console Claude.',
  'I couldn\'t reach the AI helper. Try again in a moment.': 'Impossible de joindre l\'assistant IA. Réessaie dans un instant.',
  'You asked me to delete every channel in **{0}** and rebuild it. This file is a backup from just before. To undo the rebuild, open **Backups** in the dashboard and restore it. Messages can\'t be brought back.': 'Tu m\'as demandé de supprimer tous les salons de **{0}** et de le reconstruire. Ce fichier est une sauvegarde faite juste avant. Pour revenir en arrière, ouvre **Sauvegardes** dans le tableau de bord et restaure-la. Les messages ne peuvent pas revenir.',
  'Version {0} did not start, so I went back to version {1}.': 'La version {0} n\'a pas démarré, donc je suis revenu à la version {1}.',
  // Security messages
  'Two-factor sign-in is now **on** for your Havi dashboard. Not you? Someone has access to your Discord account: change your Discord password.': 'La double authentification est maintenant **activée** pour ton tableau de bord Havi. Ce n\'est pas toi ? Quelqu\'un a accès à ton compte Discord : change ton mot de passe Discord.',
  'Two-factor sign-in is now **off** for your Havi dashboard. Not you? Change your Discord password, then turn it on again under **Settings**.': 'La double authentification est maintenant **désactivée** pour ton tableau de bord Havi. Ce n\'est pas toi ? Change ton mot de passe Discord, puis réactive-la sous **Réglages**.',
  'Someone signed in to your Havi dashboard, or changed two-factor sign-in, with one of your **recovery codes**. Not you? Change your Discord password.': 'Quelqu\'un s\'est connecté à ton tableau de bord Havi, ou a modifié la double authentification, avec un de tes **codes de secours**. Ce n\'est pas toi ? Change ton mot de passe Discord.',
  // For the team
  'Founder, Owner & Dev': 'Fondateur, propriétaire et développeur',
  Dev: 'Développeur',
  'New ticket {0}: {1}': 'Nouveau ticket {0} : {1}',
  'From **{0}**\n\n{1}': 'De **{0}**\n\n{1}',
  'From **{0}**, server **{1}**\n\n{2}': 'De **{0}**, serveur **{1}**\n\n{2}',
  'Ticket {0}: new answer from {1}': 'Ticket {0} : nouvelle réponse de {1}',
  'Ticket {0} closed by {1}': 'Ticket {0} fermé par {1}',
  'Ticket {0} needs you': 'Le ticket {0} a besoin de toi',
  '**{0}** passed it on: {1}\n\n**The ticket:** {2}': '**{0}** te l\'a transmis : {1}\n\n**Le ticket :** {2}',
  'You can open {0}': 'Tu peux ouvrir {0}',
  '{0} allowed it for one day.\n{1}': '{0} a accepté pour un jour.\n{1}',
  '{0} allowed it for {1} days.\n{2}': '{0} a accepté pour {1} jours.\n{2}',
  'They made a backup.': 'Une sauvegarde a été faite.',
  '**They did not make a backup.** Ask them for one before you change anything.': '**Aucune sauvegarde n\'a été faite.** Demandes-en une avant de changer quoi que ce soit.',
  '{0} said no': '{0} a refusé',
  '{0} refused the request. You can ask again in a day.': '{0} a refusé la demande. Tu peux redemander dans un jour.',
  'Your access to {0} ended': 'Ton accès à {0} est terminé',
  '{0} ended it.': '{0} y a mis fin.',
  // News
  'What\'s new in Havi {0}': 'Les nouveautés de Havi {0}',
  'Just for you': 'Rien que pour toi',
  'Version {0}': 'Version {0}',
  'Open the dashboard': 'Ouvrir le tableau de bord',
  'Meet Havi': 'Voici Havi',
  // What can go wrong
  'You don\'t have permission to do that in {0}.': 'Tu n\'as pas la permission de faire ça dans {0}.',
  'You don\'t have permission to use that command.': 'Tu n\'as pas la permission d\'utiliser cette commande.',
  'Discord only allows a couple of name or topic changes per channel every 10 minutes. Try again {0}.': 'Discord n\'accepte que quelques changements de nom ou de sujet par salon toutes les 10 minutes. Réessaie {0}.',
  'Discord says I don\'t have permission for that. Check that my role has the permissions from the setup guide and that I can see the channel.': 'Discord dit que je n\'ai pas la permission de faire ça. Vérifie que mon rôle a toutes les permissions et que je peux voir le salon.',
  'Discord didn\'t accept that: {0}': 'Discord a refusé.',
  'Something went wrong. The details are in the window where the bot is running.': 'Un problème est survenu. Les détails sont dans le journal de Havi.',
  'A voice channel can only be deleted when the time is up, not locked.': 'Un salon vocal peut seulement être supprimé à la fin, pas verrouillé.',
  'I can\'t manage that channel, so I couldn\'t close it. Give my role access to it first.': 'Je ne peux pas gérer ce salon, donc je ne pourrais pas le fermer. Donne d\'abord l\'accès à mon rôle.',
  'Discord needs that channel for your Community server, so it cannot be deleted.': 'Discord a besoin de ce salon pour ton serveur Communauté, donc il ne peut pas être supprimé.',
  'That channel no longer exists.': 'Ce salon n\'existe plus.',
  'That category no longer exists.': 'Cette catégorie n\'existe plus.',
  'That role no longer exists.': 'Ce rôle n\'existe plus.',
  'That backup no longer exists.': 'Cette sauvegarde n\'existe plus.',
  'That text is too long.': 'Ce texte est trop long.',
  'Write something first.': 'Écris d\'abord quelque chose.',
  'Pick a text channel.': 'Choisis un salon textuel.',
  'Pick a closing time in the future, within a year.': 'Choisis une heure de fermeture à venir, dans l\'année.',
  'Pick a number from {0} to {1}.': 'Choisis un nombre de {0} à {1}.',
  'Please give the category a name.': 'Donne un nom à la catégorie.',
  'Please give the channel a name with letters or numbers in it.': 'Donne au salon un nom avec des lettres ou des chiffres.',
  'That name is too long. Discord allows 100 characters.': 'Ce nom est trop long. Discord accepte 100 caractères.',
  'Discord does not allow custom server emojis in channel names. Please pick a standard emoji.': 'Discord n\'accepte pas les emojis personnalisés dans les noms de salon. Choisis un emoji standard.',
  'Please give exactly one emoji, for example 🎂.': 'Donne un seul emoji, par exemple 🎂.',
  'Only the owner of the server can do that.': 'Seul le propriétaire du serveur peut faire ça.',
  'That is not a member.': 'Ce n\'est pas un membre.',
  'A timeout lasts from 1 minute to 28 days.': 'Une exclusion dure de 1 minute à 28 jours.',
  'Nobody can do that to the server owner.': 'Personne ne peut faire ça au propriétaire du serveur.',
  'I can\'t do that to myself.': 'Je ne peux pas me faire ça à moi-même.',
  'You can\'t do that to yourself.': 'Tu ne peux pas te faire ça à toi-même.',
  'That person is not in the server.': 'Cette personne n\'est pas sur le serveur.',
  'That person has a role as high as yours or higher.': 'Le rôle de cette personne est aussi haut que le tien, ou plus haut.',
  'I can\'t do that to this person. They may be an admin, or their role is above mine. In Server Settings, Roles, drag my role above theirs.': 'Je ne peux pas faire ça à cette personne. Elle est peut-être admin, ou son rôle est au-dessus du mien. Dans Paramètres du serveur, Rôles, place mon rôle au-dessus du sien.',
  'Another AutoMod rule already does this, and Discord allows only one.': 'Une autre règle AutoMod le fait déjà, et Discord n\'en accepte qu\'une.',
  'Add at least one word first.': 'Ajoute d\'abord au moins un mot.',
  'Up to 1000 words, 60 characters each.': 'Jusqu\'à 1000 mots, de 60 caractères chacun.',
  'I am already working on this server.': 'Je travaille déjà sur ce serveur.',
  'I am already setting up this server.': 'Je configure déjà ce serveur.',
  'That is not a link to a TikTok video.': 'Ce n\'est pas un lien vers une vidéo TikTok.',
  'That video is from another TikTok account.': 'Cette vidéo vient d\'un autre compte TikTok.',
  // Only when a request doesn't come from the page itself
  'Unknown channel type.': 'Type de salon inconnu.', 'Unknown language.': 'Langue inconnue.', 'Unknown setup.': 'Configuration inconnue.', 'Unknown choice.': 'Choix inconnu.', 'Unknown permission.': 'Permission inconnue.', 'Unknown color.': 'Couleur inconnue.',
  'Unknown group.': 'Groupe inconnu.', 'Unknown action.': 'Action inconnue.', 'Unknown AutoMod option.': 'Option AutoMod inconnue.', 'Unknown style.': 'Style inconnu.', 'Unknown protection.': 'Protection inconnue.', 'Unknown time zone.': 'Fuseau horaire inconnu.', 'Bad request.': 'Demande incorrecte.',
  'Pick roles from the list.': 'Choisis des rôles dans la liste.', 'Pick at least one group.': 'Choisis au moins un groupe.', 'Pick a member and a role.': 'Choisis un membre et un rôle.', 'Pick what it is about.': 'Choisis de quoi il s\'agit.', 'Pick a status from the list.': 'Choisis un statut dans la liste.', 'Pick 1, 3 or 7 days.': 'Choisis 1, 3 ou 7 jours.',
  'That is not a category.': 'Ce n\'est pas une catégorie.', 'Everyone has that role, so it cannot be deleted.': 'Tout le monde a ce rôle, donc il ne peut pas être supprimé.', 'Give a list of words.': 'Donne une liste de mots.', 'Turn on two-factor sign-in first.': 'Active d\'abord la double authentification.',
  // The entrance
  '📜 Rules of {0}': '📜 Les règles de {0}',
  '👋 Welcome to {0}': '👋 Bienvenue sur {0}',
  'Press the button, show that you\'re not a robot and accept the rules. Then the rest of the server opens.': 'Appuie sur le bouton, montre que tu n\'es pas un robot et accepte les règles. Le reste du serveur s\'ouvre ensuite.',
  'Press the button and show that you\'re not a robot. Then the rest of the server opens.': 'Appuie sur le bouton et montre que tu n\'es pas un robot. Le reste du serveur s\'ouvre ensuite.',
  'Press the button and accept the rules. Then the rest of the server opens.': 'Appuie sur le bouton et accepte les règles. Le reste du serveur s\'ouvre ensuite.',
  'I\'m not a robot': 'Je ne suis pas un robot',
  'Read and accept': 'Lire et accepter',
  'Was already a member': 'Était déjà membre',
  'That was wrong three times. Wait a minute, then try again.': 'C\'était faux trois fois. Attends une minute, puis réessaie.',
  'Quick check: press this picture.': 'Petite vérification : appuie sur cette image.',
  'Not that one.': 'Ce n\'est pas celle-là.',
  'This isn\'t set up right. Please tell the team of this server.': 'Il y a un problème de configuration. Préviens l\'équipe de ce serveur.',
  'You\'re already in. Enjoy!': 'Tu es déjà dedans. Profite bien !',
  'Please read the rules channel first.': 'Lis d\'abord le salon des règles.',
  'I accept the rules': 'J\'accepte les règles',
  'Passed the entrance': 'A passé l\'entrée',
  'You\'re in. Welcome to **{0}**! 🎉': 'C\'est bon. Bienvenue sur **{0}** ! 🎉',
};
