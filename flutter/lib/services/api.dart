// Client de l'API Node.js de Code (code-app/server). Mêmes adresses que l'appli Expo et l'espace admin.
import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../config.dart';
import 'demo_backend.dart';

class ApiError implements Exception {
  final String message;
  final int status;
  const ApiError(this.message, this.status);
  @override
  String toString() => message;
}

abstract class Backend {
  Future<dynamic> call(String method, String path, {Object? body, String? jeton});

  /// Adresse complète d'un fichier servi par le serveur (par exemple une image de rubrique).
  String absolu(String chemin);

  /// Serveur simulé (aperçu), serveur réel, ou aucun.
  static Backend? create() => kDemo ? DemoBackend() : (adresseSure(kApiUrl) ? HttpBackend(kApiUrl) : null);

  /// Seule une adresse https est acceptée : les échanges avec le serveur sont chiffrés.
  /// http est toléré pour les essais sur ordinateur (localhost) seulement.
  static bool adresseSure(String url) =>
      url.startsWith('https://') || RegExp(r'^http://(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?(/|$)').hasMatch(url);
}

class HttpBackend implements Backend {
  final String base;
  final http.Client _client;
  HttpBackend(String url, [http.Client? client])
      : base = url.endsWith('/') ? url.substring(0, url.length - 1) : url,
        _client = client ?? http.Client();

  @override
  String absolu(String chemin) => chemin.startsWith('http') ? chemin : '$base$chemin';

  @override
  Future<dynamic> call(String method, String path, {Object? body, String? jeton}) async {
    final req = http.Request(method, Uri.parse('$base/api$path'))
      ..headers['content-type'] = 'application/json'
      ..headers.addAll(jeton == null ? {} : {'authorization': 'Bearer $jeton'});
    if (body != null) req.body = jsonEncode(body);
    http.Response r;
    try {
      r = await http.Response.fromStream(await _client.send(req).timeout(const Duration(seconds: 15)));
    } catch (_) {
      throw const ApiError('Pas de connexion. Vérifiez votre internet et réessayez.', 0);
    }
    dynamic data;
    try {
      data = r.statusCode == 204 || r.body.isEmpty ? null : jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {
      data = null;
    }
    if (r.statusCode >= 400) throw ApiError(messageErreur(data), r.statusCode);
    return data;
  }
}

const _noms = {'telephone': 'Téléphone', 'motDePasse': 'Mot de passe', 'prenom': 'Prénom', 'nom': 'Nom', 'date': 'Date', 'dateExamen': "Date d'examen", 'boite': 'Boîte', 'duree': 'Durée', 'lieu': 'Lieu'};

String messageErreur(dynamic data) {
  if (data is Map && data['details'] is Map) {
    return (data['details'] as Map).entries.map((e) => '${_noms[e.key] ?? e.key} : ${e.value}').join('. ');
  }
  if (data is Map && data['erreur'] is String) return data['erreur'];
  return 'Une erreur est survenue. Réessayez.';
}
