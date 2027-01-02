// Navigation : quatre onglets (Offres, Moniteurs, Conduite, Profil), chacun avec sa pile d'écrans.
// Les écrans plein écran (quiz, réservation, compte…) s'ouvrent au-dessus de la barre d'onglets.
import 'package:material_ui/material_ui.dart';

enum Onglet { offres, moniteurs, conduite, profil }

class ShellController extends ChangeNotifier {
  Onglet onglet = Onglet.offres;
  final keys = {for (final o in Onglet.values) o: GlobalKey<NavigatorState>()};
  final rootKey = GlobalKey<NavigatorState>();

  NavigatorState? get _courant => keys[onglet]!.currentState;

  void choisir(Onglet o) {
    if (o == onglet) {
      _courant?.popUntil((r) => r.isFirst);
    } else {
      onglet = o;
      notifyListeners();
    }
  }

  /// Ferme les écrans plein écran et revient au début de l'onglet courant.
  void accueil() {
    rootKey.currentState?.popUntil((r) => r.isFirst);
    _courant?.popUntil((r) => r.isFirst);
  }

  /// Va dans un onglet, au début de sa pile, puis y ouvre éventuellement un écran.
  void allerA(Onglet o, [Widget? ecran, bool pleinEcran = false]) {
    rootKey.currentState?.popUntil((r) => r.isFirst);
    onglet = o;
    notifyListeners();
    final nav = keys[o]!.currentState;
    nav?.popUntil((r) => r.isFirst);
    if (ecran != null) {
      if (pleinEcran) {
        rootKey.currentState?.push(route(ecran));
      } else {
        nav?.push(route(ecran));
      }
    }
  }
}

late ShellController shell;

PageRoute<T> route<T>(Widget w) => MaterialPageRoute<T>(builder: (_) => w);

/// Ouvre un écran dans l'onglet (la barre d'onglets reste visible).
Future<T?> ouvrir<T>(BuildContext context, Widget w) => Navigator.of(context).push<T>(route(w));

/// Ouvre un écran plein écran, sans barre d'onglets.
Future<T?> ouvrirPleinEcran<T>(BuildContext context, Widget w) => Navigator.of(context, rootNavigator: true).push<T>(route(w));

/// Remplace l'écran courant (même pile).
void remplacer(BuildContext context, Widget w) => Navigator.of(context).pushReplacement(route(w));
