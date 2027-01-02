// The small pieces that every screen is made of.
import 'dart:async';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'look.dart';
import 'store.dart';
import 'words.dart';

class Panel extends StatelessWidget {
  const Panel({super.key, required this.child, this.padding = EdgeInsets.zero});
  final Widget child;
  final EdgeInsets padding;
  @override
  Widget build(BuildContext context) { final look = Look.of(context); return Container(padding: padding, decoration: BoxDecoration(color: look.panel, borderRadius: BorderRadius.circular(16), border: Border.all(color: look.line)), child: child); }
}

// Anything that can be clicked: a light color under the pointer, and a ring for the keyboard.
class Tap extends StatefulWidget {
  const Tap({super.key, required this.onTap, required this.child, this.on = false, this.radius = 14, this.padding = EdgeInsets.zero, this.color, this.label, this.border = false});
  final VoidCallback? onTap;
  final Widget child;
  final bool on, border;
  final double radius;
  final EdgeInsets padding;
  final Color? color;
  final String? label;
  @override
  State<Tap> createState() => _TapState();
}

class _TapState extends State<Tap> {
  bool over = false, focus = false;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final shape = BorderRadius.circular(widget.radius);
    final base = widget.color ?? (widget.on ? look.tint : Colors.transparent);
    final box = FocusableActionDetector(
      enabled: widget.onTap != null, mouseCursor: SystemMouseCursors.click,
      onShowHoverHighlight: (x) => setState(() => over = x), onShowFocusHighlight: (x) => setState(() => focus = x),
      actions: {ActivateIntent: CallbackAction<ActivateIntent>(onInvoke: (_) { widget.onTap?.call(); return null; })},
      child: GestureDetector(
        onTap: widget.onTap, behavior: HitTestBehavior.opaque,
        child: Container(
          padding: widget.padding,
          decoration: BoxDecoration(color: over ? Color.alphaBlend(look.ink.withValues(alpha: .07), base) : base, borderRadius: shape, border: Border.all(color: focus ? look.accent : widget.border || widget.on ? look.line : Colors.transparent, width: focus ? 2 : 1)),
          child: widget.child,
        ),
      ),
    );
    final named = Semantics(button: true, selected: widget.on, label: widget.label, child: box);
    return widget.label == null ? named : Tooltip(message: widget.label!, excludeFromSemantics: true, child: named);
  }
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, required this.onTap});
  final String text;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Tap(onTap: onTap, radius: 18, border: true, color: Look.of(context).field, padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6), child: Text(text, maxLines: 1, style: const TextStyle(fontWeight: FontWeight.w500)));
}

// A list that opens from a button. Each choice is (words, whether it is the current one, what it does).
class Choices extends StatelessWidget {
  const Choices({super.key, required this.items, required this.builder, this.width = 240});
  final List<(Widget, bool, VoidCallback)> items;
  final Widget Function(VoidCallback open) builder;
  final double width;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context);
    return MenuAnchor(
      style: MenuStyle(backgroundColor: WidgetStatePropertyAll(Color.alphaBlend(look.field, look.panel)), surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent), shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: look.line))), padding: const WidgetStatePropertyAll(EdgeInsets.all(6))),
      menuChildren: [
        for (final (child, on, act) in items)
          MenuItemButton(onPressed: act, style: ButtonStyle(minimumSize: WidgetStatePropertyAll(Size(width, 40)), maximumSize: WidgetStatePropertyAll(Size(width, 64)), foregroundColor: WidgetStatePropertyAll(look.ink), shape: WidgetStatePropertyAll(RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)))), trailingIcon: on ? Ic('check', size: 16, color: look.accent) : null, child: child),
      ],
      builder: (context, menu, _) => builder(() => menu.isOpen ? menu.close() : menu.open()),
    );
  }
}

class ServerIcon extends StatelessWidget {
  const ServerIcon(this.server, {super.key, this.size = 38});
  final Server server;
  final double size;
  @override
  Widget build(BuildContext context) {
    final letter = Container(
      width: size, height: size, alignment: Alignment.center,
      decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topLeft, end: Alignment.bottomRight, colors: [for (final c in server.colors) Color(c)])),
      child: server.emoji == null ? Text(server.name.isEmpty ? '?' : server.name.characters.first, style: TextStyle(color: Colors.white, fontSize: size * .45, height: 1, fontWeight: FontWeight.w600)) : Text(server.emoji!, style: TextStyle(fontSize: size * .5, height: 1.1)),
    );
    final pixels = (size * MediaQuery.devicePixelRatioOf(context)).round();
    return ExcludeSemantics(child: ClipRRect(borderRadius: BorderRadius.circular(size * .3), child: server.icon == null ? letter : Image.network(server.icon!, width: size, height: size, cacheWidth: pixels, errorBuilder: (_, _, _) => letter)));
  }
}

Color statusColor(Look look, String status) => switch (status) { 'available' => look.good, 'busy' || 'meeting' => look.busy, 'break' || 'away' => look.rest, _ => look.off };

class Face extends StatelessWidget {
  const Face(this.person, {super.key, this.size = 32, this.dot = true});
  final Person person;
  final double size;
  final bool dot;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context);
    final letter = Container(width: size, height: size, alignment: Alignment.center, decoration: BoxDecoration(color: Color(person.color), shape: BoxShape.circle), child: Text(person.name.isEmpty ? '?' : person.name.characters.first, style: TextStyle(color: Colors.white, fontSize: size * .42, height: 1, fontWeight: FontWeight.w600)));
    return ExcludeSemantics(child: SizedBox(width: size, height: size, child: Stack(clipBehavior: Clip.none, children: [
      if (person.avatar == null) letter else ClipOval(child: Image.network(person.avatar!, width: size, height: size, cacheWidth: (size * MediaQuery.devicePixelRatioOf(context)).round(), errorBuilder: (_, _, _) => letter)),
      if (dot) Positioned(right: -2, bottom: -2, child: Container(width: 12, height: 12, decoration: BoxDecoration(color: statusColor(look, person.status), shape: BoxShape.circle, border: Border.all(color: look.panel, width: 2)))),
    ])));
  }
}

