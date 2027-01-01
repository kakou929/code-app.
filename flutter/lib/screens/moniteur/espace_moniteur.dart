// Espace moniteur de l'appli Mondial Code : 5 écrans (Accueil, Disponibilités, Calendrier, Élèves, Profil).
// Le moniteur se connecte avec le compte créé par son auto-école dans l'espace admin.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../moniteur/espace.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/photo_moniteur.dart';
import '../../widgets/ui.dart';

enum OngletMoniteur { accueil, disponibilites, calendrier, eleves, profil }

const _onglets = [
  (OngletMoniteur.accueil, 'Accueil', 'conduite'),
  (OngletMoniteur.disponibilites, 'Horaires', 'clock'),
  (OngletMoniteur.calendrier, 'Calendrier', 'calendar'),
  (OngletMoniteur.eleves, 'Élèves', 'users'),
  (OngletMoniteur.profil, 'Profil', 'profil'),
];

class EspaceMoniteurApp extends StatefulWidget {
  const EspaceMoniteurApp({super.key});
  @override
  State<EspaceMoniteurApp> createState() => _EspaceMoniteurAppState();
}

class _EspaceMoniteurAppState extends State<EspaceMoniteurApp> {
  late final EspaceMoniteur espace = EspaceMoniteur(context.read<AppState>())..demarrer();
  OngletMoniteur onglet = OngletMoniteur.accueil;

