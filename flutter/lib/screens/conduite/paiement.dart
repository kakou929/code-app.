// Choix d'une formule, paiement en 1 ou 3 fois, suivi des versements et reçus.
// L'élève paie avec le lien de paiement réglé dans l'espace admin ; l'auto-école enregistre ensuite
// le versement dans l'espace admin, ce qui crée le reçu.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../models.dart';
import '../../services/api.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'commun.dart';
import 'nos_offres.dart';
import 'payer_mobile.dart';
import '../offres/detail_formule.dart';

/// « 50 000 FCFA, puis 2 × 30 000 FCFA » ou « 3 versements : … ».
String echeancierTexte(List<int> v) {
  if (v.length <= 1) return 'En une fois';
  final reste = v.skip(1).toList();
  final pareils = reste.every((x) => x == reste.first);
  return pareils ? '${fcfa(v.first)}, puis ${reste.length} × ${fcfa(reste.first)}' : v.map(fcfa).join(' + ');
}

String dateCourte(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return iso;
  return '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';
}

class ChoixFormule extends StatefulWidget {
  const ChoixFormule({super.key, required this.id});
  final String id;
  @override
  State<ChoixFormule> createState() => _ChoixFormuleState();
}

class _ChoixFormuleState extends State<ChoixFormule> {
  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final f = s.formules.where((x) => x.id == widget.id).firstOrNull;
    if (f == null) return const CScreen(title: 'Formule', back: true, children: [Text('Formule introuvable.', style: T.body)]);
    return CScreen(title: 'Choisir ma formule', back: true, noTabBar: true, children: [
      CCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(f.nom, style: T.h2),
          const Gap(S.xs),
          Text(fcfa(f.prix), style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 30, fontWeight: FontWeight.w800)),
          const Gap(S.sm),
          for (final d in f.details) Padding(padding: const EdgeInsets.only(top: 4), child: Row(children: [const AppIcon('check', size: 16, color: K.ok), const SizedBox(width: 6), Expanded(child: Text(d, style: T.small))])),
          if (f.id == 'code-conduite') ...[const Gap(S.md), const DetailFormule()],
        ]),
      ),
      const Section('Mode de paiement'),
      ModePaiement(f: f),
    ]);
  }
}

/// Mode de paiement d'une formule (en une fois ou en plusieurs fois), puis le bouton pour continuer vers le paiement.
class ModePaiement extends StatefulWidget {
  const ModePaiement({super.key, required this.f});
  final Formule f;
  @override
  State<ModePaiement> createState() => _ModePaiementState();
}

class _ModePaiementState extends State<ModePaiement> {
  String mode = '1x';
  bool busy = false;
  String? err;

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final f = widget.f;
    final maintenant = mode == '3x' ? f.versements.first : f.prix;
    Future<void> valider() async {
      setState(() { busy = true; err = null; });
      try {
        await s.choisirFormule(f.id, mode);
        if (context.mounted) ouvrir(context, const PaiementScreen());
      } catch (e) {
        setState(() => err = e is ApiError ? e.message : 'Une erreur est survenue. Réessayez.');
      } finally {
        if (mounted) setState(() => busy = false);
      }
    }

    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      _Mode(titre: 'Paiement en une fois', texte: 'Wave ou Orange Money, reçu dès le paiement', montant: f.prix, actif: mode == '1x', onTap: () => setState(() => mode = '1x')),
      if (f.enPlusieursFois)
        _Mode(titre: 'Paiement en ${f.versements.length} fois', texte: echeancierTexte(f.versements), montant: f.versements.first, suffixe: "aujourd'hui",
            actif: mode == '3x', onTap: () => setState(() => mode = '3x')),
      const Gap(S.sm),
      if (!s.connecte)
        const CompteRequis(texte: 'Créez votre compte ${App.nom} pour choisir votre formule et recevoir vos reçus.')
      else ...[
        if (err != null) ErrorLine(err!),
        CButton(busy ? 'Un instant…' : 'Payer ${fcfa(maintenant)}', disabled: busy, onPressed: valider),
      ],
    ]);
  }
}

class _Mode extends StatelessWidget {
  const _Mode({required this.titre, required this.texte, required this.montant, required this.actif, required this.onTap, this.suffixe});
  final String titre, texte;
  final String? suffixe;
  final int montant;
  final bool actif;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        selected: actif,
        child: CCard(
          onTap: onTap,
          label: titre,
          color: actif ? K.primarySoft : K.card,
          border: actif ? K.primary : K.line,
          margin: const EdgeInsets.only(bottom: S.sm),
          child: Row(children: [
            Container(
              width: 22, height: 22,
              decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: actif ? K.primary : K.faint, width: 2)),
              alignment: Alignment.center,
              child: actif ? Container(width: 11, height: 11, decoration: const BoxDecoration(color: K.primary, shape: BoxShape.circle)) : null,
            ),
            const SizedBox(width: S.md),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(titre, style: T.h3), Text(texte, style: T.small)])),
            Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
              Text(fcfa(montant), style: const TextStyle(color: K.primary, fontWeight: FontWeight.w900, fontSize: 16)),
              if (suffixe != null) Text(suffixe!, style: T.small),
            ]),
          ]),
        ),
      );
}

