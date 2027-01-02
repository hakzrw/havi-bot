// What the app knows, and what it can do. The screens only talk to [Store], so made-up data can make way for Haki later.
import 'package:flutter/foundation.dart';

class Server {
  const Server(this.name, {this.emoji, this.colors = const [0xff7c4dff, 0xff7c4dff], this.icon});
  final String name; // empty when a ticket isn't about a server
  final String? emoji; // only in made-up data, where no picture can be fetched
  final List<int> colors;
  final String? icon; // the address of the server's own icon
}

class Person {
  Person(this.id, this.name, this.color, this.status, this.since, {this.avatar, this.words, this.boss = false});
  final String id, name;
  final int color;
  final String? avatar;
  final bool boss; // gives tickets only to themselves
  String status;
  String? words; // a status in their own words
  DateTime? since;
}

class Message {
  const Message(this.by, this.text, this.at, {this.mine = false, this.team = false, this.who, this.kind, this.head, this.edited = false, this.files = const [], this.reply, this.reactions = const []});
  final String by, text;
  final DateTime at;
  final bool mine, team, edited; // team: written by someone on the team, in a ticket
  final String? who, kind, head; // kind: voice, call, note and so on
  final List<String> files;
  final (String, String)? reply; // who wrote what this answers, and the text
  final List<(String, int)> reactions;
}

class Ticket {
  Ticket(this.id, this.who, this.server, this.kind, this.messages, {this.assignee, this.fresh = false, this.status = 'open', this.lang = 'en'});
  final int id;
  final String who, kind, lang;
  final Server server;
  List<Message> messages;
  String? assignee;
  String status; // open, progress, waiting (for the person who asked), escalated, resolved or closed
  bool fresh;
  bool get over => status == 'resolved' || status == 'closed';
  DateTime get at => messages.last.at;
  String get room => 'ticket:$id'; // what the team says about it
}

class Room {
  Room(this.id, this.name, {this.fresh = 0, this.last, this.key, this.person});
  final String id, name;
  final String? key, person; // key: one of Haki's own channels, which has a name in each language
  Message? last;
  int fresh;
}

class Alert {
  Alert(this.id, this.kind, this.at, {this.name = '', this.count = 1, this.minutes, this.ticket, this.room, this.read = false});
  final int id;
  final String kind, name;
  final int count;
  final int? minutes;
  final DateTime at;
  final int? ticket;
  final String? room;
  bool read;
}

class SavedReply {
  const SavedReply(this.title, this.text, this.kinds);
  final (String, String) title, text;
  final Set<String> kinds;
}

const statuses = ['available', 'busy', 'meeting', 'break', 'away', 'off'];

// Something that didn't work: a code that the app has words for, and Haki's own words for the rest.
class Trouble implements Exception {
  const Trouble(this.code, [this.message]);
  final String code;
  final String? message;
}

abstract class Store extends ChangeNotifier {
  Person get me;
  List<Person> get people;
  List<Ticket> get tickets;
  List<Room> get rooms;
  List<Alert> get alerts;
  List<SavedReply> get replies;
  bool get online => true;
  // The messages of a conversation of the team, or null while they are on their way.
  List<Message>? talk(String room);
  int notes(Ticket ticket) => talk(ticket.room)?.length ?? 0;
  // Each of these throws [Trouble] when Haki says no.
  Future<void> answer(Ticket ticket, String text);
  Future<void> assign(Ticket ticket, Person? to);
  Future<void> resolve(Ticket ticket, bool on);
  Future<void> seen(Ticket ticket);
  Future<void> say(String room, String text);
  Future<void> heard(Room room);
  Future<void> setStatus(String status);
  Future<void> readAlerts([Alert? one]);
  Future<void> signOut();

  int get waiting => tickets.where((x) => !x.over && x.status != 'waiting').length;
  int get unheard => rooms.fold(0, (n, x) => n + x.fresh);
  int get unread => alerts.where((x) => !x.read).length;
}