  @override
  void dispose() {
    espace.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    if (s.session?.utilisateur['aChanger'] == true) return const PremierMotDePasse();
    return ChangeNotifierProvider.value(
      value: espace,
      child: Scaffold(
        backgroundColor: K.bg,
        body: Stack(children: [
          IndexedStack(index: onglet.index, children: const [AccueilMoniteur(), DisponibilitesMoniteur(), CalendrierMoniteur(), ElevesMoniteur(), ProfilMoniteur()]),
          Positioned(
            left: 0,
            right: 0,
            bottom: 0,
            child: SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(S.md, 0, S.md, S.md),
                child: Container(
                  padding: const EdgeInsets.all(6),
                  decoration: BoxDecoration(color: const Color(0xF7FFFFFF), borderRadius: BorderRadius.circular(R.pill), border: Border.all(color: K.line), boxShadow: const [BoxShadow(color: Color(0x241D2A5C), blurRadius: 16, offset: Offset(0, 6))]),
                  child: Row(children: [
                    for (final (o, label, icon) in _onglets)
                      Expanded(
                        child: Semantics(
                          button: true,
                          selected: onglet == o,
                          label: o == OngletMoniteur.accueil && espace.demandes.isNotEmpty ? '$label, ${espace.demandes.length} demande${espace.demandes.length > 1 ? 's' : ''}' : label,
                          excludeSemantics: true,
                          child: Material(
                            color: onglet == o ? K.primary : Colors.transparent,
                            shape: const StadiumBorder(),
                            child: InkWell(
                              customBorder: const StadiumBorder(),
                              hoverColor: Colors.transparent,
                              focusColor: Colors.transparent,
                              onTap: () => setState(() => onglet = o),
                              child: SizedBox(
                                height: 54,
                                child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                                  AnimatedBuilder(
                                    animation: espace,
                                    builder: (_, _) => Stack(clipBehavior: Clip.none, children: [
                                      AppIcon(icon, size: 22, color: onglet == o ? Colors.white : K.muted),
                                      if (o == OngletMoniteur.accueil && espace.demandes.isNotEmpty)
                                        Positioned(right: -7, top: -4, child: Container(width: 12, height: 12, decoration: BoxDecoration(color: const Color(0xFFE5242C), shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 1.5)))),
                                    ]),
                                  ),
                                  const SizedBox(height: 2),
                                  FittedBox(child: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: onglet == o ? Colors.white : K.muted))),
                                ]),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ]),
                ),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

/// Message bref au-dessus de la barre d'onglets, pour ne pas la cacher.
SnackBar messageMoniteur(String texte) => SnackBar(content: Text(texte), behavior: SnackBarBehavior.floating, margin: const EdgeInsets.fromLTRB(16, 0, 16, 96));

Future<void> _tenter(BuildContext context, Future<void> Function() f, [String? ok]) async {
  final m = ScaffoldMessenger.maybeOf(context);
  try {
    await f();
    if (ok != null) m?.showSnackBar(messageMoniteur(ok));
  } catch (e) {
    m?.showSnackBar(messageMoniteur('$e'));
  }
}

void _appeler(String? tel) {
  final t = (tel ?? '').replaceAll(RegExp(r'\D'), '');
  if (t.isEmpty) return;
  launchUrl(Uri.parse('tel:${t.length == 10 ? '+225$t' : '+$t'}')).catchError((_) => false);
}

/// Carte d'une leçon avec ses actions.
class CarteLecon extends StatelessWidget {
  const CarteLecon(this.l, {super.key, this.avecDate = false});
  final Lecon l;
  final bool avecDate;

  @override
  Widget build(BuildContext context) {
    final e = context.read<EspaceMoniteur>();
    final ton = switch (l.statut) { 'demandee' => BadgeTone.accent, 'acceptee' => BadgeTone.ok, 'faite' => BadgeTone.muted, _ => BadgeTone.ko };
    return CCard(
      margin: const EdgeInsets.only(bottom: S.sm),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text(l.heure, style: const TextStyle(fontFamily: 'Outfit', fontSize: 22, fontWeight: FontWeight.w800, color: K.title)),
          const SizedBox(width: S.md),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(l.eleve, style: T.h3),
            Text([if (avecDate) jourLong(l.date), '${l.duree} min', if (l.prix > 0) fcfa(l.prix)].join(' · '), style: T.small),
          ])),
          CBadge(l.statutFr, tone: ton),
        ]),
        if (l.lieu.isNotEmpty) ...[const Gap(S.sm), Row(children: [const AppIcon('pin', size: 16, color: K.primary), const SizedBox(width: 6), Expanded(child: Text(l.lieu, style: T.small))])],
        if (l.commentaire.isNotEmpty) ...[const Gap(S.xs), Text('« ${l.commentaire} »', style: T.small)],
        if (l.statut == 'demandee' || l.statut == 'acceptee') ...[
          const Gap(S.md),
          Wrap(spacing: S.sm, runSpacing: S.sm, children: [
            if (l.statut == 'demandee') ...[
              _Petit('Accepter', primaire: true, onTap: () => _tenter(context, () => e.agir(l.id, 'accepter'), 'Leçon acceptée : l\'élève est prévenu.')),
              _Petit('Refuser', onTap: () => _tenter(context, () => e.agir(l.id, 'refuser'), 'Demande refusée : l\'élève est prévenu.')),
            ],
            if (l.statut == 'acceptee') _Petit('Leçon faite', primaire: true, onTap: () => _terminer(context, e, l)),
            _Petit('Déplacer', onTap: () => _deplacer(context, e, l)),
            if (l.statut == 'acceptee') _Petit('Annuler', onTap: () => _confirmerAnnulation(context, e, l)),
            if ((l.eleveTelephone ?? '').isNotEmpty) _Petit('Appeler', onTap: () => _appeler(l.eleveTelephone)),
          ]),
        ],
      ]),
    );
  }
}

class _Petit extends StatelessWidget {
  const _Petit(this.label, {required this.onTap, this.primaire = false});
  final String label;
  final VoidCallback onTap;
  final bool primaire;
  @override
  Widget build(BuildContext context) => Material(
        color: primaire ? K.primary : K.card2,
        shape: const StadiumBorder(),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10), child: Text(label, style: TextStyle(fontWeight: FontWeight.w800, color: primaire ? Colors.white : K.title))),
        ),
      );
}

Future<void> _terminer(BuildContext context, EspaceMoniteur e, Lecon l) async {
  final c = TextEditingController();
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: Text('Leçon faite avec ${l.eleve} ?'),
      content: TextField(controller: c, maxLength: 500, maxLines: 3, decoration: const InputDecoration(labelText: 'Commentaire pour l\'élève (facultatif)', hintText: 'Ex. bien pour les rétroviseurs, revoir le créneau')),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Valider'))],
    ),
  );
  if (ok == true && context.mounted) await _tenter(context, () => e.agir(l.id, 'faite', commentaire: c.text.trim().isEmpty ? null : c.text.trim()), 'Leçon comptée dans vos revenus.');
}

