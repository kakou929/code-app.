// Stockage local (SharedPreferences : téléphone, ou localStorage sur le web).
// La session (jeton de connexion) est gardée à part, chiffrée par le téléphone :
// Keystore sur Android, trousseau sur iPhone. Elle n'est donc pas lisible par une autre appli
// ni copiée dans les sauvegardes.
// Si le stockage est refusé (aperçu dans un cadre protégé), les données restent en mémoire.
import 'dart:convert';
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config.dart';

/// Clés gardées dans le stockage chiffré du téléphone.
const clesSecretes = {'code.session'};

class Storage {
  /// L'appli Mondial Moniteur garde ses données à part (sur le web, les deux applis partagent la même adresse).
  static String _k(String cle) => kAppliMoniteur ? 'moniteur.$cle' : cle;
  final _memoire = <String, String>{};
  SharedPreferences? _prefs;
  FlutterSecureStorage? _coffre;

  static bool get _coffreDispo => !kIsWeb && (Platform.isAndroid || Platform.isIOS);

  Future<void> init() async {
    try {
      _prefs = await SharedPreferences.getInstance();
    } catch (_) {
      _prefs = null;
    }
    if (_coffreDispo) {
      _coffre = const FlutterSecureStorage(iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device));
      for (final cle in clesSecretes) {
        try {
          final v = await _coffre!.read(key: _k(cle));
          if (v != null) _memoire[cle] = v;
          // Ancienne version : la session était dans le stockage simple ; on la déplace.
          final ancien = _prefs?.getString(_k(cle));
          if (ancien != null) {
            if (v == null) {
              _memoire[cle] = ancien;
              await _coffre!.write(key: _k(cle), value: ancien);
            }
            await _prefs?.remove(_k(cle));
          }
        } catch (_) {
          // Coffre indisponible : la session reste en mémoire et l'élève se reconnecte au prochain lancement.
        }
      }
    }
  }

  T? lire<T>(String cle) {
    try {
      final brut = (_coffre != null && clesSecretes.contains(cle)) ? _memoire[cle] : (_prefs?.getString(_k(cle)) ?? _memoire[cle]);
      return brut == null ? null : jsonDecode(brut) as T?;
    } catch (_) {
      return null;
    }
  }

  Future<void> ecrire(String cle, Object? valeur) async {
    final brut = jsonEncode(valeur);
    _memoire[cle] = brut;
    try {
      if (_coffre != null && clesSecretes.contains(cle)) {
        if (valeur == null) {
          await _coffre!.delete(key: _k(cle));
        } else {
          await _coffre!.write(key: _k(cle), value: brut);
        }
      } else {
        await _prefs?.setString(_k(cle), brut);
      }
    } catch (_) {
      // Données gardées en mémoire pour cette session.
    }
  }
}
