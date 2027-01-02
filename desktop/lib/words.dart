// Everything the app says, in English and French.
const _words = <String, (String, String)>{
  'app': ('Haki Dev portal', 'Portail dev de Haki'),
  'tickets': ('Tickets', 'Tickets'), 'chat': ('Team chat', "Chat de l'équipe"), 'alerts': ('Alerts', 'Alertes'), 'work': ("Who's at work", 'Qui est là'),
  'active': ('Active', 'En cours'), 'done': ('Done', 'Terminés'), 'find': ('Search tickets', 'Chercher un ticket'),
  'problem': ('Problem', 'Problème'), 'request': ('Request', 'Demande'), 'question': ('Question', 'Question'),
  'waiting': ('Answered', 'Répondu'), 'resolved': ('Resolved', 'Réglé'),
  'ticket': ('Ticket', 'Ticket'), 'assign': ('Assign', 'Attribuer'), 'resolve': ('Resolve', 'Régler'), 'reopen': ('Open again', 'Rouvrir'),
  'nobody': ('Nobody yet', 'Personne'), 'has': ('{n} has it', 'Pour {n}'),
  'answers': ('Answers', 'Réponses'), 'teamonly': ('Team only', 'Équipe seulement'), 'onlyteam': ('Only the team sees this. {n} never does.', "Seule l'équipe voit ceci. {n} ne le voit jamais."),
  'nonotes': ('No notes yet.', 'Pas encore de note.'),
  'writeto': ('Write to {n}', 'Écrire à {n}'), 'writeteam': ('Write to the team', "Écrire à l'équipe"), 'writein': ('Write in {n}', 'Écrire dans {n}'),
  'send': ('Send', 'Envoyer'), 'saved': ('Saved replies', 'Réponses enregistrées'), 'isover': ('This ticket is resolved.', 'Ce ticket est réglé.'),
  'none': ('Nothing here.', 'Rien ici.'), 'pick': ('Pick a ticket to read it.', 'Choisis un ticket pour le lire.'), 'noalerts': ('No alerts. All is well.', 'Aucune alerte. Tout va bien.'),
  'read': ('Mark all as read', 'Tout marquer comme lu'), 'you': ('{n} (you)', '{n} (toi)'),
  'available': ('Available', 'Disponible'), 'busy': ('Answering a ticket', 'Sur un ticket'), 'meeting': ('In a meeting', 'En réunion'), 'break': ('On a break', 'En pause'), 'away': ('Away', 'Absent'), 'off': ('Off shift', 'Pas au travail'),
  'yourstatus': ('Your status', 'Ton statut'), 'light': ('Light colors', 'Couleurs claires'), 'dark': ('Dark colors', 'Couleurs sombres'), 'other': ('Français', 'English'),
  'general': ('general', 'général'), 'urgent': ('urgent', 'urgent'), 'ideas': ('ideas', 'idées'), 'handover': ('shift handover', 'relève'), 'leads': ('leads', 'responsables'), 'people': ('People', 'Personnes'),
  'escalated': ('Escalated', 'Transmis'), 'edited': ('edited', 'modifié'), 'onsite': ('Open the website to see this.', 'Ouvre le site pour voir ceci.'), 'loading': ('Loading…', 'Chargement…'),
  'ticket_new': ('New ticket {n} from {w}', 'Nouveau ticket {n} de {w}'), 'ticket_answer': ('{w} answered in ticket {n}', '{w} a répondu dans le ticket {n}'), 'ticket_over': ('{w} closed ticket {n}', '{w} a fermé le ticket {n}'),
  'ticket_escalated': ('{w} escalated ticket {n} to you', "{w} t'a transmis le ticket {n}"), 'ticket_assigned': ('Ticket {n} is yours', 'Le ticket {n} est pour toi'), 'ticket_late': ('Ticket {n} is waiting too long', 'Le ticket {n} attend depuis trop longtemps'),
  'team_message': ('New message from {w} in the team chat', "Nouveau message de {w} dans le chat de l'équipe"), 'team_direct': ('New message from {w} for you', 'Nouveau message de {w} pour toi'), 'team_mention': ('{w} mentioned you in the team chat', "{w} t'a mentionné dans le chat de l'équipe"), 'team_ticket': ("{w} wrote in the team's chat about a ticket", "{w} a écrit dans le chat de l'équipe à propos d'un ticket"),
  'shift_back': ('You wanted to be back now', 'Tu voulais être de retour maintenant'), 'shift_break': ('Your break is longer than {m} minutes', 'Ta pause dure plus de {m} minutes'),
  'look': ('Look around with made-up people', 'Faire un tour avec des personnes inventées'),
  'login': ('Your login name', 'Ton identifiant'), 'signin': ('Sign in to the Dev portal', 'Se connecter au portail dev'), 'sendcode': ('Send me a code', "M'envoyer un code"), 'code': ('Your code', 'Ton code'), 'enter': ('Sign in', 'Se connecter'),
  'sent': ('If this login name is right, Haki just sent a code to your Discord DMs. It works for 10 minutes.', "Si cet identifiant est le bon, Haki vient d'envoyer un code dans tes messages privés Discord. Il marche pendant 10 minutes."),
  'useapp': ('Use my authenticator app', "Utiliser mon application d'authentification"), 'usedm': ('Get a code by Discord DM', 'Recevoir un code sur Discord'), 'appcode': ('Type the 6 digits that your authenticator app shows now.', "Tape les 6 chiffres que ton application d'authentification affiche maintenant."), 'again': ('Another login name or a new code', 'Un autre identifiant ou un nouveau code'), 'out': ('Sign out', 'Se déconnecter'),
  'lost': ('No connection to Haki. Trying again…', 'Pas de connexion avec Haki. Nouvel essai…'),
  'e_offline': ("Haki can't be reached. Check your internet and try again.", 'Haki est injoignable. Vérifie ta connexion internet et réessaie.'), 'e_wrong_otp': ('That code is not right.', "Ce code n'est pas le bon."), 'e_code_over': ('That code is over. Ask for a new one.', 'Ce code ne marche plus. Demandes-en un nouveau.'),
  'e_wrong_app': ("That login name and code don't go together.", 'Cet identifiant et ce code ne vont pas ensemble.'), 'e_session': ('You were signed out. Sign in again.', 'Tu as été déconnecté. Reconnecte-toi.'), 'e_old_app': ('This version of the app is too old. Download the new one.', "Cette version de l'app est trop ancienne. Télécharge la nouvelle."),
  'e_not_yours': ('Someone else has this ticket. Ask them or a team lead.', "Quelqu'un d'autre a ce ticket. Demande-lui, ou à un responsable d'équipe."), 'e_boss_only': ('Only they can give tickets to themselves.', 'Cette personne choisit elle-même ses tickets.'), 'e_ticket_closed': ('This ticket is finished.', 'Ce ticket est terminé.'), 'e_gone': ("That isn't there anymore.", "Cela n'existe plus."), 'e_unknown': ("That didn't work. Try again.", "Ça n'a pas marché. Réessaie."),
  'now': ('now', 'maintenant'), 'min': ('{n} min', '{n} min'), 'h': ('{n} h', '{n} h'), 'd': ('{n} d', '{n} j'), 'back': ('Back', 'Retour'),
};

