// Notifications envoyées par l'équipe et messages avec l'équipe (écrits depuis l'espace admin).
import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../../config.dart';
import '../../models.dart';
import '../../state/app_state.dart';
import '../../theme.dart';
import '../../widgets/icon.dart';
import '../../widgets/ui.dart';

const _moisCourts = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/// « 28 déc. à 09:15 », en heure locale.
String quandFr(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return '';
  String deux(int n) => n.toString().padLeft(2, '0');
  return '${d.day} ${_moisCourts[d.month - 1]} à ${deux(d.hour)}:${deux(d.minute)}';
}

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  @override
  void initState() {
    super.initState();
    final s = context.read<AppState>();
    // Les notifications sont marquées comme lues à l'ouverture, après l'affichage des pastilles « Nouveau ».
    s.rafraichirEchanges().whenComplete(() => Future<void>.delayed(const Duration(seconds: 2), () => s.marquerNotificationsLues().catchError((_) {})));
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return CScreen(
      title: 'Notifications',
      back: true,
      noTabBar: true,
      children: [
        if (s.notifications.isEmpty) const Empty(illus: 'ilMegaphone', title: 'Aucune notification', text: "Les annonces et rappels de l'équipe apparaîtront ici."),
        for (final n in s.notifications)
          CCard(
            margin: const EdgeInsets.only(bottom: S.md),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: Text(n.titre, style: T.h3)),
                    if (!n.lu) const CBadge('Nouveau'),
                  ],
                ),
                const SizedBox(height: 6),
                Text(n.message, style: T.body),
                const SizedBox(height: 6),
                Text(quandFr(n.creeLe), style: T.small),
              ],
            ),
          ),
      ],
    );
  }
}

class MessagesScreen extends StatefulWidget {
  const MessagesScreen({super.key});
  @override
  State<MessagesScreen> createState() => _MessagesScreenState();
}

class _MessagesScreenState extends State<MessagesScreen> {
  final _texte = TextEditingController();
  final _scroll = ScrollController();
  Timer? _minuteur;
  AppState? _app;
  bool _envoi = false;
  String _erreur = '';

  @override
  void initState() {
    super.initState();
    _app = context.read<AppState>()..chatOuvert = true;
    _actualiser();
    // Chat en direct : la réponse de l'équipe arrive en quelques secondes, sans quitter l'écran.
    _minuteur = Timer.periodic(const Duration(seconds: 3), (_) => _enDirect());
  }

  Future<void> _actualiser() async {
    final s = context.read<AppState>();
    await s.rafraichirEchanges();
    await s.marquerMessagesLus().catchError((_) {});
    _enBas();
  }

  Future<void> _enDirect() async {
    if (!mounted) return;
    final s = context.read<AppState>();
    final avant = s.messages.length;
    await s.rafraichirMessages();
    if (!mounted) return;
    if (s.messages.length != avant) {
      await s.marquerMessagesLus().catchError((_) {});
      _enBas();
    }
  }

  void _enBas() => WidgetsBinding.instance.addPostFrameCallback((_) {
    if (_scroll.hasClients) _scroll.jumpTo(_scroll.position.maxScrollExtent);
  });

  Future<void> _envoyer() async {
    final t = _texte.text.trim();
    if (t.isEmpty || _envoi) return;
    setState(() {
      _envoi = true;
      _erreur = '';
    });
    try {
      await context.read<AppState>().envoyerMessage(t);
      _texte.clear();
      _enBas();
    } catch (e) {
      setState(() => _erreur = '$e');
    } finally {
      if (mounted) setState(() => _envoi = false);
    }
  }

