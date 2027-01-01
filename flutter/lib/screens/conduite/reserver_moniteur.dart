// Réserver une leçon de conduite avec le numéro d'un moniteur, et suivre ses leçons.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../moniteur/espace.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

Map<String, dynamic> _m(Object? x) => Map<String, dynamic>.from(x as Map);

class ReserverAvecMoniteur extends StatefulWidget {
  const ReserverAvecMoniteur({super.key});
  @override
  State<ReserverAvecMoniteur> createState() => _ReserverAvecMoniteurState();
}

class _ReserverAvecMoniteurState extends State<ReserverAvecMoniteur> {
  final _numero = TextEditingController(), _lieu = TextEditingController();
  Map<String, dynamic>? _moniteur;
  String _erreur = '';
  bool _envoi = false;
  String? _date, _heure;

  Future<void> _chercher() async {
    final n = _numero.text.replaceAll(RegExp(r'\D'), '');
    if (n.length != 5) {
      setState(() => _erreur = 'Le numéro de moniteur a 5 chiffres.');
      return;
    }
    setState(() { _envoi = true; _erreur = ''; _moniteur = null; _date = null; _heure = null; });
    try {
      final r = _m(await context.read<AppState>().appel('GET', '/moniteurs/numero/$n'));
      setState(() => _moniteur = r);
    } catch (e) {
      setState(() => _erreur = '$e');
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  Future<void> _reserver() async {
    setState(() { _envoi = true; _erreur = ''; });
    try {
      await context.read<AppState>().appel('POST', '/moi/lecons', {'numero': _moniteur!['numero'], 'date': _date, 'heure': _heure, if (_lieu.text.trim().isNotEmpty) 'lieu': _lieu.text.trim()});
      if (!mounted) return;
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text('Demande envoyée à ${_moniteur!['prenom']} pour le ${jourLong(_date!)} à $_heure.')));
      Navigator.of(context).pushReplacement(route(const MesLecons()));
    } catch (e) {
      setState(() => _erreur = '$e');
      await _chercher();
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = _moniteur;
    final creneaux = [for (final c in (m?['creneaux'] as List? ?? const [])) _m(c)].where((c) => (c['heures'] as List).isNotEmpty).toList();
    final avis = m?['avis'] as Map?;
    return CScreen(
      title: 'Réserver avec un moniteur',
      subtitle: 'Tapez le numéro que votre moniteur vous a donné',
      back: true,
      pub: false,
      children: [
        CField(label: 'Numéro de moniteur (5 chiffres)', controller: _numero, keyboard: TextInputType.number, placeholder: 'Ex. 48210'),
        CButton(_envoi && m == null ? 'Recherche…' : 'Trouver le moniteur', disabled: _envoi, onPressed: _chercher),
        if (_erreur.isNotEmpty) ...[const Gap(S.sm), ErrorLine(_erreur)],
        if (m != null) ...[
          const Gap(S.xl),
          CCard(
            child: Row(children: [
              const IconBox('driver', size: 48),
              const SizedBox(width: S.md),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${m['prenom']} ${m['nom']}', style: T.h3),
                Text([if ((m['autoEcole'] as Map?)?['nom'] != null) '${(m['autoEcole'] as Map)['nom']}', if (avis?['moyenne'] != null) '${'${avis!['moyenne']}'.replaceAll('.', ',')}/5 (${avis['nombre']} avis)', 'Leçon d\'1 h : ${fcfa((m['prixLecon'] as num?) ?? 5000)}'].join(' · '), style: T.small),
              ])),
            ]),
          ),
          const Gap(S.lg),
          if (creneaux.isEmpty)
            const Empty(illus: 'ilCalendar', title: 'Pas de créneau libre', text: 'Ce moniteur n\'a pas de créneau libre sur les 14 prochains jours. Vous pouvez l\'appeler ou réessayer plus tard.')
          else ...[
            const Section('Choisissez un créneau'),
            for (final c in creneaux) ...[
              Text(jourLong('${c['date']}'), style: T.h3),
              const Gap(S.xs),
              Wrap(spacing: S.sm, runSpacing: S.sm, children: [
                for (final h in (c['heures'] as List).cast<String>())
                  CChip(h, active: _date == c['date'] && _heure == h, onTap: () => setState(() { _date = '${c['date']}'; _heure = h; })),
              ]),
              const Gap(S.md),
            ],
            CField(label: 'Lieu de rendez-vous (commune et repère)', controller: _lieu, placeholder: 'Ex. Cocody, devant la pharmacie du carrefour'),
            CButton(_envoi ? 'Envoi…' : _date == null ? 'Choisissez un créneau' : 'Demander le ${jourLong(_date!)} à $_heure', disabled: _envoi || _date == null, onPressed: _reserver),
            const Gap(S.sm),
            const Text('Le moniteur accepte ou refuse votre demande. Vous recevez une notification.', style: T.small),
          ],
        ],
      ],
    );
  }
}

