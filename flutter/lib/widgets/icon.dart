// Icônes d'icones.js.org (Solar, Fluent Emoji Flat, MDI), embarquées en SVG dans assets/data/icons.json.
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import '../content.dart';
import '../theme.dart';

class AppIcon extends StatelessWidget {
  const AppIcon(this.name, {super.key, this.size = 22, this.color = K.text, this.label});
  final String name;
  final double size;
  final Color color;
  final String? label;

  static String _hex(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';

  @override
  Widget build(BuildContext context) {
    final svg = Content.i.icons[name];
    if (svg == null) return SizedBox.square(dimension: size);
    final a = color.a;
    return SvgPicture.string(
      svg.replaceAll('currentColor', _hex(color)),
      width: size,
      height: size,
      colorFilter: a < 1 ? ColorFilter.mode(color, BlendMode.srcIn) : null,
      semanticsLabel: label,
      excludeFromSemantics: label == null,
    );
  }
}
