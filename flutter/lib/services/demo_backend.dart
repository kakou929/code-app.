// Serveur simulé pour l'aperçu web (--dart-define=DEMO=true). Il reprend les adresses et les règles
// du vrai serveur (code-app/server/src/app.js) mais garde tout en mémoire. Jamais utilisé dans l'appli publiée.
import 'dart:async';
import 'dart:math';
import '../content.dart';
import 'api.dart';
import '../logic/trajet.dart';
import '../state/app_state.dart' show formulesParDefaut;
import '../logic/calendrier.dart';
import 'demo_moniteur.dart';

class DemoBackend implements Backend {
  final _users = <Map<String, dynamic>>[];
  final _demandes = <Map<String, dynamic>>[];
  final _progressions = <String, dynamic>{};
  final _jetons = <String, String>{};
  final _commandes = <Map<String, dynamic>>[];
  final _promo = <String>{};
  final _messages = <String, List<Map<String, dynamic>>>{};
  final _notifsLues = <String>{};
  final _notifs = <String, List<Map<String, dynamic>>>{};

  /// Simule une notification envoyée depuis l'espace admin à un élève (tests).
  void envoyerNotification(String eleveId, String titre, String message, {String type = 'general'}) =>
      _notifs.putIfAbsent(eleveId, () => []).add({'id': _uid(), 'titre': titre, 'message': message, 'type': type, 'creeLe': _now(), 'lu': false});
  int _recus = 0;
  final _enLigne = <String, Map<String, dynamic>>{};
  final _calendriers = <String, Map<String, dynamic>>{};
  late final _moniteur = DemoMoniteur(_uid, (id, titre, message) => _notifs.putIfAbsent(id, () => []).add({'id': _uid(), 'titre': titre, 'message': message, 'type': 'conduite', 'creeLe': _now(), 'lu': false}));

  static const _formules = {
    'code-conduite': ('Code + conduite', 35000, <int>[]),
    'abcde': ('Catégories A, B, C, D et E', 110000, [50000, 30000, 30000]),
    'ab': ('Catégories A et B', 85000, <int>[]),
    'a': ('Catégorie A', 65000, <int>[]),
  };

