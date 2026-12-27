// Appli Flutter + vrai serveur Node.js (code-app/server). Ce test tourne seulement si SERVEUR_URL est donné :
//   cd ../server && DEMO=1 JWT_SECRET=... ADMIN_TELEPHONE=0101010101 ADMIN_MOT_DE_PASSE=... npm start
//   SERVEUR_URL=http://localhost:4000 ADMIN_TELEPHONE=0101010101 ADMIN_MOT_DE_PASSE=... flutter test test/serveur_test.dart
@Tags(['serveur'])
library;

import 'dart:io';
import 'package:code_eleves/logic/quiz.dart';
import 'package:code_eleves/models.dart';
import 'package:code_eleves/services/api.dart';
import 'package:code_eleves/services/storage.dart';
import 'package:code_eleves/state/app_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'helpers.dart';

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
    expect(s.conduite.demandes.single.statut, 'confirmee');
    expect(s.conduite.demandes.single.reponse, 'Véhicule prêt à 9 h.');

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
}