Future<void> _confirmerAnnulation(BuildContext context, EspaceMoniteur e, Lecon l) async {
  final ok = await showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      title: const Text('Annuler cette leçon ?'),
      content: Text('${l.eleve} sera prévenu par une notification. Leçon du ${jourLong(l.date)} à ${l.heure}.'),
      actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Garder')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Annuler la leçon'))],
    ),
  );
  if (ok == true && context.mounted) await _tenter(context, () => e.agir(l.id, 'annuler'), 'Leçon annulée.');
}

/// Choix d'un jour (14 prochains) et d'une heure (6 h à 20 h).
Future<(String, String)?> choisirJourEtHeure(BuildContext context, {String? date, String? heure, String titre = 'Nouvelle date'}) async {
  final jours = [for (var i = 0; i < 21; i++) isoDuJour(DateTime.now().add(Duration(days: i)))];
  var d = jours.contains(date) ? date! : jours.first;
  var h = heure ?? '08:00';
  final heures = [for (var t = 6; t <= 20; t++) '${t.toString().padLeft(2, '0')}:00'];
  return showDialog<(String, String)>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, set) => AlertDialog(
        title: Text(titre),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          DropdownButtonFormField<String>(icon: const AppIcon('chevronRight', size: 16, color: K.primary), initialValue: d, decoration: const InputDecoration(labelText: 'Jour'), items: [for (final j in jours) DropdownMenuItem(value: j, child: Text(jourLong(j)))], onChanged: (v) => set(() => d = v ?? d)),
          const SizedBox(height: S.md),
          DropdownButtonFormField<String>(icon: const AppIcon('chevronRight', size: 16, color: K.primary), initialValue: heures.contains(h) ? h : heures[2], decoration: const InputDecoration(labelText: 'Heure'), items: [for (final x in heures) DropdownMenuItem(value: x, child: Text(x))], onChanged: (v) => set(() => h = v ?? h)),
        ]),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(ctx, (d, h)), child: const Text('Valider'))],
      ),
    ),
  );
}

Future<void> _deplacer(BuildContext context, EspaceMoniteur e, Lecon l) async {
  final r = await choisirJourEtHeure(context, date: l.date, heure: l.heure, titre: 'Déplacer la leçon de ${l.eleve}');
  if (r != null && context.mounted) await _tenter(context, () => e.agir(l.id, 'deplacer', date: r.$1, heure: r.$2), 'Leçon déplacée : l\'élève est prévenu.');
}

// ——— 1. Accueil ———
class AccueilMoniteur extends StatelessWidget {
  const AccueilMoniteur({super.key});
  @override
  Widget build(BuildContext context) {
    final e = context.watch<EspaceMoniteur>();
    return CScreen(
      title: e.prenom.isEmpty ? 'Espace moniteur' : 'Bonjour ${e.prenom}',
      subtitle: e.autoEcole.isEmpty ? 'Vos leçons de conduite' : e.autoEcole,
      pub: false,
      children: [
        if (e.erreur.isNotEmpty) ErrorLine(e.erreur),
        Row(children: [
          Expanded(child: _Chiffre('Revenus du mois', fcfa(e.revenusMois), '${e.leconsMois} leçon${e.leconsMois > 1 ? 's' : ''} faite${e.leconsMois > 1 ? 's' : ''}', fort: true)),
          const SizedBox(width: S.md),
          Expanded(child: _Chiffre('À venir', '${e.aVenir}', 'leçon${e.aVenir > 1 ? 's' : ''} prévue${e.aVenir > 1 ? 's' : ''}')),
        ]),
        const Gap(S.xl),
        Section(e.demandes.isEmpty ? 'Demandes à accepter' : 'Demandes à accepter (${e.demandes.length})'),
        if (e.demandes.isEmpty) const Text('Aucune demande pour l\'instant. Les élèves réservent avec votre numéro de moniteur.', style: T.small) else for (final l in e.demandes) CarteLecon(l, avecDate: true),
        const Gap(S.xl),
        const Section('Leçons du jour'),
        if (e.aujourdHui.isEmpty) const Text('Pas de leçon aujourd\'hui.', style: T.small) else for (final l in e.aujourdHui) CarteLecon(l),
      ],
    );
  }
}

