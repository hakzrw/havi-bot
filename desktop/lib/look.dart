// The colors and small shapes of the app. Nothing here blurs or moves by itself, so it stays light on an old computer.
import 'package:material_ui/material_ui.dart';
import 'package:path_parsing/path_parsing.dart';

class Look extends ThemeExtension<Look> {
  const Look({
    required this.page, required this.panel, required this.ink, required this.soft, required this.line, required this.tint,
    required this.field, required this.bubble, required this.mine, required this.accent, required this.onAccent,
    required this.good, required this.busy, required this.rest, required this.off, required this.sky,
  });
  final Color page, panel, ink, soft, line, tint, field, bubble, mine, accent, onAccent, good, busy, rest, off, sky;

  static const dark = Look(
    page: Color(0xff0b0d26), panel: Color(0xff171a42), ink: Color(0xfff6f2ff), soft: Color(0xffb9b6da), line: Color(0x1cffffff), tint: Color(0x1fffffff),
    field: Color(0x17ffffff), bubble: Color(0xff272b5c), mine: Color(0xff6a3fe6), accent: Color(0xffffd27a), onAccent: Color(0xff1b1233),
    good: Color(0xff6ee7a8), busy: Color(0xffff97a2), rest: Color(0xffffb84d), off: Color(0xff9a96bd), sky: Color(0xffa9d2ff),
  );
  static const light = Look(
    page: Color(0xffe9e6f6), panel: Color(0xfffcfcff), ink: Color(0xff15112b), soft: Color(0xff575070), line: Color(0x1f15112b), tint: Color(0x1f6d3df0),
    field: Color(0x0d15112b), bubble: Color(0xffebe8f8), mine: Color(0xff5b2fd0), accent: Color(0xff5b2fd0), onAccent: Color(0xffffffff),
    good: Color(0xff14703d), busy: Color(0xffb01c2a), rest: Color(0xff855000), off: Color(0xff6b6685), sky: Color(0xff1f5fa8),
  );
  static Look of(BuildContext context) => Theme.of(context).extension<Look>()!;

  ThemeData theme(Brightness brightness) => ThemeData(
    brightness: brightness, fontFamily: 'Inter', scaffoldBackgroundColor: page, splashFactory: NoSplash.splashFactory,
    colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xff7c4dff), brightness: brightness, surface: panel, onSurface: ink, primary: accent, onPrimary: onAccent),
    textTheme: const TextTheme(bodyMedium: TextStyle(fontSize: 14, height: 1.45, letterSpacing: 0), bodyLarge: TextStyle(letterSpacing: 0), labelLarge: TextStyle(letterSpacing: 0)).apply(bodyColor: ink, displayColor: ink, fontFamily: 'Inter'),
    textSelectionTheme: TextSelectionThemeData(cursorColor: accent, selectionColor: accent.withValues(alpha: .35)),
    tooltipTheme: const TooltipThemeData(waitDuration: Duration(milliseconds: 500)),
    extensions: [this],
  );

  @override
  Look copyWith() => this;
  @override
  Look lerp(Look? other, double t) => t < .5 ? this : other ?? this;
}

// The same line icons as on the website.
const _icons = {
  'tickets': 'M4 7h16v3.5a1.5 1.5 0 000 3V17H4v-3.5a1.5 1.5 0 000-3zM14 7v10',
  'chat': 'M4 5h12v9H9l-3 3v-3H4zM18 9h2v9h-2v3l-3-3h-4v-2',
  'bell': 'M6 16v-5a6 6 0 0112 0v5l1.5 2h-15zM10 20.5h4',
  'send': 'M4 12l16-8-5 16-3-7z',
  'replies': 'M4 5h16v11h-9l-4 4v-4H4zM9 10.5h6M12 7.5v6',
  'search': 'M11 4a7 7 0 100 14 7 7 0 000-14zM16 16l5 5',
  'close': 'M6 6l12 12M18 6L6 18',
  'lock': 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3',
  'back': 'M15 6l-6 6 6 6',
  'down': 'M6 9l6 6 6-6',
  'team': 'M9 11a3 3 0 100-6 3 3 0 000 6zM3 19a6 6 0 0112 0M16 5.5a3 3 0 010 5M18 14a6 6 0 013 5',
  'check': 'M5 12.5l4.5 4.5L19 7.5',
};

class Ic extends StatelessWidget {
  const Ic(this.name, {super.key, this.size = 20, this.color});
  final String name;
  final double size;
  final Color? color;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _Stroke(_icons[name]!, color ?? DefaultTextStyle.of(context).style.color ?? Look.of(context).ink));
}

class _ToPath extends PathProxy {
  final path = Path();
  @override
  void close() => path.close();
  @override
  void cubicTo(double x1, double y1, double x2, double y2, double x3, double y3) => path.cubicTo(x1, y1, x2, y2, x3, y3);
  @override
  void lineTo(double x, double y) => path.lineTo(x, y);
  @override
  void moveTo(double x, double y) => path.moveTo(x, y);
}

final _made = <String, Path>{};
Path _pathOf(String text) => _made.putIfAbsent(text, () { final proxy = _ToPath(); writeSvgPathDataToPath(text, proxy); return proxy.path; });

class _Stroke extends CustomPainter {
  _Stroke(this.text, this.color);
  final String text;
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    canvas.drawPath(_pathOf(text), Paint()..color = color..style = PaintingStyle.stroke..strokeWidth = 1.7..strokeCap = StrokeCap.round..strokeJoin = StrokeJoin.round);
  }
  @override
  bool shouldRepaint(_Stroke old) => old.text != text || old.color != color;
}

// Haki's lighthouse.
class Logo extends StatelessWidget {
  const Logo({super.key, this.size = 32});
  final double size;
  @override
  Widget build(BuildContext context) => CustomPaint(size: Size.square(size), painter: _Logo());
}

class _Logo extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 32);
    canvas.drawRRect(RRect.fromRectAndRadius(const Rect.fromLTWH(0, 0, 32, 32), const Radius.circular(8)), Paint()..color = const Color(0xff7c4dff));
    for (final (shape, color) in [('M13 12h6l2 15H11z', 0xffffffff), ('M12.4 17h7.2l.5 4h-8.2z', 0xffc4b5fd), ('M12 11V8l4-4 4 4v3z', 0xffffd27a)]) {
      canvas.drawPath(_pathOf(shape), Paint()..color = Color(color));
    }
  }
  @override
  bool shouldRepaint(_Logo old) => false;
}
