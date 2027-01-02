// Coque de l'appli : un navigateur par onglet et la barre d'onglets flottante.
import 'moniteur/espace_moniteur.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../nav.dart';
import '../state/app_state.dart';
import '../theme.dart';
import '../widgets/affiches.dart';
import '../widgets/bulle_chat.dart';
import '../widgets/icon.dart';
import 'conduite/conduite_home.dart';
import 'conduite/reserver_moniteur.dart';
import 'offres/offres_home.dart';
import 'profil/profil_home.dart';

const _onglets = [
  (Onglet.offres, 'Offres', 'flame'),
  (Onglet.moniteurs, 'Moniteurs', 'users'),
  (Onglet.conduite, 'Conduite', 'conduite'),
  (Onglet.profil, 'Profil', 'profil'),
];

class Shell extends StatelessWidget {
  const Shell({super.key});

  Widget _racine(Onglet o) => switch (o) {
        Onglet.offres => const OffresHome(),
        Onglet.moniteurs => const ReserverAvecMoniteur(racine: true),
        Onglet.conduite => const ConduiteHome(),
        Onglet.profil => const ProfilHome(),
      };

  @override
  Widget build(BuildContext context) {
    if (context.select<AppState, bool>((s) => s.estMoniteur)) return const EspaceMoniteurApp();
    final c = context.watch<ShellController>();
    // Bouton retour d'Android : il ferme d'abord l'écran ouvert dans l'onglet courant.
    return NavigatorPopHandler(
      onPopWithResult: (_) => c.keys[c.onglet]!.currentState?.maybePop(),
      child: VeilleChat(child: GuetteurNouvelleOffre(child: Scaffold(
        backgroundColor: K.bg,
        body: Stack(children: [
          IndexedStack(
            index: c.onglet.index,
            children: [
              for (final (o, _, _) in _onglets)
                Navigator(
                  key: c.keys[o],
                  onGenerateRoute: (_) => route(_racine(o)),
                ),
            ],
          ),
          const Positioned(left: 0, right: 0, bottom: 0, child: _TabBar()),
        ]),
      ))),
    );
  }
}

class _TabBar extends StatelessWidget {
  const _TabBar();
  @override
  Widget build(BuildContext context) {
    final c = context.watch<ShellController>();
    final st = context.watch<AppState>();
    // Pastille rouge sur Profil quand un message de l'équipe ou une nouvelle n'est pas encore lu.
    final nonLus = st.messagesNonLus + st.notificationsNonLues;
    final bas = MediaQuery.paddingOf(context).bottom;
    return SafeArea(
      top: false,
      child: Padding(
        padding: EdgeInsets.only(bottom: bas > 0 ? 4 : S.md + 4),
        child: Center(
          child: Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: const Color(0xF7FFFFFF),
              borderRadius: BorderRadius.circular(R.pill),
              border: Border.all(color: K.line),
              boxShadow: const [BoxShadow(color: Color(0x241D2A5C), blurRadius: 16, offset: Offset(0, 6))],
            ),
            child: Row(mainAxisSize: MainAxisSize.min, children: [
              for (final (o, label, icon) in _onglets)
                Semantics(
                  button: true,
                  selected: c.onglet == o,
                  label: o == Onglet.profil && nonLus > 0 ? '$label, $nonLus non lu${nonLus > 1 ? 's' : ''}' : label,
                  excludeSemantics: true,
                  child: Material(
                    color: c.onglet == o ? K.primary : Colors.transparent,
                    shape: const StadiumBorder(),
                    child: InkWell(
                      customBorder: const StadiumBorder(),
                      onTap: () => c.choisir(o),
                      child: SizedBox(
                        width: 80,
                        height: 54,
                        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
                          Stack(clipBehavior: Clip.none, children: [
                            AppIcon(icon, size: 22, color: c.onglet == o ? Colors.white : K.muted),
                            if (o == Onglet.profil && nonLus > 0)
                              Positioned(
                                right: -9,
                                top: -5,
                                child: Container(
                                  constraints: const BoxConstraints(minWidth: 17),
                                  height: 17,
                                  padding: const EdgeInsets.symmetric(horizontal: 4),
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(color: const Color(0xFFE5242C), borderRadius: BorderRadius.circular(9), border: Border.all(color: Colors.white, width: 1.5)),
                                  child: Text(nonLus > 9 ? '9+' : '$nonLus', style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800, height: 1)),
                                ),
                              ),
                          ]),
                          const SizedBox(height: 2),
                          Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: c.onglet == o ? Colors.white : K.muted)),
                        ]),
                      ),
                    ),
                  ),
                ),
            ]),
          ),
        ),
      ),
    );
  }
}
