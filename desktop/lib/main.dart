import 'package:material_ui/material_ui.dart';
import 'desk.dart';
import 'door.dart';
import 'live.dart';
import 'look.dart';
import 'store.dart';
import 'words.dart';

// `--demo` shows made-up people, and `--dark`, `--light`, `--en` and `--fr` start it that way, to take pictures of it.
void main(List<String> how) {
  WidgetsFlutterBinding.ensureInitialized();
  const demo = bool.fromEnvironment('DEMO');
  runApp(HakiApp(
    keep: SafeKeep(), demo: demo || how.contains('--demo') ? DemoStore() : null, lang: how.contains('--fr') ? 'fr' : how.contains('--en') ? 'en' : null,
    mode: how.contains('--dark') ? ThemeMode.dark : how.contains('--light') ? ThemeMode.light : null,
  ));
}

class HakiApp extends StatefulWidget {
  const HakiApp({super.key, required this.keep, this.demo, this.lang, this.mode, this.address = home});
  final Keep keep;
  final Store? demo;
  final String? lang;
  final ThemeMode? mode;
  final String address;
  @override
  State<HakiApp> createState() => _HakiAppState();
}

class _HakiAppState extends State<HakiApp> {
  late String lang = widget.lang ?? (WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'fr' ? 'fr' : 'en');
  late ThemeMode mode = widget.mode ?? ThemeMode.system;
  late final AppLifecycleListener life;
  late Line line = Line(address: widget.address);
  late Store? demo = widget.demo;
  LiveStore? live; String? why; bool looked = false;

  @override
  void initState() {
    super.initState();
    life = AppLifecycleListener(onHide: () => live?.shown = false, onShow: () => live?..shown = true..here());
    if (widget.demo != null) { looked = true; } else { start(); }
  }
  @override
  void dispose() { life.dispose(); live?.dispose(); line.close(); super.dispose(); }

  Future<void> start() async {
    final [key, l, m] = await Future.wait([widget.keep.read('key'), widget.keep.read('lang'), widget.keep.read('colors')]);
    if (!mounted) return;
    setState(() { if (widget.lang == null && (l == 'en' || l == 'fr')) lang = l!; if (widget.mode == null && m != null) mode = m == 'dark' ? ThemeMode.dark : ThemeMode.light; looked = true; });
    if (key != null) enter(key);
  }
  void enter(String key) => setState(() { line.key = key; why = null; live = LiveStore(line, onOut: leave); });
  void leave(String? reason) {
    widget.keep.write('key', null); final old = live;
    setState(() { live = null; line = Line(address: widget.address); why = reason == null ? null : Words(lang).trouble(reason); });
    WidgetsBinding.instance.addPostFrameCallback((_) => old?.dispose()); // once the screen no longer shows it
  }
  void onLang() { setState(() => lang = lang == 'fr' ? 'en' : 'fr'); widget.keep.write('lang', lang); }
  void onMode(bool dark) { setState(() => mode = dark ? ThemeMode.dark : ThemeMode.light); widget.keep.write('colors', dark ? 'dark' : 'light'); }

  Widget screen() {
    final words = Words(lang); final store = demo ?? live;
    if (!looked) return const Scaffold();
    if (store == null) return Door(key: ObjectKey(line), line: line, words: words, why: why, onLang: onLang, onLook: () => setState(() => demo = DemoStore(onOut: () => setState(() => demo = null))), onKey: (key) { widget.keep.write('key', key); enter(key); });
    Widget desk() => Desk(key: ObjectKey(store), store: store, words: words, onLang: onLang, onMode: onMode);
    return store is! LiveStore ? desk() : ListenableBuilder(listenable: store, builder: (context, _) => store.ready ? desk() : Scaffold(body: Center(child: Column(mainAxisSize: MainAxisSize.min, children: [const Logo(size: 64), const SizedBox(height: 16), Text(words(store.online ? 'loading' : 'lost'))]))));
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: Words(lang)('app'), debugShowCheckedModeBanner: false, themeMode: mode, themeAnimationDuration: Duration.zero,
    theme: Look.light.theme(Brightness.light), darkTheme: Look.dark.theme(Brightness.dark), home: screen(),
  );
}