  Map<String, dynamic> _vue(Map<String, dynamic> c) {
    final v = c['versements'] as List;
    final paye = v.fold<int>(0, (s, x) => s + (x['montant'] as int));
    final ech = c['echeancier'] as List<int>;
    final total = c['total'] as int;
    final prochain = paye >= total ? 0 : (v.length < ech.length ? ech[v.length] : total - paye);
    return {...c, 'paye': paye, 'reste': total - paye, 'prochain': prochain, 'statut': paye >= total ? 'payee' : paye > 0 ? 'en_cours' : 'en_attente'};
  }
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
    _moniteur.installer(_users);
    final mon = _moniteur.traiter(method, path, b, me);
    if (mon != null) return mon;
    final seg = path.split('/');
    final key = '$method ${seg.length > 4 && seg[1] == 'moi' && (seg[2] == 'demandes' || seg[2] == 'commandes') ? '/moi/${seg[2]}/:id/${seg[4]}' : seg.length == 4 && seg[2] == 'paiements-en-ligne' ? '/moi/paiements-en-ligne' : path}';
    switch (key) {
      case 'POST /promo/inscriptions':
        final t = '${b['telephone'] ?? ''}'.replaceAll(RegExp(r'\D'), '');
        if ('${b['prenom'] ?? ''}'.trim().isEmpty || '${b['nom'] ?? ''}'.trim().isEmpty || '${b['commune'] ?? ''}'.trim().isEmpty) throw const ApiError('Prénom, nom et commune sont obligatoires.', 400);
        if (t.length != 10) throw const ApiError('Numéro attendu sur 10 chiffres, par exemple 07 00 00 00 00.', 400);
        if (_promo.contains(t) || (me != null && _promo.contains('compte:${me['id']}'))) throw const ApiError('Vous êtes déjà inscrit à la promotion. Nous allons vous rappeler.', 409);
        _promo.add(t);
        if (me != null) _promo.add('compte:${me['id']}');
        return {'id': 'p${_promo.length}', 'statut': 'a_rappeler', 'prix': 35000};
      case 'GET /moi/promo':
        if (me == null) throw const ApiError('Connectez-vous.', 401);
        final t = '${me['telephone'] ?? ''}'.replaceAll(RegExp(r'\D'), '');
        final dedans = _promo.contains('compte:${me['id']}') || _promo.contains(t.length > 10 ? t.substring(t.length - 10) : t);
        return dedans ? {'inscrit': true, 'statut': 'a_rappeler'} : {'inscrit': false};
      case 'GET /cours':
        // Aperçu : les cours livrés avec l'appli (ceux de l'espace admin n'existent que sur le vrai serveur).
        return {'cours': <dynamic>[], 'majLe': null};
      case 'GET /achats/config':
        // Aperçu : pas d'achats intégrés (ils n'existent que dans l'appli installée depuis un store).
        return {'produit': 'acces_code', 'google': false, 'apple': false};
      case 'GET /config':
        return {'telephoneAide': '2250788005332', 'emailAide': '', 'lienPaiement': '', 'prixFormule': 35000,
          // Aperçu : numéros d'exemple ; les vrais numéros marchands se règlent dans l'espace admin.
          'paiement': {'wave': {'numero': '0700000000', 'lien': ''}, 'orange': {'numero': '0700000001'}},
          'paiementAuto': {'wave': true, 'orange': true},
          // Aperçu : bannière d'exemple, pour voir sa place en haut des rubriques.
          'banniere': {'active': true, 'texte': 'Votre publicité ici : contactez Mondial Code | Le code de la route est gratuit pour tous', 'lien': ''},
          'formules': [
          for (final e in _formules.entries) {'id': e.key, 'nom': e.value.$1, 'prix': e.value.$2, 'versements': e.value.$3, 'details': [for (final f in formulesParDefaut) if (f.id == e.key) ...f.details]},
        ]};
      case 'GET /images':
        return <String, dynamic>{};
      case 'GET /affiches':
        // Aperçu : une offre lancée, pour voir sa place sur l'accueil.
        return [
          {'id': 'demo-promo', 'titre': 'Permis B à 35 000 F', 'texte': "Code et conduite, jusqu'au 31 janvier.", 'action': 'promo', 'image': null},
          {'id': 'demo-moto', 'titre': 'Permis moto : -20 %', 'texte': 'Pour les 20 premiers inscrits.', 'action': 'formules', 'image': null},
        ];
      case 'GET /auto-ecoles':
        return [for (final a in Content.i.autoEcolesExemple) a.toJson()];
      case 'POST /auth/inscription':
        final t = _tel(b['telephone']);
        if ('${b['prenom'] ?? ''}'.trim().isEmpty || '${b['nom'] ?? ''}'.trim().isEmpty) throw const ApiError('Prénom et nom requis.', 400);
        if (t.length != 10) throw const ApiError('Téléphone : numéro ivoirien à 10 chiffres attendu', 400);
        if ('${b['motDePasse'] ?? ''}'.length < 8) throw const ApiError('Mot de passe : 8 caractères au moins', 400);
        if (_users.any((u) => u['telephone'] == t)) throw const ApiError('Un compte existe déjà avec ce numéro. Connectez-vous.', 409);
        final u = {'id': _uid(), 'role': 'eleve', 'prenom': '${b['prenom']}'.trim(), 'nom': '${b['nom']}'.trim(), 'telephone': t,
          'categorie': b['categorie'] ?? 'B', 'autoEcoleId': null, 'dateExamen': null, 'creeLe': _now(), 'acces': false, 'mdp': b['motDePasse']};
        _users.add(u);
        _notifs.putIfAbsent(u['id'] as String, () => []).add({'id': _uid(), 'titre': 'Bienvenue sur Mondial Code, ${u['prenom']} !', 'message': "Ton compte est prêt. Après ta visite médicale, renseigne sa date dans « Mon calendrier » : nous calculons tes dates d'examen et t'envoyons chaque jour ton programme pour réussir le code puis la conduite.", 'type': 'bienvenue', 'creeLe': _now(), 'lu': false});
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
      case 'POST /moi/commandes':
        final u = need();
        final f = _formules[b['formuleId']] ?? (throw const ApiError('Formule inconnue.', 400));
        if (b['mode'] == '3x' && f.$3.isEmpty) throw const ApiError('Paiement en 3 fois non proposé pour cette formule.', 400);
        _commandes.removeWhere((c) => c['eleveId'] == u['id'] && (c['versements'] as List).isEmpty);
        final c = <String, dynamic>{'id': _uid(), 'eleveId': u['id'], 'formuleId': b['formuleId'], 'formule': f.$1, 'total': f.$2, 'mode': b['mode'],
          'echeancier': b['mode'] == '3x' ? f.$3 : [f.$2], 'versements': <Map<String, dynamic>>[], 'creeLe': _now()};
        _commandes.add(c);
        return _vue(c);
      case 'GET /moi/paiements':
        final u = need();
        return {'acces': u['acces'] == true, 'commandes': [for (final c in _commandes.where((c) => c['eleveId'] == u['id']).toList().reversed) _vue(c)]};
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
          if (vehicule && b['depart'] is Map && b['arrivee'] is Map) ...() {
            final km = distanceKm(Point.fromJson(Map<String, dynamic>.from(b['depart'])), Point.fromJson(Map<String, dynamic>.from(b['arrivee'])));
            return {'depart': b['depart'], 'arrivee': b['arrivee'], 'distanceKm': km, 'prixTrajet': prixTrajet(km, priseEnCharge: 1000, parKm: 300)};
          }(),
          'statut': 'nouvelle', 'reponse': '', 'creeLe': _now(), 'majLe': _now()};
        _demandes.add(d);
        // Aperçu seulement : l'auto-école d'exemple « répond » au bout de 20 secondes, pour montrer le suivi.
        Timer(const Duration(seconds: 20), () {
          if (d['statut'] == 'nouvelle') {
            d['statut'] = 'confirmee';
            d['reponse'] = 'Rendez-vous confirmé (réponse de démonstration).';
            d['moniteur'] = {'prenom': 'Moniteur', 'nom': 'Exemple 1'};
            if (vehicule) d['vehicule'] = {'marque': 'Toyota', 'modele': 'Yaris', 'immatriculation': 'EXEMPLE-01'};
            d['confirmeLe'] = DateTime.now().millisecondsSinceEpoch;
          }
        });
        return Map.of(d);
      case 'GET /moi/demandes/:id/suivi':
        final u = need();
        final d = _demandes.where((x) => x['id'] == seg[3] && x['eleveId'] == u['id']).firstOrNull ?? (throw const ApiError('Commande introuvable.', 404));
        Map<String, dynamic>? pos;
        // Aperçu seulement : après la confirmation, le véhicule part à 2,5 km et rejoint le départ en 90 secondes.
        if (d['statut'] == 'confirmee' && d['depart'] is Map && d['confirmeLe'] is int) {
          final dep = Point.fromJson(Map<String, dynamic>.from(d['depart']));
          final t = ((DateTime.now().millisecondsSinceEpoch - (d['confirmeLe'] as int)) / 90000).clamp(0.0, 1.0);
          pos = {...entre(Point(dep.lat + 0.016, dep.lng + 0.014), dep, t).toJson(), 'le': _now()};
        }
        return {'statut': d['statut'], 'depart': d['depart'], 'arrivee': d['arrivee'], 'position': pos, 'reponse': d['reponse']};
      case 'GET /contenu/questions':
        // Aperçu : on garde les questions livrées avec l'appli.
        return {'questions': [], 'series': []};
      case 'GET /moi/notifications':
        final u = need();
        return [
          for (final n in (_notifs[u['id']] ?? const <Map<String, dynamic>>[]).reversed) Map.of(n),
          {'id': 'bienvenue', 'titre': 'Bienvenue sur Mondial Code', 'message': "Commencez par les cours du code, puis faites un examen blanc. (Notification de démonstration.)", 'type': 'general', 'creeLe': u['creeLe'] ?? _now(), 'lu': _notifsLues.contains(u['id'])},
        ];
      case 'POST /moi/notifications/lues':
        final u = need();
        _notifsLues.add(u['id']);
        for (final n in _notifs[u['id']] ?? const <Map<String, dynamic>>[]) {
          n['lu'] = true;
        }
        return {'ok': true};
      case 'GET /moi/calendrier':
        final u = need();
        return CalEtat.fromJson(Map<String, dynamic>.from(_calendriers[u['id']] ?? const {})).toJsonComplet();
      case 'PUT /moi/calendrier':
        final u = need();
        for (final k in ['visite', 'code', 'conduite']) {
          final v = b[k];
          if (v != null && !RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch('$v')) throw const ApiError('Date attendue au format AAAA-MM-JJ', 400);
        }
        final avant = CalEtat.fromJson(Map<String, dynamic>.from(_calendriers[u['id']] ?? const {}));
        final c = avant.avec(visite: b['visite'], code: b['code'], conduite: b['conduite']);
        _calendriers[u['id'] as String] = c.toJson();
        String fr(String? j) => j == null ? '' : '${j.substring(8, 10)}/${j.substring(5, 7)}/${j.substring(0, 4)}';
        final txt = [if (c.visite != null) 'visite médicale le ${fr(c.visite)}', if (c.code != null) 'code le ${fr(c.code)}', if (c.conduite != null) 'conduite le ${fr(c.conduite)}'].join(', ');
        _notifs.putIfAbsent(u['id'] as String, () => []).add({'id': _uid(), 'titre': 'Tes dates sont à jour', 'message': 'Ton calendrier est enregistré : $txt. Tu recevras ton programme chaque jour.', 'type': 'calendrier', 'creeLe': _now(), 'lu': false});
        if (c.phase == 'code' || c.phase == 'conduite') {
          _notifs[u['id'] as String]!.add({'id': _uid(), 'titre': c.titre, 'message': 'Ton programme du jour est prêt : 15 panneaux à revoir et 3 cours toutes les 4 heures.', 'type': 'programme', 'creeLe': _now(), 'lu': false});
        }
        return c.toJsonComplet();
      case 'GET /moi/notes':
        need();
        return [
          {'id': 'n1', 'note': 14, 'domaine': 'conduite', 'commentaire': 'Bonne maîtrise du volant. Regardez plus souvent les rétroviseurs. (Note de démonstration.)', 'le': _now(), 'parNom': 'Moniteur Exemple 1'},
          {'id': 'n2', 'note': 11.5, 'domaine': 'manoeuvres', 'commentaire': 'Le créneau est encore hésitant : entraînez-vous à reculer lentement.', 'le': _now(), 'parNom': 'Monitrice Exemple 2'},
          {'id': 'n3', 'note': 16, 'domaine': 'code', 'commentaire': 'Très bon examen blanc.', 'le': _now(), 'parNom': 'Équipe Mondial Code'},
        ];
      case 'POST /moi/commandes/:id/payer':
        final u = need();
        final c = _commandes.where((x) => x['id'] == seg[3] && x['eleveId'] == u['id']).firstOrNull ?? (throw const ApiError('Formule introuvable.', 404));
        final montant = _vue(c)['prochain'] as int;
        if (montant <= 0) throw const ApiError('Cette formule est déjà payée.', 409);
        final ref = 'MC${DateTime.now().millisecondsSinceEpoch.toRadixString(36).toUpperCase()}';
        final p = <String, dynamic>{'ref': ref, 'moyen': b['moyen'], 'montant': montant, 'statut': 'en_attente'};
        _enLigne[ref] = p;
        // Aperçu seulement : pas de vraie page de paiement, le paiement est « confirmé » au bout de 6 secondes.
        Timer(const Duration(seconds: 6), () {
          if (p['statut'] != 'en_attente') return;
          _recus++;
          final moyen = b['moyen'] == 'orange' ? 'Orange Money' : 'Wave';
          final v = {'recu': 'MC-${DateTime.now().year}-${_recus.toString().padLeft(5, '0')}', 'montant': montant, 'moyen': moyen, 'reference': ref, 'le': _now()};
          (c['versements'] as List).add(v);
          p['statut'] = 'paye';
          p['recu'] = v['recu'];
          u['acces'] = true;
          final reste = _vue(c)['reste'] as int;
          String f(num n) => '${n.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ' ')} F';
          _notifs.putIfAbsent(u['id'], () => []).add({'id': _uid(), 'titre': 'Paiement reçu', 'message': 'Nous avons bien reçu ${f(montant)} ($moyen). Reçu ${v['recu']}. ${reste > 0 ? 'Reste à payer : ${f(reste)}.' : 'Votre formule est entièrement payée.'}', 'type': 'paiement', 'creeLe': _now(), 'lu': false});
        });
        return {...p, 'url': ''};
      case 'POST /moi/commandes/:id/declarations':
        final u = need();
        final c = _commandes.where((x) => x['id'] == seg[3] && x['eleveId'] == u['id']).firstOrNull ?? (throw const ApiError('Formule introuvable.', 404));
        final ref = '${b['reference'] ?? ''}'.trim();
        if (ref.length < 4) throw const ApiError('Référence : requis', 400);
        final d = <String, dynamic>{'id': _uid(), 'moyen': b['moyen'] == 'orange' ? 'Orange Money' : 'Wave', 'montant': b['montant'], 'reference': ref, 'le': _now(), 'statut': 'a_verifier'};
        (c['declarations'] ??= <Map<String, dynamic>>[]).add(d);
        // Aperçu seulement : l'équipe « vérifie » le paiement au bout de 12 secondes.
        Timer(const Duration(seconds: 12), () {
          if (d['statut'] != 'a_verifier') return;
          d['statut'] = 'validee';
          _recus++;
          final v = {'recu': 'MC-${DateTime.now().year}-${_recus.toString().padLeft(5, '0')}', 'montant': d['montant'], 'moyen': d['moyen'], 'reference': ref, 'le': _now()};
          (c['versements'] as List).add(v);
          d['recu'] = v['recu'];
          u['acces'] = true;
          final reste = _vue(c)['reste'] as int;
          String f(num n) => '${n.toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ' ')} F';
          _notifs.putIfAbsent(u['id'], () => []).add({'id': _uid(), 'titre': 'Paiement reçu', 'message': 'Nous avons bien reçu ${f(d['montant'] as num)} (${d['moyen']}). Reçu ${v['recu']}. ${reste > 0 ? 'Reste à payer : ${f(reste)}.' : 'Votre formule est entièrement payée.'}', 'type': 'paiement', 'creeLe': _now(), 'lu': false});
        });
        return Map.of(d);
      case 'GET /moi/paiements-en-ligne':
        need();
        return Map.of(_enLigne[seg.length > 3 ? seg[3] : ''] ?? (throw const ApiError('Paiement introuvable.', 404)));
      case 'GET /moi/messages':
        return [for (final m in _messages[need()['id']] ?? const <Map<String, dynamic>>[]) Map.of(m)];
      case 'POST /moi/messages':
        final u = need();
        final t = '${b['texte'] ?? ''}'.trim();
        if (t.isEmpty) throw const ApiError('Message : requis', 400);
        final l = _messages.putIfAbsent(u['id'], () => []);
        final m = {'id': _uid(), 'de': 'eleve', 'texte': t, 'creeLe': _now(), 'lu': false};
        l.add(m);
        // Aperçu seulement : l'équipe « répond » au bout de 8 secondes.
        Timer(const Duration(seconds: 8), () => l.add({'id': _uid(), 'de': 'equipe', 'parNom': "Équipe Mondial Code", 'texte': "Merci pour votre message, nous vous répondons très vite. (Réponse de démonstration.)", 'creeLe': _now(), 'lu': false}));
        return Map.of(m);
      case 'POST /moi/messages/lus':
        for (final m in _messages[need()['id']] ?? const <Map<String, dynamic>>[]) {
          if (m['de'] == 'equipe') m['lu'] = true;
        }
        return {'ok': true};
      case 'GET /moi/attestations':
        need();
        return [];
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
