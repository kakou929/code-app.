// Écran d'ouverture : le logo Mondial Code, puis « Le permis rapide et fiable », avant l'appli.
import 'package:material_ui/material_ui.dart';
import '../theme.dart';

class Ouverture extends StatefulWidget {
  const Ouverture({super.key, required this.child, this.duree = const Duration(milliseconds: 2200)});
  final Widget child;
  final Duration duree;
  @override
  State<Ouverture> createState() => _OuvertureState();
}

class _OuvertureState extends State<Ouverture> with SingleTickerProviderStateMixin {
  late final _anim = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..forward();
  bool _fini = false;

  @override
  void initState() {
    super.initState();
    Future<void>.delayed(widget.duree, () {
      if (mounted) setState(() => _fini = true);
    });
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final logo = CurvedAnimation(parent: _anim, curve: const Interval(0, 0.6, curve: Curves.easeOutBack));
    final texte = CurvedAnimation(parent: _anim, curve: const Interval(0.45, 1, curve: Curves.easeOut));
    return AnimatedSwitcher(
      duration: const Duration(milliseconds: 400),
      child: _fini
          ? KeyedSubtree(key: const ValueKey('appli'), child: widget.child)
          : Material(
              key: const ValueKey('ouverture'),
              color: K.primary,
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 40),
                  child: Column(mainAxisSize: MainAxisSize.min, children: [
                    ScaleTransition(
                      scale: Tween(begin: 0.85, end: 1.0).animate(logo),
                      child: FadeTransition(
                        opacity: logo,
                        child: Semantics(label: 'Mondial Code', image: true, child: Image.asset('assets/images/logo-mondial-code-blanc.png', width: 210)),
                      ),
                    ),
                    const SizedBox(height: 28),
                    FadeTransition(
                      opacity: texte,
                      child: SlideTransition(
                        position: Tween(begin: const Offset(0, 0.4), end: Offset.zero).animate(texte),
                        child: const Text(
                          'Le permis rapide et fiable',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontFamily: 'Outfit', color: K.accent, fontSize: 26, fontWeight: FontWeight.w800, height: 1.2),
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
