// Pastille sur l'icône de l'appli (comme WhatsApp ou TikTok) : elle reste tant qu'il y a des messages
// ou des nouvelles non lus, même appli fermée et même si la notification a été balayée.
// La forme et la couleur du point sont choisies par le téléphone (écran d'accueil), pas par l'appli.

import 'package:app_badge_plus/app_badge_plus.dart';
import 'package:flutter/foundation.dart';

import 'rappels.dart';

class Pastille {
  static int? _dernier;

  static bool get disponible =>
      !kIsWeb && !Rappels.enTest && (defaultTargetPlatform == TargetPlatform.android || defaultTargetPlatform == TargetPlatform.iOS);

  /// Met le nombre [n] sur l'icône ; 0 retire la pastille.
  static Future<void> mettre(int n) async {
    if (!disponible || n < 0 || n == _dernier) return;
    try {
      if (!await AppBadgePlus.isSupported()) return;
      await AppBadgePlus.updateBadge(n);
      _dernier = n;
    } catch (_) {
      // Écran d'accueil sans pastille : la notification garde son point.
    }
  }
}
