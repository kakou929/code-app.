// Paiement par Wave ou Orange Money.
// - Automatique (quand le serveur a les clés du fournisseur) : l'élève paie sur la page Wave ou Orange Money,
//   le serveur reçoit la confirmation signée, et le reçu, la notification et le reste à payer arrivent seuls.
// - Avec référence (toujours possible, en secours) : l'élève envoie le montant au numéro marchand et saisit
//   la référence reçue par SMS ; l'équipe vérifie dans l'espace admin.
import 'dart:async';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../config.dart';
import '../../models.dart';
import '../../services/api.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';
import 'commun.dart';

/// Les deux moyens proposés, avec leurs couleurs (sans logo : les marques restent à leurs propriétaires).
const moyensMobile = [
  ('wave', 'Wave', Color(0xFF1DC4FF), Color(0xFF00384D)),
  ('orange', 'Orange Money', Color(0xFFFF7900), Colors.white),
];

/// « 0707070707 » ou « 2250707070707 » → « 07 07 07 07 07 ».
String numeroFr(String n) {
  final d = n.replaceAll(RegExp(r'\D'), '');
  final dix = d.length == 13 && d.startsWith('225') ? d.substring(3) : d;
  if (dix.length != 10) return n;
  return [for (var i = 0; i < 10; i += 2) dix.substring(i, i + 2)].join(' ');
}

class ChoixMoyenMobile extends StatelessWidget {
  const ChoixMoyenMobile({super.key, required this.commande});
  final Commande commande;
  @override
  Widget build(BuildContext context) => Row(children: [
        for (final (i, (id, nom, fond, encre)) in moyensMobile.indexed) ...[
          if (i > 0) const SizedBox(width: S.md),
          Expanded(
            child: Semantics(
              button: true,
              label: 'Payer avec $nom',
              excludeSemantics: true,
              child: Material(
                color: fond,
                borderRadius: BorderRadius.circular(R.md),
                child: InkWell(
                  borderRadius: BorderRadius.circular(R.md),
                  onTap: () => payerMobile(context, commande, id),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: S.lg, horizontal: S.md),
                    child: Column(children: [
                      Text(nom, textAlign: TextAlign.center, style: TextStyle(fontFamily: 'Outfit', color: encre, fontSize: 19, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 4),
                      Text('Payer ${fcfa(commande.prochain)}', style: TextStyle(color: encre, fontSize: 13, fontWeight: FontWeight.w700)),
                    ]),
                  ),
                ),
              ),
            ),
          ),
        ],
      ]);
}

Future<void> payerMobile(BuildContext context, Commande c, String moyen) => showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      backgroundColor: K.bg,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(R.lg))),
      builder: (_) => context.read<AppState>().paiementAuto[moyen] == true ? _PayerAuto(commande: c, moyen: moyen) : _PayerMobile(commande: c, moyen: moyen),
    );

/// Paiement automatique : ouvre la page de paiement, puis attend la confirmation du serveur.
class _PayerAuto extends StatefulWidget {
  const _PayerAuto({required this.commande, required this.moyen});
  final Commande commande;
  final String moyen;
  @override
  State<_PayerAuto> createState() => _PayerAutoState();
}