// Made-up people and servers, to try the app before it can sign in.
class DemoStore extends Store {
  DemoStore({this.onOut}) {
    DateTime ago(int minutes, [int seconds = 0]) => DateTime.now().subtract(Duration(minutes: minutes, seconds: seconds));
    me = Person('sam', 'Sam', 0xff7c4dff, 'busy', ago(12, 7));
    people = [me, Person('alex', 'Alex', 0xffa12a5e, 'available', ago(84, 7)), Person('nadia', 'Nadia', 0xff5f6b14, 'break', ago(8, 42)), Person('leo', 'Leo', 0xff0f6f60, 'off', null)];
    const reef = Server('Sunny Reef', emoji: '🐠', colors: [0xffff9a8b, 0xffffd27a]); const board = Server('Board Game Night', emoji: '🎲', colors: [0xff3fbf8f, 0xff2b7fc4]);
    const owls = Server('Night Owls', emoji: '🦉', colors: [0xff2d3a8c, 0xff151a45]); const pixel = Server('Pixel Studio', emoji: '🎨', colors: [0xff6db3ff, 0xff7c4dff]);
    tickets = [
      Ticket(12, 'Marie', reef, 'problem', [
        Message('Marie', "Hi! My members can't see the events channel. It worked yesterday.", ago(13)),
        Message('Sam', 'Hi Marie! Thanks for writing. Which role do those members have?', ago(11), mine: true, team: true),
        Message('Marie', "They all have Regulars. I can see it myself, but I'm the owner.", ago(4)),
      ], assignee: 'sam', fresh: true),
      Ticket(11, 'Jonas', board, 'request', [Message('Jonas', 'Can Haki post a poll every Friday?', ago(18))], fresh: true),
      Ticket(10, 'Aya', owls, 'question', [Message('Aya', 'How do I change what the level roles are called?', ago(31))], fresh: true),
      Ticket(9, 'Tom', pixel, 'problem', [
        Message('Tom', "The welcome card doesn't show my picture.", ago(95)), Message('Alex', 'Hi Tom! We repaired it. Can you try again?', ago(70), team: true), Message('Tom', 'Great, the welcome card works now.', ago(62)),
      ], assignee: 'alex', status: 'waiting'),
      Ticket(8, 'Ines', const Server('Book Corner'), 'question', [Message('Ines', 'Where do I find the backups?', ago(1500)), Message('Sam', "On the dashboard, under Backups. I'm closing this one!", ago(1490), mine: true, team: true)], assignee: 'sam', status: 'resolved'),
    ];
    said = {
      'team': [Message('Alex', 'The poll request from Jonas is a nice one.', ago(22), who: 'alex'), Message('Nadia', 'Agreed! Break now, back in ten.', ago(15), who: 'nadia'), Message('Alex', '@Sam is Marie missing View Channel on Regulars?', ago(8), who: 'alex')],
      'ch:1': [Message('Nadia', 'All quiet since this morning.', ago(180), who: 'nadia')],
      'ch:2': [Message('Leo', 'What about a quiz night?', ago(300), who: 'leo', reactions: [('🎉', 2)])],
      'ticket:12': [Message('Alex', '@Nadia can you look at the roles here?', ago(10), who: 'alex'), Message('Nadia', 'They miss View Channel on Regulars.', ago(9), who: 'nadia')],
    };
    rooms = [
      for (final (id, key, fresh) in [('team', 'general', 1), ('ch:1', 'urgent', 0), ('ch:2', 'ideas', 1), ('ch:3', 'handover', 0)]) Room(id, key, key: key, fresh: fresh, last: said[id]?.last),
      for (final x in people.skip(1)) Room('dm:${x.id}', x.name, person: x.id),
    ];
    alerts = [Alert(3, 'team_mention', ago(8), name: 'Alex', room: 'team'), Alert(2, 'ticket_new', ago(18), name: 'Jonas', ticket: 11, read: true), Alert(1, 'ticket_new', ago(31), name: 'Aya', ticket: 10, read: true)];
  }
  final VoidCallback? onOut;
  late final Map<String, List<Message>> said;
  @override
  late final Person me;
  @override
  late final List<Person> people;
  @override
  late final List<Ticket> tickets;
  @override
  late final List<Room> rooms;
  @override
  late final List<Alert> alerts;
  @override
  final replies = const [
    SavedReply(('Ask for details', 'Demander des détails'), ('Hi {name}! Thanks for writing. What did you press, what did you expect, and what happened instead?', "Bonjour {name} ! Merci pour ton message. Sur quoi as-tu appuyé, qu'attendais-tu, et que s'est-il passé à la place ?"), {'problem'}),
    SavedReply(("We're looking into it", 'On regarde'), ("Hi {name}! I can see the problem and I'm looking into it. I'll write to you here as soon as I know more.", "Bonjour {name} ! Je vois le problème et je m'en occupe. Je t'écris ici dès que j'en sais plus."), {'problem'}),
    SavedReply(('Ask which part', "Demander de quoi il s'agit"), ('Hi {name}! What would you like to do, and on which page?', "Bonjour {name} ! Qu'est-ce que tu voudrais faire, et sur quelle page ?"), {'question'}),
    SavedReply(('Thanks for the idea', "Merci pour l'idée"), ("Hi {name}! Thank you for your idea. I'm passing it on to the team.", "Bonjour {name} ! Merci pour ton idée. Je la transmets à l'équipe."), {'request'}),
  ];

  Message _mine(String text) => Message(me.name, text, DateTime.now(), mine: true, team: true, who: me.id);
  @override
  List<Message> talk(String room) => said[room] ?? const [];
  @override
  Future<void> answer(Ticket ticket, String text) async { ticket..messages = [...ticket.messages, _mine(text)]..status = 'waiting'..assignee ??= me.id; notifyListeners(); }
  @override
  Future<void> assign(Ticket ticket, Person? to) async { ticket.assignee = to?.id; notifyListeners(); }
  @override
  Future<void> resolve(Ticket ticket, bool on) async { ticket.status = on ? 'resolved' : 'open'; notifyListeners(); }
  @override
  Future<void> seen(Ticket ticket) async { ticket.fresh = false; notifyListeners(); }
  @override
  Future<void> say(String room, String text) async { said[room] = [...talk(room), _mine(text)]; rooms.where((x) => x.id == room).firstOrNull?.last = said[room]!.last; notifyListeners(); }
  @override
  Future<void> heard(Room room) async { room.fresh = 0; notifyListeners(); }
  @override
  Future<void> setStatus(String status) async { me..status = status..words = null..since = status == 'off' ? null : DateTime.now(); notifyListeners(); }
  @override
  Future<void> readAlerts([Alert? one]) async { for (final x in alerts) { if (one == null || x == one) x.read = true; } notifyListeners(); }
  @override
  Future<void> signOut() async => onOut?.call();
}
