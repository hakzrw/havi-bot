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
  'now': ('now', 'maintenant'), 'min': ('{n} min', '{n} min'), 'h': ('{n} h', '{n} h'), 'd': ('{n} d', '{n} j'), 'back': ('Back', 'Retour'),
};

class Words {
  const Words(this.lang);
  final String lang;
  String call(String key, [Object? n]) {
    final (en, fr) = _words[key]!;
    return (lang == 'fr' ? fr : en).replaceAll('{n}', '${n ?? ''}');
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
