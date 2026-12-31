// Alertes immédiates (Firebase Cloud Messaging, gratuit) : un nouveau message de l'équipe ou une nouvelle de
// l'auto-école arrive tout de suite sur le téléphone, avec son et pastille, même appli fermée.
// Elles s'allument seulement quand l'appli est fabriquée avec les réglages Firebase du projet
// (variables GitHub FIREBASE_*, voir HEBERGEMENT.md) ; sinon l'appli Android vérifie elle-même ses
// messages environ toutes les 15 minutes (veille_messages.dart).
// Les jetons Firebase classiques restent utilisés : l'envoi du serveur (FCM v1, champ « token ») s'appuie dessus.
// ignore_for_file: deprecated_member_use
import 'dart:async';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import '../config.dart';
import 'rappels.dart';
import 'veille_messages.dart' show afficherNotification;

class Push {
  static const _apiKey = String.fromEnvironment('FIREBASE_API_KEY');
  static const _projet = String.fromEnvironment('FIREBASE_PROJECT_ID');
  static const _expediteur = String.fromEnvironment('FIREBASE_SENDER_ID');
  static const _appAndroid = String.fromEnvironment('FIREBASE_ANDROID_APP_ID');
  static const _appIos = String.fromEnvironment('FIREBASE_IOS_APP_ID');

  static bool get _android => !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
  static bool get _ios => !kIsWeb && defaultTargetPlatform == TargetPlatform.iOS;
  static String get _appId => _android ? _appAndroid : _ios ? _appIos : '';

  /// Vrai quand l'appli a été fabriquée avec les réglages Firebase et parle à un vrai serveur.
  static bool get configure =>
      (_android || _ios) && !kDemo && kApiUrl.isNotEmpty && !Rappels.enTest &&
      _apiKey.isNotEmpty && _projet.isNotEmpty && _expediteur.isNotEmpty && _appId.isNotEmpty;

  static StreamSubscription<String>? _renouvellement;
  static StreamSubscription<RemoteMessage>? _premierPlan;
  static String? jeton;

  /// Allume les alertes : autorisation, adresse d'alerte du téléphone envoyée au serveur par [enregistrer].
  static Future<void> demarrer(Future<void> Function(String jeton, String plateforme) enregistrer) async {
    if (!configure) return;
    try {
      if (Firebase.apps.isEmpty) {
        await Firebase.initializeApp(options: FirebaseOptions(apiKey: _apiKey, appId: _appId, messagingSenderId: _expediteur, projectId: _projet));
      }
      final m = FirebaseMessaging.instance;
      await m.requestPermission(alert: true, badge: true, sound: true);
      await m.setForegroundNotificationPresentationOptions(alert: true, badge: true, sound: true);
      // Canal Android des alertes : son léger par défaut et pastille sur l'icône.
      await FlutterLocalNotificationsPlugin()
          .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
          ?.createNotificationChannel(const AndroidNotificationChannel('messages', "Messages de l'équipe",
              description: "Nouveaux messages et nouvelles de l'auto-école", importance: Importance.high, showBadge: true));
      final plateforme = _android ? 'android' : 'ios';
      final j = await m.getToken();
      if (j != null) {
        jeton = j;
        await enregistrer(j, plateforme);
      }
      _renouvellement ??= m.onTokenRefresh.listen((j) {
        jeton = j;
        enregistrer(j, plateforme).catchError((_) {});
      });
      // Appli ouverte : Android n'affiche pas l'alerte tout seul, on la montre nous-mêmes.
      _premierPlan ??= FirebaseMessaging.onMessage.listen((msg) {
        final n = msg.notification;
        if (_android && n != null) afficherNotification(n.title ?? 'Mondial Code', n.body ?? '', 1).catchError((_) {});
      });
    } catch (e) {
      debugPrint('Alertes Firebase impossibles : $e');
    }
  }

  /// À la déconnexion : le serveur oublie ce téléphone, et l'adresse d'alerte est effacée.
  static Future<void> arreter(Future<void> Function(String jeton) oublier) async {
    if (!configure || Firebase.apps.isEmpty) return;
    final j = jeton;
    jeton = null;
    try {
      if (j != null) await oublier(j);
      await FirebaseMessaging.instance.deleteToken();
    } catch (_) {}
  }
}
