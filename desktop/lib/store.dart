// What the app knows, and what it can do. The screens only talk to [Store], so made-up data can make way for Haki later.
import 'package:flutter/foundation.dart';

class Server {
  const Server(this.name, {this.emoji, this.colors = const [0xff7c4dff, 0xff7c4dff], this.icon});
  final String name;
  final String? emoji; // only in made-up data, where no picture can be fetched
  final List<int> colors;
  final String? icon; // the address of the server's own icon
}

class Person {
  Person(this.id, this.name, this.color, this.status, this.since);
  final String id, name;
  final int color;
  String status;
  DateTime? since;
}

class Message {
  const Message(this.by, this.text, this.at, {this.mine = false, this.named = false});
  final String by, text;
  final DateTime at;
  final bool mine, named;
}

class Ticket {
  Ticket(this.id, this.who, this.server, this.kind, this.messages, {this.notes = const [], this.assignee, this.fresh = false, this.status = 'open'});
  final int id;
  final String who, kind;
  final Server server;
  List<Message> messages, notes;
  String? assignee;
  String status; // open, waiting (for the person who asked) or resolved
  bool fresh;
  bool get over => status == 'resolved';
  DateTime get at => messages.last.at;
}

class Room {
  Room(this.id, this.name, this.messages, {this.fresh = 0});
  final String id, name;
  List<Message> messages;
  int fresh;
}

class Alert {
  Alert(this.kind, this.text, this.at, {this.ticket, this.room, this.read = false});
  final String kind;
  final (String, String) text;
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

abstract class Store extends ChangeNotifier {
  Person get me;
  List<Person> get people;
  List<Ticket> get tickets;
  List<Room> get rooms;
  List<Alert> get alerts;
  List<SavedReply> get replies;
  void answer(Ticket ticket, String text);
  void note(Ticket ticket, String text);
  void assign(Ticket ticket, Person? to);
  void resolve(Ticket ticket, bool on);
  void seen(Ticket ticket);
  void say(Room room, String text);
  void heard(Room room);
  void setStatus(String status);
  void readAlerts([Alert? one]);

  int get waiting => tickets.where((x) => x.status == 'open').length;
  int get unheard => rooms.fold(0, (n, x) => n + x.fresh);
  int get unread => alerts.where((x) => !x.read).length;
}

// Made-up people and servers, to try the app before it can sign in.
class DemoStore extends Store {
  DemoStore() {
    DateTime ago(int minutes, [int seconds = 0]) => DateTime.now().subtract(Duration(minutes: minutes, seconds: seconds));
    me = Person('sam', 'Sam', 0xff7c4dff, 'busy', ago(12, 7));
    people = [me, Person('alex', 'Alex', 0xffa12a5e, 'available', ago(84, 7)), Person('nadia', 'Nadia', 0xff5f6b14, 'break', ago(8, 42)), Person('leo', 'Leo', 0xff0f6f60, 'off', null)];
    const reef = Server('Sunny Reef', emoji: '🐠', colors: [0xffff9a8b, 0xffffd27a]); const board = Server('Board Game Night', emoji: '🎲', colors: [0xff3fbf8f, 0xff2b7fc4]);
    const owls = Server('Night Owls', emoji: '🦉', colors: [0xff2d3a8c, 0xff151a45]); const pixel = Server('Pixel Studio', emoji: '🎨', colors: [0xff6db3ff, 0xff7c4dff]);
    tickets = [
      Ticket(12, 'Marie', reef, 'problem', [
        Message('Marie', "Hi! My members can't see the events channel. It worked yesterday.", ago(13)),
        Message('Sam', 'Hi Marie! Thanks for writing. Which role do those members have?', ago(11), mine: true),
        Message('Marie', "They all have Regulars. I can see it myself, but I'm the owner.", ago(4)),
      ], notes: [Message('Alex', '@Nadia can you look at the roles here?', ago(10)), Message('Nadia', 'They miss View Channel on Regulars.', ago(9))], assignee: 'sam', fresh: true),
      Ticket(11, 'Jonas', board, 'request', [Message('Jonas', 'Can Haki post a poll every Friday?', ago(18))], fresh: true),
      Ticket(10, 'Aya', owls, 'question', [Message('Aya', 'How do I change what the level roles are called?', ago(31))], fresh: true),
      Ticket(9, 'Tom', pixel, 'problem', [
        Message('Tom', "The welcome card doesn't show my picture.", ago(95)), Message('Alex', 'Hi Tom! We repaired it. Can you try again?', ago(70), mine: true), Message('Tom', 'Great, the welcome card works now.', ago(62)),
      ], assignee: 'alex', status: 'waiting'),
      Ticket(8, 'Ines', const Server('Book Corner'), 'question', [Message('Ines', 'Where do I find the backups?', ago(1500)), Message('Sam', "On the dashboard, under Backups. I'm closing this one!", ago(1490), mine: true)], assignee: 'sam', status: 'resolved'),
    ];
    rooms = [
      Room('general', 'general', [Message('Alex', 'The poll request from Jonas is a nice one.', ago(22)), Message('Nadia', 'Agreed! Break now, back in ten.', ago(15)), Message('Alex', '@Sam is Marie missing View Channel on Regulars?', ago(8), named: true)], fresh: 1),
      Room('urgent', 'urgent', [Message('Nadia', 'All quiet since this morning.', ago(180))]),
      Room('ideas', 'ideas', [Message('Leo', 'What about a quiz night?', ago(300))], fresh: 1),
      Room('handover', 'shift handover', []),
    ];
    alerts = [
      Alert('chat', ('Alex mentioned you in general', "Alex t'a mentionné dans general"), ago(8), room: 'general'),
      Alert('tickets', ('New ticket from Jonas', 'Nouveau ticket de Jonas'), ago(18), ticket: 11, read: true),
      Alert('tickets', ('New ticket from Aya', 'Nouveau ticket de Aya'), ago(31), ticket: 10, read: true),
    ];
  }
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

  Message _mine(String text) => Message(me.name, text, DateTime.now(), mine: true);
  @override
  void answer(Ticket ticket, String text) { if (ticket.over) return; ticket..messages = [...ticket.messages, _mine(text)]..status = 'waiting'..assignee ??= me.id; notifyListeners(); }
  @override
  void note(Ticket ticket, String text) { ticket.notes = [...ticket.notes, _mine(text)]; notifyListeners(); }
  @override
  void assign(Ticket ticket, Person? to) { ticket.assignee = to?.id; notifyListeners(); }
  @override
  void resolve(Ticket ticket, bool on) { ticket.status = on ? 'resolved' : 'open'; notifyListeners(); }
  @override
  void seen(Ticket ticket) { if (!ticket.fresh) return; ticket.fresh = false; notifyListeners(); }
  @override
  void say(Room room, String text) { room.messages = [...room.messages, _mine(text)]; notifyListeners(); }
  @override
  void heard(Room room) { if (room.fresh == 0) return; room.fresh = 0; notifyListeners(); }
  @override
  void setStatus(String status) { if (status == me.status) return; me..status = status..since = status == 'off' ? null : DateTime.now(); notifyListeners(); }
  @override
  void readAlerts([Alert? one]) { for (final x in alerts) { if (one == null || x == one) x.read = true; } notifyListeners(); }
}
