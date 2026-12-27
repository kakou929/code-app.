// Stockage local (SharedPreferences : téléphone, ou localStorage sur le web).
// Si le stockage est refusé (aperçu dans un cadre protégé), les données restent en mémoire.
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';

class Storage {
  final _memoire = <String, String>{};
  SharedPreferences? _prefs;

  Future<void> init() async {
    try {
      _prefs = await SharedPreferences.getInstance();
    } catch (_) {
      _prefs = null;
    }
  }

  T? lire<T>(String cle) {
    try {
      final brut = _prefs?.getString(cle) ?? _memoire[cle];
      return brut == null ? null : jsonDecode(brut) as T?;
    } catch (_) {
      return null;
    }
  }

  Future<void> ecrire(String cle, Object? valeur) async {
    final brut = jsonEncode(valeur);
    _memoire[cle] = brut;
    try {
      await _prefs?.setString(cle, brut);
    } catch (_) {
      // Données gardées en mémoire pour cette session.
    }
  }
}
