// The app against a small stand-in for Haki, over a real connection.
import 'dart:convert';
import 'dart:io';
import 'package:flutter_test/flutter_test.dart';
import 'package:haki_portal/live.dart';
import 'package:haki_portal/store.dart';

Map<String, dynamic> person(String id, String name, {bool me = false, String status = 'available'}) => {'id': id, 'name': name, 'title': 'Dev', 'me': me, 'boss': false, 'avatar': null, 'status': status, 'since': 1000, 'words': null};
Map<String, dynamic> ticket(int id, int at, {String text = 'Help', String status = 'open'}) => {'id': id, 'kind': 'problem', 'status': status, 'who': 'hakz', 'handle': '@hakz', 'server': 'Home', 'icon': null, 'lang': 'fr', 'assignee': null, 'at': at, 'updated': at, 'fresh': true, 'own': false, 'messages': [{'by': '@hakz', 'text': text, 'at': at, 'dev': false, 'mine': false}]};
Map<String, dynamic> room(String id, String v, {int fresh = 0}) => {'room': id, 'kind': 'channel', 'key': 'general', 'name': null, 'fresh': fresh, 'last': null, 'v': v};
final first = {'first': true, 'people': [person('2', 'Alex K.'), person('1', 'Sam', me: true)], 'tickets': [ticket(1, 1000), ticket(2, 2000)], 'rooms': [room('ch:1', 'a'), room('team', 'a', fresh: 2)], 'alerts': [], 'replies': [{'id': 1, 'title': 'Hi', 'titleFr': '', 'en': '', 'fr': 'Salut {name}', 'kinds': ['problem']}]};

void main() {
  late HttpServer server; late List<HttpResponse> lines; late List<(String, String, String?)> asked; var status = 200;
  setUp(() async {
    status = 200; lines = []; asked = []; server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    server.listen((req) async {
      final body = await utf8.decodeStream(req); asked.add((req.uri.toString(), body, req.headers.value('authorization')));
      if (status != 200) { req.response..statusCode = status..write('{"code":"session"}'); await req.response.close(); return; }
      if (req.uri.path.endsWith('/line')) { req.response.bufferOutput = false; req.response.write('data: ${jsonEncode(first)}\n\n'); lines.add(req.response); return; }
      req.response.write(req.uri.path.endsWith('/room') ? jsonEncode({'messages': [{'id': 1, 'by': 'Alex K.', 'who': '2', 'mine': false, 'text': 'Talk ${asked.length}', 'head': null, 'kind': null, 'at': 1000, 'edited': false, 'files': ['a.png'], 'reply': null, 'reactions': [['🎉', 2]]}]}) : '{"ok":true}');
      await req.response.close();
    });
  });
  tearDown(() => server.close(force: true));
  Future<void> until(bool Function() ready) async { for (var i = 0; i < 300 && !ready(); i++) { await Future<void>.delayed(const Duration(milliseconds: 10)); } expect(ready(), true); }
  LiveStore open({void Function(String?)? onOut}) { final store = LiveStore(Line(address: 'http://127.0.0.1:${server.port}')..key = 'k', onOut: onOut ?? (_) {}); addTearDown(store.dispose); return store; }
  void tell(Map<String, dynamic> x) => lines.last.write('data: ${jsonEncode(x)}\n\n');

  test('it starts with everything and then only changes what Haki names', () async {
    final store = open(); await until(() => store.ready);
    expect(store.me.name, 'Sam'); expect([for (final x in store.tickets) x.id], [2, 1]); expect([for (final x in store.rooms) x.id], ['team', 'ch:1']); expect(store.unheard, 2); expect(store.replies.single.title.$2, 'Hi'); expect(store.replies.single.text.$1, 'Salut {name}');
    tell({'tickets': [ticket(1, 3000, text: 'Again', status: 'waiting')], 'rooms': [room('team', 'a')]}); await until(() => store.unheard == 0);
    expect([for (final x in store.tickets) x.id], [1, 2]); expect(store.waiting, 1); expect([for (final x in store.rooms) x.id], ['team', 'ch:1']);
    tell({'ticketsGone': [2]}); await until(() => store.tickets.length == 1);
    expect(asked.every((x) => x.$3 == 'Bearer k'), true);
  });
  test('a conversation is read once, and again only after it changed', () async {
    final store = open(); await until(() => store.ready); int reads() => asked.where((x) => x.$1.contains('/room')).length;
    expect(store.talk('team'), null); store.talk('team'); await until(() => store.talk('team') != null); store.talk('team'); expect(reads(), 1); expect(store.talk('team')!.single.reactions, [('🎉', 2)]);
    tell({'rooms': [room('team', 'b')]}); await until(() { store.talk('team'); return reads() == 2; }); expect(store.talk('ticket:9'), isEmpty);
  });
  test('a broken line comes back, and the end of a key signs out', () async {
    String? why = 'no'; final store = open(onOut: (x) => why = x); await until(() => store.ready);
    await lines.last.close(); await until(() => lines.length == 2); expect(store.online, true); expect(store.tickets.length, 2);
    status = 401; await expectLater(store.say('team', 'x'), throwsA(isA<Trouble>().having((x) => x.code, 'code', 'session'))); expect(why, 'session');
  });
  test('when Haki ends the line and the key, the app signs out by itself', () async {
    String? why; final store = open(onOut: (x) => why = x); await until(() => store.ready);
    status = 401; await lines.last.close(); await until(() => why != null); expect(why, 'session');
  });
  test('no connection is trouble that the app has words for', () async {
    final port = server.port; await server.close(force: true);
    await expectLater(Line(address: 'http://127.0.0.1:$port').post('code'), throwsA(isA<Trouble>().having((x) => x.code, 'code', 'offline')));
  });
}