/// Ma formule : échéancier, montant à payer, bouton de paiement et reçus.
class PaiementScreen extends StatefulWidget {
  const PaiementScreen({super.key});
  @override
  State<PaiementScreen> createState() => _PaiementScreenState();
}

class _PaiementScreenState extends State<PaiementScreen> {
  bool busy = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _actualiser());
  }

  Future<void> _actualiser() async {
    setState(() => busy = true);
    try {
      await context.read<AppState>().rafraichirPaiements();
    } catch (_) {} finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.commandeEnCours;
    if (c == null) {
      return CScreen(title: 'Ma formule', back: true, children: [
        Empty(illus: 'ilMegaphone', title: 'Aucune formule choisie', text: 'Choisissez une formule pour votre formation au permis.',
            child: Padding(padding: const EdgeInsets.only(top: S.lg), child: CButton('Voir les offres', onPressed: () => remplacer(context, const NosOffres())))),
      ]);
    }
    final ok = lienPaiementOk(s.lienPaiement);
    final recus = [for (final x in s.commandes) ...x.versements.map((v) => (x, v))]..sort((a, b) => b.$2.le.compareTo(a.$2.le));
    return CScreen(title: 'Ma formule', back: true, right: TextButton(onPressed: busy ? null : _actualiser, child: Text(busy ? '…' : 'Actualiser', style: const TextStyle(color: K.primary, fontWeight: FontWeight.w800))), children: [
      Container(
        padding: const EdgeInsets.all(S.xl),
        decoration: BoxDecoration(color: K.primary, borderRadius: BorderRadius.circular(R.lg)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          CBadge(c.statut == 'payee' ? 'PAYÉE' : c.statut == 'en_cours' ? 'PAIEMENT EN COURS' : 'EN ATTENTE DU PAIEMENT'),
          const Gap(S.md),
          Text(c.formule, style: const TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800)),
          const Gap(S.sm),
          Row(children: [
            Expanded(child: _Chiffre('Total', fcfa(c.total))),
            Expanded(child: _Chiffre('Payé', fcfa(c.paye))),
            Expanded(child: _Chiffre('Reste', fcfa(c.reste))),
          ]),
          const Gap(S.md),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(value: c.total == 0 ? 0 : c.paye / c.total, minHeight: 8, backgroundColor: const Color(0x40FFFFFF), color: K.accent),
          ),
          if (s.accesIllimite && s.enLigne) ...[
            const Gap(S.md),
            const Row(children: [AppIcon('check', size: 16, color: K.accent), SizedBox(width: 6), Text('Formule payée', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700))]),
          ],
        ]),
      ),
      if (c.reste > 0) ...[
        const Section('À payer maintenant'),
        CCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(fcfa(c.prochain), style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 32, fontWeight: FontWeight.w800)),
            Text(c.mode == '3x' ? 'Versement ${c.versements.length + 1} sur ${c.echeancier.length}' : 'Paiement en une fois', style: T.small),
            const Gap(S.lg),
            if (s.enLigne) ...[
              const Text('Choisissez votre moyen de paiement', style: T.h3),
              const Gap(S.md),
              ChoixMoyenMobile(commande: c),
              const Gap(S.md),
              Text(s.paiementAuto.values.any((v) => v)
                  ? "Le paiement est confirmé tout seul : vous recevez une notification, votre reçu apparaît ici avec le reste à payer."
                  : "Après votre paiement, l'équipe le vérifie. Vous recevez alors une notification, votre reçu apparaît ici avec le reste à payer.", style: T.small),
            ],
            if (ok) ...[
              const Gap(S.md),
              CButton('Autre moyen de paiement', variant: BtnVariant.ghost, onPressed: () => launchUrl(Uri.parse(s.lienPaiement), mode: LaunchMode.externalApplication).catchError((_) => false)),
            ],
            if (!s.enLigne) ...[const Gap(S.md), Contact(tel: s.telephoneAide, message: 'Bonjour, je souhaite payer ${fcfa(c.prochain)} pour la formule ${c.formule}.')],
          ]),
        ),
      ],
      if (c.enVerification.isNotEmpty) ...[
        const Section('Paiements en vérification'),
        for (final d in c.enVerification)
          CCard(
            margin: const EdgeInsets.only(bottom: S.sm),
            child: Row(children: [
              const AppIcon('clock', size: 20, color: K.sun),
              const SizedBox(width: S.md),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${fcfa(d.montant)} par ${d.moyen}', style: T.body.copyWith(fontWeight: FontWeight.w700)),
                Text('Référence ${d.reference} · envoyé le ${dateCourte(d.le)}', style: T.small),
              ])),
              const CBadge('EN VÉRIFICATION', tone: BadgeTone.muted),
            ]),
          ),
      ],
      for (final d in c.declarations.where((x) => x.statut == 'refusee').take(1))
        Padding(
          padding: const EdgeInsets.only(top: S.sm),
          child: Text('Le paiement ${d.moyen} référence ${d.reference} n’a pas été trouvé${(d.motif ?? '').isNotEmpty ? ' : ${d.motif}' : '.'} Contactez-nous si besoin.', style: T.small.copyWith(color: K.ko)),
        ),
      const Section('Échéancier'),
      CCard(
        padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.sm),
        child: Column(children: [
          for (final (i, m) in c.echeancier.indexed)
            Container(
              padding: const EdgeInsets.symmetric(vertical: S.md),
              decoration: BoxDecoration(border: i > 0 ? const Border(top: BorderSide(color: K.line)) : null),
              child: Row(children: [
                AppIcon(i < c.versements.length ? 'check' : 'clock', size: 18, color: i < c.versements.length ? K.ok : K.faint),
                const SizedBox(width: S.sm),
                Expanded(child: Text(c.echeancier.length == 1 ? 'Paiement unique' : 'Versement ${i + 1}', style: T.body)),
                Text(fcfa(m), style: T.body.copyWith(fontWeight: FontWeight.w700)),
              ]),
            ),
        ]),
      ),
      const Section('Mes reçus'),
      if (recus.isEmpty)
        const Text("Vos reçus apparaîtront ici après chaque paiement enregistré par l'auto-école.", style: T.small)
      else
        for (final (cm, v) in recus)
          RowTile(icon: 'doc', title: 'Reçu ${v.recu}', subtitle: '${fcfa(v.montant)} · ${v.moyen} · ${dateCourte(v.le)}', onTap: () => ouvrir(context, RecuScreen(commande: cm, versement: v))),
    ]);
  }
}

