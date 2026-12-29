// Paiement par Wave ou Orange Money : l'élève envoie le montant au compte marchand réglé dans l'espace admin,
// puis saisit la référence reçue par SMS. L'équipe vérifie, le reçu est créé et l'élève reçoit une notification.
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
      builder: (_) => _PayerMobile(commande: c, moyen: moyen),
    );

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
