// Photo ronde d'un moniteur ; ses initiales quand l'auto-école n'a pas encore mis de photo.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import '../state/app_state.dart';
import '../theme.dart';

class PhotoMoniteur extends StatelessWidget {
  const PhotoMoniteur({super.key, required this.photo, required this.prenom, required this.nom, this.taille = 56});
  final String? photo;
  final String prenom, nom;
  final double taille;

  String get _initiales => [prenom, nom].where((x) => x.trim().isNotEmpty).map((x) => x.trim()[0].toUpperCase()).join();

  @override
  Widget build(BuildContext context) {
    final repli = Container(
      width: taille,
      height: taille,
      alignment: Alignment.center,
      decoration: const BoxDecoration(color: K.card2, shape: BoxShape.circle),
      child: Text(_initiales, style: TextStyle(fontFamily: 'Outfit', fontWeight: FontWeight.w800, fontSize: taille * 0.36, color: K.primary)),
    );
    final p = photo;
    if (p == null || p.isEmpty) return repli;
    return ClipOval(
      child: Image.network(
        context.read<AppState>().urlServeur(p),
        width: taille,
        height: taille,
        fit: BoxFit.cover,
        semanticLabel: 'Photo de $prenom $nom',
        errorBuilder: (_, _, _) => repli,
        loadingBuilder: (_, child, progres) => progres == null ? child : repli,
      ),
    );
  }
}
