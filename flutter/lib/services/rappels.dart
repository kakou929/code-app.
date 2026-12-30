// Rappels du programme du jour, programmés sur le téléphone (sans serveur ni compte) :
// chaque matin à 7 h les 15 panneaux du jour, puis à 8 h, 12 h, 16 h et 20 h les 3 cours du créneau.
// Ils sont reprogrammés à chaque ouverture de l'appli et à chaque changement de dates, pour les 3 jours qui viennent
// (l'iPhone garde 64 rappels au plus).
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;
import '../content.dart';
import '../logic/calendrier.dart';

class Rappels {
  static final _plugin = FlutterLocalNotificationsPlugin();
  static bool _pret = false;

  /// Sur le web et pendant les tests, il n'y a pas de rappels.
  static bool get disponibles => !kIsWeb && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS) && !_enTest;
  static bool _enTest = false;
  @visibleForTesting
  static set enTest(bool v) => _enTest = v;
  static bool get enTest => _enTest;

  static Future<void> _init() async {
    if (_pret) return;
    tzdata.initializeTimeZones();
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
        iOS: DarwinInitializationSettings(requestAlertPermission: false, requestBadgePermission: false, requestSoundPermission: false),
      ),
    );
    _pret = true;
  }

  /// Demande l'autorisation d'afficher des notifications (Android 13 et plus, iPhone).
  static Future<void> demanderAutorisation() async {
    if (!disponibles) return;
    try {
      await _init();
      await _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission();
      await _plugin.resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()?.requestPermissions(alert: true, badge: true, sound: true);
    } catch (_) {}
  }

  /// Les rappels prévus pour [cal], à partir de [maintenant]. Séparé pour être testé sans téléphone.
  static List<({int id, DateTime quand, String titre, String texte})> prevus(CalEtat cal, Content content, DateTime maintenant) {
    final out = <({int id, DateTime quand, String titre, String texte})>[];
    final base = DateTime.utc(maintenant.toUtc().year, maintenant.toUtc().month, maintenant.toUtc().day);
    for (var d = 0; d < 3; d++) {
      final jourJ = base.add(Duration(days: d));
      final e = CalEtat.calcule(visite: cal.visite, code: cal.code, conduite: cal.conduite, maintenant: jourJ.add(const Duration(hours: 12)));
      void ajouter(int n, int heure, String titre, String texte) {
        final q = jourJ.add(Duration(hours: heure));
        if (q.isAfter(maintenant.toUtc())) out.add((id: 1000 + d * 10 + n, quand: q, titre: titre, texte: texte));
      }
      if (e.phase == 'jour-conduite') {
        ajouter(0, 7, "C'est le jour de la conduite", 'Bonne chance pour ton examen de conduite !');
        continue;
      }
      final idx = e.indexProgramme;
      if (idx == null) continue;
      final p = Programme.du(idx, content, conduite: e.phase != 'code');
      ajouter(0, 7, e.phase == 'jour-code' ? "C'est le jour du code" : e.titre,
          e.phase == 'jour-code' ? 'Bonne chance ! Tes 10 jours avant la conduite commencent aujourd’hui.' : 'Tes ${p.panneaux.length} panneaux du jour t’attendent dans Mondial Code.');
      for (var s = 0; s < p.cours.length; s++) {
        ajouter(s + 1, creneaux[s], 'C’est l’heure de tes 3 cours', p.cours[s].map((l) => l.titre).join(' · '));
      }
    }
    return out;
  }

  /// Remplace les rappels prévus par ceux du calendrier [cal].
  static Future<void> planifier(CalEtat cal, Content content) async {
    if (!disponibles) return;
    try {
      await _init();
      await _plugin.cancelAll();
      final abidjan = tz.getLocation('Africa/Abidjan');
      const details = NotificationDetails(
        android: AndroidNotificationDetails('programme', 'Programme du jour', channelDescription: 'Panneaux et cours du jour avant tes examens', importance: Importance.high, priority: Priority.high),
        iOS: DarwinNotificationDetails(),
      );
      for (final r in prevus(cal, content, DateTime.now())) {
        await _plugin.zonedSchedule(
          id: r.id,
          title: r.titre,
          body: r.texte,
          scheduledDate: tz.TZDateTime.from(r.quand, abidjan),
          notificationDetails: details,
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        );
      }
    } catch (e) {
      debugPrint('Rappels impossibles : $e');
    }
  }
}
