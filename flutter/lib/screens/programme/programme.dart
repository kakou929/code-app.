// Mon calendrier (visite médicale, code, conduite) et programme du jour (15 panneaux, 3 cours toutes les 4 heures).
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../logic/calendrier.dart';
import '../../logic/quiz.dart' show dateFr;
import '../../models.dart';
import '../../nav.dart';
import '../../services/api.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/sign_view.dart';
import '../../widgets/ui.dart';
import '../cours/panneaux.dart' show CartePanneau, montrerContenuFerme;
import '../cours/theorie.dart';

String _rebours(int? j) => j == null ? '' : j > 1 ? 'dans $j jours' : j == 1 ? 'demain' : j == 0 ? "aujourd'hui" : 'passé';

/// Carte en haut des onglets Code et Conduite : invite à renseigner la visite, ou programme du jour.
class CarteProgramme extends StatelessWidget {
  const CarteProgramme({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.calendrier;
    final actif = c.programmeActif;
    final titre = !c.renseigne ? 'Ta visite médicale est faite ?' : c.titre;
    final texte = !c.renseigne
        ? 'Renseigne sa date : nous calculons tes examens et t’envoyons ton programme chaque jour.'
        : actif
            ? '15 panneaux et 3 cours toutes les 4 heures${c.joursAvantCode != null && c.joursAvantCode! > 0 ? ' · code ${_rebours(c.joursAvantCode)}' : c.joursAvantConduite != null && c.joursAvantConduite! > 0 ? ' · conduite ${_rebours(c.joursAvantConduite)}' : ''}'
            : [if (c.code != null) 'Code : ${dateFr(c.code!)}', if (c.conduite != null) 'Conduite : ${dateFr(c.conduite!)}'].join(' · ');
    return Padding(
      padding: const EdgeInsets.only(bottom: S.md),
      child: Material(
        color: actif ? K.primary : K.card,
        borderRadius: BorderRadius.circular(R.lg),
        child: InkWell(
          borderRadius: BorderRadius.circular(R.lg),
          onTap: () => ouvrir(context, actif ? const ProgrammeScreen() : const CalendrierScreen()),
          child: Padding(
            padding: const EdgeInsets.all(S.lg),
            child: Row(children: [
              Container(
                width: 52, height: 52,
                decoration: BoxDecoration(color: actif ? K.accent : K.primarySoft, borderRadius: BorderRadius.circular(R.md)),
                alignment: Alignment.center,
                child: actif && c.jour != null
                    ? Text('J${c.jour}', style: const TextStyle(fontFamily: 'Outfit', color: K.ink, fontSize: 20, fontWeight: FontWeight.w800))
                    : const AppIcon('calendar', size: 26, color: K.primary),
              ),
              const SizedBox(width: S.md),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(titre, style: T.h3.copyWith(color: actif ? Colors.white : K.text)),
                const SizedBox(height: 2),
                Text(texte, style: T.small.copyWith(color: actif ? const Color(0xFFDCE4FF) : K.muted)),
              ])),
              AppIcon('chevronRight', size: 18, color: actif ? Colors.white : K.faint),
            ]),
          ),
        ),
      ),
    );
  }
}

/// Mon calendrier : la date de visite médicale fixe le code (+14 j), qui fixe la conduite (+10 j).
class CalendrierScreen extends StatefulWidget {
  const CalendrierScreen({super.key});
  @override
  State<CalendrierScreen> createState() => _CalendrierScreenState();
}

class _CalendrierScreenState extends State<CalendrierScreen> {
  bool _envoi = false;
  String _erreur = '';

