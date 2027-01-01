// Commander un véhicule : une voiture école avec moniteur ; départ et arrivée sur la carte, prix selon la distance.
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import '../../widgets/carte.dart';
import '../../logic/trajet.dart';
import 'commun.dart';
import 'demandes.dart';

class VehiculeScreen extends StatefulWidget {
  const VehiculeScreen({super.key, this.autoEcoleId});
  final String? autoEcoleId;
  @override
  State<VehiculeScreen> createState() => _VehiculeScreenState();
}

class _VehiculeScreenState extends State<VehiculeScreen> {
  final jours = prochainsJours();
  late String jour = isoJour(jours.first);
  String? ecoleId, creneau;
  String boite = 'manuelle';
  int duree = 1;
  Point? depart, arrivee;
  bool placerArrivee = false, localisation = false;
  String infoPosition = '';
  final lieu = TextEditingController(), note = TextEditingController();
  bool envoi = false;
  String erreur = '';
  final carte = MapController();

  /// Position de l'élève (GPS), avec son accord, pour placer le départ.
  Future<void> maPosition() async {
    setState(() { localisation = true; infoPosition = ''; });
    try {
      var perm = await Geolocator.checkPermission();
      if (perm == LocationPermission.denied) perm = await Geolocator.requestPermission();
      if (perm == LocationPermission.denied || perm == LocationPermission.deniedForever) {
        setState(() => infoPosition = 'Position refusée : touchez la carte pour placer le départ.');
        return;
      }
      final p = await Geolocator.getCurrentPosition(locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)));
      final ici = Point(p.latitude, p.longitude);
      setState(() {
        depart = ici;
        placerArrivee = true;
      });
      carte.move(ll(ici), 15);
    } catch (_) {
      if (mounted) setState(() => infoPosition = 'Position introuvable : touchez la carte pour placer le départ.');
    } finally {
      if (mounted) setState(() => localisation = false);
    }
  }

  @override
  void dispose() {
    lieu.dispose();
    note.dispose();
    super.dispose();
  }

  Widget _choix({required bool on, required String titre, required String texte, required VoidCallback onTap}) => Expanded(
        child: Semantics(
          inMutuallyExclusiveGroup: true,
          checked: on,
          label: titre,
          child: Material(
            color: on ? K.primarySoft : K.card,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.md), side: BorderSide(color: on ? K.primary : K.line, width: 1.5)),
            child: InkWell(
              borderRadius: BorderRadius.circular(R.md),
              onTap: onTap,
              child: Padding(
                padding: const EdgeInsets.all(S.md),
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(titre, style: T.h3.copyWith(color: on ? K.primary : K.text)),
                  const SizedBox(height: 2),
                  Text(texte, maxLines: 2, overflow: TextOverflow.ellipsis, style: T.small),
                ]),
              ),
            ),
          ),
        ),
      );

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final ecoles = s.autoEcoles.where((a) => a.categories.contains('B')).toList();
    final id = ecoleId ?? widget.autoEcoleId ?? s.profil?.autoEcoleId ?? (ecoles.isEmpty ? null : ecoles.first.id);
    final a = s.ecole(id);
    if (a == null) {
      return const CScreen(title: 'Commander un véhicule', back: true, noTabBar: true, children: [
        Empty(illus: 'ilCar', title: 'Aucune auto-école disponible', text: 'Les auto-écoles partenaires apparaîtront ici.'),
      ]);
    }
    final heure = creneau ?? (a.creneaux.isEmpty ? '' : a.creneaux.first);
    final ou = lieu.text.trim();
    final trajetManque = depart == null || arrivee == null;
    final km = trajetManque ? null : distanceKm(depart!, arrivee!);
    final prix = km == null ? null : prixTrajet(km, priseEnCharge: s.prixPriseEnCharge, parKm: s.prixKm);
    final p = s.profil;
    final message = [
      'Bonjour ${a.nom},',
      'je souhaite commander un véhicule avec moniteur pour ma conduite (${boite == 'automatique' ? 'boîte automatique' : 'boîte manuelle'}, $duree h).',
      'Date souhaitée : ${dateFr(jour)} à $heure.',
      if (ou.isNotEmpty) 'Prise en charge : $ou.',
      if (km != null) 'Trajet estimé : ${kmFr(km)}, ${fcfa(prix!)}.',
      if (p != null) 'Nom : ${p.prenom} ${p.nom}. Téléphone : ${p.telephone}.',
      if (note.text.trim().isNotEmpty) 'Message : ${note.text.trim()}',
      "(Envoyé depuis l'appli ${App.nom})",
    ].join('\n');

    Future<void> commander() async {
      setState(() {
        envoi = true;
        erreur = '';
      });
      try {
        await s.addDemande(Demande(id: s.nouvelId(), type: TypeDemande.vehicule, autoEcoleId: a.id, date: jour, creneau: heure, message: note.text.trim(), boite: boite, duree: duree, lieu: ou, depart: depart, arrivee: arrivee));
        if (!context.mounted) return;
        remplacer(context, DemandeEnvoyee(
          titre: s.enLigne ? 'Commande envoyée' : 'Commande enregistrée',
          texte: s.enLigne
              ? "${a.nom} a reçu votre commande. Sa réponse s'affichera dans « Mes demandes »."
              : "Elle est enregistrée dans « Mes demandes ». Envoyez-la à ${a.nom} par WhatsApp pour qu'elle confirme le véhicule.",
          illus: 'ilCarFront',
          tel: a.telephone,
          message: message,
          voirDemandes: const Demandes(),
        ));
      } catch (e) {
        setState(() => erreur = '$e');
      } finally {
        if (mounted) setState(() => envoi = false);
      }
    }

    return CScreen(title: 'Commander un véhicule', back: true, noTabBar: true, children: [
      const Text("Une voiture école à double commande, avec un moniteur de l'auto-école, pour vous entraîner à conduire.", style: T.small),
      const Gap(S.lg),
      const Text('Auto-école', style: T.h3),
      const Gap(S.md),
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(children: [
          for (final x in ecoles)
            Padding(
              padding: const EdgeInsets.only(right: S.sm),
              child: CChip('${x.nom} · ${x.commune}', active: x.id == a.id, onTap: () => setState(() {
                ecoleId = x.id;
                creneau = null;
              })),
            ),
        ]),
      ),
      const Gap(S.lg),
      const Text('Type de boîte', style: T.h3),
      const Gap(S.md),
      Row(children: [
        _choix(on: boite == 'manuelle', titre: 'Manuelle', texte: 'Le permis le plus courant', onTap: () => setState(() => boite = 'manuelle')),
        const SizedBox(width: S.sm),
        _choix(on: boite == 'automatique', titre: 'Automatique', texte: 'Plus simple, permis limité à cette boîte', onTap: () => setState(() => boite = 'automatique')),
      ]),
      const Gap(S.xl),
      const Text('Jour', style: T.h3),
      const Gap(S.md),
      JourPicker(jours: jours, valeur: jour, onChanged: (v) => setState(() => jour = v)),
      const Gap(S.lg),
      const Text('Heure de départ', style: T.h3),
      const Gap(S.md),
      Wrap(spacing: S.sm, runSpacing: S.sm, children: [for (final c in a.creneaux) CChip(c, active: c == heure, onTap: () => setState(() => creneau = c))]),
      const Gap(S.xl),
      const Text('Durée', style: T.h3),
      const Gap(S.md),
      Wrap(spacing: S.sm, children: [for (final h in [1, 2, 3]) CChip('$h h', active: duree == h, onTap: () => setState(() => duree = h))]),
      const Gap(S.xl),
      const Text('Trajet', style: T.h3),
      const Gap(S.xs),
      Text(placerArrivee ? "Touchez la carte à l'endroit où vous voulez aller." : 'Touchez la carte là où le moniteur doit venir vous chercher.', style: T.small),
      const Gap(S.md),
      Row(children: [
        CChip('Départ${depart == null ? '' : ' ✓'}', active: !placerArrivee, onTap: () => setState(() => placerArrivee = false)),
        const SizedBox(width: S.sm),
        CChip('Arrivée${arrivee == null ? '' : ' ✓'}', active: placerArrivee, onTap: () => setState(() => placerArrivee = true)),
        const Spacer(),
        TextButton(onPressed: localisation ? null : maPosition, child: Text(localisation ? 'Recherche…' : 'Ma position', style: const TextStyle(color: K.primary, fontWeight: FontWeight.w800))),
      ]),
      if (infoPosition.isNotEmpty) Padding(padding: const EdgeInsets.only(bottom: S.sm), child: Text(infoPosition, style: T.small)),
      CarteTrajet(
        controller: carte,
        depart: depart,
        arrivee: arrivee,
        onTap: (p) => setState(() {
          if (placerArrivee) {
            arrivee = p;
          } else {
            depart = p;
            if (arrivee == null) placerArrivee = true;
          }
        }),
      ),
      const Gap(S.md),
      if (km != null)
        CCard(
          color: K.primarySoft,
          border: K.primarySoft,
          child: Row(children: [
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Prix du trajet', style: T.small),
              Text(fcfa(prix!), style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 26, fontWeight: FontWeight.w800)),
            ])),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(kmFr(km), style: T.h3),
              Text('environ ${minutesEstimees(km)} min', style: T.small),
            ]),
          ]),
        ),
      if (km != null)
        Padding(
          padding: const EdgeInsets.only(top: S.xs, bottom: S.md),
          child: Text('Prise en charge ${fcfa(s.prixPriseEnCharge)} + ${fcfa(s.prixKm)} par km, selon la distance.', style: T.small),
        ),
      const Gap(S.sm),
      CField(label: 'Commune et repère (facultatif)', controller: lieu, placeholder: 'Ex. Cocody Angré, devant la pharmacie du carrefour', maxLength: 200, onChanged: (_) => setState(() {})),
      // Position de prise en charge envoyée au numéro de l'auto-école par WhatsApp, avec le repère.
      if (depart != null && RegExp(r'^\d{8,15}$').hasMatch(s.telephoneAide.replaceAll(RegExp(r'\D'), '')))
        Padding(
          padding: const EdgeInsets.only(bottom: S.md),
          child: CButton('Envoyer ma position sur WhatsApp', icon: 'whatsapp', variant: BtnVariant.ghost, onPressed: () {
            final tel = s.telephoneAide.replaceAll(RegExp(r'\D'), '');
            final repere = lieu.text.trim();
            final texte = 'Bonjour, voici ma position pour la prise en charge : https://maps.google.com/?q=${depart!.lat.toStringAsFixed(6)},${depart!.lng.toStringAsFixed(6)}${repere.isEmpty ? '' : '\nRepère : $repere'}';
            launchUrl(Uri.parse('https://wa.me/$tel?text=${Uri.encodeComponent(texte)}'), mode: LaunchMode.externalApplication).catchError((_) => false);
          }),
        ),
      CField(label: 'Message (facultatif)', controller: note, placeholder: "Ex. je veux m'entraîner aux créneaux", maxLines: 3, maxLength: 500, onChanged: (_) => setState(() {})),
      if (s.enLigne && !s.connecte)
        const CompteRequis(texte: "Créez votre compte ${App.nom} pour commander un véhicule et suivre la réponse de l'auto-école.")
      else
        CButton(s.enLigne ? (envoi ? 'Envoi…' : 'Commander le véhicule') : 'Enregistrer ma commande', variant: BtnVariant.accent, icon: 'check',
            disabled: envoi || heure.isEmpty || trajetManque, onPressed: commander),
      if (trajetManque)
        const Padding(padding: EdgeInsets.only(top: S.sm), child: Text('Placez le départ et l\'arrivée sur la carte pour voir le prix.', textAlign: TextAlign.center, style: T.small)),
      if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.md), child: Text(erreur, textAlign: TextAlign.center, style: const TextStyle(color: K.ko))),
      const Padding(
        padding: EdgeInsets.only(top: S.md),
        child: Text("L'auto-école confirme le véhicule et le prix. Une fois la commande confirmée, suivez l'arrivée du véhicule sur la carte dans « Mes demandes ».", textAlign: TextAlign.center, style: T.small),
      ),
    ]);
  }
}
