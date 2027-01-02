// Bulle de messagerie instantanée : en bas à droite des écrans d'accueil, avec une pastille rouge pour les
// messages de l'équipe pas encore lus. Elle ouvre le chat en direct avec l'équipe Mondial Code.
import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../nav.dart';
import '../screens/profil/compte.dart';
import '../screens/profil/echanges.dart';
import '../services/rappels.dart';
import '../services/veille_messages.dart' show afficherNotification, noterVus;
import '../state/app_state.dart';
import '../theme.dart';
import 'icon.dart';

/// Hauteur réservée au-dessus de la barre d'onglets pour la bulle.
const kEspaceBulle = 70.0;

class BulleChat extends StatelessWidget {
  const BulleChat({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    if (!s.enLigne) return const SizedBox.shrink();
    final n = s.messagesNonLus;
    return Semantics(
      button: true,
      label: n > 0 ? "Chat avec l'équipe, $n message${n > 1 ? 's' : ''} non lu${n > 1 ? 's' : ''}" : "Chat avec l'équipe",
      excludeSemantics: true,
      child: Stack(clipBehavior: Clip.none, children: [
        Material(
          color: K.primary,
          shape: const CircleBorder(side: BorderSide(color: Colors.white, width: 3)),
          elevation: 6,
          shadowColor: const Color(0x552952FF),
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: () => ouvrirChat(context),
            child: const SizedBox(width: 58, height: 58, child: Center(child: AppIcon('chat', size: 28, color: Colors.white))),
          ),
        ),
        if (n > 0)
          Positioned(
            right: -2,
            top: -2,
            child: Container(
              constraints: const BoxConstraints(minWidth: 22),
              height: 22,
              padding: const EdgeInsets.symmetric(horizontal: 5),
              alignment: Alignment.center,
              decoration: BoxDecoration(color: const Color(0xFFE5242C), borderRadius: BorderRadius.circular(11), border: Border.all(color: Colors.white, width: 2)),
              child: Text(n > 9 ? '9+' : '$n', style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w800, height: 1)),
            ),
          ),
      ]),
    );
  }
}

/// Ouvre le chat ; sans compte, propose d'abord de se connecter.
void ouvrirChat(BuildContext context) {
  final s = context.read<AppState>();
  if (s.connecte && s.session!.role == 'eleve') {
    ouvrirPleinEcran(context, const MessagesScreen());
  } else {
    ouvrirPleinEcran(context, const CompteScreen(inscription: false, retour: true));
  }
}

/// Regarde les nouveaux messages de l'équipe et les nouvelles notifications toutes les 15 secondes
/// tant que l'appli est ouverte. Une nouveauté fait sonner une notification et allume la pastille.
class VeilleChat extends StatefulWidget {
  const VeilleChat({super.key, required this.child});
  final Widget child;
  @override
  State<VeilleChat> createState() => _VeilleChatState();
}

class _VeilleChatState extends State<VeilleChat> {
  Timer? _t;

  @override
  void initState() {
    super.initState();
    if (!Rappels.enTest) _t = Timer.periodic(const Duration(seconds: 15), (_) => _regarder());
  }

  Future<void> _regarder() async {
    final s = context.read<AppState>();
    if (!s.connecte) return;
    final notifs = await s.rafraichirNotifications();
    final aSignaler = [for (final n in notifs) if (n.type != 'programme') n];
    if (aSignaler.isNotEmpty) {
      final n = aSignaler.first;
      unawaited(afficherNotification(n.titre, n.message, s.nonLusIcone).catchError((_) {}));
      unawaited(noterVus(s.storage, [for (final x in aSignaler) 'n:${x.id}']).catchError((_) {}));
    }
    if (s.chatOuvert) return;
    final nouveaux = await s.rafraichirMessages();
    if (nouveaux.isNotEmpty) {
      final dernier = nouveaux.last;
      unawaited(afficherNotification("Nouveau message de l'équipe Mondial Code", dernier.texte, s.nonLusIcone).catchError((_) {}));
      unawaited(noterVus(s.storage, [for (final x in nouveaux) 'm:${x.id}']).catchError((_) {}));
    }
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}