class Words {
  const Words(this.lang);
  final String lang;
  String call(String key, [Object? n]) {
    final (en, fr) = _words[key]!;
    return (lang == 'fr' ? fr : en).replaceAll('{n}', '${n ?? ''}');
  }
  // What went wrong, in the person's own language. Haki's English words are the last choice.
  String trouble(String code, [String? message]) => _words.containsKey('e_$code') ? this('e_$code') : lang == 'en' && message != null ? message : this('e_unknown');
  String alert(String kind, {String who = '', int? ticket, int? minutes, int count = 1}) {
    if (!_words.containsKey(kind)) return who;
    return this(kind, ticket ?? '').replaceAll('{w}', who).replaceAll('{m}', '${minutes ?? ''}') + (count > 1 ? ' ($count)' : '');
  }
  String ago(DateTime at) {
    final past = DateTime.now().difference(at);
    if (past.inMinutes < 1) return this('now');
    if (past.inHours < 1) return this('min', past.inMinutes);
    if (past.inDays < 1) return this('h', past.inHours);
    return this('d', past.inDays);
  }
}

String clock(DateTime at) => '${'${at.hour}'.padLeft(2, '0')}:${'${at.minute}'.padLeft(2, '0')}';
// How long a status has lasted, such as 1:24:07.
String timer(Duration d) {
  String two(int n) => '$n'.padLeft(2, '0');
  return d.inHours > 0 ? '${d.inHours}:${two(d.inMinutes % 60)}:${two(d.inSeconds % 60)}' : '${d.inMinutes}:${two(d.inSeconds % 60)}';
}