  @override
  void dispose() {
    _minuteur?.cancel();
    _app?.chatOuvert = false;
    _texte.dispose();
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final bas = MediaQuery.paddingOf(context).bottom;
    return Scaffold(
      backgroundColor: K.bg,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(S.lg, S.sm, S.lg, S.sm),
              child: Row(
                children: [
                  Semantics(
                    button: true,
                    label: 'Retour',
                    child: InkWell(
                      onTap: () => Navigator.of(context).maybePop(),
                      customBorder: const CircleBorder(),
                      child: Container(
                        width: 40,
                        height: 40,
                        decoration: const BoxDecoration(color: K.card, shape: BoxShape.circle),
                        alignment: Alignment.center,
                        child: const AppIcon('back', size: 22),
                      ),
                    ),
                  ),
                  const SizedBox(width: S.md),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Semantics(
                          header: true,
                          child: Text(
                            "L'équipe ${App.nom}",
                            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: K.title),
                          ),
                        ),
                        Row(children: [
                          Container(width: 8, height: 8, decoration: const BoxDecoration(color: K.ok, shape: BoxShape.circle)),
                          const SizedBox(width: 6),
                          const Flexible(child: Text("Chat en direct : la réponse s'affiche ici", style: T.small)),
                        ]),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: s.messages.isEmpty
                  ? const Align(
                      alignment: Alignment.topCenter,
                      child: Padding(
                        padding: EdgeInsets.all(S.lg),
                        child: Empty(
                          illus: 'ilHeadset',
                          title: 'Écrivez à l\'équipe',
                          text: 'Une question sur le code, la conduite ou votre formule ? Écrivez ici, la réponse arrivera dans cet écran.',
                        ),
                      ),
                    )
                  : ListView(
                      controller: _scroll,
                      padding: const EdgeInsets.fromLTRB(S.lg, S.sm, S.lg, S.lg),
                      children: [
                        for (final m in s.messages)
                          Align(
                            alignment: m.deLEquipe ? Alignment.centerLeft : Alignment.centerRight,
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(maxWidth: 300),
                              child: Container(
                                margin: const EdgeInsets.only(bottom: S.sm),
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                                decoration: BoxDecoration(
                                  color: m.deLEquipe ? K.card : K.primary,
                                  borderRadius: BorderRadius.only(
                                    topLeft: const Radius.circular(18),
                                    topRight: const Radius.circular(18),
                                    bottomLeft: Radius.circular(m.deLEquipe ? 4 : 18),
                                    bottomRight: Radius.circular(m.deLEquipe ? 18 : 4),
                                  ),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    if (m.deLEquipe && m.parNom != null)
                                      Text(
                                        m.parNom!,
                                        style: const TextStyle(color: K.primary, fontSize: 12, fontWeight: FontWeight.w800),
                                      ),
                                    Text(m.texte, style: T.body.copyWith(color: m.deLEquipe ? K.text : Colors.white)),
                                    const SizedBox(height: 4),
                                    Text(quandFr(m.creeLe), style: TextStyle(fontSize: 11, color: m.deLEquipe ? K.muted : const Color(0xCCFFFFFF))),
                                  ],
                                ),
                              ),
                            ),
                          ),
                      ],
                    ),
            ),
            if (_erreur.isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: S.lg),
                child: Text(_erreur, style: const TextStyle(color: K.ko)),
              ),
            Container(
              padding: EdgeInsets.fromLTRB(S.lg, S.sm, S.sm, S.sm + bas),
              decoration: const BoxDecoration(
                color: K.bg,
                border: Border(top: BorderSide(color: K.line)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _texte,
                      minLines: 1,
                      maxLines: 4,
                      maxLength: 1000,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(hintText: 'Votre message', counterText: '', border: InputBorder.none),
                      onSubmitted: (_) => _envoyer(),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Envoyer',
                    onPressed: _envoi ? null : _envoyer,
                    icon: Container(
                      width: 44,
                      height: 44,
                      decoration: const BoxDecoration(color: K.primary, shape: BoxShape.circle),
                      alignment: Alignment.center,
                      child: const AppIcon('send', size: 20, color: Colors.white),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Attestations de formation délivrées par l'auto-école.
class AttestationsListe extends StatelessWidget {
  const AttestationsListe({super.key, required this.attestations});
  final List<AttestationEleve> attestations;
  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final a in attestations)
        RowTile(
          illus: 'ilTrophy',
          title: 'Attestation de formation · permis ${a.categorie}',
          subtitle: 'N° ${a.numero} · ${a.lecons} leçons, ${a.heures} h · ${quandFr(a.delivreLe).split(' à ').first}. Demandez le document signé à votre auto-école.',
        ),
    ],
  );
}
