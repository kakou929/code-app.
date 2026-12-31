// Petites animations de l'accueil et de la bannière publicitaire. Elles restent discrètes, s'arrêtent
// quand le téléphone demande moins d'animations (réglage d'accessibilité) et pendant les tests.
import 'dart:async';
import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import '../services/rappels.dart';

/// Vrai quand les animations qui tournent en boucle peuvent jouer.
bool animationsEnBoucle(BuildContext context) =>
    !Rappels.enTest && !MediaQuery.of(context).disableAnimations;

/// Zoom très lent sur une photo, aller et retour (effet « Ken Burns »).
class ZoomLent extends StatefulWidget {
  const ZoomLent({
    super.key,
    required this.child,
    this.duree = const Duration(seconds: 14),
    this.echelle = 1.08,
  });
  final Widget child;
  final Duration duree;
  final double echelle;
  @override
  State<ZoomLent> createState() => _ZoomLentState();
}

class _ZoomLentState extends State<ZoomLent>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: widget.duree,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (animationsEnBoucle(context)) {
      if (!_c.isAnimating) _c.repeat(reverse: true);
    } else {
      _c.stop();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ClipRect(
    child: AnimatedBuilder(
      animation: _c,
      builder: (_, child) => Transform.scale(
        scale: 1 + (widget.echelle - 1) * Curves.easeInOut.transform(_c.value),
        child: child,
      ),
      child: widget.child,
    ),
  );
}

/// Apparition une seule fois : fondu et léger glissement vers le haut, après [retard].
class Apparition extends StatefulWidget {
  const Apparition({
    super.key,
    required this.child,
    this.retard = Duration.zero,
    this.decalage = 24,
  });
  final Widget child;
  final Duration retard;
  final double decalage;
  @override
  State<Apparition> createState() => _ApparitionState();
}

class _ApparitionState extends State<Apparition>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 650),
  );
  Timer? _t;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_c.isCompleted || _c.isAnimating || _t != null) return;
    if (!animationsEnBoucle(context)) {
      _c.value = 1;
    } else {
      _t = Timer(widget.retard, () {
        if (mounted) _c.forward();
      });
    }
  }

  @override
  void dispose() {
    _t?.cancel();
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _c,
    builder: (_, child) {
      final v = Curves.easeOutCubic.transform(_c.value);
      return Opacity(
        opacity: v,
        child: Transform.translate(
          offset: Offset(0, (1 - v) * widget.decalage),
          child: child,
        ),
      );
    },
    child: widget.child,
  );
}

/// Battement doux (le sticker de prix grossit un peu puis revient), toutes les [periode].
class Battement extends StatefulWidget {
  const Battement({
    super.key,
    required this.child,
    this.periode = const Duration(milliseconds: 2400),
  });
  final Widget child;
  final Duration periode;
  @override
  State<Battement> createState() => _BattementState();
}

class _BattementState extends State<Battement>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: widget.periode,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (animationsEnBoucle(context)) {
      if (!_c.isAnimating) _c.repeat();
    } else {
      _c.stop();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
    animation: _c,
    builder: (_, child) {
      // Deux petits battements au début de chaque période, puis repos.
      final t = _c.value;
      final b = t < 0.3 ? math.sin(t / 0.3 * math.pi * 2).abs() : 0.0;
      return Transform.scale(scale: 1 + 0.06 * b, child: child);
    },
    child: widget.child,
  );
}

/// Reflet lumineux qui passe en travers, toutes les [periode] (pour la bannière publicitaire).
class Reflet extends StatefulWidget {
  const Reflet({
    super.key,
    required this.child,
    required this.radius,
    this.periode = const Duration(milliseconds: 4200),
  });
  final Widget child;
  final double radius;
  final Duration periode;
  @override
  State<Reflet> createState() => _RefletState();
}

class _RefletState extends State<Reflet> with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: widget.periode,
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (animationsEnBoucle(context)) {
      if (!_c.isAnimating) _c.repeat();
    } else {
      _c.stop();
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      widget.child,
      Positioned.fill(
        child: IgnorePointer(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(widget.radius),
            child: AnimatedBuilder(
              animation: _c,
              builder: (_, _) {
                // Le reflet traverse pendant le premier tiers de la période, puis attend.
                final t = (_c.value / 0.35).clamp(0.0, 1.0);
                if (t <= 0 || t >= 1) return const SizedBox.shrink();
                final x = -1.6 + 3.2 * Curves.easeInOut.transform(t);
                return DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment(x - 0.5, -1),
                      end: Alignment(x + 0.5, 1),
                      colors: const [
                        Color(0x00FFFFFF),
                        Color(0x55FFFFFF),
                        Color(0x00FFFFFF),
                      ],
                      stops: const [0.35, 0.5, 0.65],
                    ),
                  ),
                );
              },
            ),
          ),
        ),
      ),
    ],
  );
}

/// Textes qui défilent l'un après l'autre (un seul texte : il reste affiché).
class TextesQuiDefilent extends StatefulWidget {
  const TextesQuiDefilent({
    super.key,
    required this.textes,
    required this.style,
    this.periode = const Duration(seconds: 4),
  });
  final List<String> textes;
  final TextStyle style;
  final Duration periode;
  @override
  State<TextesQuiDefilent> createState() => _TextesQuiDefilentState();
}

class _TextesQuiDefilentState extends State<TextesQuiDefilent> {
  Timer? _t;
  int _i = 0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _t?.cancel();
    _t = null;
    if (widget.textes.length > 1 && animationsEnBoucle(context)) {
      _t = Timer.periodic(widget.periode, (_) {
        if (mounted) setState(() => _i = (_i + 1) % widget.textes.length);
      });
    }
  }

  @override
  void dispose() {
    _t?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnimatedSwitcher(
    duration: const Duration(milliseconds: 450),
    transitionBuilder: (child, a) => FadeTransition(
      opacity: a,
      child: SlideTransition(
        position: Tween(
          begin: const Offset(0, 0.4),
          end: Offset.zero,
        ).animate(a),
        child: child,
      ),
    ),
    layoutBuilder: (cur, prev) => Stack(
      alignment: Alignment.centerLeft,
      children: [...prev, ?cur],
    ),
    child: Text(
      widget.textes[_i % widget.textes.length],
      key: ValueKey(_i),
      style: widget.style,
    ),
  );
}
