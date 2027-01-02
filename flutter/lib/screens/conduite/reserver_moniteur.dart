// Réserver une leçon de conduite avec le numéro d'un moniteur, et suivre ses leçons.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../moniteur/espace.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/photo_moniteur.dart';
import '../../widgets/ui.dart';
import 'offres.dart';

Map<String, dynamic> _m(Object? x) => Map<String, dynamic>.from(x as Map);

class ReserverAvecMoniteur extends StatefulWidget {
  const ReserverAvecMoniteur({super.key, this.racine = false});

  /// Vrai quand l'écran est l'onglet Moniteurs (pas de bouton retour, bulle du chat).
  final bool racine;
  @override
  State<ReserverAvecMoniteur> createState() => _ReserverAvecMoniteurState();
}

class _ReserverAvecMoniteurState extends State<ReserverAvecMoniteur> {
  final _numero = TextEditingController(), _lieu = TextEditingController();
  Map<String, dynamic>? _moniteur;
  String _erreur = '';
  bool _envoi = false;
  String? _date, _heure;
  List<Map<String, dynamic>>? _liste;
  bool _numeroVisible = false;

  @override
  void initState() {
    super.initState();
    _chargerListe();
  }

  Future<void> _chargerListe() async {
    try {
      final l = await context.read<AppState>().appel('GET', '/moniteurs') as List;
      if (mounted) setState(() => _liste = [for (final x in l) _m(x)]);
    } catch (_) {
      if (mounted) setState(() { _liste = const []; _numeroVisible = true; });
    }
  }

