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
import 'notes.dart';
import '../cours/theorie.dart';
import '../cours/panneaux.dart' show montrerContenuFerme;
import 'vehicule.dart';
import 'reserver_moniteur.dart';
import '../programme/programme.dart';

class ConduiteHome extends StatelessWidget {
  const ConduiteHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.conduite;
    final ouvertes = c.demandes.where((d) => d.enCours).length;
    final acquis = s.content.competences.where((x) => c.competences[x.id] == 2).length;
    final total = s.content.competences.length;
    final pratique = s.content.chapters.where((x) => x.id == 'pratique').firstOrNull;
    return CScreen(title: 'Conduite', bulle: true, children: [
      if (s.calendrier.renseigne) const CarteProgramme(),
      CarteProgression(heures: c.heures, objectifHeures: c.objectifHeures, acquis: acquis, total: total),
      const Section('Mon apprentissage'),
      RowTile(vignette: 'livret', image: s.image('livret'), title: "Livret d'apprentissage", subtitle: '$acquis compétence${acquis > 1 ? 's' : ''} acquise${acquis > 1 ? 's' : ''} sur $total', onTap: () => ouvrir(context, const Livret())),
      CCard(
        color: K.accent,
        border: K.accent,
        label: 'Commander un véhicule',
        margin: const EdgeInsets.only(bottom: S.sm),
        onTap: () => ouvrirPleinEcran(context, const VehiculeScreen()),
        child: Row(children: [
          s.image('vehicule') != null
              ? ImageRubrique(s.image('vehicule')!, width: 96, height: 72, radius: 16, repli: const Illustration('vehicule', width: 96, height: 72, radius: 16))
              : const Illustration('vehicule', width: 96, height: 72, radius: 16),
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
      RowTile(icon: 'driver', title: 'Nos moniteurs', subtitle: 'Choisissez votre moniteur et réservez une leçon', onTap: () => ouvrir(context, const ReserverAvecMoniteur())),
      RowTile(icon: 'calendar', title: 'Mes leçons avec un moniteur', subtitle: 'Demandes, leçons prévues et avis', onTap: () => ouvrir(context, const MesLecons())),
      RowTile(vignette: 'heures', image: s.image('heures'), title: 'Mes heures de conduite', subtitle: '${nombreFr(c.heures)} h sur ${c.objectifHeures} h conseillées', onTap: () => ouvrir(context, const Heures())),
      if (c.demandes.isNotEmpty)
        RowTile(icon: 'calendar', title: 'Mes demandes', subtitle: '$ouvertes demande${ouvertes > 1 ? 's' : ''} en cours', onTap: () => ouvrir(context, const Demandes())),
      if (pratique != null) ...[
        const Section('Cours pour la conduite'),
        for (final l in pratique.lessons)
          Builder(builder: (_) {
            final ouvert = s.peutVoirLecon(l.id);
            return RowTile(
              vignette: ouvert ? 'pratique' : null,
              icon: ouvert ? null : 'lock',
              title: l.titre,
              subtitle: ouvert ? '${l.minutes} min de lecture' : 'Réservé aux élèves inscrits',
              onTap: () {
                if (!ouvert) {
                  montrerContenuFerme(context, 'leçons', 'chapitre');
                  return;
                }
                s.voirLecon(l.id);
                ouvrir(context, LeconScreen(id: l.id));
              },
            );
          }),
      ],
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