class _Chiffre extends StatelessWidget {
  const _Chiffre(this.titre, this.valeur, this.detail, {this.fort = false});
  final String titre, valeur, detail;
  final bool fort;
  @override
  Widget build(BuildContext context) => CCard(
        color: fort ? K.primary : K.card,
        border: fort ? K.primary : K.line,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(titre, style: T.small.copyWith(color: fort ? const Color(0xCCFFFFFF) : K.muted)),
          const Gap(4),
          FittedBox(child: Text(valeur, style: TextStyle(fontFamily: 'Outfit', fontSize: 26, fontWeight: FontWeight.w800, color: fort ? Colors.white : K.title))),
          Text(detail, style: T.small.copyWith(color: fort ? const Color(0xCCFFFFFF) : K.muted)),
        ]),
      );
}

// ——— 2. Disponibilités ———
class DisponibilitesMoniteur extends StatefulWidget {
  const DisponibilitesMoniteur({super.key});
  @override
  State<DisponibilitesMoniteur> createState() => _DisponibilitesMoniteurState();
}

class _DisponibilitesMoniteurState extends State<DisponibilitesMoniteur> {
  /// Plages de chaque jour (1 = lundi) : plusieurs par jour, par exemple matin et après-midi.
  Map<int, List<(String, String)>>? _jours;
  bool _envoi = false;
  static final _heures = [for (var t = 6; t <= 21; t++) '${t.toString().padLeft(2, '0')}:00'];

  String _apres(String h) => _heures[(_heures.indexOf(h) + 1).clamp(0, _heures.length - 1)];

  @override
  Widget build(BuildContext context) {
    final e = context.watch<EspaceMoniteur>();
    if (_jours == null && e.charge) {
      _jours = {};
      for (final p in e.disponibilites) {
        (_jours![p.jour] ??= []).add((p.debut, p.fin));
      }
      for (final l in _jours!.values) {
        l.sort((x, y) => x.$1.compareTo(y.$1));
      }
    }
    final j = _jours ?? {};
    return CScreen(
      title: 'Mes horaires',
      subtitle: 'Jours et heures où les élèves peuvent réserver',
      pub: false,
      children: [
        for (var d = 1; d <= 7; d++)
          CCard(
            margin: const EdgeInsets.only(bottom: S.sm),
            padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.sm),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Text(joursSemaine[d - 1], style: T.h3)),
                if (!j.containsKey(d)) const Text('Repos', style: T.small),
                Switch(value: j.containsKey(d), onChanged: (v) => setState(() { _jours ??= {}; if (v) { _jours![d] = [('08:00', '12:00')]; } else { _jours!.remove(d); } })),
              ]),
              if (j.containsKey(d)) ...[
                for (final (i, p) in j[d]!.indexed)
                  Row(children: [
                    const Text('De ', style: T.small),
                    Expanded(child: _Heure(p.$1, _heures.sublist(0, _heures.length - 1), (v) => setState(() => _jours![d]![i] = (v, p.$2.compareTo(v) > 0 ? p.$2 : _apres(v))))),
                    const Padding(padding: EdgeInsets.symmetric(horizontal: 6), child: Text('à', style: T.small)),
                    Expanded(child: _Heure(p.$2, _heures.where((h) => h.compareTo(p.$1) > 0).toList(), (v) => setState(() => _jours![d]![i] = (p.$1, v)))),
                    IconButton(
                      tooltip: 'Retirer cette plage',
                      onPressed: () => setState(() { _jours![d]!.removeAt(i); if (_jours![d]!.isEmpty) _jours!.remove(d); }),
                      icon: const AppIcon('close', size: 18, color: K.muted),
                    ),
                  ]),
                if (j[d]!.length < 3)
                  TextButton(
                    onPressed: () => setState(() {
                      final fin = j[d]!.last.$2;
                      final debut = fin.compareTo('20:00') < 0 ? _apres(fin) : '14:00';
                      _jours![d]!.add((debut, _apres(_apres(_apres(debut)))));
                    }),
                    child: const Text('+ Ajouter une plage', style: TextStyle(fontWeight: FontWeight.w800)),
                  ),
              ],
            ]),
          ),
        const Gap(S.md),
        CButton(_envoi ? 'Enregistrement…' : 'Enregistrer mes horaires', disabled: _envoi || _jours == null, onPressed: () async {
          setState(() => _envoi = true);
          await _tenter(context, () => e.enregistrerDisponibilites([for (final x in (_jours ?? {}).entries) for (final p in x.value) Plage(x.key, p.$1, p.$2)]), 'Horaires enregistrés : les élèves voient vos créneaux libres.');
          if (mounted) setState(() { _envoi = false; _jours = null; });
        }),
        const Gap(S.sm),
        const Text("Les élèves réservent des leçons d'une heure dans ces horaires, sur les 14 prochains jours. Ajoutez une deuxième plage pour l'après-midi.", style: T.small),
      ],
    );
  }
}