class Tag extends StatelessWidget {
  const Tag(this.text, this.color, {super.key});
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Container(padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2), decoration: BoxDecoration(color: color.withValues(alpha: .15), borderRadius: BorderRadius.circular(10)), child: Text(text, style: TextStyle(color: color, fontSize: 12, height: 1.4, fontWeight: FontWeight.w500, fontFeatures: const [FontFeature.tabularFigures()])));
}

// The clock of a status. Only this little text is drawn again each second, and not at all while the window is hidden.
class Since extends StatefulWidget {
  const Since(this.at, this.color, {super.key});
  final DateTime at;
  final Color color;
  @override
  State<Since> createState() => _SinceState();
}

class _SinceState extends State<Since> {
  Timer? beat;
  late final AppLifecycleListener life;
  void start() { beat?.cancel(); beat = Timer.periodic(const Duration(seconds: 1), (_) => setState(() {})); }
  @override
  void initState() { super.initState(); start(); life = AppLifecycleListener(onHide: () => beat?.cancel(), onShow: () { setState(() {}); start(); }); }
  @override
  void dispose() { beat?.cancel(); life.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) => RepaintBoundary(child: Tag(timer(DateTime.now().difference(widget.at)), widget.color));
}

// Text with the @names lit up.
class Said extends StatelessWidget {
  const Said(this.text, {super.key, this.color, this.size = 14});
  final String text;
  final Color? color;
  final double size;
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final spans = <TextSpan>[]; var from = 0;
    for (final m in RegExp(r'(?<!\S)@[\p{L}\p{N}_.]+', unicode: true).allMatches(text)) { spans..add(TextSpan(text: text.substring(from, m.start)))..add(TextSpan(text: m[0], style: TextStyle(color: color ?? look.accent, fontWeight: FontWeight.w600))); from = m.end; }
    return Text.rich(TextSpan(children: [...spans, TextSpan(text: text.substring(from))]), style: TextStyle(color: color, fontSize: size));
  }
}

// The box to write in. Enter sends, and Shift+Enter starts a new line. What someone began to write stays with its conversation.
class Writer extends StatefulWidget {
  const Writer({super.key, required this.id, required this.hint, required this.words, required this.onSend, this.replies = const []});
  final String id, hint;
  final Words words;
  final Future<bool> Function(String) onSend; // says whether it arrived
  final List<(String, String)> replies;
  static final drafts = <String, String>{};
  @override
  State<Writer> createState() => _WriterState();
}

class _WriterState extends State<Writer> {
  final text = TextEditingController(); late final FocusNode focus;
  @override
  void initState() {
    super.initState(); text.text = Writer.drafts[widget.id] ?? '';
    text.addListener(() => Writer.drafts[widget.id] = text.text);
    focus = FocusNode(onKeyEvent: (_, event) {
      // While a word is still being put together (accents, Chinese and so on), Enter belongs to the keyboard.
      if (event is! KeyDownEvent || ![LogicalKeyboardKey.enter, LogicalKeyboardKey.numpadEnter].contains(event.logicalKey) || HardwareKeyboard.instance.isShiftPressed || text.value.composing.isValid) return KeyEventResult.ignored;
      send(); return KeyEventResult.handled;
    });
  }
  @override
  void didUpdateWidget(Writer old) { super.didUpdateWidget(old); if (old.id != widget.id) { final next = Writer.drafts[widget.id] ?? ''; text.value = TextEditingValue(text: next, selection: TextSelection.collapsed(offset: next.length)); } }
  @override
  void dispose() { text.dispose(); focus.dispose(); super.dispose(); }
  // The box is empty at once. If it didn't arrive, the words come back to where they were written.
  Future<void> send() async {
    final said = text.text.trim(); final id = widget.id; if (said.isEmpty) return;
    text.clear(); focus.requestFocus();
    if (await widget.onSend(said)) return;
    final since = Writer.drafts[id] ?? ''; final back = since.isEmpty ? said : '$said\n$since'; Writer.drafts[id] = back;
    if (mounted && widget.id == id) use(back);
  }
  void use(String reply) { text.value = TextEditingValue(text: reply, selection: TextSelection.collapsed(offset: reply.length)); focus.requestFocus(); }
  @override
  Widget build(BuildContext context) {
    final look = Look.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(6, 5, 5, 5), decoration: BoxDecoration(color: look.field, borderRadius: BorderRadius.circular(25), border: Border.all(color: look.line)),
      child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
        if (widget.replies.isEmpty) const SizedBox(width: 10) else Choices(
          width: 260, items: [for (final (title, reply) in widget.replies) (Text(title), false, () => use(reply))],
          builder: (open) => Tap(onTap: open, label: widget.words('saved'), radius: 19, child: const SizedBox(width: 36, height: 36, child: Center(child: Ic('replies')))),
        ),
        Expanded(child: Padding(padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 9), child: TextField(controller: text, focusNode: focus, minLines: 1, maxLines: 6, decoration: InputDecoration.collapsed(hintText: widget.hint, hintStyle: TextStyle(color: look.soft)), style: const TextStyle(fontSize: 14, height: 1.4)))),
        Tap(onTap: send, label: widget.words('send'), radius: 19, color: look.accent, child: SizedBox(width: 36, height: 36, child: Center(child: Ic('send', size: 18, color: look.onAccent)))),
      ]),
    );
  }
}
