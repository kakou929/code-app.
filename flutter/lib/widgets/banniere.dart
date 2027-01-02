// Bannière publicitaire en haut des rubriques. Elle est réglée dans l'espace admin (Réglages : afficher,
// texte, lien ; Images des rubriques : l'image). Rien ne s'affiche tant qu'elle n'est pas activée.
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../state/app_state.dart';
import '../theme.dart';
import 'anime.dart';
import 'ui.dart';

class BannierePub extends StatelessWidget {
  const BannierePub({super.key});

  @override
  Widget build(BuildContext context) {
    final s = context.watch<AppState>();
    final b = s.banniere;
    // Image de l'espace admin en priorité, sinon le visuel livré avec l'appli.
    final image = s.image('banniere') ?? 'assets/pub/banniere.jpg';
    if (!b.active) return const SizedBox.shrink();
    final lien = b.lien.startsWith('https://') ? Uri.tryParse(b.lien) : null;
    final contenu = Reflet(
      radius: R.md,
      child: AspectRatio(
              aspectRatio: 4,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(R.md),
                child: ZoomLent(duree: const Duration(seconds: 10), echelle: 1.06, child: ImageRubrique(image, radius: R.md, repli: _Texte(b.texte))),
              ),
            )
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: S.lg),
      child: Semantics(
        label: 'Publicité${b.texte.isNotEmpty ? ' : ${b.texte.replaceAll('|', '. ')}' : ''}',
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
  Widget build(BuildContext context) {
    // Plusieurs annonces séparées par « | » dans l'espace admin : elles défilent l'une après l'autre.
    final textes = [for (final t in texte.split('|')) if (t.trim().isNotEmpty) t.trim()];
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 76),
      alignment: Alignment.centerLeft,
      padding: const EdgeInsets.fromLTRB(S.lg, S.lg, 72, S.lg),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: [K.primary, Color(0xFF4A6BFF)]),
        borderRadius: BorderRadius.circular(R.md),
      ),
      child: TextesQuiDefilent(textes: textes.isEmpty ? [texte] : textes, style: T.h3.copyWith(color: Colors.white)),
    );
  }
}