class _Chiffre extends StatelessWidget {
  const _Chiffre(this.l, this.v);
  final String l, v;
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(l, style: const TextStyle(color: Color(0xFFDCE4FF), fontSize: 12)),
        Text(v, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 14)),
      ]);
}

/// Reçu d'un versement, à montrer à l'auto-école.
class RecuScreen extends StatelessWidget {
  const RecuScreen({super.key, required this.commande, required this.versement});
  final Commande commande;
  final Versement versement;
  @override
  Widget build(BuildContext context) {
    final p = context.watch<AppState>().profil;
    final avant = [...commande.versements]..sort((a, b) => a.le.compareTo(b.le));
    final payeApres = avant.takeWhile((v) => v.recu != versement.recu).fold<int>(0, (s, v) => s + v.montant) + versement.montant;
    final lignes = [
      ('Reçu n°', versement.recu),
      ('Date', dateCourte(versement.le)),
      ('Élève', p == null ? '—' : '${p.prenom} ${p.nom}'),
      ('Téléphone', p?.telephone ?? '—'),
      ('Formule', commande.formule),
      ('Moyen de paiement', versement.moyen),
      if (versement.reference.isNotEmpty) ('Référence', versement.reference),
      ('Total de la formule', fcfa(commande.total)),
      ('Payé avec ce reçu', fcfa(payeApres)),
      ('Reste à payer', fcfa((commande.total - payeApres).clamp(0, commande.total))),
    ];
    return CScreen(title: 'Reçu', back: true, children: [
      CCard(
        color: Colors.white,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Text(App.nom, style: TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 26, fontWeight: FontWeight.w800)),
            const Spacer(),
            const CBadge('PAYÉ', tone: BadgeTone.ok),
          ]),
          const Text('Reçu de paiement', style: T.small),
          const Gap(S.lg),
          Text(fcfa(versement.montant), style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 34, fontWeight: FontWeight.w800)),
          const Gap(S.md),
          for (final (l, v) in lignes)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: 140, child: Text(l, style: T.small)),
                Expanded(child: Text(v, style: T.body.copyWith(fontWeight: FontWeight.w600))),
              ]),
            ),
          const Gap(S.md),
          Text(commande.total - payeApres > 0 ? 'Prochain versement à régler dans « Ma formule ».' : 'Formule entièrement payée. Merci !', style: T.small.copyWith(color: K.text, fontWeight: FontWeight.w700)),
          const Gap(S.sm),
          const Text("Reçu émis par l'auto-école dans l'appli ${App.nom}. Montrez-le en cas de besoin.", style: T.small),
        ]),
      ),
    ]);
  }
}
