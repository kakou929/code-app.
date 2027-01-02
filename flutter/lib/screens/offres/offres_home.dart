// Onglet Offres (premier onglet) : grande photo d'annonce plein écran avec un titre en
// très gros caractères et un encart bleu, puis les offres repliées : formule 35 000 F,
// inscription à la promotion (formulaire déroulé seulement sur demande) et formules par catégorie.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/affiches.dart';
import '../../widgets/anime.dart';
import '../../widgets/bulle_chat.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import '../conduite/nos_offres.dart';
import '../conduite/paiement.dart';
import '../cours/promo.dart';

class OffresHome extends StatefulWidget {
  const OffresHome({super.key});
  @override
  State<OffresHome> createState() => _OffresHomeState();
}

class _OffresHomeState extends State<OffresHome> {
  final _inscription = GlobalKey();
  final _ouverte = OffreOuverte();

  @override
  void dispose() {
    _ouverte.dispose();
    super.dispose();
  }

  /// Bouton « Je m'inscris » de la grande photo : déroule le formulaire d'inscription et y fait défiler.
  void _voirInscription() {
    _ouverte.value = idInscription;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final c = _inscription.currentContext;
      if (c != null) {
        Scrollable.ensureVisible(
          c,
          duration: const Duration(milliseconds: 450),
          alignment: 0.02,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final bas = MediaQuery.paddingOf(context).bottom + kTabBarSpace;
    return Scaffold(
      backgroundColor: K.bg,
      // Plus haut que sur les autres onglets, pour ne pas couvrir le bouton de l'encart bleu.
      floatingActionButton: const Padding(
        padding: EdgeInsets.only(bottom: kTabBarSpace + 56),
        child: BulleChat(),
      ),
      body: SingleChildScrollView(
        padding: EdgeInsets.only(bottom: bas),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            GrandeAnnonce(onInscription: _voirInscription),
            Padding(
              padding: const EdgeInsets.fromLTRB(S.lg, S.xl, S.lg, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const AffichesOffres(),
                  Semantics(
                    header: true,
                    child: Text('Nos offres', style: T.h1),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Promotions et formules pour votre permis',
                    style: T.small,
                  ),
                  const SizedBox(height: S.lg),
                  ...contenuOffres(
                    context,
                    ouverte: _ouverte,
                    cleInscription: _inscription,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

const _ombre = [
  Shadow(color: Color(0x80000000), offset: Offset(0, 2), blurRadius: 10),
];

/// Grande photo d'annonce, sur toute la largeur et presque toute la hauteur de l'écran.
class GrandeAnnonce extends StatelessWidget {
  const GrandeAnnonce({super.key, required this.onInscription});
  final VoidCallback onInscription;

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final photo = st.image('promo');
    final mq = MediaQuery.of(context);
    final haut = mq.padding.top;
    final hauteur = mq.size.height.clamp(620.0, 1000.0);
    final w = mq.size.width;
    final taille = (w * 0.165).clamp(44.0, 84.0);
    final prix = fcfa(st.prixFormule).replaceAll('FCFA', 'F');
    final tel = st.telephoneAide.trim();
    // Sans photo choisie dans l'espace admin : l'affiche livrée avec l'appli, montrée en entier
    // (elle a déjà son titre), avec seulement le bouton d'appel et le bouton d'inscription.
    if (photo == null) {
      return _AfficheAccueil(
        hauteur: hauteur,
        tel: tel,
        onInscription: onInscription,
      );
    }
    return SizedBox(
      height: hauteur,
      child: Stack(
        fit: StackFit.expand,
        children: [
          // Photo d'accueil : zoom très lent, aller et retour.
          ZoomLent(
            child: Image.network(
              photo,
              fit: BoxFit.cover,
              alignment: const Alignment(0, -0.4),
              errorBuilder: (_, _, _) => Image.asset(
                'assets/images/promo.jpg',
                fit: BoxFit.cover,
                alignment: const Alignment(0, -0.4),
              ),
            ),
          ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: [0, 0.18, 0.42, 1],
                colors: [
                  Color(0x99070C24),
                  Color(0x00070C24),
                  Color(0x33070C24),
                  Color(0xE6070C24),
                ],
              ),
            ),
          ),
          // En-tête : nom de l'appli à gauche, bouton d'appel à droite.
          Positioned(
            left: S.lg,
            right: S.lg,
            top: haut + S.md,
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.asset(
                    'assets/images/icon.png',
                    width: 38,
                    height: 38,
                  ),
                ),
                const SizedBox(width: 10),
                const Text(
                  App.nom,
                  style: TextStyle(
                    fontFamily: 'Outfit',
                    color: Colors.white,
                    fontSize: 28,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.5,
                    shadows: _ombre,
                  ),
                ),
                const Spacer(),
                if (tel.isNotEmpty)
                  Semantics(
                    button: true,
                    label: 'Appeler Mondial Code',
                    excludeSemantics: true,
                    child: Material(
                      color: K.accent,
                      shape: const CircleBorder(),
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () => launchUrl(
                          Uri.parse('tel:${tel.replaceAll(' ', '')}'),
                        ).catchError((_) => false),
                        child: const SizedBox(
                          width: 50,
                          height: 50,
                          child: Center(
                            child: AppIcon('phone', size: 22, color: K.ink),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          // Titre en très gros caractères, puis l'encart bleu avec le bouton.
          Positioned(
            left: S.lg + 4,
            right: S.lg + 4,
            bottom: mq.padding.bottom + kTabBarSpace - S.sm,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Semantics(
                  header: true,
                  label: 'Ton permis, code et conduite, à $prix',
                  excludeSemantics: true,
                  child: Column(
                    children: [
                      for (final (i, (ligne, couleur)) in [
                        ('Ton permis,', K.accent),
                        ('code et conduite', K.accent),
                        ('à $prix', Colors.white),
                      ].indexed)
                        Apparition(
                          retard: Duration(milliseconds: 150 + 180 * i),
                          child: FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              ligne,
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                fontFamily: 'Outfit',
                                color: couleur,
                                fontSize: taille,
                                fontWeight: FontWeight.w800,
                                height: 0.98,
                                letterSpacing: -1.5,
                                shadows: _ombre,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                const SizedBox(height: S.xxl + 26),
                Apparition(
                  retard: const Duration(milliseconds: 750),
                  decalage: 40,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Container(
                        padding: const EdgeInsets.fromLTRB(
                          S.xl,
                          S.xl,
                          S.xl,
                          S.xl,
                        ),
                        decoration: BoxDecoration(
                          color: K.primary,
                          borderRadius: BorderRadius.circular(R.lg),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0x55000000),
                              blurRadius: 24,
                              offset: Offset(0, 10),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(right: 96),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'Promotion\nexceptionnelle',
                                    style: TextStyle(
                                      fontFamily: 'Outfit',
                                      color: Colors.white,
                                      fontSize: 26,
                                      fontWeight: FontWeight.w800,
                                      height: 1.0,
                                      letterSpacing: -0.6,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'avec ${App.nom}',
                                    style: const TextStyle(
                                      fontFamily: 'Outfit',
                                      color: K.accent,
                                      fontSize: 26,
                                      fontWeight: FontWeight.w800,
                                      height: 1.05,
                                      letterSpacing: -0.6,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: S.lg),
                            SizedBox(
                              height: 54,
                              child: Material(
                                color: K.ink,
                                borderRadius: BorderRadius.circular(R.pill),
                                child: InkWell(
                                  borderRadius: BorderRadius.circular(R.pill),
                                  onTap: onInscription,
                                  child: Center(
                                    child: Text(
                                      st.promoInscrite
                                          ? 'Déjà inscrit à la promo ✓'
                                          : "Je m'inscris à la promo",
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 17,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      Positioned(
                        right: -6,
                        top: -52,
                        child: Battement(
                          child: StickerPromo(
                            prix: st.prixFormule,
                            onTap: () => ouvrirPleinEcran(
                              context,
                              const ChoixFormule(id: 'code-conduite'),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Accueil avec l'affiche publicitaire livrée (1080 x 1920) : l'affiche sur toute la largeur,
/// le bouton d'appel en haut à droite et le bouton d'inscription en bas.
class _AfficheAccueil extends StatelessWidget {
  const _AfficheAccueil({
    required this.hauteur,
    required this.tel,
    required this.onInscription,
  });
  final double hauteur;
  final String tel;
  final VoidCallback onInscription;

  @override
  Widget build(BuildContext context) {
    final st = context.watch<AppState>();
    final mq = MediaQuery.of(context);
    return SizedBox(
      height: hauteur,
      child: Stack(
        fit: StackFit.expand,
        children: [
          const ColoredBox(color: Colors.white),
          Align(
            alignment: Alignment.topCenter,
            child: Image.asset(
              'assets/pub/affiche-accueil.jpg',
              width: double.infinity,
              fit: BoxFit.fitWidth,
              alignment: Alignment.topCenter,
              semanticLabel: 'Affiche : grande promotion, permis de conduire, toutes catégories, Mondiale Auto-École',
            ),
          ),
          Positioned(
            left: S.lg + 4,
            right: S.lg + 4,
            bottom: mq.padding.bottom + kTabBarSpace - S.sm,
            child: Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 56,
                    child: Material(
                      color: K.primary,
                      elevation: 6,
                      borderRadius: BorderRadius.circular(R.pill),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(R.pill),
                        onTap: onInscription,
                        child: Center(
                          child: Text(
                            st.promoInscrite
                                ? 'Déjà inscrit à la promo ✓'
                                : "Je m'inscris à la promo",
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 17,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                if (tel.isNotEmpty) ...[
                  const SizedBox(width: S.md),
                  Semantics(
                    button: true,
                    label: 'Appeler Mondial Code',
                    excludeSemantics: true,
                    child: Material(
                      color: K.accent,
                      shape: const CircleBorder(),
                      elevation: 6,
                      child: InkWell(
                        customBorder: const CircleBorder(),
                        onTap: () => launchUrl(
                          Uri.parse('tel:${tel.replaceAll(' ', '')}'),
                        ).catchError((_) => false),
                        child: const SizedBox(
                          width: 56,
                          height: 56,
                          child: Center(
                            child: AppIcon('phone', size: 22, color: K.ink),
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
