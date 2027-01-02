// The whole desk at once: tickets, the open conversation, who's at work and the team chat side by side.
// In a narrower window the right side goes first, and then only one part shows at a time.
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'look.dart';
import 'parts.dart';
import 'store.dart';
import 'words.dart';

class Desk extends StatefulWidget {
  const Desk({super.key, required this.store, required this.words, required this.onLang, required this.onMode});
  final Store store;
  final Words words;
  final VoidCallback onLang;
  final void Function(bool dark) onMode;
  @override
  State<Desk> createState() => _DeskState();
}

class _DeskState extends State<Desk> {
  String page = 'tickets', query = '';
  bool past = false, team = false, reading = false;
  int? chosen;
  late String room = widget.store.rooms.first.id;
  Store get store => widget.store;
  Words get t => widget.words;

  @override
  void initState() { super.initState(); chosen = store.tickets.where((x) => !x.over).firstOrNull?.id; }
  void open(Ticket x) { setState(() { chosen = x.id; past = x.over; page = 'tickets'; team = false; reading = true; query = ''; }); store.seen(x); }
  void enter(Room x) { setState(() { room = x.id; page = 'chat'; reading = true; }); store.heard(x); }
  void go(String to) { setState(() { page = to; reading = false; }); }

  @override
  Widget build(BuildContext context) => CallbackShortcuts(
    bindings: {for (final mac in [false, true]) for (final (key, to) in [(LogicalKeyboardKey.digit1, 'tickets'), (LogicalKeyboardKey.digit2, 'chat'), (LogicalKeyboardKey.digit3, 'alerts')]) SingleActivator(key, control: !mac, meta: mac): () => go(to)},
    child: Focus(autofocus: true, child: Scaffold(body: ListenableBuilder(listenable: store, builder: (context, _) => LayoutBuilder(builder: (context, size) {
      final wide = size.maxWidth >= 1120; final two = size.maxWidth >= 760;
      final ticket = store.tickets.where((x) => x.id == chosen).firstOrNull; final now = store.rooms.firstWhere((x) => x.id == room);
      const gap = SizedBox(width: 10);
      List<Widget> sides(Widget list, Widget main) => two ? [SizedBox(width: 306, child: list), gap, Expanded(child: main)] : [Expanded(child: reading ? main : list)];
      final back = two ? null : () => setState(() => reading = false);
      final List<Widget> parts = switch (page) {
        'chat' => sides(rooms(now), Talk(room: now, store: store, words: t, onBack: back, big: true)),
        'alerts' => [Expanded(child: alerts())],
        _ => sides(list(), ticket == null ? Panel(child: Center(child: Text(t('pick'), style: TextStyle(color: Look.of(context).soft)))) : Conversation(ticket: ticket, store: store, words: t, team: team, onTeam: (x) => setState(() => team = x), onBack: back)),
      };
      return Padding(padding: const EdgeInsets.fromLTRB(0, 10, 10, 10), child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        rail(), ...parts,
        if (wide) ...[gap, SizedBox(width: 318, child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          if (page != 'chat' || size.maxHeight > 560) ConstrainedBox(constraints: BoxConstraints(maxHeight: page == 'chat' ? size.maxHeight - 20 : size.maxHeight * .42), child: People(store: store, words: t)),
          if (page != 'chat') ...[const SizedBox(height: 10), Expanded(child: Talk(room: now, store: store, words: t))],
        ]))],
      ]));
    })))),
  );

  Widget rail() {
    final look = Look.of(context); final dark = Theme.of(context).brightness == Brightness.dark;
    Widget one(String to, String icon, int n) => Padding(padding: const EdgeInsets.only(bottom: 8), child: Stack(clipBehavior: Clip.none, children: [
      Tap(onTap: () => go(to), on: page == to, label: n > 0 ? '${t(to)}: $n' : t(to), color: page == to ? const Color(0xff7c4dff) : null, child: SizedBox(width: 44, height: 44, child: Center(child: Ic(icon, size: 21, color: page == to ? Colors.white : look.soft)))),
      if (n > 0) Positioned(right: -1, top: -2, child: IgnorePointer(child: ExcludeSemantics(child: Container(height: 18, constraints: const BoxConstraints(minWidth: 18), padding: const EdgeInsets.symmetric(horizontal: 4), alignment: Alignment.center, decoration: BoxDecoration(color: const Color(0xffb01c2a), borderRadius: BorderRadius.circular(9)), child: Text('$n', style: const TextStyle(color: Colors.white, fontSize: 11, height: 1, fontWeight: FontWeight.w600)))))),
    ]));
    return SizedBox(width: 66, child: Column(children: [
      const Padding(padding: EdgeInsets.only(top: 4, bottom: 16), child: Logo(size: 34)),
      one('tickets', 'tickets', store.waiting), one('chat', 'chat', store.unheard), one('alerts', 'bell', store.unread),
      const Spacer(),
      Choices(
        items: [
          for (final s in statuses) (Row(mainAxisSize: MainAxisSize.min, children: [Container(width: 9, height: 9, margin: const EdgeInsets.only(right: 10), decoration: BoxDecoration(color: statusColor(look, s), shape: BoxShape.circle)), Text(t(s))]), store.me.status == s, () => store.setStatus(s)),
          (Text(t(dark ? 'light' : 'dark')), false, () => widget.onMode(!dark)), (Text(t('other')), false, widget.onLang),
        ],
        builder: (show) => Tap(onTap: show, label: '${t('yourstatus')}: ${t(store.me.status)}', radius: 24, padding: const EdgeInsets.all(4), child: Face(store.me, size: 36)),
      ),
      const SizedBox(height: 4),
    ]));
  }

  Widget list() {
    final look = Look.of(context); final q = query.trim().toLowerCase();
    final shown = store.tickets.where((x) => x.over == past && (q.isEmpty || '${x.id} ${x.who} ${x.server.name} ${x.messages.map((m) => m.text).join(' ')}'.toLowerCase().contains(q))).toList()..sort((a, b) => b.at.compareTo(a.at));
    final active = store.tickets.where((x) => !x.over).length;
    return Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(padding: const EdgeInsets.fromLTRB(18, 14, 10, 8), child: Row(children: [
        Expanded(child: Text(t('tickets'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
        for (final (on, label) in [(false, '${t('active')} $active'), (true, '${t('done')} ${store.tickets.length - active}')]) Tap(onTap: () => setState(() => past = on), on: past == on, radius: 12, padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3), child: Text(label, style: TextStyle(fontSize: 13, color: past == on ? look.ink : look.soft))),
      ])),
      Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 8), padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8), decoration: BoxDecoration(color: look.field, borderRadius: BorderRadius.circular(18)),
        child: Row(children: [Ic('search', size: 16, color: look.soft), const SizedBox(width: 9), Expanded(child: TextField(onChanged: (x) => setState(() => query = x), decoration: InputDecoration.collapsed(hintText: t('find'), hintStyle: TextStyle(color: look.soft)), style: const TextStyle(fontSize: 14, height: 1.3)))]),
      ),
      Expanded(child: shown.isEmpty ? Center(child: Text(t('none'), style: TextStyle(color: look.soft))) : ListView.builder(padding: const EdgeInsets.fromLTRB(8, 0, 8, 8), itemCount: shown.length, itemBuilder: (context, i) => row(shown[i]))),
    ]));
  }

  Widget row(Ticket x) {
    final look = Look.of(context);
    final (tag, color) = x.over ? ('resolved', look.off) : x.status == 'waiting' ? ('waiting', look.good) : (x.kind, switch (x.kind) { 'problem' => look.busy, 'request' => look.sky, _ => look.rest });
    return Tap(onTap: () => open(x), on: chosen == x.id, padding: const EdgeInsets.all(10), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
      ServerIcon(x.server), const SizedBox(width: 11),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(child: Text(x.who, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600))),
          if (x.fresh && !x.over) Container(width: 8, height: 8, margin: const EdgeInsets.only(right: 7), decoration: BoxDecoration(color: look.accent, shape: BoxShape.circle)),
          Text(t.ago(x.at), style: TextStyle(fontSize: 12, color: look.soft)),
        ]),
        Text(x.server.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: look.soft)),
        const SizedBox(height: 3), Text(x.messages.first.text, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(height: 1.4)),
        const SizedBox(height: 7), Tag(t(tag), color),
      ])),
    ]));
  }

  Widget rooms(Room now) {
    final look = Look.of(context);
    return Panel(child: ListView(padding: const EdgeInsets.all(8), children: [
      Padding(padding: const EdgeInsets.fromLTRB(10, 6, 10, 10), child: Text(t('chat'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
      for (final x in store.rooms) Tap(onTap: () => enter(x), on: x == now, padding: const EdgeInsets.all(10), child: Row(children: [
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('# ${x.name}', style: const TextStyle(fontWeight: FontWeight.w600)),
          Text(x.messages.isEmpty ? t('none') : '${x.messages.last.by}: ${x.messages.last.text}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: look.soft)),
        ])),
        if (x.fresh > 0) Padding(padding: const EdgeInsets.only(left: 8), child: Tag('${x.fresh}', look.busy)),
      ])),
    ]));
  }

  Widget alerts() {
    final look = Look.of(context);
    return Panel(child: ListView(padding: const EdgeInsets.all(8), children: [
      Padding(padding: const EdgeInsets.fromLTRB(10, 4, 6, 8), child: Row(children: [Expanded(child: Text(t('alerts'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))), if (store.unread > 0) Pill(t('read'), onTap: store.readAlerts)])),
      if (store.alerts.isEmpty) Padding(padding: const EdgeInsets.all(10), child: Text(t('noalerts'), style: TextStyle(color: look.soft))),
      for (final x in store.alerts) Tap(
        onTap: () { store.readAlerts(x); final to = store.tickets.where((y) => y.id == x.ticket).firstOrNull; final talk = store.rooms.where((y) => y.id == x.room).firstOrNull; if (to != null) { open(to); } else if (talk != null) { enter(talk); } },
        padding: const EdgeInsets.all(12), child: Row(children: [
          Ic(x.kind, color: x.read ? look.soft : look.accent), const SizedBox(width: 12),
          Expanded(child: Text(t.lang == 'fr' ? x.text.$2 : x.text.$1, style: TextStyle(fontWeight: x.read ? FontWeight.w400 : FontWeight.w600))), Text(t.ago(x.at), style: TextStyle(fontSize: 12, color: look.soft)),
        ]),
      ),
    ]));
  }
}