  Future<void> _choisir(String numero) async {
    _numero.text = numero;
    await _chercher();
  }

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
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(SnackBar(content: Text("Demande envoyée à l'auto-école pour le ${jourLong(_date!)} à $_heure. Elle la transmet à ${_moniteur!['prenom']}.")));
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
      title: m == null ? 'Nos moniteurs' : 'Réserver une leçon',
      subtitle: m == null ? 'Choisissez votre moniteur pour voir ses créneaux libres' : null,
      back: !widget.racine,
      bulle: widget.racine && m == null,
      pub: false,
      right: IconButton(tooltip: 'Mes leçons', onPressed: () => Navigator.of(context).push(route(const MesLecons())), icon: const AppIcon('calendar', size: 22, color: K.primary)),
      children: [
        if (m == null) ...[
          if (_liste == null) const Center(child: Padding(padding: EdgeInsets.all(S.xl), child: CircularProgressIndicator())),
          if (_liste != null && _liste!.isEmpty && !_numeroVisible) const Text('Aucun moniteur pour le moment.', style: T.small),
          for (final x in _liste ?? const <Map<String, dynamic>>[]) _CarteMoniteur(x, onTap: _envoi ? null : () => _choisir('${x['numero']}')),
          const Gap(S.md),
          if (!_numeroVisible)
            TextButton(onPressed: () => setState(() => _numeroVisible = true), child: const Text('Vous avez le numéro de votre moniteur ?', style: TextStyle(fontWeight: FontWeight.w800)))
          else ...[
            CField(label: 'Numéro de moniteur (5 chiffres)', controller: _numero, keyboard: TextInputType.number, placeholder: 'Ex. 48210'),
            CButton(_envoi ? 'Recherche…' : 'Trouver le moniteur', disabled: _envoi, onPressed: _chercher),
          ],
          if (widget.racine) ...[
            const Section('Auto-écoles partenaires'),
            RowTile(
              vignette: 'autoecoles',
              image: context.watch<AppState>().image('autoecoles'),
              title: 'Offres des auto-écoles',
              subtitle: 'Les promotions permis de conduire près de chez vous.',
              onTap: () => Navigator.of(context).push(route(const Offres())),
            ),
          ],
        ] else
          TextButton(onPressed: () => setState(() { _moniteur = null; _date = null; _heure = null; _erreur = ''; }), child: const Text('‹ Choisir un autre moniteur', style: TextStyle(fontWeight: FontWeight.w800))),
        if (_erreur.isNotEmpty) ...[const Gap(S.sm), ErrorLine(_erreur)],
        if (m != null) ...[
          const Gap(S.xl),
          CCard(
            child: Row(children: [
              PhotoMoniteur(photo: m['photo'] as String?, prenom: '${m['prenom']}', nom: '${m['nom']}', taille: 56),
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
            const Text("L'auto-école valide votre demande, puis le moniteur la confirme. Vous recevez une notification à chaque étape.", style: T.small),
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
                CBadge(etatPourEleve(x), tone: switch ('${x['statut']}') { 'a_valider' || 'demandee' => BadgeTone.accent, 'acceptee' => BadgeTone.ok, 'faite' => BadgeTone.muted, _ => BadgeTone.ko }),
              ]),
              if (x['statut'] == 'a_valider') ...[const Gap(S.xs), const Text("L'auto-école vérifie votre demande, puis la transmet au moniteur.", style: T.small)],
              if ('${x['motif'] ?? ''}'.isNotEmpty) ...[const Gap(S.xs), Text("Auto-école : « ${x['motif']} »", style: T.small)],
              if ('${x['commentaire']}'.isNotEmpty) ...[const Gap(S.xs), Text('Moniteur : « ${x['commentaire']} »', style: T.small)],
              if (x['avis'] != null) ...[const Gap(S.xs), Text('Votre avis : ${(x['avis'] as Map)['note']}/5', style: T.small)],
              if (['a_valider', 'demandee', 'acceptee'].contains(x['statut']) || (x['statut'] == 'faite' && x['avis'] == null)) ...[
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

class _CarteMoniteur extends StatelessWidget {
  const _CarteMoniteur(this.x, {required this.onTap});
  final Map<String, dynamic> x;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) {
    final avis = x['avis'] as Map?;
    final ecole = x['autoEcole'] as Map?;
    final cats = (x['categories'] as List? ?? const []).join(', ');
    return CCard(
      margin: const EdgeInsets.only(bottom: S.sm),
      onTap: onTap,
      label: 'Moniteur ${x['prenom']} ${x['nom']}',
      child: Row(children: [
        PhotoMoniteur(photo: x['photo'] as String?, prenom: '${x['prenom']}', nom: '${x['nom']}', taille: 60),
        const SizedBox(width: S.md),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('${x['prenom']} ${x['nom']}', style: T.h3),
          Text([if (ecole?['nom'] != null) '${ecole!['nom']}', if (cats.isNotEmpty) 'Permis $cats'].join(' · '), style: T.small),
          const Gap(4),
          Row(children: [
            if (avis?['moyenne'] != null) ...[
              const AppIcon('star', size: 14, color: Color(0xFFF5A524)),
              const SizedBox(width: 3),
              Text('${'${avis!['moyenne']}'.replaceAll('.', ',')} (${avis['nombre']})', style: T.small.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(width: S.sm),
            ],
            Text(x['libre'] == true ? 'Créneaux libres' : 'Complet pour 14 jours', style: T.small.copyWith(fontWeight: FontWeight.w700, color: x['libre'] == true ? K.ok : K.muted)),
          ]),
        ])),
        const AppIcon('chevronRight', size: 20, color: K.muted),
      ]),
    );
  }
}

/// État d'une leçon, dit du point de vue de l'élève.
String etatPourEleve(Map<String, dynamic> x) => switch ('${x['statut']}') {
      'a_valider' => "Chez l'auto-école",
      'demandee' => 'Chez le moniteur',
      'acceptee' => 'Confirmée',
      'faite' => 'Faite',
      'annulee' => 'Annulée',
      'refusee' => x['motif'] != null && '${x['motif']}'.isNotEmpty ? "Refusée par l'auto-école" : 'Refusée',
      _ => '${x['statut']}',
    };
