// Protection du contenu : filigrane au nom de l'élève sur tout l'écran, et avertissement
// après une capture d'écran sur iPhone. Sur Android, les captures sont bloquées par
// MainActivity (FLAG_SECURE). Une photo de l'écran prise avec un autre téléphone ne peut
// être empêchée par aucune appli : le filigrane permet de retrouver qui l'a diffusée.
import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';

import '../config.dart';
import '../state/app_state.dart';

/// Texte du filigrane : prénom, nom et numéro de l'élève connecté, sinon le nom de l'appli.
String texteFiligrane(AppState s) {
  final p = s.profil;
  if (p == null || (p.prenom.isEmpty && p.nom.isEmpty)) return '${App.nom} · copie interdite';
  final tel = p.telephone.replaceAll(RegExp(r'\D'), '');
  return [('${p.prenom} ${p.nom}').trim(), if (tel.isNotEmpty) tel, App.nom].join(' · ');
}

class Protection extends StatefulWidget {
  const Protection({super.key, required this.child, this.messengerKey});
  final Widget child;
  final GlobalKey<ScaffoldMessengerState>? messengerKey;
  @override
  State<Protection> createState() => _ProtectionState();
}

class _ProtectionState extends State<Protection> {
  static const _canal = MethodChannel('mondialcode/securite');

  @override
  void initState() {
    super.initState();
    _canal.setMethodCallHandler((appel) async {
      if (appel.method == 'capture') {
        widget.messengerKey?.currentState?.showSnackBar(const SnackBar(
          content: Text('Les captures d’écran du contenu Mondial Code ne sont pas autorisées. Ce contenu porte votre nom.'),
          duration: Duration(seconds: 5),
        ));
      }
    });
  }

  @override
  void dispose() {
    _canal.setMethodCallHandler(null);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (!App.filigrane) return widget.child;
    final texte = texteFiligrane(context.watch<AppState>());
    return Stack(children: [
      widget.child,
      Positioned.fill(
        child: IgnorePointer(
          child: ExcludeSemantics(child: RepaintBoundary(child: CustomPaint(painter: Filigrane(texte)))),
        ),
      ),
    ]);
  }
}

/// Texte répété en diagonale, très léger, sur tout l'écran.
class Filigrane extends CustomPainter {
  Filigrane(this.texte);
  final String texte;

  @override
  void paint(Canvas canvas, Size size) {
    final tp = TextPainter(
      text: TextSpan(text: texte, style: const TextStyle(color: Color(0x140B1233), fontFamily: 'Inter', fontSize: 13, fontWeight: FontWeight.w700, letterSpacing: 0.5)),
      textDirection: TextDirection.ltr,
    )..layout();
    final tp2 = TextPainter(
      text: TextSpan(text: texte, style: const TextStyle(color: Color(0x1AFFFFFF), fontFamily: 'Inter', fontSize: 13, fontWeight: FontWeight.w700, letterSpacing: 0.5)),
      textDirection: TextDirection.ltr,
    )..layout();
    canvas.save();
    canvas.translate(size.width / 2, size.height / 2);
    canvas.rotate(-math.pi / 7);
    final diag = math.sqrt(size.width * size.width + size.height * size.height);
    final pasX = tp.width + 60, pasY = 92.0;
    var ligne = 0;
    for (var y = -diag / 2; y < diag / 2; y += pasY, ligne++) {
      final decal = ligne.isEven ? 0.0 : pasX / 2;
      for (var x = -diag / 2 - decal; x < diag / 2; x += pasX) {
        // Deux passes (sombre et claire) pour rester visible sur fond blanc comme sur photo sombre.
        tp.paint(canvas, Offset(x, y));
        tp2.paint(canvas, Offset(x, y + 1.5));
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(Filigrane old) => old.texte != texte;
}