class Conversation extends StatelessWidget {
  const Conversation({super.key, required this.ticket, required this.store, required this.words, required this.team, required this.onTeam, this.onBack});
  final Ticket ticket;
  final Store store;
  final Words words;
  final bool team;
  final void Function(bool) onTeam;
  final VoidCallback? onBack;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final t = words; final list = team ? ticket.notes : ticket.messages;
    final has = store.people.where((x) => x.id == ticket.assignee).firstOrNull;
    final replies = [...store.replies.where((x) => x.kinds.contains(ticket.kind)), ...store.replies.where((x) => !x.kinds.contains(ticket.kind))];
    return Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(padding: const EdgeInsets.fromLTRB(16, 12, 14, 10), child: Row(children: [
        if (onBack != null) Padding(padding: const EdgeInsets.only(right: 8), child: Tap(onTap: onBack, label: t('back'), child: const Padding(padding: EdgeInsets.all(8), child: Ic('back')))),
        ServerIcon(ticket.server, size: 40), const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(ticket.who, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, height: 1.35, fontWeight: FontWeight.w600)),
          Text('${ticket.server.name} · ${t('ticket')} ${ticket.id} · ${has == null ? t('nobody') : t('has', has.name)}', maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, color: look.soft)),
        ])),
        const SizedBox(width: 8),
        if (!ticket.over) ...[
          Choices(items: [(Text(t('nobody')), has == null, () => store.assign(ticket, null)), for (final x in store.people) (Row(mainAxisSize: MainAxisSize.min, children: [Face(x, size: 24, dot: false), const SizedBox(width: 10), Text(x == store.me ? t('you', x.name) : x.name)]), x == has, () => store.assign(ticket, x))], builder: (open) => Pill(t('assign'), onTap: open)),
          const SizedBox(width: 8),
        ],
        Pill(t(ticket.over ? 'reopen' : 'resolve'), onTap: () => store.resolve(ticket, !ticket.over)),
      ])),
      Padding(padding: const EdgeInsets.fromLTRB(10, 0, 10, 8), child: Row(children: [
        for (final (on, label) in [(false, t('answers')), (true, '${t('teamonly')}${ticket.notes.isEmpty ? '' : ' ${ticket.notes.length}'}')]) Tap(onTap: () => onTeam(on), on: team == on, radius: 12, padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 4), child: Text(label, style: TextStyle(color: team == on ? look.ink : look.soft, fontWeight: team == on ? FontWeight.w600 : FontWeight.w400))),
      ])),
      Divider(height: 1, thickness: 1, color: look.line),
      if (team) Container(padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 9), color: look.rest.withValues(alpha: .14), child: Row(children: [Ic('lock', size: 16, color: look.rest), const SizedBox(width: 9), Expanded(child: Text(t('onlyteam', ticket.who), style: const TextStyle(fontSize: 13)))])),
      Expanded(child: list.isEmpty ? Center(child: Text(t('nonotes'), style: TextStyle(color: look.soft))) : SelectionArea(child: ListView.builder(reverse: true, padding: const EdgeInsets.fromLTRB(18, 14, 18, 14), itemCount: list.length, itemBuilder: (context, i) => bubble(context, list[list.length - 1 - i])))),
      Padding(padding: const EdgeInsets.fromLTRB(14, 0, 14, 14), child: ticket.over && !team
        ? Padding(padding: const EdgeInsets.all(12), child: Text(t('isover'), textAlign: TextAlign.center, style: TextStyle(color: look.soft)))
        : Writer(id: 'ticket:${ticket.id}:$team', hint: team ? t('writeteam') : t('writeto', ticket.who), words: t, replies: team ? const [] : [for (final r in replies) t.lang == 'fr' ? (r.title.$2, r.text.$2.replaceAll('{name}', ticket.who)) : (r.title.$1, r.text.$1.replaceAll('{name}', ticket.who))], onSend: (x) => team ? store.note(ticket, x) : store.answer(ticket, x))),
    ]));
  }

  Widget bubble(BuildContext context, Message m) {
    final look = Look.of(context); const big = Radius.circular(16); const small = Radius.circular(5);
    return Align(alignment: m.mine ? Alignment.centerRight : Alignment.centerLeft, child: FractionallySizedBox(widthFactor: .78, child: Align(alignment: m.mine ? Alignment.centerRight : Alignment.centerLeft, child: Container(
      margin: const EdgeInsets.symmetric(vertical: 5), padding: const EdgeInsets.fromLTRB(14, 9, 14, 8),
      decoration: BoxDecoration(color: m.mine ? look.mine : look.bubble, borderRadius: BorderRadius.only(topLeft: m.mine ? big : small, topRight: m.mine ? small : big, bottomLeft: big, bottomRight: big)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
        if (!m.mine || m.by != store.me.name) Text(m.by, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: m.mine ? Colors.white : look.soft)),
        Said(m.text, size: 15, color: m.mine ? Colors.white : null), const SizedBox(height: 2),
        Text(clock(m.at), style: TextStyle(fontSize: 12, color: m.mine ? const Color(0xffe3dbff) : look.soft)),
      ]),
    ))));
  }
}

