// Vérification des nouveaux messages en arrière-plan : rien au premier passage, puis une notification
// par nouveauté, jamais deux fois, et rien pour le programme du jour ni pour ce qui est déjà lu.
import 'package:code_eleves/services/api.dart';
import 'package:code_eleves/services/storage.dart';
import 'package:code_eleves/services/veille_messages.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class FauxServeur implements Backend {
  List messages = [];
  List notifs = [];
  String? jetonVu;
  @override
  Future<dynamic> call(String method, String path, {Object? body, String? jeton}) async {
    jetonVu = jeton;
    if (path == '/moi/messages') return messages;
    if (path == '/moi/notifications') return notifs;
    throw ApiError('inconnu', 404);
  }

  @override
  dynamic noSuchMethod(Invocation i) => super.noSuchMethod(i);
}

void main() {
  test('veille des messages : premier passage silencieux, puis seulement les nouveautés', () async {
    SharedPreferences.setMockInitialValues({});
    final storage = Storage();
    await storage.init();
    await storage.ecrire('code.session', {'jeton': 'jeton-eleve', 'utilisateur': {'role': 'eleve'}});
    final serveur = FauxServeur()
      ..messages = [{'id': 'a', 'de': 'equipe', 'texte': 'Bienvenue', 'lu': false}]
      ..notifs = [{'id': 'p', 'type': 'programme', 'titre': 'Programme', 'message': '15 panneaux', 'lu': false}];
    final vues = <(String, String, int)>[];
    Future<void> afficher(String t, String x, int n) async => vues.add((t, x, n));

    expect(await verifierNouveautes(backend: serveur, storage: storage, afficher: afficher), 0);
    expect(vues, isEmpty, reason: 'au premier passage, ce qui existe déjà est seulement noté');
    expect(serveur.jetonVu, 'jeton-eleve');

    serveur.messages = [...serveur.messages, {'id': 'b', 'de': 'equipe', 'parNom': 'Awa', 'texte': 'Votre leçon est confirmée', 'lu': false}, {'id': 'c', 'de': 'eleve', 'texte': 'Merci', 'lu': false}];
    expect(await verifierNouveautes(backend: serveur, storage: storage, afficher: afficher), 1);
    expect(vues.single, ('Nouveau message de Awa', 'Votre leçon est confirmée', 1));

    expect(await verifierNouveautes(backend: serveur, storage: storage, afficher: afficher), 0, reason: 'jamais deux fois');

    serveur.messages = [...serveur.messages, {'id': 'd', 'de': 'equipe', 'texte': 'Déjà lu', 'lu': true}];
    serveur.notifs = [...serveur.notifs, {'id': 'q', 'type': 'paiement', 'titre': 'Paiement reçu', 'message': 'Reçu MC-0001', 'lu': false}, {'id': 'r', 'type': 'general', 'titre': 'Rentrée', 'message': 'Nouvelle série', 'lu': false}];
    expect(await verifierNouveautes(backend: serveur, storage: storage, afficher: afficher), 2);
    expect(vues.last.$1, '2 nouveautés dans Mondial Code');
    expect(vues.last.$3, 2);
  });

  test('veille des messages : rien sans compte élève', () async {
    SharedPreferences.setMockInitialValues({});
    final storage = Storage();
    await storage.init();
    final serveur = FauxServeur();
    expect(await verifierNouveautes(backend: serveur, storage: storage, afficher: (a, b, c) async {}), 0);
    expect(serveur.jetonVu, isNull);
  });

  test('nombre sur l\'icône : non lus, sans le programme du jour', () {
    expect(
        nonLus([
          {'id': '1', 'de': 'equipe', 'lu': false},
          {'id': '2', 'de': 'eleve', 'lu': false},
          {'id': '3', 'de': 'equipe', 'lu': true},
        ], [
          {'id': 'a', 'lu': false, 'type': 'general'},
          {'id': 'b', 'lu': false, 'type': 'programme'},
        ]),
        2);
  });
}
