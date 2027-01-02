// Espace moniteur et réservation par numéro, pour l'aperçu web seulement (reprend server/src/espace-moniteur.js).
import '../moniteur/espace.dart' show isoDuJour;
import 'api.dart';

typedef JMon = Map<String, dynamic>;

class DemoMoniteur {
  DemoMoniteur(this._uid, this._notifier);
  final String Function() _uid;
  final void Function(String eleveId, String titre, String message) _notifier;
  bool _pret = false;
  static const numero = '48210';
  static const telephone = '0700000009';
  static const motDePasse = 'moniteur2027';
  final _moniteur = <String, dynamic>{'id': 'mon-demo', 'prenom': 'Ibrahim', 'nom': 'Koné', 'numero': numero, 'telephone': telephone, 'autoEcole': {'nom': 'Mondiale Auto-École', 'commune': 'Yopougon'}, 'documents': {'permis': true, 'carte': true}};
  final _dispo = <JMon>[
    for (var j = 1; j <= 6; j++) ...[{'jour': j, 'debut': '08:00', 'fin': '12:00'}, if (j < 6) {'jour': j, 'debut': '14:00', 'fin': '17:00'}],
  ];
  final _lecons = <JMon>[];
  final _eleves = <String, JMon>{};
  final _commentaires = <String, List<JMon>>{};
  final _prets = <String>{};

  /// Ajoute le compte moniteur de démonstration et quelques leçons, une seule fois.
  void installer(List<JMon> users) {
    if (_pret) return;
    _pret = true;
    users.add({'id': 'u-mon-demo', 'role': 'moniteur', 'prenom': 'Ibrahim', 'nom': 'Koné', 'telephone': telephone, 'mdp': motDePasse, 'moniteurId': 'mon-demo', 'aChanger': false});
    final j = DateTime.now();
    String d(int n) => isoDuJour(j.add(Duration(days: n)));
    _eleves['e1'] = {'id': 'e1', 'prenom': 'Awa', 'nom': 'Traoré', 'telephone': '0102030405', 'categorie': 'B', 'preparation': 72, 'examens': 4};
    _eleves['e2'] = {'id': 'e2', 'prenom': 'Yao', 'nom': 'Kouassi', 'telephone': '0506070809', 'categorie': 'B', 'preparation': 45, 'examens': 1};
    _lecons.addAll([
      {'id': _uid(), 'eleveId': 'e1', 'date': d(0), 'heure': '09:00', 'duree': 60, 'statut': 'acceptee', 'lieu': 'Yopougon, devant la pharmacie Sainte-Rita', 'prix': 5000},
      {'id': _uid(), 'eleveId': 'e2', 'date': d(0), 'heure': '15:00', 'duree': 60, 'statut': 'acceptee', 'lieu': 'Siporex, carrefour', 'prix': 5000},
      {'id': _uid(), 'eleveId': 'e2', 'date': d(2), 'heure': '10:00', 'duree': 60, 'statut': 'demandee', 'lieu': 'Siporex, carrefour', 'prix': 5000},
      for (var i = 1; i <= 6; i++) {'id': _uid(), 'eleveId': i.isEven ? 'e1' : 'e2', 'date': d(-i * 2), 'heure': '08:00', 'duree': 60, 'statut': 'faite', 'prix': 5000, if (i < 3) 'avis': {'note': 5, 'texte': i == 1 ? 'Très patient, merci !' : ''}},
    ]);
  }

  String _nom(String id) => _eleves[id] == null ? 'Élève' : '${_eleves[id]!['prenom']} ${_eleves[id]!['nom']}';
  JMon _vue(JMon l) => {...l, 'eleve': _nom('${l['eleveId']}'), 'eleveTelephone': _eleves[l['eleveId']]?['telephone']};
  JMon _avis() {
    final a = _lecons.where((l) => l['avis'] != null).toList();
    return {'moyenne': a.isEmpty ? null : (a.fold<int>(0, (s, l) => s + (l['avis']['note'] as int)) / a.length * 10).round() / 10, 'nombre': a.length, 'derniers': [for (final l in a.reversed.take(5)) l['avis']]};
  }

  bool _occupe(String date, String heure, [String? sauf]) => _lecons.any((l) => l['id'] != sauf && l['date'] == date && l['heure'] == heure && ['a_valider', 'demandee', 'acceptee'].contains(l['statut']));

  /// Aperçu : une demande « à valider » passe chez le moniteur au bout de 8 secondes, comme si l'auto-école l'avait validée.
  void _validerAncien() {
    final t = DateTime.now().millisecondsSinceEpoch;
    for (final l in _lecons) {
      if (l['statut'] == 'a_valider' && t - ((l['creeLe'] as int?) ?? 0) > 8000) l['statut'] = 'demandee';
    }
  }

