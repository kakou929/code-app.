// Appli Flutter + vrai serveur Node.js (code-app/server). Ce test tourne seulement si SERVEUR_URL est donné :
//   cd ../server && DEMO=1 JWT_SECRET=... ADMIN_TELEPHONE=0101010101 ADMIN_MOT_DE_PASSE=... npm start
//   SERVEUR_URL=http://localhost:4000 ADMIN_TELEPHONE=0101010101 ADMIN_MOT_DE_PASSE=... flutter test test/serveur_test.dart
@Tags(['serveur'])
library;

import 'dart:io';
import 'package:code_eleves/config.dart';
import 'package:code_eleves/logic/quiz.dart';
import 'package:code_eleves/logic/trajet.dart';
import 'package:code_eleves/models.dart';
import 'package:code_eleves/services/api.dart';
import 'package:code_eleves/services/storage.dart';
import 'package:code_eleves/state/app_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'helpers.dart';
import 'package:code_eleves/logic/calendrier.dart';

void main() {
  final url = Platform.environment['SERVEUR_URL'] ?? '';
  final skip = url.isEmpty ? 'SERVEUR_URL non donné' : null;

  test('compte, demande de véhicule, réponse de l\'auto-école et progression synchronisée', () async {
    final api = HttpBackend(url);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    await Future<void>.delayed(const Duration(milliseconds: 500));
    expect(s.autoEcoles, isNotEmpty, reason: 'auto-écoles du serveur');

    final tel = '07${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    await s.inscription(prenom: 'Awa', nom: 'Koné', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    expect(s.connecte, isTrue);

    final demain = dayKey(DateTime.now().add(const Duration(days: 2)));
    final d = await s.addDemande(Demande(id: 'x', type: TypeDemande.vehicule, autoEcoleId: s.autoEcoles.first.id, date: demain, creneau: '09:00', boite: 'automatique', duree: 2, lieu: 'Cocody, devant la pharmacie'));
    expect((d.statut, d.boite, d.duree), ('nouvelle', 'automatique', 2));

    // Une commande sans boîte est refusée par le serveur.
    expect(() => api.call('POST', '/moi/demandes', body: {'type': 'vehicule', 'autoEcoleId': s.autoEcoles.first.id, 'date': demain, 'creneau': '09:00'}, jeton: s.session!.jeton),
        throwsA(isA<ApiError>().having((e) => e.status, 'status', 400)));

    // L'administrateur confirme la commande dans l'espace admin (même API).
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    await api.call('PATCH', '/gestion/demandes/${d.id}', body: {'statut': 'confirmee', 'reponse': 'Véhicule prêt à 9 h.'}, jeton: admin['jeton']);
    await s.rafraichirDemandes();
    expect(s.conduite.demandes.firstWhere((x) => x.id == d.id).statut, 'confirmee');
    expect(s.conduite.demandes.firstWhere((x) => x.id == d.id).reponse, 'Véhicule prêt à 9 h.');

    // Trajet sur la carte : le serveur calcule la distance et le prix, puis le moniteur partage sa position.
    final t = await s.addDemande(Demande(id: 'y', type: TypeDemande.vehicule, autoEcoleId: s.autoEcoles.first.id, date: demain, creneau: '10:00', boite: 'manuelle', duree: 1,
        depart: const Point(5.3600, -4.0080), arrivee: const Point(5.3300, -3.9900)));
    expect(t.distanceKm, greaterThan(3));
    expect(t.prixTrajet, prixTrajet(t.distanceKm!, priseEnCharge: 1000, parKm: 300));
    await api.call('PATCH', '/gestion/demandes/${t.id}', body: {'statut': 'confirmee', 'reponse': 'En route.'}, jeton: admin['jeton']);
    await api.call('PUT', '/gestion/demandes/${t.id}/position', body: {'lat': 5.3700, 'lng': -4.0000}, jeton: admin['jeton']);
    final suivi = await s.suivreVehicule(t.id);
    expect(suivi.position, const Point(5.37, -4.0));
    expect(suivi.statut, 'confirmee');

    // La progression part au serveur et revient à la connexion suivante.
    s.answer(s.questions.first, s.questions.first.good);
    await Future<void>.delayed(const Duration(seconds: 4));
    final s2 = AppState(content: contenu(), storage: Storage(), backend: api);
    await s2.charger();
    await s2.connexion(tel, 'essai1234');
    expect(s2.progress.mastered, contains(s.questions.first.id));

    await s2.supprimerCompte();
    expect(s2.connecte, isFalse);
  }, skip: skip, timeout: const Timeout(Duration(seconds: 60)));

  test('image de rubrique et lien de paiement choisis dans l\'espace admin, vus par l\'appli', () async {
    final api = HttpBackend(url);
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final jeton = admin['jeton'] as String;
    final png = File('assets/images/icon.png').readAsBytesSync();
    final c = HttpClient();
    final req = await c.putUrl(Uri.parse('$url/api/gestion/images/examen'));
    req.headers..set('content-type', 'image/png')..set('authorization', 'Bearer $jeton');
    req.add(png);
    expect((await req.close()).statusCode, 200);
    await api.call('PUT', '/gestion/config', body: {'telephoneAide': '', 'lienPaiement': 'https://pay.exemple.ci/code', 'prixFormule': 35000}, jeton: jeton);

    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    await Future<void>.delayed(const Duration(milliseconds: 800));
    expect(s.lienPaiement, 'https://pay.exemple.ci/code');
    expect(s.prixFormule, 35000);
    final img = s.image('examen');
    expect(img, startsWith('$url/api/images/examen?v='));
    final r = await (await c.getUrl(Uri.parse(img!))).close();
    expect((r.statusCode, r.headers.contentType?.mimeType), (200, 'image/png'));
    c.close();
  }, skip: skip, timeout: const Timeout(Duration(seconds: 60)));

  test('formule en 3 fois, versement enregistré par l\'admin, reçu, accès illimité et relevé', () async {
    final api = HttpBackend(url);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    await Future<void>.delayed(const Duration(milliseconds: 500));
    expect(s.formules.map((f) => f.prix), [35000, 110000, 85000, 65000]);
    final tel = '05${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    await s.inscription(prenom: 'Koffi', nom: 'Yao', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    expect(s.accesIllimite, isFalse);
    final ids = [for (final c in s.content.signCategories) for (final x in c.signs) x.id];
    for (final id in ids.take(5)) {
      s.voirPanneau(id);
    }
    expect(s.peutVoirPanneau(ids[6]), App.codeGratuit, reason: 'le code est gratuit pour tous');
    final c = await s.choisirFormule('abcde', '3x');
    expect((c.prochain, c.reste), (50000, 110000));

    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    await api.call('POST', '/gestion/paiements/${c.id}/versements', body: {'montant': 50000, 'moyen': 'Wave', 'reference': 'TEST'}, jeton: admin['jeton']);
    await s.rafraichirPaiements();
    expect(s.accesIllimite, isTrue);
    expect(s.peutVoirPanneau(ids[6]), isTrue);
    expect(s.commandeEnCours!.versements.single.recu, startsWith('MC-'));
    expect((s.commandeEnCours!.reste, s.commandeEnCours!.prochain), (60000, 30000));

    // Le relevé part au serveur et l'admin le voit.
    await Future<void>.delayed(const Duration(seconds: 4));
    final me = await api.call('GET', '/moi', jeton: s.session!.jeton);
    final fiche = await api.call('GET', '/gestion/eleves/${me['id']}', jeton: admin['jeton']);
    expect((fiche['resume']['panneauxVus'] as List).length, 5);
    expect(fiche['acces'], isTrue);
    await s.supprimerCompte();
  }, skip: skip, timeout: const Timeout(Duration(seconds: 60)));

  test('inscription à la promotion 35 000 F vue dans l\'espace admin', () async {
    final api = HttpBackend(url);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    final tel = '05${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    // Réservée aux élèves qui ont un compte.
    await expectLater(s.inscrirePromo(prenom: 'Fatou', nom: 'Bamba', telephone: tel, commune: 'Yopougon'), throwsA(isA<ApiError>()));
    await s.inscription(prenom: 'Fatou', nom: 'Bamba', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    await s.verifierPromo();
    expect(s.promoInscrite, isFalse);
    await s.inscrirePromo(prenom: 'Fatou', nom: 'Bamba', telephone: tel, commune: 'Yopougon');
    expect(s.promoInscrite, isTrue);
    await s.verifierPromo();
    expect([s.promoInscrite, s.promoStatut], [true, 'a_rappeler']);
    // Deuxième envoi : « déjà inscrit », sans erreur ni doublon.
    await s.inscrirePromo(prenom: 'Fatou', nom: 'Bamba', telephone: tel, commune: 'Yopougon');
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final liste = await api.call('GET', '/gestion/inscriptions-promo', jeton: admin['jeton']) as List;
    expect(liste.where((i) => i['telephone'].toString().endsWith(tel.substring(1)) && i['commune'] == 'Yopougon' && i['statut'] == 'a_rappeler' && i['eleveId'] != null).length, 1);
    await s.supprimerCompte();
  }, skip: skip, timeout: const Timeout(Duration(seconds: 30)));

  test('cours modifiés dans l\'espace admin, lus par l\'appli', () async {
    final api = HttpBackend(url);
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final g = Map<String, dynamic>.from(await api.call('GET', '/gestion/cours', jeton: admin['jeton']) as Map);
    final cours = [
      for (final c in g['cours'] as List)
        {...Map<String, dynamic>.from(c)..remove('image'), 'lessons': [for (final l in c['lessons'] as List) Map<String, dynamic>.from(l)..remove('image')]},
    ];
    cours.insert(0, {'id': 'permis', 'titre': 'Permis de conduire', 'icon': 'doc', 'couleur': '#E11D48', 'ordre': 0, 'actif': true, 'lessons': [
      {'id': 'documents', 'titre': 'Documents à fournir', 'minutes': 5, 'ordre': 1, 'actif': true, 'blocks': [{'t': 'p', 'text': 'Pièce d\'identité et photos.'}]},
    ]});
    await api.call('PUT', '/gestion/cours', body: {'cours': cours}, jeton: admin['jeton']);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    await Future<void>.delayed(const Duration(seconds: 2));
    expect(s.content.chapters.first.titre, 'Permis de conduire');
    expect(s.content.chapters.first.couleur, '#E11D48');
    expect(s.content.lessons.any((l) => l.id == 'documents'), isTrue);
  }, skip: skip, timeout: const Timeout(Duration(seconds: 30)));

  test('question ajoutée, notification, message, attestation et moniteur affecté : de l\'admin à l\'appli', () async {
    final api = HttpBackend(url);
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final ja = admin['jeton'] as String;
    final series = (await api.call('GET', '/gestion/series', jeton: ja) as Map)['series'] as List;
    final serie = series.first['id'];
    await api.call('POST', '/gestion/questions', body: {'theme': serie, 'q': 'Question de test ajoutée dans l\'admin ?', 'choices': ['Oui', 'Non'], 'good': [0], 'why': 'Test.'}, jeton: ja);

    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    await Future<void>.delayed(const Duration(seconds: 2));
    expect(s.questions.any((q) => q.q == 'Question de test ajoutée dans l\'admin ?'), isTrue);

    final tel = '01${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    await s.inscription(prenom: 'Yao', nom: 'Test', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    final ecoleId = s.autoEcoles.first.id;
    await s.saveProfil(Profil(prenom: 'Yao', nom: 'Test', telephone: tel, categorie: 'B', autoEcoleId: ecoleId));
    final moi = s.session!.utilisateur['id'];

    // Série terminée : envoyée dans le relevé, vue dans les tentatives.
    s.saveSerie(SerieResult(at: DateTime.now().millisecondsSinceEpoch, nom: 'Série test', type: 'serie', score: 8, total: 10, secondes: 120));
    await Future<void>.delayed(const Duration(seconds: 5));
    final tentatives = await api.call('GET', '/gestion/tentatives', jeton: ja) as List;
    expect(tentatives.any((t) => t['eleveId'] == moi && t['serie'] == 'Série test' && t['reussi'] == true), isTrue);

    await api.call('POST', '/gestion/notifications', body: {'titre': 'Rappel', 'message': 'Examen blanc samedi.', 'type': 'rappel', 'cible': 'eleve', 'eleveId': moi}, jeton: ja);
    await s.envoyerMessage('Bonjour, une question sur la conduite.');
    await api.call('POST', '/gestion/messages/$moi', body: {'texte': 'Bonjour, nous vous rappelons.'}, jeton: ja);
    await api.call('POST', '/gestion/attestations', body: {'eleveId': moi, 'categorie': 'B', 'heures': 20, 'lecons': 15}, jeton: ja);
    await s.rafraichirEchanges();
    expect(s.notificationsNonLues, 2); // le mot de bienvenue et la notification de l'équipe
    expect(s.messagesNonLus, 1);
    expect(s.attestations.single.numero, startsWith('MC-ATT-'));
    await s.marquerNotificationsLues();
    await s.marquerMessagesLus();
    await s.rafraichirEchanges();
    expect((s.notificationsNonLues, s.messagesNonLus), (0, 0));

    // Moniteur et véhicule affectés à une commande de véhicule.
    final demain = dayKey(DateTime.now().add(const Duration(days: 2)));
    final d = await s.addDemande(Demande(id: 'x', type: TypeDemande.vehicule, autoEcoleId: ecoleId, date: demain, creneau: '10:00', boite: 'manuelle', duree: 1));
    final mons = (await api.call('GET', '/gestion/moniteurs', jeton: ja) as List).where((m) => m['autoEcoleId'] == ecoleId).toList();
    final vehs = (await api.call('GET', '/gestion/vehicules', jeton: ja) as List).where((v) => v['autoEcoleId'] == ecoleId && v['boite'] == 'manuelle').toList();
    await api.call('PATCH', '/gestion/demandes/${d.id}', body: {'statut': 'confirmee', 'moniteurId': mons.first['id'], 'vehiculeId': vehs.first['id']}, jeton: ja);
    await s.rafraichirDemandes();
    final vue = s.conduite.demandes.firstWhere((x) => x.id == d.id);
    expect(vue.moniteur, isNotNull);
    expect(vue.vehicule, contains(vehs.first['immatriculation']));
  }, skip: skip, timeout: const Timeout(Duration(seconds: 40)));

  test('paiement Wave déclaré par l\'élève, validé par l\'admin, notification, reçu et reste ; note du moniteur', () async {
    final api = HttpBackend(url);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    final tel = '01${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    await s.inscription(prenom: 'Aya', nom: 'Diallo', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    final c = await s.choisirFormule('abcde', '3x');
    await s.declarerPaiement(c, moyen: 'wave', montant: 50000, reference: 'TXW${DateTime.now().millisecondsSinceEpoch}', telephone: tel);
    await s.rafraichirPaiements();
    expect(s.commandeEnCours!.enVerification, isNotEmpty);

    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final decl = (await api.call('GET', '/gestion/declarations', jeton: admin['jeton']) as List).firstWhere((d) => d['commandeId'] == c.id);
    await api.call('POST', '/gestion/declarations/${decl['id']}', body: {'decision': 'valider'}, jeton: admin['jeton']);
    final me = await api.call('GET', '/moi', jeton: s.session!.jeton);
    await api.call('POST', '/gestion/notes', body: {'eleveId': me['id'], 'note': 15.5, 'domaine': 'conduite', 'commentaire': 'Bonne leçon'}, jeton: admin['jeton']);

    await s.rafraichirPaiements();
    await s.rafraichirEchanges();
    expect(s.accesIllimite, isTrue);
    expect((s.commandeEnCours!.reste, s.commandeEnCours!.versements.single.moyen), (60000, 'Wave'));
    final titres = s.notifications.map((n) => n.titre).toList();
    expect(titres, containsAll(['Paiement reçu', 'Nouvelle note']));
    expect(s.notifications.firstWhere((n) => n.titre == 'Paiement reçu').message, contains('60 000'));
    expect(s.notes.single.note, 15.5);
    expect(s.moyenneNotes, 15.5);
    await s.supprimerCompte();
  }, skip: skip, timeout: const Timeout(Duration(seconds: 60)));

  test('calendrier : visite médicale renseignée dans l\'appli, dates calculées par le serveur, vues et corrigées par l\'admin', () async {
    final api = HttpBackend(url);
    final s = AppState(content: contenu(), storage: Storage(), backend: api);
    await s.charger();
    final tel = '05${DateTime.now().millisecondsSinceEpoch % 100000000}'.padRight(10, '0');
    await s.inscription(prenom: 'Koné', nom: 'Awa', telephone: tel, motDePasse: 'essai1234', categorie: 'B');
    final auj = aujourdhui();
    await s.enregistrerCalendrier(visite: auj);
    expect((s.calendrier.code, s.calendrier.conduite, s.calendrier.phase), (ajouterJours(auj, 14), ajouterJours(auj, 24), 'code'));
    await s.rafraichirEchanges();
    expect(s.notifications.map((n) => n.titre), containsAll(['Bienvenue sur Mondial Code, Koné !', 'Tes dates sont à jour']));
    final admin = await api.call('POST', '/auth/connexion', body: {'telephone': Platform.environment['ADMIN_TELEPHONE'], 'motDePasse': Platform.environment['ADMIN_MOT_DE_PASSE']});
    final cal = (await api.call('GET', '/gestion/calendrier', jeton: admin['jeton']) as List).firstWhere((l) => l['telephone'] == tel);
    expect(cal['code'], ajouterJours(auj, 14));
    final alertes = await api.call('GET', '/gestion/alertes', jeton: admin['jeton']) as List;
    expect(alertes.any((a) => a['eleve'] == 'Koné Awa'), isTrue);
    await api.call('PUT', '/gestion/calendrier/${cal['eleveId']}', body: {'code': ajouterJours(auj, 16)}, jeton: admin['jeton']);
    await s.rafraichirEchanges();
    expect((s.calendrier.code, s.calendrier.conduite), (ajouterJours(auj, 16), ajouterJours(auj, 26)));
  }, skip: skip);
}
