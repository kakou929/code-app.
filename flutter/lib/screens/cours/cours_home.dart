// Écran « Code de la route » : le même contenu que la carte gratuite de l'onglet Offres.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../../widgets/ui.dart';
import 'contenu_code.dart';

class CoursHome extends StatelessWidget {
  const CoursHome({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    return CScreen(back: true, title: 'Code de la route', subtitle: 'Gratuit, tout le programme', children: contenuCode(context, s));
  }
}
