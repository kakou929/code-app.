// Fiche d'une auto-école : adresse, offres, réservation, véhicule.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../logic/quiz.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'reserver.dart';
import 'vehicule.dart';

class AutoEcoleScreen extends StatelessWidget {
  const AutoEcoleScreen({super.key, required this.id});
  final String id;
  @override
  Widget build(BuildContext context) {
    final a = context.watch<AppState>().ecole(id);
    if (a == null) return const CScreen(title: 'Auto-école', back: true, children: [Text('Auto-école introuvable.', style: T.body)]);
    return CScreen(title: a.nom, back: true, children: [
      CCard(
        child: Column(children: [
          Row(children: [const AppIcon('pin', size: 18, color: K.primary), const SizedBox(width: S.sm), Expanded(child: Text('${a.adresse}, ${a.commune}', style: T.body))]),
          const Gap(S.sm),
          Row(children: [const AppIcon('star', size: 18, color: K.sun), const SizedBox(width: S.sm), Expanded(child: Text('${a.note.toString().replaceAll('.', ',')} sur 5, ${a.avis} avis', style: T.body))]),
        ]),
      ),
      const Section('Offres'),
      for (final o in a.offres) _OffreCard(a: a, o: o),
      CButton('Réserver une leçon de conduite', icon: 'calendar', variant: BtnVariant.ghost,
          onPressed: () => ouvrirPleinEcran(context, ReserverScreen(autoEcoleId: a.id, type: TypeDemande.lecon))),
      const Gap(S.sm),
      CButton('Commander un véhicule', icon: 'ilCarFront', variant: BtnVariant.ghost, onPressed: () => ouvrirPleinEcran(context, VehiculeScreen(autoEcoleId: a.id))),
    ]);
  }
}

class _OffreCard extends StatelessWidget {
  const _OffreCard({required this.a, required this.o});
  final AutoEcole a;
  final Offre o;
  @override
  Widget build(BuildContext context) => CCard(
        margin: const EdgeInsets.only(bottom: S.md),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: Text(o.titre, style: T.h3)),
            if (o.remise != null) CBadge('-${o.remise} %'),
          ]),
          const Gap(S.sm),
          Wrap(crossAxisAlignment: WrapCrossAlignment.end, spacing: S.sm, children: [
            Text(fcfa(o.prix), style: const TextStyle(color: K.primary, fontSize: 24, fontWeight: FontWeight.w900)),
            if (o.prixAvant != null)
              Padding(padding: const EdgeInsets.only(bottom: 4), child: Text(fcfa(o.prixAvant!), style: const TextStyle(color: K.faint, decoration: TextDecoration.lineThrough))),
          ]),
          const Gap(S.sm),
          for (final d in o.details)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const AppIcon('check', size: 16, color: K.ok),
                const SizedBox(width: S.sm),
                Expanded(child: Text(d, style: T.small.copyWith(color: K.text))),
              ]),
            ),
          if (o.finLe != null) Text("Offre valable jusqu'au ${dateFr(o.finLe!)}", style: T.small),
          const Gap(S.md),
          CButton(o.heures >= 8 ? "Je m'inscris" : 'Choisir ce pack', variant: BtnVariant.accent,
              onPressed: () => ouvrirPleinEcran(context, ReserverScreen(autoEcoleId: a.id, offreId: o.id, type: TypeDemande.inscription))),
        ]),
      );
}