class People extends StatelessWidget {
  const People({super.key, required this.store, required this.words});
  final Store store;
  final Words words;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final t = words;
    return Panel(child: ListView(shrinkWrap: true, padding: const EdgeInsets.fromLTRB(18, 14, 16, 10), children: [
      Text(t('work'), style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)), const SizedBox(height: 6),
      for (final x in store.people) Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Row(children: [
        Face(x), const SizedBox(width: 11),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(x == store.me ? t('you', x.name) : x.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(height: 1.3, fontWeight: FontWeight.w600)),
          Text(t(x.status), maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(fontSize: 12.5, height: 1.35, color: look.soft)),
        ])),
        if (x.since != null) Since(x.since!, statusColor(look, x.status)),
      ])),
    ]));
  }
}

class Talk extends StatelessWidget {
  const Talk({super.key, required this.room, required this.store, required this.words, this.onBack, this.big = false});
  final Room room;
  final Store store;
  final Words words;
  final VoidCallback? onBack;
  final bool big;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final t = words; final list = room.messages;
    return Panel(child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Padding(padding: EdgeInsets.fromLTRB(onBack == null ? 18 : 10, 13, 16, 9), child: Row(children: [
        if (onBack != null) Padding(padding: const EdgeInsets.only(right: 6), child: Tap(onTap: onBack, label: t('back'), child: const Padding(padding: EdgeInsets.all(8), child: Ic('back')))),
        Expanded(child: Text('# ${room.name}', maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600))),
        if (!big) Text(t('chat'), style: TextStyle(fontSize: 13, color: look.soft)),
      ])),
      if (big) Divider(height: 1, thickness: 1, color: look.line),
      Expanded(child: list.isEmpty ? Center(child: Text(t('none'), style: TextStyle(color: look.soft))) : SelectionArea(child: ListView.builder(reverse: true, padding: const EdgeInsets.fromLTRB(18, 8, 18, 10), itemCount: list.length, itemBuilder: (context, i) {
        final m = list[list.length - 1 - i]; final who = store.people.where((x) => x.name == m.by).firstOrNull;
        return Padding(padding: const EdgeInsets.symmetric(vertical: 7), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          if (who != null) Padding(padding: const EdgeInsets.only(right: 10, top: 2), child: Face(who, size: 30, dot: false)),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [Expanded(child: Text(m.by, style: const TextStyle(fontWeight: FontWeight.w600))), Text(clock(m.at), style: TextStyle(fontSize: 12, color: look.soft))]), Said(m.text),
          ])),
        ]));
      }))),
      Padding(padding: const EdgeInsets.fromLTRB(12, 0, 12, 12), child: Writer(id: 'room:${room.id}', hint: t('writein', room.name), words: t, onSend: (x) => store.say(room, x))),
    ]));
  }
}
