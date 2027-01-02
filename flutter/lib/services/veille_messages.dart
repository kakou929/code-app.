// Nouveaux messages de l'équipe et notifications, signalés quand l'appli est fermée (Android).
// Sans service de notification « push » (Firebase Cloud Messaging), c'est le téléphone qui vérifie
// lui-même, environ toutes les 15 minutes quand il a internet (Android décide de l'heure exacte pour
// ménager la batterie). La notification fait le son léger par défaut du téléphone et met une pastille
// sur l'icône de l'appli. Rien n'est envoyé deux fois, et rien n'est montré pour ce que l'élève a déjà lu.
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:workmanager/workmanager.dart';
import '../config.dart';
import 'api.dart';
import 'pastille.dart';
import 'rappels.dart';
import 'storage.dart';

const tacheMessages = 'mondial-code-messages';
const _cleVus = 'code.veille';

/// Point d'entrée lancé par Android en arrière-plan, appli fermée.
@pragma('vm:entry-point')
void veilleDispatcher() {
  Workmanager().executeTask((tache, _) async {
    WidgetsFlutterBinding.ensureInitialized();
    try {
      final storage = Storage();
      await storage.init();
      final backend = Backend.create();
      if (backend != null) await verifierNouveautes(backend: backend, storage: storage, afficher: afficherNotification);
    } catch (_) {
      // Pas de réseau ou serveur indisponible : on réessaiera au prochain passage.
    }
    return true;
  });
}

class VeilleMessages {
  /// Android seulement, avec un vrai serveur (pas en démonstration, pas pendant les tests).
  static bool get disponible =>
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android && !kDemo && kApiUrl.isNotEmpty && !Rappels.enTest;

  static Future<void> demarrer() async {
    if (!disponible) return;
    try {
      await Workmanager().initialize(veilleDispatcher);
      await Workmanager().registerPeriodicTask(tacheMessages, tacheMessages,
          frequency: const Duration(minutes: 15),
          constraints: Constraints(networkType: NetworkType.connected),
          existingWorkPolicy: ExistingPeriodicWorkPolicy.keep);
    } catch (_) {}
  }

  static Future<void> arreter() async {
    if (!disponible) return;
    try {
      await Workmanager().cancelByUniqueName(tacheMessages);
    } catch (_) {}
  }
}

typedef Afficheur = Future<void> Function(String titre, String texte, int nombre);

/// Ce qui est nouveau depuis la dernière vérification : messages de l'équipe et notifications non lus,
/// sauf le programme du jour (déjà rappelé par le téléphone).
@visibleForTesting
List<({String id, String titre, String texte})> nouveautes(List messages, List notifs, Set<String> dejaVus) {
  final out = <({String id, String titre, String texte})>[];
  for (final m in messages) {
    if (m is! Map || m['de'] != 'equipe' || m['lu'] == true) continue;
    final id = 'm:${m['id']}';
    if (dejaVus.contains(id)) continue;
    out.add((id: id, titre: 'Nouveau message de ${m['parNom'] ?? "l'équipe Mondial Code"}', texte: '${m['texte'] ?? ''}'));
  }
  for (final n in notifs) {
    if (n is! Map || n['lu'] == true || n['type'] == 'programme') continue;
    final id = 'n:${n['id']}';
    if (dejaVus.contains(id)) continue;
    out.add((id: id, titre: '${n['titre'] ?? 'Mondial Code'}', texte: '${n['message'] ?? ''}'));
  }
  return out;
}

/// Nombre de messages de l'équipe et de nouvelles non lus (programme du jour à part).
@visibleForTesting
int nonLus(List messages, List notifs) =>
    messages.where((m) => m is Map && m['de'] == 'equipe' && m['lu'] != true).length +
    notifs.where((n) => n is Map && n['lu'] != true && n['type'] != 'programme').length;

/// Une vérification. Au tout premier passage, ce qui existe déjà est seulement noté, sans notification.
Future<int> verifierNouveautes({required Backend backend, required Storage storage, required Afficheur afficher}) async {
  final s = storage.lire<Map<String, dynamic>>('code.session');
  final jeton = s?['jeton'] as String?;
  if (jeton == null || s?['utilisateur']?['role'] != 'eleve') return 0;
  final messages = await backend.call('GET', '/moi/messages', jeton: jeton) as List;
  final notifs = await backend.call('GET', '/moi/notifications', jeton: jeton) as List;
  final enregistre = storage.lire<List<dynamic>>(_cleVus);
  final vus = {...?enregistre?.map((e) => '$e')};
  final neufs = nouveautes(messages, notifs, vus);
  // La pastille de l'icône suit le nombre de non-lus à chaque passage, même au premier.
  await Pastille.mettre(nonLus(messages, notifs));
  if (enregistre != null && neufs.isNotEmpty) {
    final dernier = neufs.last;
    final titre = neufs.length == 1 ? dernier.titre : '${neufs.length} nouveautés dans Mondial Code';
    final texte = neufs.length == 1 ? dernier.texte : '${dernier.titre} : ${dernier.texte}';
    await afficher(titre, texte, neufs.length);
  }
  final tous = [...vus, ...neufs.map((x) => x.id)];
  await storage.ecrire(_cleVus, tous.length > 300 ? tous.sublist(tous.length - 300) : tous);
  return enregistre == null ? 0 : neufs.length;
}

/// Note des nouveautés déjà signalées par l'appli ouverte, pour que la vérification en arrière-plan
/// ne les signale pas une deuxième fois (ids « m:… » pour les messages, « n:… » pour les notifications).
Future<void> noterVus(Storage storage, Iterable<String> ids) async {
  final enregistre = storage.lire<List<dynamic>>(_cleVus);
  if (enregistre == null) return;
  final tous = {...enregistre.map((e) => '$e'), ...ids}.toList();
  await storage.ecrire(_cleVus, tous.length > 300 ? tous.sublist(tous.length - 300) : tous);
}

/// Notification Android : son léger par défaut du téléphone, pastille sur l'icône avec le nombre.
Future<void> afficherNotification(String titre, String texte, int nombre) async {
  final plugin = FlutterLocalNotificationsPlugin();
  await plugin.initialize(settings: const InitializationSettings(android: AndroidInitializationSettings('@mipmap/ic_launcher')));
  await plugin.show(
    id: 2000,
    title: titre,
    body: texte.length > 180 ? '${texte.substring(0, 177)}…' : texte,
    notificationDetails: NotificationDetails(
      android: AndroidNotificationDetails('messages', "Messages de l'équipe",
          channelDescription: "Nouveaux messages et nouvelles de l'auto-école",
          importance: Importance.high,
          priority: Priority.high,
          playSound: true,
          channelShowBadge: true,
          number: nombre,
          styleInformation: BigTextStyleInformation(texte)),
    ),
    payload: jsonEncode({'ouvrir': 'messages'}),
  );
}

/// Retire la notification des messages quand l'élève les a lus : le point sur l'icône de l'appli s'efface.
Future<void> effacerNotificationMessages() async {
  if (Rappels.enTest || kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
  try {
    await FlutterLocalNotificationsPlugin().cancel(id: 2000);
  } catch (_) {
    // Rien à effacer.
  }
}
