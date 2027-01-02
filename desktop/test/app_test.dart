import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:haki_portal/live.dart';
import 'package:haki_portal/look.dart';
import 'package:haki_portal/main.dart';
import 'package:haki_portal/parts.dart';
import 'package:haki_portal/store.dart';
import 'package:haki_portal/words.dart';
import 'package:material_ui/material_ui.dart';

class Pocket implements Keep {
  final own = <String, String>{};
  @override
  Future<String?> read(String name) async => own[name];
  @override
  Future<void> write(String name, String? value) async => value == null ? own.remove(name) : own[name] = value;
}
// Says no to everything, as Haki does when someone may not do it.
class NoStore extends DemoStore {
  @override
  Future<void> answer(Ticket ticket, String text) async => throw const Trouble('not_yours');
}

Future<DemoStore> start(WidgetTester t, {DemoStore? own, Size size = const Size(1392, 808), String lang = 'en', ThemeMode mode = ThemeMode.dark}) async {
  t.view..physicalSize = size..devicePixelRatio = 1; addTearDown(t.view.reset); Writer.drafts.clear();
  final store = own ?? DemoStore(); await t.pumpWidget(HakiApp(keep: Pocket(), demo: store, lang: lang, mode: mode)); return store;
}
// A button by the name that a screen reader says.
Finder named(Pattern name) => find.byWidgetPredicate((w) => w is Tap && w.label != null && name.matchAsPrefix(w.label!) != null);
Finder box(String hint) => find.widgetWithText(Writer, hint);

void main() {
  // Without its real letters a test measures square blocks, which are much wider.
  setUpAll(() async { final inter = FontLoader('Inter'); for (final x in ['Regular', 'Medium', 'SemiBold']) { inter.addFont(rootBundle.load('fonts/Inter-$x.otf')); } await inter.load(); });
  testWidgets('everything is on the screen at once', (t) async {
    await start(t);
    for (final x in ['Tickets', "Who's at work", '# general', 'Sunny Reef', 'Sam (you)']) { expect(find.text(x), findsOneWidget); }
  });
  testWidgets('an answer goes to the person, and a note only to the team', (t) async {
    final store = await start(t); final marie = store.tickets.first;
    await t.enterText(find.descendant(of: box('Write to Marie'), matching: find.byType(TextField)), 'Try again now?'); await t.sendKeyEvent(LogicalKeyboardKey.enter); await t.pump();
    expect(marie.messages.last.text, 'Try again now?'); expect(marie.status, 'waiting'); expect(store.notes(marie), 2);
    await t.tap(find.text('Team only 2')); await t.pump(); expect(find.textContaining('Marie never does'), findsOneWidget);
    await t.enterText(find.descendant(of: box('Write to the team'), matching: find.byType(TextField)), 'It was the role.'); await t.sendKeyEvent(LogicalKeyboardKey.enter); await t.pump();
    expect(store.talk('ticket:12').last.text, 'It was the role.'); expect(marie.messages.last.text, 'Try again now?');
  });
  testWidgets('a half-written answer stays with its own ticket', (t) async {
    final store = await start(t);
    await t.enterText(find.descendant(of: box('Write to Marie'), matching: find.byType(TextField)), 'For Marie only'); await t.tap(find.text('Jonas')); await t.pump();
    expect(find.text('For Marie only'), findsNothing); await t.sendKeyEvent(LogicalKeyboardKey.enter); await t.pump(); expect(store.tickets[1].messages.length, 1);
    await t.tap(find.text('Marie').first); await t.pump(); expect(find.text('For Marie only'), findsOneWidget);
  });
  testWidgets('a resolved ticket moves to Done and takes no answers until it is open again', (t) async {
    final store = await start(t); await t.tap(find.text('Resolve')); await t.pump();
    expect(store.tickets.first.over, true); expect(box('Write to Marie'), findsNothing); expect(find.text('Done 2'), findsOneWidget);
    await t.tap(find.text('Open again')); await t.pump(); expect(box('Write to Marie'), findsOneWidget);
  });
  testWidgets('status, alerts and the team chat', (t) async {
    final store = await start(t);
    await t.tap(named('Your status: Answering a ticket')); await t.pumpAndSettle(); await t.tap(find.widgetWithText(MenuItemButton, 'On a break')); await t.pumpAndSettle(); expect(store.me.status, 'break');
    await t.tap(named('Alerts: 1')); await t.pump(); await t.tap(find.text('Alex mentioned you in the team chat')); await t.pump();
    expect(store.unread, 0); expect(store.rooms.first.fresh, 0); expect(find.text('# ideas'), findsOneWidget);
  });
  testWidgets('an answer that did not arrive comes back to the box', (t) async {
    await start(t, own: NoStore());
    await t.enterText(find.descendant(of: box('Write to Marie'), matching: find.byType(TextField)), 'Hello again'); await t.sendKeyEvent(LogicalKeyboardKey.enter); await t.pump(); await t.pump(const Duration(seconds: 1));
    expect(find.text('Hello again'), findsOneWidget); expect(find.textContaining('Someone else has this ticket'), findsOneWidget);
  });
  testWidgets('without a key the app asks to sign in', (t) async {
    t.view..physicalSize = const Size(480, 560)..devicePixelRatio = 1; addTearDown(t.view.reset);
    await t.pumpWidget(HakiApp(keep: Pocket(), lang: 'fr', mode: ThemeMode.light)); await t.pump(); await t.pump();
    expect(find.text('Se connecter au portail dev'), findsOneWidget); expect(find.byType(Logo), findsOneWidget); expect(find.text('Sunny Reef'), findsNothing);
    await t.tap(find.text("Utiliser mon application d'authentification")); await t.pump(); expect(find.text('Ton code'), findsOneWidget);
    await t.ensureVisible(find.textContaining('Faire un tour')); await t.pump(); await t.tap(find.textContaining('Faire un tour')); await t.pump(); expect(find.text('Sunny Reef'), findsOneWidget);
    await t.tap(named('Ton statut')); await t.pumpAndSettle(); await t.ensureVisible(find.text('Se déconnecter')); await t.tap(find.text('Se déconnecter')); await t.pumpAndSettle(); expect(find.text('Se connecter au portail dev'), findsOneWidget);
  });
  testWidgets('search finds words inside a ticket', (t) async {
    await start(t); await t.enterText(find.widgetWithText(TextField, 'Search tickets'), 'poll every'); await t.pump();
    expect(find.text('Board Game Night'), findsOneWidget); expect(find.text('Night Owls'), findsNothing);
  });
  for (final lang in ['en', 'fr']) { for (final size in [const Size(1920, 1010), const Size(1120, 700), const Size(800, 600), const Size(480, 560)]) {
    testWidgets('fits in ${size.width.round()} by ${size.height.round()} in $lang', (t) async {
      final store = await start(t, size: size, lang: lang, mode: ThemeMode.light); final w = Words(lang);
      for (final page in ['alerts', 'chat', 'tickets']) { await t.tap(named(RegExp('^${w(page)}')).first); await t.pump(); }
      await t.tap(find.text('Jonas').first); await t.pump(); expect(box(w('writeto', 'Jonas')), findsOneWidget); expect(store.tickets[1].fresh, false);
    });
  } }
}
