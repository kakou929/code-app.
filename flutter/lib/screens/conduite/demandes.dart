// Suivi des demandes : inscription, leçon, véhicule.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../logic/quiz.dart';
import '../../models.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import '../../logic/trajet.dart';
import 'suivi.dart';
import '../../nav.dart';

const _statuts = {
  'nouvelle': ('En attente', BadgeTone.accent),
  'confirmee': ('Confirmée', BadgeTone.ok),
  'refusee': ('Refusée', BadgeTone.ko),
  'annulee': ('Annulée', BadgeTone.muted),
};

String titreDemande(Demande d) => switch (d.type) {
      TypeDemande.inscription => 'Inscription',
      TypeDemande.vehicule => 'Commande de véhicule',
      TypeDemande.lecon => 'Leçon de conduite',
    };

class Demandes extends StatefulWidget {
  const Demandes({super.key});
  @override
  State<Demandes> createState() => _DemandesState();
}

class _DemandesState extends State<Demandes> {
  String erreur = '';

  @override
  void initState() {
    super.initState();
    _rafraichir();
  }

  Future<void> _rafraichir() async {
    setState(() => erreur = '');
    try {
      await context.read<AppState>().rafraichirDemandes();
    } catch (e) {
      if (mounted) setState(() => erreur = '$e');
    }
  }

  Future<void> _annuler(AppState s, Demande d) async {
    final ok = await confirmer(context,
        title: 'Annuler la demande ?',
        text: s.enLigne ? "L'auto-école sera prévenue de l'annulation." : "Elle sera retirée de cette liste. Prévenez aussi l'auto-école si vous lui avez déjà écrit.",
        confirm: 'Annuler la demande',
        danger: true);
    if (!ok) return;
    try {
      await s.removeDemande(d.id);
    } catch (e) {
      if (mounted) setState(() => erreur = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return CScreen(
      title: 'Mes demandes',
      back: true,
      right: s.enLigne ? IconButton(onPressed: _rafraichir, tooltip: 'Actualiser', icon: const AppIcon('refresh', size: 20, color: K.primary)) : null,
      children: [
        if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: S.md), child: Text(erreur, style: const TextStyle(color: K.ko))),
        if (s.conduite.demandes.isEmpty) const Empty(illus: 'ilCalendar', title: 'Aucune demande', text: "Vos demandes d'inscription, de leçon et de véhicule apparaîtront ici."),
        for (final d in s.conduite.demandes)
          Builder(builder: (_) {
            final a = s.ecole(d.autoEcoleId);
            final o = a?.offres.where((x) => x.id == d.offreId).firstOrNull;
            final (label, tone) = s.enLigne ? (_statuts[d.statut ?? 'nouvelle'] ?? _statuts['nouvelle']!) : ('À confirmer', BadgeTone.muted);
            return CCard(
              margin: const EdgeInsets.only(bottom: S.md),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [Expanded(child: Text(titreDemande(d), style: T.h3)), CBadge(label, tone: tone)]),
                const SizedBox(height: 6),
                Text('${a?.nom ?? ''}${o != null ? ' · ${o.titre}' : ''}', style: T.body),
                Text('${dateFr(d.date)} à ${d.creneau}', style: T.small),
                if (d.type == TypeDemande.vehicule)
                  Text('${d.boite == 'automatique' ? 'Boîte automatique' : 'Boîte manuelle'} · ${d.duree} h${(d.lieu ?? '').isNotEmpty ? ' · Prise en charge : ${d.lieu}' : ''}', style: T.small),
                if (d.type == TypeDemande.vehicule && d.distanceKm != null)
                  Text('Trajet ${kmFr(d.distanceKm!)} · ${fcfa(d.prixTrajet ?? 0)}', style: T.small.copyWith(color: K.text, fontWeight: FontWeight.w700)),
                if (d.moniteur != null) Text('Moniteur : ${d.moniteur}', style: T.small.copyWith(color: K.text)),
                if (d.vehicule != null) Text('Véhicule : ${d.vehicule}', style: T.small.copyWith(color: K.text)),
                if (d.type == TypeDemande.vehicule && d.statut == 'confirmee' && s.enLigne && d.depart != null)
                  Padding(
                    padding: const EdgeInsets.only(top: S.sm),
                    child: CButton('Suivre le véhicule', icon: 'pin', variant: BtnVariant.accent, height: 42, onPressed: () => ouvrirPleinEcran(context, SuiviScreen(demande: d))),
                  ),
                if (d.message.isNotEmpty) Text('« ${d.message} »', style: T.small),
                if ((d.reponse ?? '').isNotEmpty) Text('Réponse : ${d.reponse}', style: T.small.copyWith(color: K.text)),
                if (d.statut != 'annulee' && d.statut != 'refusee')
                  TextButton(
                    style: TextButton.styleFrom(padding: EdgeInsets.zero, minimumSize: const Size(0, 36), tapTargetSize: MaterialTapTargetSize.shrinkWrap),
                    onPressed: () => _annuler(s, d),
                    child: const Text('Annuler la demande', style: TextStyle(color: K.ko, fontWeight: FontWeight.w700)),
                  ),
              ]),
            );
          }),
      ],
    );
  }
}
