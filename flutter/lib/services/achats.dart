// Achats intégrés de Google Play et de l'App Store pour l'accès complet au code (cours, panneaux, quiz).
// L'appli ne décide jamais seule : chaque achat est envoyé au serveur, qui le redemande au store avant
// d'ouvrir l'accès. La conduite et les services réels restent payés par Wave et Orange Money.
import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import '../config.dart';

/// Un achat reçu du store, à faire vérifier par le serveur.
class AchatStore {
  const AchatStore({required this.store, required this.produit, this.preuve = '', this.enAttente = false, this.annule = false, this.erreur, this.brut});
  final String store; // 'google' ou 'apple'
  final String produit;
  final String preuve; // jeton d'achat (Google) ou numéro de transaction (Apple)
  final bool enAttente;
  final bool annule;
  final String? erreur;
  final Object? brut;
}

/// Ce dont l'appli a besoin du store : remplaçable dans les tests.
abstract class Boutique {
  /// 'google' sur Android, 'apple' sur iPhone.
  String get store;
  String? get prix;
  bool get pret;
  Stream<AchatStore> get achats;
  Future<void> preparer(String produit);
  Future<bool> acheter(String produit, String compte);
  Future<void> restaurer(String compte);
  Future<void> terminer(AchatStore a);

  /// Tests : aucune boutique réelle.
  static bool desactivee = false;

  /// Boutique réelle, seulement dans l'appli installée depuis un store (jamais sur le web ni en démo).
  static Boutique? creer() {
    if (desactivee || !App.achatsStores || kIsWeb || kDemo || kCaptures) return null;
    if (defaultTargetPlatform == TargetPlatform.android) return BoutiqueIap('google');
    if (defaultTargetPlatform == TargetPlatform.iOS) return BoutiqueIap('apple');
    return null;
  }
}

class BoutiqueIap implements Boutique {
  BoutiqueIap(this.store);
  @override
  final String store;
  InAppPurchase get _iap => InAppPurchase.instance;
  final _flux = StreamController<AchatStore>.broadcast();
  StreamSubscription<List<PurchaseDetails>>? _abonnement;
  ProductDetails? _produit;

  @override
  String? get prix => _produit?.price;
  @override
  bool get pret => _produit != null;
  @override
  Stream<AchatStore> get achats => _flux.stream;

  @override
  Future<void> preparer(String produit) async {
    _abonnement ??= _iap.purchaseStream.listen((liste) {
      for (final p in liste) {
        final enAttente = p.status == PurchaseStatus.pending;
        final ok = p.status == PurchaseStatus.purchased || p.status == PurchaseStatus.restored;
        _flux.add(AchatStore(
          store: store,
          produit: p.productID,
          preuve: store == 'google' ? p.verificationData.serverVerificationData : (p.purchaseID ?? ''),
          enAttente: enAttente,
          annule: p.status == PurchaseStatus.canceled,
          erreur: p.status == PurchaseStatus.error ? (p.error?.message ?? 'Achat impossible.') : (ok || enAttente || p.status == PurchaseStatus.canceled ? null : 'Achat impossible.'),
          brut: p,
        ));
      }
    });
    if (!await _iap.isAvailable()) return;
    final r = await _iap.queryProductDetails({produit});
    _produit = r.productDetails.where((p) => p.id == produit).firstOrNull;
  }

  @override
  Future<bool> acheter(String produit, String compte) async {
    final p = _produit;
    if (p == null || p.id != produit) return false;
    return _iap.buyNonConsumable(purchaseParam: PurchaseParam(productDetails: p, applicationUserName: compte));
  }

  @override
  Future<void> restaurer(String compte) => _iap.restorePurchases(applicationUserName: compte);

  @override
  Future<void> terminer(AchatStore a) async {
    final p = a.brut;
    if (p is PurchaseDetails && p.pendingCompletePurchase) await _iap.completePurchase(p);
  }
}