class _Heure extends StatelessWidget {
  const _Heure(this.valeur, this.choix, this.onChanged);
  final String valeur;
  final List<String> choix;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) => DropdownButton<String>(
        value: choix.contains(valeur) ? valeur : choix.first,
        isExpanded: true,
        underline: const SizedBox.shrink(),
        icon: const AppIcon('chevronRight', size: 16, color: K.primary),
        items: [for (final h in choix) DropdownMenuItem(value: h, child: Text(h, style: T.body.copyWith(fontWeight: FontWeight.w700)))],
        onChanged: (v) => v == null ? null : onChanged(v),
      );
}

// ——— 3. Calendrier ———
class CalendrierMoniteur extends StatelessWidget {
  const CalendrierMoniteur({super.key});
  @override
  Widget build(BuildContext context) {
    final e = context.watch<EspaceMoniteur>();
    final aujourdHui = isoDuJour(DateTime.now());
    final futures = e.lecons.where((l) => l.date.compareTo(aujourdHui) >= 0 && l.statut != 'refusee').toList();
    final jours = {for (final l in futures) l.date}.toList()..sort();
    return CScreen(
      title: 'Calendrier',
      subtitle: 'Vos leçons à venir',
      pub: false,
      children: [
        CButton('Ajouter une leçon', icon: 'add', onPressed: () => _ajouter(context, e)),
        const Gap(S.lg),
        if (jours.isEmpty) const Empty(illus: 'ilCalendar', title: 'Aucune leçon à venir', text: 'Les leçons acceptées et celles que vous ajoutez apparaissent ici, jour par jour.'),
        for (final d in jours) ...[
          Section(d == aujourdHui ? "Aujourd'hui" : jourLong(d)),
          for (final l in futures.where((x) => x.date == d)) CarteLecon(l),
          const Gap(S.md),
        ],
      ],
    );
  }

  Future<void> _ajouter(BuildContext context, EspaceMoniteur e) async {
    if (e.eleves.isEmpty) {
      ScaffoldMessenger.maybeOf(context)?.showSnackBar(messageMoniteur('Vos élèves apparaissent après leur première réservation avec votre numéro.'));
      return;
    }
    String eleveId = e.eleves.first.id;
    final choisi = await showDialog<String>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => AlertDialog(
          title: const Text('Leçon pour quel élève ?'),
          content: DropdownButtonFormField<String>(icon: const AppIcon('chevronRight', size: 16, color: K.primary), initialValue: eleveId, items: [for (final x in e.eleves) DropdownMenuItem(value: x.id, child: Text(x.nomComplet))], onChanged: (v) => set(() => eleveId = v ?? eleveId)),
          actions: [TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(ctx, eleveId), child: const Text('Suivant'))],
        ),
      ),
    );
    if (choisi == null || !context.mounted) return;
    final r = await choisirJourEtHeure(context, titre: 'Jour et heure de la leçon');
    if (r != null && context.mounted) await _tenter(context, () => e.ajouterLecon(eleveId: choisi, date: r.$1, heure: r.$2), 'Leçon ajoutée : l\'élève est prévenu.');
  }
}

