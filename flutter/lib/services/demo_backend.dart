// Serveur simulé pour l'aperçu web (--dart-define=DEMO=true). Il reprend les adresses et les règles
// du vrai serveur (code-app/server/src/app.js) mais garde tout en mémoire. Jamais utilisé dans l'appli publiée.
import 'dart:async';
import 'dart:math';
import '../content.dart';
import 'api.dart';

class DemoBackend implements Backend {
  final _users = <Map<String, dynamic>>[];
  final _demandes = <Map<String, dynamic>>[];
  final _progressions = <String, dynamic>{};
  final _jetons = <String, String>{};
  final _rnd = Random();

  String _uid() => List.generate(16, (_) => 'abcdefghijklmnopqrstuvwxyz0123456789'[_rnd.nextInt(36)]).join();
  String _now() => DateTime.now().toUtc().toIso8601String();
  String _tel(Object? v) {
    final d = '${v ?? ''}'.replaceAll(RegExp(r'\D'), '');
    return d.length == 13 && d.startsWith('225') ? d.substring(3) : d;
  }

  Map<String, dynamic> _pub(Map<String, dynamic> u) => Map.of(u)..remove('mdp');

  @override
  String absolu(String chemin) => chemin;

  @override
  Future<dynamic> call(String method, String path, {Object? body, String? jeton}) async {
    await Future<void>.delayed(const Duration(milliseconds: 250));
    final b = (body as Map<String, dynamic>?) ?? {};
    final me = jeton == null ? null : _users.where((u) => u['id'] == _jetons[jeton]).firstOrNull;
    Map<String, dynamic> need() => me ?? (throw const ApiError('Connexion requise.', 401));
    final seg = path.split('/');
    final key = '$method ${seg.length > 3 && seg[1] == 'moi' && seg[2] == 'demandes' ? '/moi/demandes/:id/${seg[4]}' : path}';
    switch (key) {
      case 'GET /config':
        return {'telephoneAide': '', 'emailAide': '', 'lienPaiement': '', 'prixFormule': 35000};
      case 'GET /images':
        return <String, dynamic>{};
      case 'GET /auto-ecoles':
        return [for (final a in Content.i.autoEcolesExemple) a.toJson()];
      case 'POST /auth/inscription':
        final t = _tel(b['telephone']);
        if ('${b['prenom'] ?? ''}'.trim().isEmpty || '${b['nom'] ?? ''}'.trim().isEmpty) throw const ApiError('Prénom et nom requis.', 400);
        if (t.length != 10) throw const ApiError('Téléphone : numéro ivoirien à 10 chiffres attendu', 400);
        if ('${b['motDePasse'] ?? ''}'.length < 8) throw const ApiError('Mot de passe : 8 caractères au moins', 400);
        if (_users.any((u) => u['telephone'] == t)) throw const ApiError('Un compte existe déjà avec ce numéro. Connectez-vous.', 409);
        final u = {'id': _uid(), 'role': 'eleve', 'prenom': '${b['prenom']}'.trim(), 'nom': '${b['nom']}'.trim(), 'telephone': t,
          'categorie': b['categorie'] ?? 'B', 'autoEcoleId': null, 'dateExamen': null, 'creeLe': _now(), 'mdp': b['motDePasse']};
        _users.add(u);
        final j = _uid();
        _jetons[j] = u['id'] as String;
        return {'jeton': j, 'utilisateur': _pub(u)};
      case 'POST /auth/connexion':
        final u = _users.where((x) => x['telephone'] == _tel(b['telephone']) && x['mdp'] == b['motDePasse']).firstOrNull;
        if (u == null) throw const ApiError("Numéro ou mot de passe incorrect. (Dans l'aperçu, les comptes sont effacés quand on ferme la page.)", 401);
        final j = _uid();
        _jetons[j] = u['id'] as String;
        return {'jeton': j, 'utilisateur': _pub(u)};
      case 'GET /moi':
        return _pub(need());
      case 'PATCH /moi':
        final u = need();
        for (final k in ['prenom', 'nom', 'categorie', 'autoEcoleId', 'dateExamen']) {
          if (b.containsKey(k)) u[k] = b[k];
        }
        return _pub(u);
      case 'DELETE /moi':
        final u = need();
        _users.remove(u);
        _demandes.removeWhere((d) => d['eleveId'] == u['id']);
        _progressions.remove(u['id']);
        return null;
      case 'GET /moi/progression':
        return _progressions[need()['id']];
      case 'PUT /moi/progression':
        final p = {...b, 'majLe': _now()};
        _progressions[need()['id']] = p;
        return {'majLe': p['majLe']};
      case 'GET /moi/demandes':
        final u = need();
        return _demandes.where((d) => d['eleveId'] == u['id']).toList()..sort((x, y) => '${y['creeLe']}'.compareTo('${x['creeLe']}'));
      case 'POST /moi/demandes':
        final u = need();
        final vehicule = b['type'] == 'vehicule';
        if (vehicule && (b['boite'] == null || b['duree'] == null)) throw const ApiError('Boîte : requis. Durée : requis', 400);
        final d = <String, dynamic>{'id': _uid(), 'eleveId': u['id'], 'type': b['type'], 'autoEcoleId': b['autoEcoleId'], 'offreId': b['offreId'],
          'date': b['date'], 'creneau': b['creneau'], 'message': b['message'] ?? '',
          if (vehicule) ...{'boite': b['boite'], 'duree': b['duree'], 'lieu': b['lieu'] ?? ''},
          'statut': 'nouvelle', 'reponse': '', 'creeLe': _now(), 'majLe': _now()};
        _demandes.add(d);
        // Aperçu seulement : l'auto-école d'exemple « répond » au bout de 20 secondes, pour montrer le suivi.
        Timer(const Duration(seconds: 20), () {
          if (d['statut'] == 'nouvelle') {
            d['statut'] = 'confirmee';
            d['reponse'] = 'Rendez-vous confirmé (réponse de démonstration).';
          }
        });
        return Map.of(d);
      case 'POST /moi/demandes/:id/annuler':
        final u = need();
        final d = _demandes.where((x) => x['id'] == seg[3] && x['eleveId'] == u['id']).firstOrNull;
        if (d == null) throw const ApiError('Demande introuvable.', 404);
        d['statut'] = 'annulee';
        return Map.of(d);
    }
    throw const ApiError('Adresse inconnue.', 404);
  }
}
