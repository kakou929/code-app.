// Commander un véhicule : une voiture école avec moniteur, pour une durée et un lieu de départ choisis.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../models.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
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
  bool chezMoi = false;
  final lieu = TextEditingController(), note = TextEditingController();
  bool envoi = false;
  String erreur = '';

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
    final ou = chezMoi ? lieu.text.trim() : '';
    final adresseManque = chezMoi && lieu.text.trim().length < 4;
    final p = s.profil;
    final message = [
      'Bonjour ${a.nom},',
      'je souhaite commander un véhicule avec moniteur pour ma conduite (${boite == 'automatique' ? 'boîte automatique' : 'boîte manuelle'}, $duree h).',
      'Date souhaitée : ${dateFr(jour)} à $heure.',
      ou.isNotEmpty ? 'Prise en charge : $ou.' : "Départ de l'auto-école.",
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
        await s.addDemande(Demande(id: s.nouvelId(), type: TypeDemande.vehicule, autoEcoleId: a.id, date: jour, creneau: heure, message: note.text.trim(), boite: boite, duree: duree, lieu: ou));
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
      const Text('Lieu de départ', style: T.h3),
      const Gap(S.md),
      IntrinsicHeight(
        child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          _choix(on: !chezMoi, titre: "À l'auto-école", texte: '${a.adresse}, ${a.commune}', onTap: () => setState(() => chezMoi = false)),
          const SizedBox(width: S.sm),
          _choix(on: chezMoi, titre: 'Venir me chercher', texte: "Selon la zone desservie par l'auto-école", onTap: () => setState(() => chezMoi = true)),
        ]),
      ),
      const Gap(S.lg),
      if (chezMoi)
        CField(label: 'Adresse de prise en charge', controller: lieu, placeholder: 'Ex. Cocody Angré, devant la pharmacie', maxLength: 200, onChanged: (_) => setState(() {})),
      CField(label: 'Message (facultatif)', controller: note, placeholder: "Ex. je veux m'entraîner aux créneaux", maxLines: 3, maxLength: 500, onChanged: (_) => setState(() {})),
      if (s.enLigne && !s.connecte)
        const CompteRequis(texte: "Créez votre compte ${App.nom} pour commander un véhicule et suivre la réponse de l'auto-école.")
      else
        CButton(s.enLigne ? (envoi ? 'Envoi…' : 'Commander le véhicule') : 'Enregistrer ma commande', variant: BtnVariant.accent, icon: 'check',
            disabled: envoi || heure.isEmpty || adresseManque, onPressed: commander),
      if (adresseManque)
        const Padding(padding: EdgeInsets.only(top: S.sm), child: Text("Indiquez l'adresse où le moniteur doit venir vous chercher.", textAlign: TextAlign.center, style: T.small)),
      if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.md), child: Text(erreur, textAlign: TextAlign.center, style: const TextStyle(color: K.ko))),
      const Padding(
        padding: EdgeInsets.only(top: S.md),
        child: Text("L'auto-école confirme le véhicule, le prix et le paiement directement avec vous. Rien n'est payé dans l'appli.", textAlign: TextAlign.center, style: T.small),
      ),
    ]);
  }
}
