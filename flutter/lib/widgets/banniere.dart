// Bannière publicitaire en haut des rubriques. Elle est réglée dans l'espace admin (Réglages : afficher,
// texte, lien ; Images des rubriques : l'image). Rien ne s'affiche tant qu'elle n'est pas activée.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'ui.dart';

class BannierePub extends StatelessWidget {
  const BannierePub({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final b = s.banniere;
    final image = s.image('banniere');
    if (!b.active || (image == null && b.texte.isEmpty)) return const SizedBox.shrink();
    final lien = b.lien.startsWith('https://') ? Uri.tryParse(b.lien) : null;
    final contenu = image != null
        ? AspectRatio(aspectRatio: 4, child: ImageRubrique(image, radius: R.md, repli: _Texte(b.texte)))
        : _Texte(b.texte);
    return Padding(
      padding: const EdgeInsets.only(bottom: S.lg),
      child: Semantics(
        label: 'Publicité${b.texte.isNotEmpty ? ' : ${b.texte}' : ''}',
        button: lien != null,
        child: Stack(children: [
          Material(
            color: Colors.transparent,
            borderRadius: BorderRadius.circular(R.md),
            child: InkWell(
              borderRadius: BorderRadius.circular(R.md),
              onTap: lien == null ? null : () => launchUrl(lien, mode: LaunchMode.externalApplication).catchError((_) => false),
              child: contenu,
            ),
          ),
          Positioned(
            right: 8,
            top: 8,
            child: IgnorePointer(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(color: const Color(0x99000000), borderRadius: BorderRadius.circular(R.pill)),
                child: const Text('Publicité', style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w700)),
              ),
            ),
          ),
        ]),
      ),
    );
  }
}

class _Texte extends StatelessWidget {
  const _Texte(this.texte);
  final String texte;
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(S.lg, S.lg, 72, S.lg),
        decoration: BoxDecoration(color: K.card2, borderRadius: BorderRadius.circular(R.md)),
        child: Text(texte, style: T.h3),
      );
}
