// Lecture à voix haute (voix du téléphone, en français) : utilisée pour l'examen blanc.
import 'package:flutter/foundation.dart';
import 'package:flutter_tts/flutter_tts.dart';
import 'rappels.dart';

class Lecture {
  static FlutterTts? _tts;

  static bool get disponible => !Rappels.enTest;

  static Future<FlutterTts> _moteur() async {
    if (_tts != null) return _tts!;
    final t = FlutterTts();
    await t.setLanguage('fr-FR');
    await t.setSpeechRate(kIsWeb ? 0.95 : 0.47);
    await t.setPitch(1.0);
    _tts = t;
    return t;
  }

  /// Lit [texte] en coupant la lecture en cours.
  static Future<void> lire(String texte) async {
    if (!disponible) return;
    try {
      final t = await _moteur();
      await t.stop();
      await t.speak(texte);
    } catch (_) {
      // Pas de voix française sur ce téléphone : l'examen continue sans le son.
    }
  }

  static Future<void> arreter() async {
    if (!disponible || _tts == null) return;
    try {
      await _tts!.stop();
    } catch (_) {}
  }

  /// Lecture des panneaux : l'élève peut la couper, le choix vaut tant que l'appli est ouverte.
  static bool panneauxVoix = true;

  /// Texte lu pour un panneau : son nom, ce qu'il veut dire, ce que je fais.
  static String panneau(String nom, String texte, String? faire) =>
      ['$nom.', 'Ce que ça veut dire : $texte', if (faire != null) 'Ce que je fais : $faire'].join(' ');

  /// Texte lu pour une question : la question puis les réponses avec leur lettre.
  static String question(int numero, String q, List<String> choix) {
    const lettres = 'ABCDEFGH';
    return ['Question $numero.', q, for (var k = 0; k < choix.length; k++) 'Réponse ${lettres[k]} : ${choix[k]}.'].join(' ');
  }
}