class _PayerAutoState extends State<_PayerAuto> with WidgetsBindingObserver {
  String? _ref;
  String _etat = 'pret'; // pret, ouverture, attente, paye, refuse, a_verifier, manuel
  String _erreur = '';
  Timer? _minuteur;
  int _essais = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _minuteur?.cancel();
    super.dispose();
  }

  // Au retour dans l'appli après le paiement, on regarde tout de suite où il en est.
  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed && _ref != null && _etat == 'attente') _verifier();
  }

  Future<void> _payer() async {
    setState(() {
      _etat = 'ouverture';
      _erreur = '';
    });
    try {
      final r = await context.read<AppState>().demarrerPaiementAuto(widget.commande, widget.moyen);
      _ref = r.ref;
      if (r.url.isNotEmpty) {
        final ok = await launchUrl(Uri.parse(r.url), mode: LaunchMode.externalApplication).catchError((_) => false);
        if (!ok) throw const ApiError('Impossible d’ouvrir la page de paiement.', 0);
      }
      if (!mounted) return;
      setState(() => _etat = 'attente');
      _essais = 0;
      _minuteur?.cancel();
      _minuteur = Timer.periodic(const Duration(seconds: 4), (_) => _verifier());
    } on ApiError catch (e) {
      if (mounted) setState(() { _etat = 'pret'; _erreur = e.message; });
    } catch (_) {
      if (mounted) setState(() { _etat = 'pret'; _erreur = 'Le paiement n’a pas pu commencer. Vérifiez votre connexion et réessayez.'; });
    }
  }

  Future<void> _verifier() async {
    final ref = _ref;
    if (ref == null) return;
    _essais++;
    try {
      final st = await context.read<AppState>().etatPaiementAuto(ref);
      if (!mounted) return;
      if (st != 'en_attente') {
        _minuteur?.cancel();
        setState(() => _etat = st);
      } else if (_essais > 75) {
        _minuteur?.cancel(); // 5 minutes : on arrête de regarder, l'élève peut actualiser plus tard.
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    if (_etat == 'manuel') return _PayerMobile(commande: widget.commande, moyen: widget.moyen);
    final (_, nom, fond, encre) = moyensMobile.firstWhere((m) => m.$1 == widget.moyen);
    final montant = fcfa(widget.commande.prochain);
    final c = context.watch<AppState>().commandes.where((x) => x.id == widget.commande.id).firstOrNull ?? widget.commande;
    Widget corps;
    switch (_etat) {
      case 'paye':
        corps = Column(mainAxisSize: MainAxisSize.min, children: [
          const AppIcon('ilParty', size: 56),
          const Gap(S.md),
          const Text('Paiement reçu', textAlign: TextAlign.center, style: T.h2),
          const Gap(S.sm),
          Text(c.reste > 0 ? 'Merci ! Votre reçu est dans « Ma formule ». Reste à payer : ${fcfa(c.reste)}.' : 'Merci ! Votre formule est entièrement payée. Votre reçu est dans « Ma formule ».',
              textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
          const Gap(S.lg),
          CButton('Voir mon reçu', onPressed: () => Navigator.of(context).pop()),
        ]);
      case 'refuse':
      case 'a_verifier':
        corps = Column(mainAxisSize: MainAxisSize.min, children: [
          const AppIcon('clock', size: 44, color: K.sun),
          const Gap(S.md),
          Text(_etat == 'refuse' ? 'Paiement non abouti' : 'Paiement à vérifier', textAlign: TextAlign.center, style: T.h2),
          const Gap(S.sm),
          Text(_etat == 'refuse' ? 'Aucun argent n’a été pris. Vous pouvez réessayer.' : 'Le montant reçu ne correspond pas. L’équipe vérifie et vous recontacte.',
              textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
          const Gap(S.lg),
          if (_etat == 'refuse') CButton('Réessayer', onPressed: _payer) else CButton('Fermer', onPressed: () => Navigator.of(context).pop()),
        ]);
      case 'attente':
        corps = Column(mainAxisSize: MainAxisSize.min, children: [
          const SizedBox(width: 44, height: 44, child: CircularProgressIndicator(strokeWidth: 4, color: K.primary)),
          const Gap(S.lg),
          const Text('En attente de la confirmation', textAlign: TextAlign.center, style: T.h2),
          const Gap(S.sm),
          Text(kDemo && (_ref ?? '').isNotEmpty
              ? 'Aperçu : pas de vraie page $nom ici. Le paiement est confirmé tout seul dans quelques secondes.'
              : 'Terminez le paiement de $montant sur la page $nom, puis revenez ici. Votre reçu arrive tout seul.',
              textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
          const Gap(S.lg),
          CButton('Vérifier maintenant', variant: BtnVariant.ghost, onPressed: _verifier),
        ]);
      default:
        corps = Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(color: fond, borderRadius: BorderRadius.circular(R.pill)),
              child: Text(nom, style: TextStyle(color: encre, fontWeight: FontWeight.w800)),
            ),
            const Spacer(),
            Text(montant, style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 24, fontWeight: FontWeight.w800)),
          ]),
          const Gap(S.lg),
          Text('Vous allez sur la page sécurisée $nom pour payer $montant. Dès que c’est fait, votre reçu, la notification et le reste à payer arrivent tout seuls, sans attendre l’équipe.', style: T.body),
          if (_erreur.isNotEmpty) ...[const Gap(S.md), Text(_erreur, style: const TextStyle(color: K.ko, fontWeight: FontWeight.w600))],
          const Gap(S.lg),
          CButton(_etat == 'ouverture' ? 'Ouverture…' : 'Payer $montant avec $nom', variant: BtnVariant.accent, disabled: _etat == 'ouverture', onPressed: _payer),
          const Gap(S.sm),
          TextButton(onPressed: () => setState(() => _etat = 'manuel'), child: const Text('J’ai déjà payé : saisir la référence', style: TextStyle(color: K.primary, fontWeight: FontWeight.w700))),
        ]);
    }
    return SafeArea(child: SingleChildScrollView(padding: const EdgeInsets.fromLTRB(S.xl, 0, S.xl, S.xl), child: corps));
  }
}

