// The app's own line to Haki. It signs in, hears on one open line what changed, and sends what the person does.
// The key stays in the protected storage of the computer. Tickets and chats are only in memory.
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'store.dart';

const home = String.fromEnvironment('HAKI', defaultValue: 'https://havi-bot-production.up.railway.app');

abstract class Keep {
  Future<String?> read(String name);
  Future<void> write(String name, String? value);
}

class SafeKeep implements Keep {
  // Without a paid Apple account a Mac app only gets the older kind of keychain.
  static const _box = FlutterSecureStorage(mOptions: MacOsOptions(usesDataProtectionKeychain: false));
  @override
  Future<String?> read(String name) async { try { return await _box.read(key: name); } catch (e) { debugPrint('Could not read $name: $e'); return null; } }
  @override
  Future<void> write(String name, String? value) async { try { value == null ? await _box.delete(key: name) : await _box.write(key: name, value: value); } catch (e) { debugPrint('Could not keep $name: $e'); } }
}

class Line {
  Line({String address = home}) : base = Uri.parse(address);
  final Uri base;
  String? key;
  final _http = HttpClient()..connectionTimeout = const Duration(seconds: 15)..userAgent = 'HakiApp';

  Future<HttpClientResponse> _open(String method, String path, [Map<String, Object?>? body]) async {
    final ask = await _http.openUrl(method, base.resolve('/app/v1/$path'));
    ask.followRedirects = false; // the key only ever goes to Haki
    if (key != null) ask.headers.set('authorization', 'Bearer $key');
    if (body != null) { ask.headers.contentType = ContentType.json; ask.add(utf8.encode(jsonEncode(body))); }
    return ask.close();
  }
  Future<Map<String, dynamic>> _read(HttpClientResponse res) async {
    final text = await utf8.decodeStream(res); Map<String, dynamic> json;
    try { json = jsonDecode(text) as Map<String, dynamic>; } catch (_) { throw const Trouble('offline'); } // something in between answered
    if (res.statusCode != 200) throw Trouble('${json['code'] ?? 'unknown'}', json['message'] as String?);
    return json;
  }
  Future<Map<String, dynamic>> _try(Future<HttpClientResponse> Function() ask) async {
    try { return await ask().then(_read).timeout(const Duration(seconds: 30)); } on IOException { throw const Trouble('offline'); } on TimeoutException { throw const Trouble('offline'); }
  }
  Future<Map<String, dynamic>> post(String what, [Map<String, Object?> body = const {}]) => _try(() => _open('POST', what, body));
  Future<Map<String, dynamic>> get(String what) => _try(() => _open('GET', what));

  // What Haki says on the open line. It ends when the line breaks. Haki says something every 20 seconds, so a longer silence is a broken line.
  Stream<Map<String, dynamic>> listen() async* {
    final res = await _open('GET', 'line').timeout(const Duration(seconds: 30));
    if (res.statusCode != 200) await _read(res);
    await for (final text in res.timeout(const Duration(seconds: 50)).transform(utf8.decoder).transform(const LineSplitter())) {
      if (text.startsWith('data: ')) yield jsonDecode(text.substring(6)) as Map<String, dynamic>;
    }
  }
  void close() => _http.close(force: true);
}

DateTime _at(Object? ms) => DateTime.fromMillisecondsSinceEpoch((ms as num).toInt());
const _colors = [0xff7c4dff, 0xffa12a5e, 0xff5f6b14, 0xff0f6f60, 0xff9a4b12, 0xff2b62b8, 0xff8a2fa3];
int _color(String id) => _colors[id.codeUnits.fold(0, (n, c) => n + c) % _colors.length];

class LiveStore extends Store {
  LiveStore(this.line, {required this.onOut}) { _stay(); _beat = Timer.periodic(const Duration(minutes: 1), (_) => here()); }
  final Line line;
  final void Function(String? why) onOut;
  late final Timer _beat;
  bool _closed = false, ready = false, shown = true;
  @override
  bool online = true;
  @override
  Person me = Person('', '', 0xff7c4dff, 'off', null);
  @override
  List<Person> people = [];
  @override
  List<Ticket> tickets = [];
  @override
  List<Room> rooms = [];
  @override
  List<Alert> alerts = [];
  @override
  List<SavedReply> replies = [];
  final _rooms = <String, Map<String, dynamic>>{}, _talks = <String, List<Message>>{}, _has = <String, String>{}, _asking = <String>{};

  // Keeps the line open. After each failure it waits a little longer, up to half a minute.
  Future<void> _stay() async {
    var wait = 1;
    while (!_closed) {
      try {
        await for (final x in line.listen()) { if (_closed) return; wait = 1; online = true; take(x); }
      } on Trouble catch (e) {
        if (e.code == 'session' || e.code == 'old_app') { _end(e.code); return; }
      } catch (_) { /* the line broke */ }
      if (_closed) return;
      if (wait > 1 && online) { online = false; notifyListeners(); } // a short break is not worth a word
      await Future<void>.delayed(Duration(seconds: wait)); wait = wait * 2 > 30 ? 30 : wait * 2;
    }
  }
  void _end(String? why) { if (_closed) return; _closed = true; onOut(why); }
  void here() { if (shown && !_closed) line.post('here').then((_) {}, onError: (_) {}); }