  Future<void> _choisir(String quoi, String? actuelle) async {
    final s = context.read<AppState>();
    final init = DateTime.tryParse(actuelle ?? '') ?? DateTime.now();
    final d = await showDatePicker(
      context: context,
      initialDate: init,
      firstDate: DateTime.now().subtract(const Duration(days: 120)),
      lastDate: DateTime.now().add(const Duration(days: 365)),
      helpText: quoi == 'visite' ? 'Date de ta visite médicale' : quoi == 'code' ? "Date de l'examen du code" : "Date de l'examen de conduite",
      cancelText: 'Annuler',
      confirmText: 'Choisir',
    );
    if (d == null || !mounted) return;
    final iso = aujourdhui(DateTime.utc(d.year, d.month, d.day, 12));
    setState(() { _envoi = true; _erreur = ''; });
    try {
      await s.enregistrerCalendrier(visite: quoi == 'visite' ? iso : null, code: quoi == 'code' ? iso : null, conduite: quoi == 'conduite' ? iso : null);
    } on ApiError catch (e) {
      setState(() => _erreur = e.message);
    } catch (_) {
      setState(() => _erreur = 'Enregistrement impossible. Vérifiez votre connexion et réessayez.');
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.watch<AppState>().calendrier;
    Widget ligne(String quoi, String titre, String? date, String aide, int? j) => CCard(
          margin: const EdgeInsets.only(bottom: S.sm),
          child: InkWell(
            onTap: _envoi ? null : () => _choisir(quoi, date),
            child: Row(children: [
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(titre, style: T.h3),
                const SizedBox(height: 2),
                Text(date == null ? aide : '${dateFr(date)}${j != null ? ' · ${_rebours(j)}' : ''}', style: T.small.copyWith(color: date == null ? K.muted : K.primary, fontWeight: date == null ? FontWeight.w400 : FontWeight.w700)),
              ])),
              Text(date == null ? 'Choisir' : 'Modifier', style: const TextStyle(color: K.primary, fontWeight: FontWeight.w800)),
            ]),
          ),
        );
    return CScreen(title: 'Mon calendrier', back: true, children: [
      const Text('Après ta visite médicale, renseigne sa date. L’examen du code est prévu 14 jours après, et l’examen de conduite 10 jours après le code. Si ton auto-école te donne d’autres dates, modifie-les.', style: T.body),
      const Gap(S.lg),
      ligne('visite', '1. Visite médicale', c.visite, 'Touchez pour choisir la date', null),
      ligne('code', '2. Examen du code', c.code, 'Calculé après la visite (14 jours)', c.joursAvantCode),
      ligne('conduite', '3. Examen de conduite', c.conduite, 'Calculé après le code (10 jours)', c.joursAvantConduite),
      if (_envoi) const Padding(padding: EdgeInsets.only(top: S.sm), child: LinearProgressIndicator(color: K.primary)),
      if (_erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.sm), child: Text(_erreur, style: const TextStyle(color: K.ko, fontWeight: FontWeight.w600))),
      if (c.renseigne) ...[
        const Gap(S.lg),
        CCard(
          color: K.primarySoft,
          border: K.primarySoft,
          child: const Text('Chaque jour avant tes examens, tu reçois une notification avec ton programme : 15 panneaux à revoir le matin, puis 3 cours à 8 h, 12 h, 16 h et 20 h. L’auto-école voit aussi tes dates.', style: T.body),
        ),
        if (c.programmeActif) ...[const Gap(S.lg), CButton('Voir mon programme du jour', onPressed: () => remplacer(context, const ProgrammeScreen()))],
      ],
    ]);
  }
}

