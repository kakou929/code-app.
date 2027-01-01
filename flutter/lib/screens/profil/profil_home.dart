// Onglet Profil : compte ou profil local, progression, numéros d'urgence, réglages.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../config.dart';
import '../../logic/quiz.dart';
import '../../nav.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';
import 'compte.dart';
import 'conditions.dart';
import 'edit_profil.dart';
import 'echanges.dart';
import 'releve.dart';
import '../conduite/notes.dart';
import '../conduite/nos_offres.dart';
import '../conduite/paiement.dart';
import '../programme/programme.dart';

class ProfilHome extends StatefulWidget {
  const ProfilHome({super.key});
  @override
  State<ProfilHome> createState() => _ProfilHomeState();
}

class _ProfilHomeState extends State<ProfilHome> {
  String erreur = '';

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final p = s.profil;
    final pr = s.progress;
    final avant = daysUntil(p?.dateExamen);
    final lignes = [
      ('Questions vues', '${pr.answers.length}/${s.questions.length}'),
      ('Leçons terminées', '${pr.lessonsDone.length}/${s.content.lessons.length}'),
      ('Examens blancs', '${pr.exams.length}'),
      ('Examens blancs réussis', '${pr.exams.where((e) => e.score >= Examen.reussite).length}'),
      ('Niveau de préparation', '${readiness(s.questions, pr)}/100'),
    ];
    return CScreen(
      bulle: true,
      title: 'Profil',
      subtitle: p == null ? 'Créez votre profil ${App.nom} pour que votre auto-école suive votre préparation.' : null,
      children: [
        if (p != null)
          CCard(
            child: Row(children: [
              Container(
                width: 56, height: 56, alignment: Alignment.center,
                decoration: const BoxDecoration(color: K.accent, shape: BoxShape.circle),
                child: Text(p.initiales, style: const TextStyle(color: K.accentInk, fontSize: 22, fontWeight: FontWeight.w900)),
              ),
              const SizedBox(width: S.lg),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('${p.prenom} ${p.nom}', style: T.h2),
                  Text('Permis ${p.categorie}${p.autoEcoleId != null ? ' · ${s.ecole(p.autoEcoleId)?.nom ?? ''}' : ''}', style: T.small),
                  if (p.dateExamen != null)
                    Text('Examen le ${dateFr(p.dateExamen!)}${avant != null && avant >= 0 ? ' (dans $avant j)' : ''}', style: const TextStyle(color: K.primary, fontSize: 13, fontWeight: FontWeight.w700)),
                ]),
              ),
              CButton('Modifier', variant: BtnVariant.ghost, expand: false, height: 40, onPressed: () => ouvrirPleinEcran(context, const EditProfil())),
            ]),
          )
        else ...[
          CButton("S'inscrire", onPressed: () => ouvrirPleinEcran(context, s.enLigne ? const CompteScreen(inscription: true) : const EditProfil())),
          if (s.enLigne) ...[const Gap(S.sm), CButton('Se connecter', variant: BtnVariant.ghost, onPressed: () => ouvrirPleinEcran(context, const CompteScreen(inscription: false)))],
          const Gap(S.sm),
          CButton('Conditions et confidentialité', variant: BtnVariant.ghost, onPressed: () => ouvrir(context, const Conditions())),
        ],
        if (s.enLigne && s.connecte) ...[
          const Section('Ma formule'),
          RowTile(
            illus: 'ilMegaphone',
            title: s.commandeEnCours?.formule ?? 'Choisir une formule',
            subtitle: s.commandeEnCours == null
                ? 'Formation code et conduite, paiement en 1 ou 3 fois'
                : s.commandeEnCours!.reste > 0 ? 'Reste à payer : ${fcfa(s.commandeEnCours!.reste)} · reçus' : 'Payée · voir mes reçus',
            onTap: () => ouvrir(context, s.commandeEnCours == null ? const NosOffres() : const PaiementScreen()),
          ),
          const Section("L'équipe et moi"),
          RowTile(
            illus: 'ilMegaphone',
            title: 'Notifications',
            subtitle: s.notificationsNonLues > 0 ? '${s.notificationsNonLues} nouvelle${s.notificationsNonLues > 1 ? 's' : ''}' : 'Annonces et rappels de l\'équipe',
            right: s.notificationsNonLues > 0 ? CBadge('${s.notificationsNonLues}') : null,
            onTap: () => ouvrirPleinEcran(context, const NotificationsScreen()),
          ),
          RowTile(
            illus: 'ilHeadset',
            title: "Écrire à l'équipe",
            subtitle: s.messagesNonLus > 0 ? '${s.messagesNonLus} réponse${s.messagesNonLus > 1 ? 's' : ''} à lire' : 'Une question ? Réponse dans l\'appli',
            right: s.messagesNonLus > 0 ? CBadge('${s.messagesNonLus}') : null,
            onTap: () => ouvrirPleinEcran(context, const MessagesScreen()),
          ),
          if (s.attestations.isNotEmpty) AttestationsListe(attestations: s.attestations),
        ],
        const Section('Ma progression'),
        RowTile(icon: 'calendar', title: 'Mon calendrier', subtitle: s.calendrier.renseigne ? [if (s.calendrier.code != null) 'Code le ${dateFr(s.calendrier.code!)}', if (s.calendrier.conduite != null) 'conduite le ${dateFr(s.calendrier.conduite!)}'].join(', ') : 'Visite médicale, code et conduite', onTap: () => ouvrir(context, const CalendrierScreen())),
        if (s.calendrier.programmeActif) RowTile(icon: 'cours', title: 'Programme du jour', subtitle: s.calendrier.titre, onTap: () => ouvrir(context, const ProgrammeScreen())),
        RowTile(vignette: 'stats', title: 'Mon relevé', subtitle: 'Résultats, temps passé, panneaux et leçons vus', onTap: () => ouvrir(context, const ReleveScreen())),
        if (s.enLigne)
          RowTile(vignette: 'notes', image: s.image('notes'), title: 'Mes notes', subtitle: s.moyenneNotes == null ? 'Données par votre moniteur après vos leçons' : 'Moyenne ${noteFr(s.moyenneNotes!)}/20 sur ${s.notesChiffrees.length} note${s.notesChiffrees.length > 1 ? 's' : ''}', onTap: () => ouvrir(context, const MesNotes())),
        CCard(
          padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.sm),
          child: Column(children: [
            for (final (i, (l, v)) in lignes.indexed)
              Container(
                padding: const EdgeInsets.symmetric(vertical: S.md),
                decoration: BoxDecoration(border: i > 0 ? const Border(top: BorderSide(color: K.line)) : null),
                child: Row(children: [Expanded(child: Text(l, style: T.body)), Text(v, style: T.body.copyWith(color: K.muted, fontWeight: FontWeight.w700))]),
              ),
          ]),
        ),
        const Section("Numéros d'urgence"),
        CCard(
          child: Row(mainAxisAlignment: MainAxisAlignment.spaceAround, children: [
            for (final (n, l) in const [('180', 'Pompiers'), ('185', 'SAMU'), ('110', 'Police')])
              Column(children: [Text(n, style: const TextStyle(color: K.primary, fontSize: 24, fontWeight: FontWeight.w900)), Text(l, style: T.small)]),
          ]),
        ),
        if (p != null) ...[
          const Section('Réglages'),
          CButton('Conditions et confidentialité', variant: BtnVariant.ghost, onPressed: () => ouvrir(context, const Conditions())),
          const Gap(S.sm),
          CButton('Remettre ma progression à zéro', variant: BtnVariant.ghost, onPressed: () async {
            if (await confirmer(context, title: 'Tout remettre à zéro ?', text: 'Vos réponses, erreurs, examens blancs et leçons terminées seront effacés de ce téléphone.', confirm: 'Effacer', danger: true)) {
              s.resetProgress();
            }
          }),
          if (s.connecte) ...[const Gap(S.sm), CButton('Se déconnecter', variant: BtnVariant.ghost, onPressed: s.deconnexion)],
          const Gap(S.sm),
          CButton(s.connecte ? 'Supprimer mon compte' : 'Supprimer mon profil', variant: BtnVariant.danger, onPressed: () async {
            final ok = await confirmer(context,
                title: s.connecte ? 'Supprimer votre compte ?' : 'Supprimer votre profil ?',
                text: s.connecte
                    ? 'Votre compte, vos demandes et votre progression enregistrés sur le serveur seront effacés définitivement.'
                    : 'Votre nom et votre numéro seront effacés de ce téléphone. Votre progression est conservée.',
                confirm: 'Supprimer',
                danger: true);
            if (!ok) return;
            try {
              s.connecte ? await s.supprimerCompte() : await s.saveProfil(null);
            } catch (e) {
              setState(() => erreur = '$e');
            }
          }),
          if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.sm), child: Text(erreur, textAlign: TextAlign.center, style: const TextStyle(color: K.ko))),
        ],
        const Padding(padding: EdgeInsets.only(top: S.xl), child: Text('${App.nom} version ${App.version}', textAlign: TextAlign.center, style: T.small)),
      ],
    );
  }
}
