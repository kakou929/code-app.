// Style jeune et frais : fond blanc, titres bleu vif en police Outfit, vert citron pour l'action, coins très arrondis.
import 'package:material_ui/material_ui.dart';

class K {
  static const bg = Color(0xFFFFFFFF);
  static const card = Color(0xFFF3F6FF);
  static const card2 = Color(0xFFE6ECFF);
  static const line = Color(0xFFDFE5F7);
  static const text = Color(0xFF0B1233);
  static const muted = Color(0xFF545D80);
  static const faint = Color(0xFF8A92B2);
  static const title = Color(0xFF2952FF);
  static const primary = Color(0xFF2952FF);
  static const primaryInk = Color(0xFFFFFFFF);
  static const primarySoft = Color(0x1A2952FF);
  /// Vert citron : boutons d'action, étiquettes, progression.
  static const accent = Color(0xFFC6F24E);
  static const accentInk = Color(0xFF0B1233);
  /// Jaune soleil, en touche (offres).
  static const sun = Color(0xFFFFC83D);
  static const ink = Color(0xFF0B1233);
  static const ok = Color(0xFF0E9F6E);
  static const okSoft = Color(0x1F0E9F6E);
  static const ko = Color(0xFFDC3545);
  static const koSoft = Color(0x1ADC3545);
  static const warn = Color(0xFFC77700);
}

/// Rayons et espacements.
class R {
  static const sm = 14.0, md = 20.0, lg = 28.0, pill = 999.0;
}

class S {
  static const xs = 4.0, sm = 8.0, md = 12.0, lg = 16.0, xl = 24.0, xxl = 32.0;
}

class T {
  static const h1 = TextStyle(fontFamily: 'Outfit', fontSize: 32, fontWeight: FontWeight.w800, color: K.title, letterSpacing: -0.6, height: 1.1);
  static const h2 = TextStyle(fontFamily: 'Outfit', fontSize: 22, fontWeight: FontWeight.w800, color: K.title, height: 1.2);
  static const h3 = TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: K.text, height: 1.3);
  static const body = TextStyle(fontSize: 15, color: K.text, height: 1.45);
  static const small = TextStyle(fontSize: 13, color: K.muted, height: 1.4);
}

ThemeData theme() => ThemeData(
      useMaterial3: true,
      fontFamily: 'Inter',
      scaffoldBackgroundColor: K.bg,
      colorScheme: ColorScheme.fromSeed(seedColor: K.primary, primary: K.primary, surface: K.bg),
      textSelectionTheme: const TextSelectionThemeData(cursorColor: K.primary),
    );

/// 150000 → « 150 000 FCFA »
String fcfa(num n) {
  final s = n.round().toString();
  final b = StringBuffer();
  for (var i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 == 0) b.write('\u202F');
    b.write(s[i]);
  }
  return '$b FCFA';
}
