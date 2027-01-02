# The Dev portal app

The Dev portal as an app for Windows and Mac, made with Flutter. It has its own screens and no browser inside.

- `flutter run -d windows` (or `macos`, `linux`) starts it. `--dart-define=DEMO=true` shows made-up people, and `--dart-define=HAKI=http://localhost:3999` talks to another Haki.
- `flutter test` runs the tests. GitHub runs them too, and makes the downloads.
- Haki's side is `src/app-door.js`.

The font is Inter, under the SIL Open Font License in `fonts/OFL.txt`.
