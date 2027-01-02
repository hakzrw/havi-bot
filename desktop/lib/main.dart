import 'package:material_ui/material_ui.dart';
import 'desk.dart';
import 'look.dart';
import 'store.dart';
import 'words.dart';

// `--dark`, `--light`, `--en` and `--fr` start it that way, to take pictures of it.
void main(List<String> how) => runApp(HakiApp(
  store: DemoStore(), lang: how.contains('--fr') ? 'fr' : how.contains('--en') ? 'en' : null,
  mode: how.contains('--dark') ? ThemeMode.dark : how.contains('--light') ? ThemeMode.light : ThemeMode.system,
));

class HakiApp extends StatefulWidget {
  const HakiApp({super.key, required this.store, this.lang, this.mode = ThemeMode.system});
  final Store store;
  final String? lang;
  final ThemeMode mode;
  @override
  State<HakiApp> createState() => _HakiAppState();
}

class _HakiAppState extends State<HakiApp> {
  late String lang = widget.lang ?? (WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'fr' ? 'fr' : 'en');
  late ThemeMode mode = widget.mode;
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: Words(lang)('app'), debugShowCheckedModeBanner: false, themeMode: mode, themeAnimationDuration: Duration.zero,
    theme: Look.light.theme(Brightness.light), darkTheme: Look.dark.theme(Brightness.dark),
    home: Desk(store: widget.store, words: Words(lang), onLang: () => setState(() => lang = lang == 'fr' ? 'en' : 'fr'), onMode: (dark) => setState(() => mode = dark ? ThemeMode.dark : ThemeMode.light)),
  );
}
