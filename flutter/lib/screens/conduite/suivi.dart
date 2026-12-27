// Suivi du véhicule en direct, comme une appli de VTC : la position du moniteur s'actualise toutes les 4 secondes.
import 'dart:async';
import 'package:flutter_map/flutter_map.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../logic/trajet.dart';
import '../../models.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/carte.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

class SuiviScreen extends StatefulWidget {
  const SuiviScreen({super.key, required this.demande, this.intervalle = const Duration(seconds: 4)});
  final Demande demande;
  final Duration intervalle;
  @override
  State<SuiviScreen> createState() => _SuiviScreenState();
}

class _SuiviScreenState extends State<SuiviScreen> {
  SuiviVehicule? suivi;
  String erreur = '';
  Timer? _minuteur;
  final carte = MapController();
  bool _centre = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _actualiser());
    _minuteur = Timer.periodic(widget.intervalle, (_) => _actualiser());
  }

  @override
  void dispose() {
    _minuteur?.cancel();
    super.dispose();
  }

  Future<void> _actualiser() async {
    try {
      final r = await context.read<AppState>().suivreVehicule(widget.demande.id);
      if (!mounted) return;
      setState(() { suivi = r; erreur = ''; });
      if (r.position != null && !_centre) {
        _centre = true;
        carte.move(ll(entre(r.position!, r.depart ?? r.position!, 0.5)), 14);
      }
    } catch (e) {
      if (mounted) setState(() => erreur = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = widget.demande;
    final depart = suivi?.depart ?? d.depart, arrivee = suivi?.arrivee ?? d.arrivee, pos = suivi?.position;
    final km = pos != null && depart != null ? distanceKm(pos, depart) : null;
    final arrive = km != null && km < 0.15;
    final (titre, texte) = switch (suivi?.statut) {
      null => ('Recherche du véhicule…', 'Un instant.'),
      'confirmee' when pos == null => ('Commande confirmée', "Le moniteur n'a pas encore partagé sa position. Elle s'affichera ici dès son départ."),
      'confirmee' when arrive => ('Le véhicule est arrivé', 'Le moniteur vous attend au point de départ.'),
      'confirmee' => ('Le véhicule arrive', 'À ${kmFr(km!)}, environ ${minutesEstimees(km)} min.'),
      'nouvelle' => ('En attente de confirmation', "L'auto-école n'a pas encore confirmé la commande."),
      _ => ('Commande ${suivi!.statut == 'annulee' ? 'annulée' : 'refusée'}', suivi!.reponse),
    };
    return CScreen(title: 'Suivi du véhicule', back: true, noTabBar: true, children: [
      CarteTrajet(controller: carte, depart: depart, arrivee: arrivee, vehicule: pos, hauteur: 380),
      const Gap(S.md),
      CCard(
        child: Row(children: [
          Container(
            width: 48, height: 48,
            decoration: const BoxDecoration(color: K.sun, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: const AppIcon('ilCarFront', size: 30),
          ),
          const SizedBox(width: S.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(titre, style: T.h3),
            if (texte.isNotEmpty) Text(texte, style: T.small),
          ])),
        ]),
      ),
      if (d.distanceKm != null) ...[
        const Gap(S.sm),
        Text('Trajet ${kmFr(d.distanceKm!)} · ${fcfa(d.prixTrajet ?? 0)}', style: T.small),
      ],
      if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.sm), child: Text(erreur, style: const TextStyle(color: K.ko))),
      const Gap(S.sm),
      const Text('La position du véhicule est mise à jour toutes les 4 secondes.', style: T.small),
    ]);
  }
}