// ——— 4. Élèves ———
class ElevesMoniteur extends StatelessWidget {
  const ElevesMoniteur({super.key});
  @override
  Widget build(BuildContext context) {
    final e = context.watch<EspaceMoniteur>();
    return CScreen(
      title: 'Mes élèves',
      subtitle: '${e.eleves.length} élève${e.eleves.length > 1 ? 's' : ''} suivi${e.eleves.length > 1 ? 's' : ''}',
      pub: false,
      children: [
        if (e.eleves.isEmpty) const Empty(illus: 'ilPeople', title: 'Pas encore d\'élève', text: 'Donnez votre numéro de moniteur à vos élèves : ils réservent une leçon et apparaissent ici.'),
        for (final x in e.eleves)
          CCard(
            margin: const EdgeInsets.only(bottom: S.md),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Row(children: [
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(x.nomComplet, style: T.h3),
                  Text('Permis ${x.categorie} · ${x.leconsFaites} leçon${x.leconsFaites > 1 ? 's' : ''} faite${x.leconsFaites > 1 ? 's' : ''} · ${x.examens} examen${x.examens > 1 ? 's' : ''} blanc${x.examens > 1 ? 's' : ''}', style: T.small),
                ])),
                if (x.pret) const CBadge('Prêt pour l\'examen', tone: BadgeTone.ok),
              ]),
              const Gap(S.md),
              Row(children: [
                const Text('Code', style: T.small),
                const SizedBox(width: S.sm),
                Expanded(child: CProgress((x.preparation ?? 0) / 100)),
                const SizedBox(width: S.sm),
                Text(x.preparation == null ? '—' : '${x.preparation} %', style: T.small.copyWith(fontWeight: FontWeight.w800)),
              ]),
              if (x.prochaine != null) ...[const Gap(S.sm), Text('Prochaine leçon : ${jourLong('${x.prochaine!['date']}')} à ${x.prochaine!['heure']}', style: T.small)],
              if (x.commentaires.isNotEmpty) ...[const Gap(S.sm), Text('Dernier commentaire : « ${x.commentaires.first['commentaire']} »', style: T.small)],
              const Gap(S.md),
              Wrap(spacing: S.sm, runSpacing: S.sm, children: [
                _Petit('Commenter', onTap: () => _commenter(context, e, x)),
                _Petit(x.pret ? 'Retirer « prêt »' : 'Prêt pour l\'examen', primaire: !x.pret, onTap: () => _tenter(context, () => e.pret(x.id, !x.pret), x.pret ? 'Mention retirée.' : '${x.prenom} est prévenu : prêt pour l\'examen.')),
                if (x.telephone.isNotEmpty) _Petit('Appeler', onTap: () => _appeler(x.telephone)),
              ]),
            ]),
          ),
      ],
    );
  }

  Future<void> _commenter(BuildContext context, EspaceMoniteur e, EleveSuivi x) async {
    final c = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Commentaire pour ${x.prenom}'),
        content: TextField(controller: c, maxLength: 500, maxLines: 4, autofocus: true, decoration: const InputDecoration(hintText: 'Ex. bonne maîtrise du volant, travailler les priorités')),
        actions: [TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')), FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Envoyer'))],
      ),
    );
    if (ok == true && c.text.trim().isNotEmpty && context.mounted) await _tenter(context, () => e.commenter(x.id, c.text.trim()), 'Commentaire envoyé à ${x.prenom}.');
  }
}