/// Leçons réservées avec un moniteur : statut, annulation, avis.
class MesLecons extends StatefulWidget {
  const MesLecons({super.key});
  @override
  State<MesLecons> createState() => _MesLeconsState();
}

class _MesLeconsState extends State<MesLecons> {
  List<Map<String, dynamic>>? _lecons;
  String _erreur = '';

  @override
  void initState() {
    super.initState();
    _charger();
  }

  Future<void> _charger() async {
    try {
      final l = await context.read<AppState>().appel('GET', '/moi/lecons') as List;
      if (mounted) setState(() { _lecons = [for (final x in l) _m(x)]; _erreur = ''; });
    } catch (e) {
      if (mounted) setState(() => _erreur = '$e');
    }
  }

  Future<void> _annuler(Map<String, dynamic> l) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Annuler cette leçon ?'),
        content: Text('Leçon du ${jourLong('${l['date']}')} à ${l['heure']}. Le moniteur est prévenu.'),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Garder')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Annuler la leçon'))],
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await context.read<AppState>().appel('POST', '/moi/lecons/${l['id']}/annuler');
    } catch (e) {
      setState(() => _erreur = '$e');
    }
    await _charger();
  }

  Future<void> _noter(Map<String, dynamic> l) async {
    var note = 5;
    final c = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => AlertDialog(
          title: const Text('Votre avis sur la leçon'),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            Row(mainAxisAlignment: MainAxisAlignment.center, children: [
              for (var i = 1; i <= 5; i++)
                Semantics(
                  button: true,
                  label: '$i étoile${i > 1 ? 's' : ''}',
                  child: InkWell(onTap: () => set(() => note = i), child: Padding(padding: const EdgeInsets.all(6), child: AppIcon('star', size: 30, color: i <= note ? const Color(0xFFF5A524) : K.line))),
                ),
            ]),
            TextField(controller: c, maxLength: 300, maxLines: 3, decoration: const InputDecoration(hintText: 'Un mot pour le moniteur (facultatif)')),
          ]),
          actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Envoyer'))],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    try {
      await context.read<AppState>().appel('POST', '/moi/lecons/${l['id']}/avis', {'note': note, if (c.text.trim().isNotEmpty) 'texte': c.text.trim()});
    } catch (e) {
      setState(() => _erreur = '$e');
    }
    await _charger();
  }

  @override
  Widget build(BuildContext context) {
    final l = _lecons;
    return CScreen(
      title: 'Mes leçons avec un moniteur',
      back: true,
      pub: false,
      children: [
        CButton('Réserver une nouvelle leçon', icon: 'add', onPressed: () => Navigator.of(context).push(route(const ReserverAvecMoniteur())).then((_) => _charger())),
        const Gap(S.lg),
        if (_erreur.isNotEmpty) ErrorLine(_erreur),
        if (l == null && _erreur.isEmpty) const Center(child: Padding(padding: EdgeInsets.all(S.xl), child: CircularProgressIndicator())),
        if (l != null && l.isEmpty) const Empty(illus: 'ilCalendar', title: 'Aucune leçon réservée', text: 'Demandez le numéro de moniteur à votre auto-école pour réserver votre première leçon.'),
        for (final x in l ?? const <Map<String, dynamic>>[])
          CCard(
            margin: const EdgeInsets.only(bottom: S.sm),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${jourLong('${x['date']}')} à ${x['heure']}', style: T.h3),
                  Text([if (x['moniteur'] != null) 'Avec ${(x['moniteur'] as Map)['prenom']} ${(x['moniteur'] as Map)['nom']}', if ('${x['lieu']}'.isNotEmpty) '${x['lieu']}'].join(' · '), style: T.small),
                ])),
                CBadge(Lecon.fromJson(x).statutFr, tone: switch ('${x['statut']}') { 'demandee' => BadgeTone.accent, 'acceptee' => BadgeTone.ok, 'faite' => BadgeTone.muted, _ => BadgeTone.ko }),
              ]),
              if ('${x['commentaire']}'.isNotEmpty) ...[const Gap(S.xs), Text('Moniteur : « ${x['commentaire']} »', style: T.small)],
              if (x['avis'] != null) ...[const Gap(S.xs), Text('Votre avis : ${(x['avis'] as Map)['note']}/5', style: T.small)],
              if (['demandee', 'acceptee'].contains(x['statut']) || (x['statut'] == 'faite' && x['avis'] == null)) ...[
                const Gap(S.sm),
                Row(children: [
                  if (x['statut'] == 'faite') Expanded(child: CButton('Donner mon avis', height: 42, onPressed: () => _noter(x)))
                  else Expanded(child: CButton('Annuler', variant: BtnVariant.ghost, height: 42, onPressed: () => _annuler(x))),
                ]),
              ],
            ]),
          ),
      ],
    );
  }
}
