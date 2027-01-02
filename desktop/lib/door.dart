// Signing in: a login name, then a code from Discord or from an authenticator app.
import 'dart:io';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'live.dart';
import 'look.dart';
import 'parts.dart';
import 'store.dart';
import 'words.dart';

class Door extends StatefulWidget {
  const Door({super.key, required this.line, required this.words, required this.onKey, required this.onLang, required this.onLook, this.why});
  final Line line;
  final Words words;
  final void Function(String key) onKey;
  final VoidCallback onLang, onLook; // onLook: made-up people, without signing in
  final String? why; // why the last sign-in ended
  @override
  State<Door> createState() => _DoorState();
}

class _DoorState extends State<Door> {
  final login = TextEditingController(), code = TextEditingController(); final codeFocus = FocusNode();
  String? ask, wrong; bool app = false, busy = false;
  @override
  void initState() { super.initState(); wrong = widget.why; }
  @override
  void dispose() { login.dispose(); code.dispose(); codeFocus.dispose(); super.dispose(); }

  Future<void> go() async {
    if (busy || login.text.trim().isEmpty || ((app || ask != null) && code.text.trim().isEmpty)) return;
    setState(() { busy = true; wrong = null; });
    final system = Platform.isWindows ? 'Windows' : Platform.isMacOS ? 'Mac' : 'Linux';
    try {
      if (!app && ask == null) {
        final got = await widget.line.post('code', {'login': login.text.trim()});
        if (!mounted) return;
        setState(() => ask = got['ask'] as String); code.clear(); WidgetsBinding.instance.addPostFrameCallback((_) => codeFocus.requestFocus());
      } else {
        final got = app ? await widget.line.post('authenticator', {'login': login.text.trim(), 'code': code.text, 'system': system}) : await widget.line.post('enter', {'ask': ask, 'code': code.text, 'system': system});
        if (mounted) widget.onKey(got['key'] as String);
      }
    } on Trouble catch (e) {
      if (!mounted) return;
      setState(() { wrong = widget.words.trouble(e.code, e.message); if (e.code == 'code_over') ask = null; }); code.clear();
    } finally { if (mounted) setState(() => busy = false); }
  }

  @override
  Widget build(BuildContext context) {
    final look = Look.of(context); final t = widget.words; final typing = app || ask != null;
    Widget field(String label, TextEditingController text, {FocusNode? focus, bool first = false, bool digits = false}) => Padding(padding: const EdgeInsets.only(top: 14), child: TextField(
      controller: text, focusNode: focus, autofocus: first, enabled: digits || ask == null, autocorrect: false, enableSuggestions: false, onSubmitted: (_) => go(), inputFormatters: digits ? [FilteringTextInputFormatter.allow(RegExp(r'[\d\s-]')), LengthLimitingTextInputFormatter(12)] : [LengthLimitingTextInputFormatter(80)],
      style: TextStyle(fontSize: digits ? 20 : 15, letterSpacing: digits ? 3 : 0), decoration: InputDecoration(labelText: label, labelStyle: TextStyle(color: look.soft, letterSpacing: 0, fontSize: 15), filled: true, fillColor: look.field, border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: look.line)), enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: look.line))),
    ));
    Widget small(String text, VoidCallback act) => Padding(padding: const EdgeInsets.only(top: 6), child: Tap(onTap: busy ? null : act, radius: 12, padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7), child: Text(text, textAlign: TextAlign.center, style: TextStyle(color: look.soft))));
    return Scaffold(body: Center(child: SingleChildScrollView(padding: const EdgeInsets.all(20), child: SizedBox(width: 380, child: Panel(padding: const EdgeInsets.all(28), child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Center(child: Logo(size: 64)), const SizedBox(height: 18),
      Text(t('signin'), textAlign: TextAlign.center, style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w600)),
      field(t('login'), login, first: true),
      if (typing) ...[Padding(padding: const EdgeInsets.only(top: 14), child: Text(t(app ? 'appcode' : 'sent'), style: TextStyle(color: look.soft))), field(t('code'), code, focus: codeFocus, digits: true)],
      if (wrong != null) Padding(padding: const EdgeInsets.only(top: 12), child: Semantics(liveRegion: true, child: Text(wrong!, style: TextStyle(color: look.busy, fontWeight: FontWeight.w500)))),
      const SizedBox(height: 18),
      Tap(onTap: busy ? null : go, radius: 22, color: look.accent, padding: const EdgeInsets.symmetric(vertical: 11), child: Text(t(busy ? 'loading' : typing ? 'enter' : 'sendcode'), textAlign: TextAlign.center, style: TextStyle(color: look.onAccent, fontSize: 15, fontWeight: FontWeight.w600))),
      const SizedBox(height: 6),
      if (ask != null) small(t('again'), () => setState(() { ask = null; wrong = null; code.clear(); })) else small(t(app ? 'usedm' : 'useapp'), () => setState(() { app = !app; wrong = null; code.clear(); })),
      if (ask == null) small(t('look'), widget.onLook),
      small(t('other'), widget.onLang),
    ]))))));
  }
}
