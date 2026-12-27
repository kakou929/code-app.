// Page « Nos offres » : la formule Code + conduite, son prix et le bouton de paiement,
// puis l'accès aux auto-écoles partenaires.
import '../offres/inscription_promo.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'offres.dart';
import 'paiement.dart';
import '../../models.dart';

/// Vrai si [lien] est une adresse https utilisable pour payer.
bool lienPaiementOk(String lien) => RegExp(r'^https://\S+$').hasMatch(lien);

class NosOffres extends StatelessWidget {
  const NosOffres({super.key});

  @override
  Widget build(BuildContext context) => CScreen(title: 'Nos offres', back: true, children: contenuOffres(context));
}

/// Contenu des offres, partagé par l'onglet Offres et la page « Nos offres ».
/// [cleFormules] : repère pour faire défiler jusqu'aux formules par catégorie.
List<Widget> contenuOffres(BuildContext context, {bool avecImage = true, Key? cleFormules}) {
    final s = context.watch<AppState>();
    final img = avecImage ? s.image('offres') : null;
    final principale = s.formules.where((f) => f.id == 'code-conduite').firstOrNull ?? Formule('code-conduite', App.formule, s.prixFormule);
    final autres = s.formules.where((f) => f.id != principale.id).toList();
    void choisir(Formule f) => ouvrirPleinEcran(context, ChoixFormule(id: f.id));
    return [
      if (img != null) ...[
        ImageRubrique(img, height: 170, radius: R.lg),
        const Gap(S.lg),
      ],
      if (s.commandes.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: S.lg),
          child: RowTile(icon: 'doc', title: 'Ma formule : ${s.commandeEnCours!.formule}', subtitle: 'Paiements, échéancier et reçus', onTap: () => ouvrir(context, const PaiementScreen())),
        ),
      Container(
        key: cleFormules,
        padding: const EdgeInsets.all(S.xl),
        decoration: BoxDecoration(color: K.primary, borderRadius: BorderRadius.circular(R.lg)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const CBadge('FORMULE'),
          const Gap(S.md),
          Text(principale.nom, style: const TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 28, fontWeight: FontWeight.w800, height: 1.1)),
          const Gap(S.sm),
          Text(fcfa(principale.prix), style: const TextStyle(fontFamily: 'Outfit', color: K.accent, fontSize: 40, fontWeight: FontWeight.w800, height: 1.05)),
          const Gap(S.lg),
          for (final l in const [
            'Préparation complète au code dans l\'appli : examen blanc, séries, cours et panneaux',
            'Leçons de conduite avec une auto-école partenaire',
            'Suivi de vos heures et de vos compétences',
          ])
            _Coche(l, clair: true),
          const Gap(S.md),
          CButton('Choisir cette formule', variant: BtnVariant.accent, onPressed: () => choisir(principale)),
        ]),
      ),
      Section('Inscription à la promotion ${fcfa(principale.prix)}'),
      const InscriptionPromo(),
      const Gap(S.lg),
      if (autres.isNotEmpty)
        RowTile(
          icon: 'doc',
          title: 'Formule permis par catégorie',
          subtitle: 'Catégories ${autres.map((f) => f.nom.replaceAll(RegExp(r'^Catégories? '), '')).join(' · ')}',
          onTap: () => ouvrir(context, const FormulesCategories()),
        ),
      const Section('Auto-écoles partenaires'),
      RowTile(
        illus: 'ilCar',
        image: s.image('autoecoles'),
        title: 'Offres des auto-écoles',
        subtitle: 'Les promotions permis de conduire près de chez vous.',
        onTap: () => ouvrir(context, const Offres()),
      ),
    ];
}

class _Coche extends StatelessWidget {
  const _Coche(this.texte, {this.clair = false});
  final String texte;
  final bool clair;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: S.sm),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            margin: const EdgeInsets.only(top: 1),
            width: 22, height: 22,
            decoration: BoxDecoration(color: clair ? K.accent : K.okSoft, shape: BoxShape.circle),
            alignment: Alignment.center,
            child: AppIcon('check', size: 14, color: clair ? K.ink : K.ok),
          ),
          const SizedBox(width: S.sm),
          Expanded(child: Text(texte, style: TextStyle(color: clair ? Colors.white : K.text, fontSize: 14, height: 1.4))),
        ]),
      );
}

class _CarteFormule extends StatelessWidget {
  const _CarteFormule({required this.f, required this.onTap});
  final Formule f;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => CCard(
        margin: const EdgeInsets.only(bottom: S.md),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: Text(f.nom, style: T.h2.copyWith(fontSize: 20))),
            if (f.enPlusieursFois) const CBadge('En 3 fois'),
          ]),
          const Gap(S.xs),
          Text(fcfa(f.prix), style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 30, fontWeight: FontWeight.w800)),
          if (f.enPlusieursFois) Text('ou ${echeancierTexte(f.versements)}', style: T.small),
          const Gap(S.md),
          for (final d in f.details) _Coche(d),
          const Gap(S.sm),
          CButton('Choisir cette formule', onPressed: onTap),
        ]),
      );
}

/// Les formules permis par catégorie (A à E, A et B, A), sur une page à part.
class FormulesCategories extends StatelessWidget {
  const FormulesCategories({super.key});
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final autres = s.formules.where((f) => f.id != 'code-conduite').toList();
    return CScreen(title: 'Formule permis par catégorie', back: true, children: [
      const Text('Choisissez la formule qui correspond au permis que vous préparez.', style: T.body),
      const Gap(S.lg),
      for (final f in autres) _CarteFormule(f: f, onTap: () => ouvrirPleinEcran(context, ChoixFormule(id: f.id))),
    ]);
  }
}