// ——— 5. Profil ———
class ProfilMoniteur extends StatelessWidget {
  const ProfilMoniteur({super.key});
  @override
  Widget build(BuildContext context) {
    final e = context.watch<EspaceMoniteur>();
    final docs = e.documents;
    final a = e.avis;
    return CScreen(
      title: 'Mon profil',
      subtitle: e.autoEcole.isEmpty ? null : e.autoEcole,
      pub: false,
      children: [
        CCard(
          color: K.primary,
          border: K.primary,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              PhotoMoniteur(photo: e.fiche?['photo'] as String?, prenom: e.prenom, nom: '${e.fiche?['nom'] ?? ''}', taille: 64),
              const SizedBox(width: S.md),
              Expanded(child: Text(e.nom, style: const TextStyle(fontFamily: 'Outfit', fontSize: 22, fontWeight: FontWeight.w800, color: Colors.white))),
            ]),
            const Gap(S.md),
            Text('Mon numéro de moniteur', style: T.small.copyWith(color: const Color(0xCCFFFFFF))),
            Semantics(label: 'Numéro de moniteur ${e.numero.split('').join(' ')}', child: Text(e.numero.isEmpty ? '…' : e.numero, style: const TextStyle(fontFamily: 'Outfit', fontSize: 40, fontWeight: FontWeight.w800, color: Colors.white, letterSpacing: 4))),
            Text("Les élèves vous choisissent dans la liste des moniteurs de l'appli Mondial Code, ou tapent ce numéro.", style: T.small.copyWith(color: const Color(0xE6FFFFFF))),
            const Gap(S.md),
            CButton('Partager mon numéro sur WhatsApp', icon: 'whatsapp', variant: BtnVariant.light, disabled: e.numero.isEmpty, onPressed: () {
              final t = 'Réservez vos leçons de conduite avec moi sur l\'appli Mondial Code : dans l\'onglet Conduite, touchez « Nos moniteurs » et choisissez ${e.nom} (mon numéro : ${e.numero}).';
              launchUrl(Uri.parse('https://wa.me/?text=${Uri.encodeComponent(t)}'), mode: LaunchMode.externalApplication).catchError((_) => false);
            }),
          ]),
        ),
        const Gap(S.xl),
        const Section('Avis des élèves'),
        CCard(
          child: a.nombre == 0
              ? const Text('Pas encore d\'avis. Les élèves notent la leçon une fois qu\'elle est faite.', style: T.small)
              : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Row(children: [
                    Text(a.moyenne!.toStringAsFixed(1).replaceAll('.', ','), style: const TextStyle(fontFamily: 'Outfit', fontSize: 30, fontWeight: FontWeight.w800, color: K.title)),
                    const SizedBox(width: 6),
                    for (var i = 1; i <= 5; i++) AppIcon('star', size: 18, color: i <= a.moyenne!.round() ? const Color(0xFFF5A524) : K.line),
                    const SizedBox(width: 8),
                    Text('${a.nombre} avis', style: T.small),
                  ]),
                  for (final x in a.derniers.where((x) => '${x['texte'] ?? ''}'.isNotEmpty)) Padding(padding: const EdgeInsets.only(top: 6), child: Text('« ${x['texte']} » · ${x['note']}/5', style: T.small)),
                ]),
        ),
        const Gap(S.xl),
        const Section('Mes documents'),
        CCard(
          child: Column(children: [
            for (final (k, l) in const [('permis', 'Permis de conduire'), ('carte', 'Carte professionnelle de moniteur'), ('identite', 'Pièce d\'identité')])
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 6),
                child: Row(children: [
                  AppIcon(docs[k] == true ? 'check' : 'clock', size: 20, color: docs[k] == true ? K.ok : K.muted),
                  const SizedBox(width: S.sm),
                  Expanded(child: Text(l, style: T.body)),
                  Text(docs[k] == true ? 'Vérifié' : 'À fournir', style: T.small.copyWith(fontWeight: FontWeight.w800, color: docs[k] == true ? K.ok : K.muted)),
                ]),
              ),
            const Gap(S.xs),
            const Text('Votre auto-école vérifie les documents et les coche dans l\'espace admin. Elle y ajoute aussi votre photo, que les élèves voient dans la liste des moniteurs.', style: T.small),
          ]),
        ),
        const Gap(S.xl),
        CButton('Se déconnecter', variant: BtnVariant.ghost, onPressed: () => context.read<AppState>().deconnexion()),
      ],
    );
  }
}

// ——— Première connexion : choisir son mot de passe ———
class PremierMotDePasse extends StatefulWidget {
  const PremierMotDePasse({super.key});
  @override
  State<PremierMotDePasse> createState() => _PremierMotDePasseState();
}

class _PremierMotDePasseState extends State<PremierMotDePasse> {
  final _actuel = TextEditingController(), _nouveau = TextEditingController();
  String _erreur = '';
  bool _envoi = false;

  @override
  Widget build(BuildContext context) => CScreen(
        title: 'Bienvenue dans l\'espace moniteur',
        subtitle: 'Choisissez votre mot de passe',
        noTabBar: true,
        pub: false,
        children: [
          const Text('Votre auto-école vous a donné un mot de passe provisoire. Remplacez-le par le vôtre, d\'au moins 8 caractères.', style: T.body),
          const Gap(S.lg),
          CField(label: 'Mot de passe provisoire', controller: _actuel, obscure: true),
          CField(label: 'Nouveau mot de passe', controller: _nouveau, obscure: true),
          if (_erreur.isNotEmpty) ErrorLine(_erreur),
          const Gap(S.md),
          CButton(_envoi ? 'Enregistrement…' : 'Enregistrer', disabled: _envoi, onPressed: () async {
            setState(() { _envoi = true; _erreur = ''; });
            try {
              await context.read<AppState>().changerMotDePasse(_actuel.text, _nouveau.text);
            } catch (e) {
              setState(() => _erreur = '$e');
            } finally {
              if (mounted) setState(() => _envoi = false);
            }
          }),
          const Gap(S.md),
          CButton('Se déconnecter', variant: BtnVariant.ghost, onPressed: () => context.read<AppState>().deconnexion()),
        ],
      );
}