/// Programme du jour : 15 panneaux et 4 créneaux de 3 cours.
class ProgrammeScreen extends StatelessWidget {
  const ProgrammeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final c = s.calendrier;
    final idx = c.indexProgramme;
    if (idx == null) {
      return CScreen(title: 'Programme du jour', back: true, children: [
        Empty(illus: 'ilCalendar', title: c.renseigne ? 'Pas de programme aujourd’hui' : 'Renseigne ta visite médicale',
            text: c.renseigne ? 'Ton programme quotidien commence 14 jours avant le code et continue jusqu’à la conduite.' : 'Ton programme quotidien commence le jour de ta visite médicale.',
            child: Padding(padding: const EdgeInsets.only(top: S.lg), child: CButton('Mon calendrier', onPressed: () => remplacer(context, const CalendrierScreen())))),
      ]);
    }
    final p = Programme.du(idx, s.content, conduite: c.phase != 'code');
    final maintenant = creneauActuel();
    final lus = s.progress.lessonsSeen;
    final vus = s.progress.signsSeen;
    final faitsPanneaux = p.panneaux.where((x) => vus.containsKey(x.id)).length;
    return CScreen(title: 'Programme du jour', back: true, right: TextButton(onPressed: () => ouvrir(context, const CalendrierScreen()), child: const Text('Dates', style: TextStyle(color: K.primary, fontWeight: FontWeight.w800))), children: [
      Container(
        padding: const EdgeInsets.all(S.xl),
        decoration: BoxDecoration(color: K.primary, borderRadius: BorderRadius.circular(R.lg)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(c.titre, style: const TextStyle(fontFamily: 'Outfit', color: Colors.white, fontSize: 24, fontWeight: FontWeight.w800)),
          const SizedBox(height: 6),
          Text(
            [
              if (c.joursAvantCode != null && c.joursAvantCode! > 0) 'Code ${_rebours(c.joursAvantCode)} (${dateFr(c.code!)})',
              if (c.joursAvantConduite != null && c.joursAvantConduite! > 0 && (c.joursAvantCode == null || c.joursAvantCode! <= 0)) 'Conduite ${_rebours(c.joursAvantConduite)} (${dateFr(c.conduite!)})',
            ].join(' · '),
            style: const TextStyle(color: Color(0xFFDCE4FF), fontWeight: FontWeight.w600),
          ),
          if (c.total != null) ...[
            const Gap(S.md),
            ClipRRect(borderRadius: BorderRadius.circular(4), child: LinearProgressIndicator(value: c.jour! / c.total!, minHeight: 8, backgroundColor: const Color(0x40FFFFFF), color: K.accent)),
          ],
        ]),
      ),
      Section('Tes ${p.panneaux.length} panneaux du jour', action: '$faitsPanneaux/${p.panneaux.length} vus'),
      GridView.count(
        crossAxisCount: 3,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: S.sm,
        crossAxisSpacing: S.sm,
        childAspectRatio: 0.82,
        children: [
          for (final x in p.panneaux)
            _Panneau(sign: x, vu: vus.containsKey(x.id), onTap: () => _ouvrirPanneau(context, x)),
        ],
      ),
      const Section('Tes cours du jour'),
      const Text('3 cours toutes les 4 heures. Un rappel arrive sur ton téléphone à chaque créneau.', style: T.small),
      const Gap(S.sm),
      for (var i = 0; i < p.cours.length; i++)
        CCard(
          margin: const EdgeInsets.only(bottom: S.sm),
          color: i == maintenant ? K.primarySoft : K.card,
          border: i == maintenant ? K.primary : K.line,
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Text('${creneaux[i]} h', style: const TextStyle(fontFamily: 'Outfit', color: K.primary, fontSize: 20, fontWeight: FontWeight.w800)),
              const SizedBox(width: S.sm),
              if (i == maintenant) const CBadge('À FAIRE MAINTENANT') else if (i < maintenant) const CBadge('CRÉNEAU PASSÉ', tone: BadgeTone.muted),
              const Spacer(),
              Text('${p.cours[i].where((l) => lus.containsKey(l.id)).length}/${p.cours[i].length}', style: T.small.copyWith(fontWeight: FontWeight.w700)),
            ]),
            const Gap(S.sm),
            for (final l in p.cours[i]) _Cours(lecon: l, lu: lus.containsKey(l.id)),
          ]),
        ),
    ]);
  }

  void _ouvrirPanneau(BuildContext context, Sign x) {
    final s = context.read<AppState>();
    if (!s.peutVoirPanneau(x.id)) {
      montrerContenuFerme(context, 'panneaux', 'groupe');
      return;
    }
    s.voirPanneau(x.id);
    CartePanneau.agrandir(context, x);
  }
}

class _Panneau extends StatelessWidget {
  const _Panneau({required this.sign, required this.vu, required this.onTap});
  final Sign sign;
  final bool vu;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
        color: K.card,
        borderRadius: BorderRadius.circular(R.md),
        child: InkWell(
          borderRadius: BorderRadius.circular(R.md),
          onTap: onTap,
          child: Stack(children: [
            Padding(
              padding: const EdgeInsets.all(S.sm),
              child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                SignView(sign, size: 58),
                const SizedBox(height: 6),
                Text(sign.nom, maxLines: 2, overflow: TextOverflow.ellipsis, textAlign: TextAlign.center, style: const TextStyle(color: K.text, fontSize: 12, fontWeight: FontWeight.w600)),
              ]),
            ),
            if (vu) const Positioned(right: 6, top: 6, child: AppIcon('check', size: 16, color: K.ok)),
          ]),
        ),
      );
}

class _Cours extends StatelessWidget {
  const _Cours({required this.lecon, required this.lu});
  final Lesson lecon;
  final bool lu;
  @override
  Widget build(BuildContext context) {
    final s = context.read<AppState>();
    return InkWell(
      onTap: () {
        if (!s.peutVoirLecon(lecon.id)) {
          montrerContenuFerme(context, 'leçons', 'chapitre');
          return;
        }
        s.voirLecon(lecon.id);
        ouvrir(context, LeconScreen(id: lecon.id));
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(children: [
          AppIcon(lu ? 'check' : 'cours', size: 18, color: lu ? K.ok : K.primary),
          const SizedBox(width: S.sm),
          Expanded(child: Text(lecon.titre, style: T.body.copyWith(fontWeight: FontWeight.w600))),
          Text('${lecon.minutes} min', style: T.small),
        ]),
      ),
    );
  }
}
