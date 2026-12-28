// Onglet Conduite : heures, véhicule, offres, demandes, livret, aide.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'commun.dart';
import '../profil/echanges.dart';
import 'demandes.dart';
import 'heures.dart';
import 'livret.dart';
import 'nos_offres.dart';
import 'vehicule.dart';

class ConduiteHome extends StatelessWidget {
  const ConduiteHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.conduite;
    final ouvertes = c.demandes.where((d) => d.enCours).length;
    final acquis = s.content.competences.where((x) => c.competences[x.id] == 2).length;
    final total = s.content.competences.length;
    return CScreen(title: 'Conduite', children: [
      HeroCard(
        title: 'Permis de conduire',
        text: 'Vos heures de conduite avec les auto-écoles partenaires de ${App.nom}.',
        illus: 'ilCarFront',
        child: Padding(
          padding: const EdgeInsets.only(top: S.xl),
          child: Row(children: [
            Expanded(child: _Jauge(titre: 'Heures de conduite', valeur: '${nombreFr(c.heures)} h', sur: '/ ${c.objectifHeures} h', part: c.heures / c.objectifHeures)),
            const SizedBox(width: S.xl),
            Expanded(child: _Jauge(titre: 'Compétences acquises', valeur: '$acquis', sur: '/ $total', part: total == 0 ? 0 : acquis / total, couleur: K.sun)),
          ]),
        ),
      ),
      const Gap(S.lg),
      CCard(
        color: K.accent,
        border: K.accent,
        label: 'Commander un véhicule',
        onTap: () => ouvrirPleinEcran(context, const VehiculeScreen()),
        child: Row(children: [
          Container(width: 52, height: 52, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)), clipBehavior: Clip.antiAlias, alignment: Alignment.center, child: s.image('vehicule') != null ? ImageRubrique(s.image('vehicule')!, width: 52, height: 52, radius: 16, repli: const AppIcon('ilCarFront', size: 36)) : const AppIcon('ilCarFront', size: 36)),
          const SizedBox(width: S.md),
          const Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('Commander un véhicule', style: TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 19, fontWeight: FontWeight.w800)),
              SizedBox(height: 2),
              Text("Une voiture école avec moniteur, à l'heure et au lieu de votre choix.", style: TextStyle(color: Color(0xFF2B3410), fontSize: 13, height: 1.4)),
            ]),
          ),
          const AppIcon('chevronRight', size: 20, color: K.ink),
        ]),
      ),
      const Section('Offres du moment'),
      RowTile(illus: 'ilMegaphone', image: s.image('offres'), title: 'Nos offres', subtitle: '${App.formule} à ${fcfa(s.prixFormule)}, et les auto-écoles partenaires.', onTap: () => ouvrir(context, const NosOffres())),
      if (c.demandes.isNotEmpty)
        RowTile(icon: 'calendar', title: 'Mes demandes', subtitle: '$ouvertes demande${ouvertes > 1 ? 's' : ''} en cours', onTap: () => ouvrir(context, const Demandes())),
      const Section('Mon apprentissage'),
      RowTile(illus: 'ilMemo', image: s.image('livret'), title: "Livret d'apprentissage", subtitle: 'Les compétences à acquérir, étape par étape', onTap: () => ouvrir(context, const Livret())),
      RowTile(illus: 'ilCalendar', image: s.image('heures'), title: 'Mes heures de conduite', subtitle: 'Notez chaque leçon et suivez votre total', onTap: () => ouvrir(context, const Heures())),
      const Section("Besoin d'aide ?"),
      CCard(
        child: Column(children: [
          Row(children: [
            Container(width: 52, height: 52, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(16)), alignment: Alignment.center, child: const AppIcon('ilHeadset', size: 34)),
            const SizedBox(width: S.md),
            const Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('Une question ?', style: T.h3),
                Text('Un conseiller ${App.nom} vous répond par téléphone ou sur WhatsApp.', style: T.small),
              ]),
            ),
          ]),
          const Gap(S.lg),
          Contact(tel: s.telephoneAide, message: "Bonjour, j'ai une question sur l'appli ${App.nom}."),
          if (s.enLigne && s.connecte) ...[
            const Gap(S.sm),
            CButton("Écrire à l'équipe dans l'appli", variant: BtnVariant.ghost, icon: 'chevronRight', onPressed: () => ouvrirPleinEcran(context, const MessagesScreen())),
          ],
        ]),
      ),
    ]);
  }
}

class _Jauge extends StatelessWidget {
  const _Jauge({required this.titre, required this.valeur, required this.sur, required this.part, this.couleur = K.accent});
  final String titre, valeur, sur;
  final double part;
  final Color couleur;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(titre, style: T.small.copyWith(color: const Color(0xFFDCE4FF))),
        const SizedBox(height: 6),
        Text.rich(TextSpan(text: '$valeur ', style: T.h2.copyWith(color: Colors.white), children: [TextSpan(text: sur, style: T.small.copyWith(color: const Color(0xFFDCE4FF)))])),
        const SizedBox(height: 6),
        CProgress(part, color: couleur, background: const Color(0x40FFFFFF)),
      ]);
}
