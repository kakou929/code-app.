// Demande d'inscription ou de leçon auprès d'une auto-école.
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

class ReserverScreen extends StatefulWidget {
  const ReserverScreen({super.key, required this.autoEcoleId, required this.type, this.offreId});
  final String autoEcoleId;
  final String? offreId;
  final TypeDemande type;
  @override
  State<ReserverScreen> createState() => _ReserverScreenState();
}

class _ReserverScreenState extends State<ReserverScreen> {
  final jours = prochainsJours();
  late String jour = isoJour(jours.first);
  String? creneau;
  final note = TextEditingController();
  bool envoi = false;
  String erreur = '';

  @override
  void dispose() {
    note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final a = s.ecole(widget.autoEcoleId);
    if (a == null) return const CScreen(title: 'Réserver', back: true, noTabBar: true, children: [Text('Auto-école introuvable.', style: T.body)]);
    final offre = a.offres.where((o) => o.id == widget.offreId).firstOrNull;
    final heure = creneau ?? (a.creneaux.isEmpty ? '' : a.creneaux.first);
    final insc = widget.type == TypeDemande.inscription;
    final p = s.profil;
    final message = [
      'Bonjour ${a.nom},',
      insc ? "je souhaite m'inscrire${offre != null ? ' à l\'offre « ${offre.titre} » (${fcfa(offre.prix)})' : ''}." : 'je souhaite réserver une leçon de conduite.',
      'Date souhaitée : ${dateFr(jour)} à $heure.',
      if (p != null) 'Nom : ${p.prenom} ${p.nom}. Téléphone : ${p.telephone}.',
      if (note.text.trim().isNotEmpty) 'Message : ${note.text.trim()}',
      "(Envoyé depuis l'appli ${App.nom})",
    ].join('\n');

    Future<void> envoyer() async {
      setState(() {
        envoi = true;
        erreur = '';
      });
      try {
        await s.addDemande(Demande(id: s.nouvelId(), type: widget.type, autoEcoleId: a.id, offreId: widget.offreId, date: jour, creneau: heure, message: note.text.trim()));
        if (!context.mounted) return;
        remplacer(context, DemandeEnvoyee(
          titre: s.enLigne ? 'Demande envoyée' : 'Demande enregistrée',
          texte: s.enLigne
              ? "${a.nom} a reçu votre demande. Sa réponse s'affichera dans « Mes demandes ». Vous pouvez aussi la contacter directement."
              : "Elle est enregistrée dans « Mes demandes ». Envoyez-la à ${a.nom} par WhatsApp pour qu'elle vous confirme le rendez-vous.",
          illus: 'ilParty',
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

    return CScreen(title: insc ? 'Inscription' : 'Réserver une leçon', back: true, noTabBar: true, children: [
      CCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(a.nom, style: T.h3),
          const SizedBox(height: 4),
          Text(offre != null ? '${offre.titre} · ${fcfa(offre.prix)}' : "Leçon de conduite d'une heure", style: T.small),
        ]),
      ),
      const Gap(S.lg),
      Text(insc ? 'Premier rendez-vous souhaité' : 'Jour', style: T.h3),
      const Gap(S.md),
      JourPicker(jours: jours, valeur: jour, onChanged: (v) => setState(() => jour = v)),
      const Gap(S.lg),
      const Text('Heure', style: T.h3),
      const Gap(S.md),
      Wrap(spacing: S.sm, runSpacing: S.sm, children: [for (final c in a.creneaux) CChip(c, active: c == heure, onTap: () => setState(() => creneau = c))]),
      const Gap(S.xl),
      CField(label: 'Message (facultatif)', controller: note, placeholder: 'Ex. je suis disponible le matin', maxLines: 3, maxLength: 500, onChanged: (_) => setState(() {})),
      if (!s.enLigne && p == null)
        Padding(
          padding: const EdgeInsets.only(bottom: S.lg),
          child: Text("Astuce : créez votre profil dans l'onglet Profil pour que votre nom et votre numéro soient ajoutés à la demande.", style: T.small.copyWith(color: K.warn)),
        ),
      if (s.enLigne && !s.connecte)
        const CompteRequis(texte: "Créez votre compte ${App.nom} pour envoyer votre demande et suivre la réponse de l'auto-école.")
      else
        CButton(s.enLigne ? (envoi ? 'Envoi…' : 'Envoyer ma demande') : 'Enregistrer ma demande', variant: BtnVariant.accent, icon: 'check', disabled: envoi || heure.isEmpty, onPressed: envoyer),
      if (erreur.isNotEmpty) Padding(padding: const EdgeInsets.only(top: S.md), child: Text(erreur, textAlign: TextAlign.center, style: const TextStyle(color: K.ko))),
      const Padding(padding: EdgeInsets.only(top: S.md), child: Text(kRienPaye, textAlign: TextAlign.center, style: T.small)),
    ]);
  }
}