class _PayerMobile extends StatefulWidget {
  const _PayerMobile({required this.commande, required this.moyen});
  final Commande commande;
  final String moyen;
  @override
  State<_PayerMobile> createState() => _PayerMobileState();
}

class _PayerMobileState extends State<_PayerMobile> {
  final _ref = TextEditingController();
  late final _tel = TextEditingController(text: numeroFr(context.read<AppState>().profil?.telephone ?? ''));
  bool _envoi = false, _fait = false;
  String _erreur = '';

  @override
  void dispose() {
    _ref.dispose();
    _tel.dispose();
    super.dispose();
  }

  Future<void> _envoyer() async {
    final ref = _ref.text.trim();
    final tel = _tel.text.replaceAll(RegExp(r'\D'), '');
    if (ref.length < 4) return setState(() => _erreur = 'Saisissez la référence de la transaction reçue par SMS.');
    if (tel.length != 10) return setState(() => _erreur = 'Saisissez le numéro à 10 chiffres qui a payé.');
    setState(() {
      _envoi = true;
      _erreur = '';
    });
    try {
      await context.read<AppState>().declarerPaiement(widget.commande, moyen: widget.moyen, montant: widget.commande.prochain, reference: ref, telephone: tel);
      if (mounted) setState(() => _fait = true);
    } on ApiError catch (e) {
      setState(() => _erreur = e.message);
    } catch (_) {
      setState(() => _erreur = 'Envoi impossible. Vérifiez votre connexion et réessayez.');
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final (_, nom, fond, encre) = moyensMobile.firstWhere((m) => m.$1 == widget.moyen);
    final numero = widget.moyen == 'wave' ? s.waveNumero : s.orangeNumero;
    final lien = widget.moyen == 'wave' ? s.waveLien : '';
    final montant = fcfa(widget.commande.prochain);
    final bas = MediaQuery.viewInsetsOf(context).bottom;
    return SafeArea(
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(S.xl, 0, S.xl, S.xl + bas),
        child: _fait
            ? Column(mainAxisSize: MainAxisSize.min, children: [
                const AppIcon('ilParty', size: 56),
                const Gap(S.md),
                const Text('Paiement envoyé pour vérification', textAlign: TextAlign.center, style: T.h2),
                const Gap(S.sm),
                Text('Dès que l’équipe a vérifié votre paiement de $montant, vous recevez une notification et votre reçu apparaît dans « Ma formule », avec le reste à payer.',
                    textAlign: TextAlign.center, style: T.body.copyWith(color: K.muted)),
                const Gap(S.lg),
                CButton('Terminé', onPressed: () => Navigator.of(context).pop()),
              ])
            : Column(crossAxisAlignment: CrossAxisAlignment.stretch, mainAxisSize: MainAxisSize.min, children: [
                Row(children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(color: fond, borderRadius: BorderRadius.circular(R.pill)),
                    child: Text(nom, style: TextStyle(color: encre, fontWeight: FontWeight.w800)),
                  ),
                  const Spacer(),
                  Text(montant, style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 24, fontWeight: FontWeight.w800)),
                ]),
                const Gap(S.lg),
                _Etape(n: 1, titre: 'Envoyez $montant', enfant: numero.isEmpty
                    ? Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Le numéro $nom de l’auto-école n’est pas encore affiché. Contactez-nous pour l’obtenir.', style: T.body),
                        const Gap(S.md),
                        Contact(tel: s.telephoneAide, message: 'Bonjour, je souhaite payer $montant par $nom pour la formule ${widget.commande.formule}.'),
                      ])
                    : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Depuis votre application ou le menu $nom, envoyez le montant exact à ce numéro :', style: T.body),
                        if (kDemo) Text('Aperçu : numéro d’exemple. Le vrai numéro marchand se règle dans l’espace admin.', style: T.small.copyWith(color: K.ko)),
                        const Gap(S.sm),
                        Row(children: [
                          Expanded(child: FittedBox(fit: BoxFit.scaleDown, alignment: Alignment.centerLeft, child: SelectableText(numeroFr(numero), maxLines: 1, style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 26, fontWeight: FontWeight.w800)))),
                          TextButton.icon(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: numero.replaceAll(RegExp(r'\D'), '').replaceFirst(RegExp(r'^225'), '')));
                              ScaffoldMessenger.maybeOf(context)?.showSnackBar(const SnackBar(content: Text('Numéro copié')));
                            },
                            icon: const AppIcon('doc', size: 16, color: K.primary),
                            label: const Text('Copier', style: TextStyle(color: K.primary, fontWeight: FontWeight.w800)),
                          ),
                        ]),
                        if (lien.isNotEmpty) ...[
                          const Gap(S.sm),
                          CButton('Ouvrir $nom', variant: BtnVariant.ghost, onPressed: () => launchUrl(Uri.parse(lien), mode: LaunchMode.externalApplication).catchError((_) => false)),
                        ],
                      ])),
                const Gap(S.md),
                _Etape(n: 2, titre: 'Saisissez la référence', enfant: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('Après le paiement, $nom vous envoie un SMS avec une référence (identifiant de transaction).', style: T.body),
                  const Gap(S.md),
                  TextField(controller: _ref, textCapitalization: TextCapitalization.characters, decoration: const InputDecoration(labelText: 'Référence de la transaction')),
                  const Gap(S.sm),
                  TextField(controller: _tel, keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: 'Numéro $nom qui a payé')),
                ])),
                if (_erreur.isNotEmpty) ...[const Gap(S.md), Text(_erreur, style: const TextStyle(color: K.ko, fontWeight: FontWeight.w600))],
                const Gap(S.lg),
                CButton(_envoi ? 'Envoi…' : 'J’ai payé, envoyer la référence', variant: BtnVariant.accent, disabled: _envoi || numero.isEmpty, onPressed: _envoyer),
                const Gap(S.sm),
                Text('L’équipe vérifie chaque paiement sur son compte $nom avant d’envoyer le reçu.', textAlign: TextAlign.center, style: T.small),
              ]),
      ),
    );
  }
}

class _Etape extends StatelessWidget {
  const _Etape({required this.n, required this.titre, required this.enfant});
  final int n;
  final String titre;
  final Widget enfant;
  @override
  Widget build(BuildContext context) => CCard(
        margin: EdgeInsets.zero,
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Container(
            width: 28, height: 28, alignment: Alignment.center,
            decoration: const BoxDecoration(color: K.primary, shape: BoxShape.circle),
            child: Text('$n', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w900)),
          ),
          const SizedBox(width: S.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(titre, style: T.h3), const Gap(S.sm), enfant])),
        ]),
      );
}