  List<JMon> _creneaux() {
    final out = <JMon>[];
    final now = DateTime.now();
    for (var i = 0; i < 14; i++) {
      final jour = now.add(Duration(days: i));
      final date = isoDuJour(jour);
      final heures = <String>[];
      for (final p in _dispo.where((p) => p['jour'] == jour.weekday)) {
        for (var t = int.parse('${p['debut']}'.substring(0, 2)); t + 1 <= int.parse('${p['fin']}'.substring(0, 2)); t++) {
          final h = '${t.toString().padLeft(2, '0')}:00';
          if (i == 0 && t <= now.hour + 1) continue;
          if (!_occupe(date, h)) heures.add(h);
        }
      }
      out.add({'date': date, 'heures': heures});
    }
    return out;
  }

  JMon _vueEleve(JMon l) => {...l, 'commentaire': l['commentaire'] ?? '', 'lieu': l['lieu'] ?? '', 'moniteur': {'prenom': _moniteur['prenom'], 'nom': _moniteur['nom'], 'numero': numero, 'telephone': telephone}};

  /// Traite une adresse de l'espace moniteur ou de la réservation ; null si elle n'en fait pas partie.
  Object? traiter(String method, String path, JMon b, JMon? me) {
    final seg = path.split('/');
    if (seg.length < 2) return null;
    _validerAncien();
    if (path.startsWith('/moniteur/') || path == '/moniteur') {
      if (me?['role'] != 'moniteur') throw const ApiError('Réservé aux moniteurs.', 403);
      final aujourdHui = isoDuJour(DateTime.now());
      switch ('$method ${seg.length > 3 ? '/moniteur/${seg[2]}/:id${seg.length > 4 ? '/${seg[4]}' : ''}' : path}') {
        case 'GET /moniteur/moi':
          return {'compte': me, 'moniteur': _moniteur, 'disponibilites': _dispo, 'avis': _avis(), 'prixLecon': 5000};
        case 'PUT /moniteur/disponibilites':
          _dispo
            ..clear()
            ..addAll([for (final p in b['disponibilites'] as List) Map<String, dynamic>.from(p as Map)]);
          return {'disponibilites': _dispo};
        case 'GET /moniteur/lecons':
          return [for (final l in _lecons.where((l) => l['statut'] != 'a_valider')) _vue(l)]..sort((a, c) => '${a['date']}${a['heure']}'.compareTo('${c['date']}${c['heure']}'));
        case 'GET /moniteur/resume':
          final mois = aujourdHui.substring(0, 7);
          final faites = _lecons.where((l) => l['statut'] == 'faite' && '${l['date']}'.startsWith(mois));
          return {
            'aujourdHui': [for (final l in _lecons.where((l) => l['date'] == aujourdHui && l['statut'] == 'acceptee')) _vue(l)]..sort((a, c) => '${a['heure']}'.compareTo('${c['heure']}')),
            'demandes': [for (final l in _lecons.where((l) => l['statut'] == 'demandee')) _vue(l)],
            'revenusMois': faites.fold<int>(0, (s, l) => s + (l['prix'] as int)),
            'leconsMois': faites.length,
            'aVenir': _lecons.where((l) => l['statut'] == 'acceptee' && '${l['date']}'.compareTo(aujourdHui) >= 0).length,
          };
        case 'POST /moniteur/lecons':
          if (_occupe('${b['date']}', '${b['heure']}')) throw const ApiError('Vous avez déjà une leçon à cette heure.', 409);
          final l = {'id': _uid(), 'eleveId': b['eleveId'], 'date': b['date'], 'heure': b['heure'], 'duree': 60, 'statut': 'acceptee', 'lieu': b['lieu'] ?? '', 'prix': 5000};
          _lecons.add(l);
          _notifier('${b['eleveId']}', 'Leçon de conduite ajoutée', 'Votre moniteur a prévu une leçon le ${b['date']} à ${b['heure']}.');
          return _vue(l);
        case 'PATCH /moniteur/lecons/:id':
          final l = _lecons.where((x) => x['id'] == seg[3]).firstOrNull ?? (throw const ApiError('Leçon introuvable.', 404));
          switch (b['action']) {
            case 'accepter': l['statut'] = 'acceptee';
            case 'refuser': l['statut'] = 'refusee';
            case 'annuler': l['statut'] = 'annulee';
            case 'faite': l['statut'] = 'faite'; if (b['commentaire'] != null) l['commentaire'] = b['commentaire'];
            case 'deplacer':
              if (_occupe('${b['date']}', '${b['heure']}', l['id'] as String)) throw const ApiError('Vous avez déjà une leçon à cette heure.', 409);
              l['date'] = b['date'];
              l['heure'] = b['heure'];
          }
          _notifier('${l['eleveId']}', 'Leçon de conduite', 'Votre leçon du ${l['date']} à ${l['heure']} : ${l['statut']}.');
          return _vue(l);
        case 'GET /moniteur/eleves':
          final ids = {for (final l in _lecons.where((l) => l['statut'] != 'a_valider')) '${l['eleveId']}'};
          return [
            for (final id in ids)
              if (_eleves[id] != null)
                {
                  ..._eleves[id]!,
                  'leconsFaites': _lecons.where((l) => l['eleveId'] == id && l['statut'] == 'faite').length,
                  'pret': _prets.contains(id),
                  'prochaine': (_lecons.where((l) => l['eleveId'] == id && l['statut'] == 'acceptee' && '${l['date']}'.compareTo(aujourdHui) >= 0).toList()..sort((a, c) => '${a['date']}${a['heure']}'.compareTo('${c['date']}${c['heure']}'))).firstOrNull,
                  'commentaires': (_commentaires[id] ?? const []).reversed.toList(),
                },
          ];
        case 'POST /moniteur/eleves/:id/commentaire':
          (_commentaires[seg[3]] ??= []).add({'commentaire': b['commentaire'], 'le': DateTime.now().toIso8601String()});
          _notifier(seg[3], 'Commentaire de votre moniteur', '${b['commentaire']}');
          return {'ok': true};
        case 'POST /moniteur/eleves/:id/pret':
          if (b['pret'] == true) {
            _prets.add(seg[3]);
            _notifier(seg[3], 'Prêt pour l\'examen', 'Votre moniteur vous juge prêt pour l\'examen de conduite.');
          } else {
            _prets.remove(seg[3]);
          }
          return {'ok': true};
      }
      throw ApiError('Adresse inconnue : $method $path', 404);
    }
    if (method == 'GET' && path == '/moniteurs') {
      return [
        {'id': 'mon-demo', 'numero': numero, 'prenom': _moniteur['prenom'], 'nom': _moniteur['nom'], 'photo': null, 'categories': ['B'], 'autoEcole': _moniteur['autoEcole'], 'avis': {'moyenne': _avis()['moyenne'], 'nombre': _avis()['nombre']}, 'libre': _creneaux().any((c) => (c['heures'] as List).isNotEmpty)},
      ];
    }
    if (path.startsWith('/moniteurs/numero/')) {
      if (seg[3] != numero) throw const ApiError('Aucun moniteur avec ce numéro. Vérifiez les 5 chiffres. (Aperçu : essayez 48210.)', 404);
      return {..._moniteur, 'categories': ['B'], 'avis': _avis(), 'prixLecon': 5000, 'creneaux': _creneaux()};
    }
    if (path == '/moi/lecons' || path.startsWith('/moi/lecons/')) {
      final u = me ?? (throw const ApiError('Connexion requise.', 401));
      final id = '${u['id']}';
      _eleves[id] ??= {'id': id, 'prenom': u['prenom'], 'nom': u['nom'], 'telephone': u['telephone'], 'categorie': u['categorie'] ?? 'B', 'preparation': null, 'examens': 0};
      if (method == 'GET' && path == '/moi/lecons') return [for (final l in _lecons.where((l) => l['eleveId'] == id)) _vueEleve(l)]..sort((a, c) => '${c['date']}${c['heure']}'.compareTo('${a['date']}${a['heure']}'));
      if (method == 'POST' && path == '/moi/lecons') {
        if (b['numero'] != numero) throw const ApiError('Aucun moniteur avec ce numéro.', 404);
        if (!_creneaux().any((c) => c['date'] == b['date'] && (c['heures'] as List).contains(b['heure']))) throw const ApiError('Ce créneau n\'est plus libre. Choisissez-en un autre.', 409);
        // Comme sur le serveur : la demande attend l'auto-école. Dans l'aperçu, elle est validée au bout de 8 secondes.
        final l = {'id': _uid(), 'eleveId': id, 'date': b['date'], 'heure': b['heure'], 'duree': 60, 'statut': 'a_valider', 'lieu': b['lieu'] ?? '', 'prix': 5000, 'creeLe': DateTime.now().millisecondsSinceEpoch};
        _lecons.add(l);
        return _vueEleve(l);
      }
      final l = _lecons.where((x) => x['id'] == seg[3] && x['eleveId'] == id).firstOrNull ?? (throw const ApiError('Leçon introuvable.', 404));
      if (seg.length > 4 && seg[4] == 'annuler') {
        if (!['a_valider', 'demandee', 'acceptee'].contains(l['statut'])) throw const ApiError('Cette leçon ne peut plus être annulée.', 409);
        l['statut'] = 'annulee';
        return _vueEleve(l);
      }
      if (seg.length > 4 && seg[4] == 'avis') {
        if (l['statut'] != 'faite') throw const ApiError('Vous pourrez donner votre avis une fois la leçon faite.', 409);
        l['avis'] = {'note': b['note'], 'texte': b['texte'] ?? '', 'le': DateTime.now().toIso8601String()};
        return _vueEleve(l);
      }
    }
    return null;
  }
}
