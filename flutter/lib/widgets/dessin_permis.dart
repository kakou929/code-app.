// Dessin d'un permis de conduire (original, aux couleurs de Mondial Code et de la Côte d'Ivoire),
// pour la carte « Permis de conduire » des offres.
import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import '../theme.dart';

class DessinPermis extends StatelessWidget {
  const DessinPermis({super.key, this.largeur = 130});
  final double largeur;
  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Dessin d\'un permis de conduire',
        image: true,
        child: SizedBox(width: largeur, height: largeur * 0.78, child: CustomPaint(painter: _PeintrePermis())),
      );
}

class _PeintrePermis extends CustomPainter {
  @override
  void paint(Canvas c, Size s) {
    final w = s.width, h = s.height;
    c.save();
    c.translate(w / 2, h / 2);
    c.rotate(-math.pi / 28);
    c.translate(-w / 2, -h / 2);
    final carte = RRect.fromRectAndRadius(Rect.fromLTWH(w * 0.04, h * 0.1, w * 0.92, h * 0.78), Radius.circular(w * 0.07));
    // Ombre douce puis carte bleue.
    c.drawRRect(carte.shift(Offset(0, h * 0.05)), Paint()..color = const Color(0x332952FF)..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6));
    c.drawRRect(carte, Paint()..shader = const LinearGradient(colors: [Color(0xFF4A6DFF), K.primary], begin: Alignment.topLeft, end: Alignment.bottomRight).createShader(carte.outerRect));
    c.save();
    c.clipRRect(carte);
    // Bandeau vert citron en haut.
    c.drawRect(Rect.fromLTWH(carte.left, carte.top, carte.width, h * 0.17), Paint()..color = K.accent);
    // Drapeau orange, blanc, vert.
    final fx = carte.left + w * 0.07, fy = carte.top + h * 0.045, fw = w * 0.05, fh = h * 0.085;
    for (final (i, col) in const [Color(0xFFF77F00), Colors.white, Color(0xFF009E60)].indexed) {
      c.drawRect(Rect.fromLTWH(fx + i * fw, fy, fw, fh), Paint()..color = col);
    }
    // Titre du bandeau (deux traits foncés).
    final trait = Paint()..color = K.ink..strokeCap = StrokeCap.round..strokeWidth = h * 0.035;
    c.drawLine(Offset(fx + fw * 3 + w * 0.05, fy + fh * 0.5), Offset(carte.right - w * 0.1, fy + fh * 0.5), trait);
    c.restore();
    // Photo : fond clair et silhouette.
    final photo = RRect.fromRectAndRadius(Rect.fromLTWH(carte.left + w * 0.08, carte.top + h * 0.26, w * 0.26, h * 0.42), Radius.circular(w * 0.03));
    c.drawRRect(photo, Paint()..color = const Color(0xFFE6ECFF));
    final cx = photo.center.dx;
    c.save();
    c.clipRRect(photo);
    c.drawCircle(Offset(cx, photo.top + photo.height * 0.38), photo.width * 0.2, Paint()..color = K.ink);
    c.drawOval(Rect.fromCenter(center: Offset(cx, photo.bottom + photo.height * 0.05), width: photo.width * 0.85, height: photo.height * 0.62), Paint()..color = K.ink);
    c.restore();
    // Lignes d'information blanches.
    final ligne = Paint()..color = const Color(0xE6FFFFFF)..strokeCap = StrokeCap.round..strokeWidth = h * 0.045;
    final lx = photo.right + w * 0.07;
    for (final (i, fin) in const [0.62, 0.5, 0.56, 0.36].indexed) {
      final y = carte.top + h * (0.32 + i * 0.11);
      c.drawLine(Offset(lx, y), Offset(lx + (carte.right - lx - w * 0.06) * fin / 0.62, y), ligne);
    }
    // Puce dorée et petite voiture.
    final puce = RRect.fromRectAndRadius(Rect.fromLTWH(carte.right - w * 0.2, carte.bottom - h * 0.2, w * 0.12, h * 0.12), Radius.circular(w * 0.02));
    c.drawRRect(puce, Paint()..color = const Color(0xFFFFC94D));
    c.drawLine(Offset(puce.left + puce.width * 0.5, puce.top), Offset(puce.left + puce.width * 0.5, puce.bottom), Paint()..color = const Color(0xFFD9A227)..strokeWidth = 1.2);
    final vx = lx, vy = carte.bottom - h * 0.1, vw = w * 0.2;
    final voiture = Path()
      ..moveTo(vx, vy)
      ..lineTo(vx + vw * 0.15, vy - vw * 0.22)
      ..lineTo(vx + vw * 0.7, vy - vw * 0.22)
      ..lineTo(vx + vw * 0.9, vy - vw * 0.05)
      ..lineTo(vx + vw, vy)
      ..close();
    c.drawPath(voiture, Paint()..color = K.accent);
    for (final rx in [vx + vw * 0.25, vx + vw * 0.75]) {
      c.drawCircle(Offset(rx, vy), vw * 0.1, Paint()..color = K.ink);
    }
    c.restore();
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
