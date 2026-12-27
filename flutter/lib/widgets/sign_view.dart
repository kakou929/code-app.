// Panneaux de signalisation, dessinés en SVG (assets/signs, générés depuis la même source que l'appli Expo).
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import '../models.dart';

class SignView extends StatelessWidget {
  const SignView(this.sign, {super.key, this.size = 72});
  final Sign sign;
  final double size;

  @override
  Widget build(BuildContext context) =>
      SvgPicture.asset('assets/signs/${sign.id}.svg', width: size, height: size, semanticsLabel: sign.nom);
}