  @visibleForTesting
  void take(Map<String, dynamic> x) {
    final first = x['first'] == true;
    if (first) { tickets = []; _rooms.clear(); } // the conversations stay, and are read again only when they changed
    if (x['people'] case final List list) {
      people = [for (final p in list) Person(p['id'], p['name'], _color(p['id']), p['status'], p['since'] == null ? null : _at(p['since']), avatar: p['avatar'], words: p['words'], boss: p['boss'] == true)];
      me = people[list.indexWhere((p) => p['me'] == true)];
    }
    if (x['tickets'] case final List list) {
      final now = {for (final t in tickets) t.id: t, for (final t in list) t['id'] as int: _ticket(t)};
      tickets = now.values.toList()..sort((a, b) => b.at.compareTo(a.at));
    }
    if (x['ticketsGone'] case final List gone) { tickets = tickets.where((t) => !gone.contains(t.id)).toList(); }
    for (final r in x['rooms'] as List? ?? const []) { _rooms[r['room']] = r; }
    for (final r in x['roomsGone'] as List? ?? const []) { _rooms.remove(r); _talks.remove(r); _has.remove(r); }
    if (x['rooms'] != null || x['roomsGone'] != null) {
      rooms = [for (final r in _rooms.values) if (r['kind'] != 'ticket') Room(r['room'], r['name'] ?? r['key'] ?? '', key: r['name'] == null ? r['key'] : null, person: r['person'], fresh: r['fresh'], last: r['last'] == null ? null : Message(r['last']['by'], r['last']['text'], _at(r['last']['at']), mine: r['last']['mine'] == true, kind: r['last']['kind']))];
      rooms.sort((a, b) => _place(a) - _place(b)); // what changed comes last in the message, not in the list
    }
    if (x['alerts'] case final List list) { alerts = [for (final a in list) Alert(a['id'], a['kind'], _at(a['at']), name: a['name'] ?? '', count: a['count'], minutes: (a['min'] as num?)?.toInt(), ticket: a['ticket'], room: a['room'], read: a['read'] == true)]; }
    if (x['replies'] case final List list) { replies = [for (final r in list) SavedReply((_or(r['title'], r['titleFr']), _or(r['titleFr'], r['title'])), (_or(r['en'], r['fr']), _or(r['fr'], r['en'])), {for (final k in r['kinds'] as List? ?? const ['question', 'problem', 'request']) k as String})]; }
    if (first && !ready) { ready = true; here(); }
    notifyListeners();
  }
  static String _or(Object? a, Object? b) => (a as String? ?? '').isNotEmpty ? a as String : b as String? ?? '';
  int _place(Room r) => r.person != null ? 1000 + people.indexWhere((p) => p.id == r.person) : r.id == 'team' ? 0 : int.tryParse(r.id.replaceFirst('ch:', '')) ?? 999;
  Ticket _ticket(Map<String, dynamic> t) => Ticket(
    t['id'], t['handle'] ?? t['who'], Server(t['server'] ?? '', icon: t['icon']), t['kind'],
    [for (final m in t['messages'] as List) Message(m['by'] ?? '', m['text'], _at(m['at']), team: m['dev'] == true, mine: m['dev'] == true && m['by'] == me.name)],
    assignee: t['assignee'], fresh: t['fresh'] == true, status: t['status'], lang: t['lang'] ?? 'en',
  );

  @override
  int notes(Ticket ticket) => _rooms[ticket.room]?['n'] as int? ?? 0;
  @override
  List<Message>? talk(String room) {
    final v = _rooms[room]?['v'] as String?;
    if (v == null) return const []; // nobody wrote there yet
    if (_has[room] != v && _asking.add(room)) unawaited(_fetch(room, v));
    return _talks[room];
  }
  Future<void> _fetch(String room, String v) async {
    try {
      final got = await line.get('room?room=${Uri.encodeQueryComponent(room)}');
      _talks[room] = [for (final m in got['messages'] as List) Message(m['by'] ?? '', m['text'] ?? '', _at(m['at']), mine: m['mine'] == true, who: m['who'], kind: m['kind'], head: m['head'], edited: m['edited'] == true, files: [for (final f in m['files'] as List) '$f'], reply: m['reply'] == null ? null : (m['reply']['by'], m['reply']['text']), reactions: [for (final r in m['reactions'] as List) (r[0] as String, r[1] as int)])];
      _has[room] = v;
    } catch (_) {
      await Future<void>.delayed(const Duration(seconds: 3));
    } finally { _asking.remove(room); if (!_closed) notifyListeners(); }
  }

  Future<void> _do(String what, [Map<String, Object?> body = const {}]) async {
    try { await line.post(what, body); } on Trouble catch (e) { if (e.code == 'session') _end('session'); rethrow; }
  }
  @override
  Future<void> answer(Ticket ticket, String text) => _do('answer', {'id': ticket.id, 'text': text});
  @override
  Future<void> assign(Ticket ticket, Person? to) => _do('assign', {'id': ticket.id, 'to': to?.id});
  @override
  Future<void> resolve(Ticket ticket, bool on) => _do('status', {'id': ticket.id, 'status': on ? 'resolved' : 'open'});
  @override
  Future<void> seen(Ticket ticket) => _do('see', {'id': ticket.id});
  @override
  Future<void> say(String room, String text) => _do('say', {'room': room, 'text': text});
  @override
  Future<void> heard(Room room) => _do('heard', {'room': room.id});
  @override
  Future<void> setStatus(String status) => _do('shift', {'status': status});
  @override
  Future<void> readAlerts([Alert? one]) => _do('read', {if (one != null) 'id': one.id});
  @override
  Future<void> signOut() async { try { await line.post('out'); } on Trouble { /* the key is thrown away here either way */ } _end(null); }
  @override
  void dispose() { _closed = true; _beat.cancel(); line.close(); super.dispose(); }
}
