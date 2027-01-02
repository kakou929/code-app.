// Composants d'interface partagés.
import 'banniere.dart';
import 'bulle_chat.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:material_ui/material_ui.dart';
import '../theme.dart';
import 'icon.dart';

/// Place laissée en bas des écrans pour la barre d'onglets flottante.
const kTabBarSpace = 104.0;

/// Écran défilant avec en-tête. Sans `back` : grand titre ; avec `back` : barre avec flèche retour.
class CScreen extends StatelessWidget {
  const CScreen({super.key, required this.title, this.subtitle, this.back = false, this.right, this.children = const [], this.noTabBar = false, this.controller, this.pub, this.bulle = false});
  final String title;
  final String? subtitle;
  final bool back;
  final Widget? right;
  final List<Widget> children;
  final bool noTabBar;
  final ScrollController? controller;

  /// Bannière publicitaire en haut : par défaut sur les rubriques (écrans avec la barre d'onglets),
  /// jamais pendant un quiz, un paiement ou un formulaire.
  final bool? pub;

  /// Bulle du chat en direct en bas à droite (écrans d'accueil des onglets).
  final bool bulle;

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.paddingOf(context).bottom + (noTabBar ? S.xl : kTabBarSpace);
    return Scaffold(
      floatingActionButton: bulle ? const Padding(padding: EdgeInsets.only(bottom: kTabBarSpace - S.lg), child: BulleChat()) : null,
      backgroundColor: K.bg,
      body: SafeArea(
        bottom: false,
        child: Column(children: [
          if (back)
            Padding(
              padding: const EdgeInsets.fromLTRB(S.lg, S.sm, S.lg, S.sm),
              child: Row(children: [
                Semantics(
                  button: true,
                  label: 'Retour',
                  child: InkWell(
                    onTap: () => Navigator.of(context).maybePop(),
                    customBorder: const CircleBorder(),
                    child: Container(width: 40, height: 40, decoration: const BoxDecoration(color: K.card, shape: BoxShape.circle), alignment: Alignment.center, child: const AppIcon('back', size: 22)),
                  ),
                ),
                const SizedBox(width: S.md),
                Expanded(child: Semantics(header: true, child: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: K.title)))),
                ?right,
              ]),
            ),
          Expanded(
            child: SingleChildScrollView(
              controller: controller,
              padding: EdgeInsets.fromLTRB(S.lg, back ? S.sm : S.lg, S.lg, bottom),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                if (!back)
                  Padding(
                    padding: const EdgeInsets.only(bottom: S.lg),
                    child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Expanded(
                        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                          Semantics(header: true, child: Text(title, style: T.h1)),
                          if (subtitle != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(subtitle!, style: T.small)),
                        ]),
                      ),
                      ?right,
                    ]),
                  ),
                if (pub ?? !noTabBar) const BannierePub(),
                ...children,
              ]),
            ),
          ),
        ]),
      ),
    );
  }
}

class CCard extends StatelessWidget {
  const CCard({super.key, required this.child, this.onTap, this.padding = const EdgeInsets.all(S.lg), this.color = K.card, this.border = K.line, this.margin, this.label});
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;
  final Color color, border;
  final EdgeInsets? margin;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final box = Ink(
      decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(R.md), border: Border.all(color: border)),
      child: Padding(padding: padding, child: child),
    );
    return Padding(
      padding: margin ?? EdgeInsets.zero,
      child: Material(
        type: MaterialType.transparency,
        child: onTap == null
            ? box
            : Semantics(button: true, label: label, child: InkWell(onTap: onTap, borderRadius: BorderRadius.circular(R.md), child: box)),
      ),
    );
  }
}

/// Grande carte d'accueil avec dégradé bleu clair et illustration.
class HeroCard extends StatelessWidget {
  const HeroCard({super.key, required this.title, this.text, this.illus, this.child});
  final String title;
  final String? text;
  final String? illus;
  final Widget? child;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(S.xl),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(R.lg),
          color: K.primary,
        ),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(title, style: T.h2.copyWith(fontSize: 24, height: 1.15, color: Colors.white)),
                if (text != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(text!, style: T.small.copyWith(color: const Color(0xFFDCE4FF)))),
              ]),
            ),
            if (illus != null)
              Container(width: 76, height: 76, decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle), alignment: Alignment.center, child: AppIcon(illus!, size: 52)),
          ]),
          ?child,
        ]),
      );
}

class IconBox extends StatelessWidget {
  const IconBox(this.name, {super.key, this.color = K.primary, this.bg = K.card2, this.size = 40});
  final String name;
  final Color color, bg;
  final double size;
  @override
  Widget build(BuildContext context) => Container(
        width: size, height: size, alignment: Alignment.center,
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(size * 0.3)),
        child: AppIcon(name, size: size * 0.55, color: color),
      );
}

enum Tone { ok, ko }

/// Ligne de menu : illustration ou icône, titre, sous-titre, chevron.
class RowTile extends StatelessWidget {
  const RowTile({super.key, required this.title, this.subtitle, this.illus, this.icon, this.right, this.onTap, this.tone, this.image, this.couleur, this.vignette});

  /// Illustration dessinée (assets/illus), affichée en grande vignette à gauche.
  final String? vignette;
  final String title;
  final String? subtitle, illus, icon;

  /// Image de la rubrique choisie dans l'espace admin : remplace l'illustration.
  final String? image;
  final Widget? right;
  final VoidCallback? onTap;
  final Tone? tone;

  /// Couleur de l'icône choisie dans l'espace admin (#RRGGBB), sinon la couleur du thème.
  final String? couleur;

  @override
  Widget build(BuildContext context) => CCard(
        onTap: onTap,
        label: title,
        margin: const EdgeInsets.only(bottom: S.sm),
        padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.md),
        child: Row(children: [
          if (vignette != null)
            image != null
                ? ImageRubrique(image!, width: 88, height: 66, radius: 14, repli: Illustration(vignette!, width: 88, height: 66, radius: 14))
                : Illustration(vignette!, width: 88, height: 66, radius: 14)
          else if (image != null)
            ImageRubrique(image!, width: 46, height: 46, radius: 14, repli: illus == null ? null : AppIcon(illus!, size: 30))
          else if (illus != null)
            Container(width: 46, height: 46, decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14)), alignment: Alignment.center, child: AppIcon(illus!, size: 30))
          else if (icon != null)
            IconBox(icon!, color: tone == Tone.ok ? K.ok : tone == Tone.ko ? K.ko : couleurHex(couleur) ?? K.primary),
          const SizedBox(width: S.md),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(title, style: T.h3, maxLines: 2, overflow: TextOverflow.ellipsis),
              if (subtitle != null) Padding(padding: const EdgeInsets.only(top: 2), child: Text(subtitle!, style: T.small, maxLines: 3, overflow: TextOverflow.ellipsis)),
            ]),
          ),
          if (right != null) Padding(padding: const EdgeInsets.only(left: S.sm), child: right),
          if (onTap != null) const Padding(padding: EdgeInsets.only(left: S.sm), child: AppIcon('chevronRight', size: 18, color: K.faint)),
        ]),
      );
}

/// Image d'une rubrique, chargée depuis le serveur. En cas d'échec, affiche [repli].
class ImageRubrique extends StatelessWidget {
  const ImageRubrique(this.url, {super.key, this.width, this.height, this.radius = 0, this.repli, this.fit = BoxFit.cover});
  final String url;
  final double? width, height;
  final double radius;
  final Widget? repli;
  final BoxFit fit;
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Container(
          width: width,
          height: height,
          color: Colors.white,
          alignment: Alignment.center,
          child: url.startsWith('assets/')
              ? Image.asset(url, width: width, height: height, fit: fit, errorBuilder: (_, _, _) => repli ?? const SizedBox.shrink())
              : Image.network(url, width: width, height: height, fit: fit, errorBuilder: (_, _, _) => repli ?? const SizedBox.shrink()),
        ),
      );
}

enum BtnVariant { primary, accent, ghost, danger, light }

class CButton extends StatelessWidget {
  const CButton(this.label, {super.key, required this.onPressed, this.variant = BtnVariant.primary, this.icon, this.disabled = false, this.expand = true, this.height = 50});
  final String label;
  final VoidCallback? onPressed;
  final BtnVariant variant;
  final String? icon;
  final bool disabled, expand;
  final double height;

  @override
  Widget build(BuildContext context) {
    final (bg, fg, border) = switch (variant) {
      BtnVariant.primary => (K.primary, K.primaryInk, K.primary),
      BtnVariant.accent => (K.accent, K.accentInk, K.accent),
      BtnVariant.ghost => (K.card2, K.text, K.line),
      BtnVariant.danger => (Colors.transparent, K.ko, K.ko),
      BtnVariant.light => (Colors.white, K.primary, Colors.white),
    };
    final off = disabled || onPressed == null;
    final btn = Opacity(
      opacity: off ? 0.4 : 1,
      child: Material(
        color: bg,
        shape: StadiumBorder(side: BorderSide(color: border, width: 1.5)),
        child: InkWell(
          onTap: off ? null : onPressed,
          customBorder: const StadiumBorder(),
          child: Container(
            constraints: BoxConstraints(minHeight: height),
            padding: const EdgeInsets.symmetric(horizontal: S.xl),
            child: Row(mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min, mainAxisAlignment: MainAxisAlignment.center, children: [
              if (icon != null) ...[AppIcon(icon!, size: 18, color: fg), const SizedBox(width: S.sm)],
              Flexible(child: Text(label, textAlign: TextAlign.center, style: TextStyle(color: fg, fontSize: 16, fontWeight: FontWeight.w700))),
            ]),
          ),
        ),
      ),
    );
    return Semantics(button: true, enabled: !off, label: label, excludeSemantics: true, child: expand ? SizedBox(width: double.infinity, child: btn) : btn);
  }
}

class Section extends StatelessWidget {
  const Section(this.title, {super.key, this.action, this.onAction});
  final String title;
  final String? action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: S.xl, bottom: S.md),
        child: Row(children: [
          Expanded(child: Semantics(header: true, child: Text(title, style: const TextStyle(fontFamily: 'Outfit', color: K.title, fontSize: 21, fontWeight: FontWeight.w800, height: 1.2)))),
          if (action != null) GestureDetector(onTap: onAction, child: Text(action!, style: const TextStyle(color: K.primary, fontWeight: FontWeight.w700, fontSize: 14))),
        ]),
      );
}

class CProgress extends StatelessWidget {
  const CProgress(this.value, {super.key, this.color = K.primary, this.height = 8, this.background = K.card2});
  final double value;
  final Color color, background;
  final double height;
  @override
  Widget build(BuildContext context) => Semantics(
        value: '${(value.clamp(0, 1) * 100).round()} %',
        child: ClipRRect(
          borderRadius: BorderRadius.circular(height),
          child: LinearProgressIndicator(value: value.clamp(0, 1).toDouble(), minHeight: height, color: color, backgroundColor: background),
        ),
      );
}

class CChip extends StatelessWidget {
  const CChip(this.label, {super.key, this.active = false, required this.onTap});
  final String label;
  final bool active;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        selected: active,
        child: Material(
          color: active ? K.primary : K.card,
          shape: StadiumBorder(side: BorderSide(color: active ? K.primary : K.line)),
          child: InkWell(
            onTap: onTap,
            customBorder: const StadiumBorder(),
            child: SizedBox(
              height: 38,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: S.lg),
                child: Center(widthFactor: 1, child: Text(label, style: TextStyle(color: active ? K.primaryInk : K.text, fontWeight: FontWeight.w700, fontSize: 14))),
              ),
            ),
          ),
        ),
      );
}

enum BadgeTone { accent, ok, ko, muted }

class CBadge extends StatelessWidget {
  const CBadge(this.label, {super.key, this.tone = BadgeTone.accent});
  final String label;
  final BadgeTone tone;
  @override
  Widget build(BuildContext context) {
    final (bg, fg) = switch (tone) {
      BadgeTone.accent => (K.accent, K.accentInk),
      BadgeTone.ok => (K.okSoft, K.ok),
      BadgeTone.ko => (K.koSoft, K.ko),
      BadgeTone.muted => (K.card2, K.muted),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(R.pill)),
      child: Text(label, style: TextStyle(color: fg, fontSize: 12, fontWeight: FontWeight.w800)),
    );
  }
}

class CField extends StatelessWidget {
  const CField({super.key, required this.label, this.controller, this.hint, this.placeholder, this.keyboard, this.obscure = false, this.enabled = true,
      this.maxLines = 1, this.maxLength, this.onChanged, this.autofill});
  final String label;
  final TextEditingController? controller;
  final String? hint, placeholder;
  final TextInputType? keyboard;
  final bool obscure, enabled;
  final int maxLines;
  final int? maxLength;
  final ValueChanged<String>? onChanged;
  final Iterable<String>? autofill;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: S.lg),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(label, style: const TextStyle(color: K.muted, fontSize: 13, fontWeight: FontWeight.w700)),
          const SizedBox(height: 6),
          TextField(
            controller: controller,
            keyboardType: keyboard,
            obscureText: obscure,
            enabled: enabled,
            maxLines: obscure ? 1 : maxLines,
            minLines: 1,
            maxLength: maxLength,
            onChanged: onChanged,
            autofillHints: autofill,
            style: const TextStyle(color: K.text, fontSize: 16),
            decoration: InputDecoration(
              labelText: null,
              hintText: placeholder,
              hintStyle: const TextStyle(color: K.faint),
              counterText: '',
              filled: true,
              fillColor: enabled ? K.card : K.card2,
              contentPadding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: 14),
              enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(R.sm), borderSide: const BorderSide(color: K.line)),
              disabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(R.sm), borderSide: const BorderSide(color: K.line)),
              focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(R.sm), borderSide: const BorderSide(color: K.primary, width: 1.5)),
            ),
          ),
          if (hint != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(hint!, style: T.small)),
        ]),
      );
}

class Empty extends StatelessWidget {
  const Empty({super.key, required this.illus, required this.title, required this.text, this.child});
  final String illus, title, text;
  final Widget? child;
  @override
  Widget build(BuildContext context) => CCard(
        padding: const EdgeInsets.symmetric(horizontal: S.lg, vertical: S.xxl),
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          AppIcon(illus, size: 56),
          const SizedBox(height: S.sm),
          Text(title, style: T.h3, textAlign: TextAlign.center),
          const SizedBox(height: S.sm),
          Text(text, style: T.small, textAlign: TextAlign.center),
          ?child,
        ]),
      );
}

class ErrorLine extends StatelessWidget {
  const ErrorLine(this.text, {super.key});
  final String text;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: S.lg),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const AppIcon('danger', size: 18, color: K.ko),
          const SizedBox(width: S.sm),
          Expanded(child: Text(text, style: const TextStyle(color: K.ko))),
        ]),
      );
}

/// Boîte de confirmation. Renvoie vrai si l'élève confirme.
Future<bool> confirmer(BuildContext context, {required String title, required String text, required String confirm, bool danger = false}) async {
  final r = await showDialog<bool>(
    context: context,
    barrierColor: const Color(0x73101735),
    builder: (c) => Dialog(
      backgroundColor: Colors.white,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(R.lg)),
      child: Padding(
        padding: const EdgeInsets.all(S.xl),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(title, style: T.h2),
          const SizedBox(height: S.sm),
          Text(text, style: T.body.copyWith(color: K.muted)),
          const SizedBox(height: S.xl),
          Row(children: [
            Expanded(child: CButton('Annuler', variant: BtnVariant.ghost, onPressed: () => Navigator.pop(c, false))),
            const SizedBox(width: S.sm),
            Expanded(child: CButton(confirm, variant: danger ? BtnVariant.danger : BtnVariant.primary, onPressed: () => Navigator.pop(c, true))),
          ]),
        ]),
      ),
    ),
  );
  return r ?? false;
}

/// Petit espace vertical.
class Gap extends StatelessWidget {
  const Gap(this.h, {super.key});
  final double h;
  @override
  Widget build(BuildContext context) => SizedBox(height: h);
}

/// Couleur au format #RRGGBB, ou null si la valeur est vide ou invalide.
Color? couleurHex(String? v) {
  if (v == null || !RegExp(r'^#[0-9a-fA-F]{6}$').hasMatch(v)) return null;
  return Color(int.parse('FF${v.substring(1)}', radix: 16));
}

/// Illustration dessinée pour Mondial Code (dossier assets/illus), recadrée pour remplir sa place.
class Illustration extends StatelessWidget {
  const Illustration(this.nom, {super.key, this.width, this.height, this.radius = 0});
  final String nom;
  final double? width, height;
  final double radius;
  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: SizedBox(
          width: width,
          height: height,
          child: SvgPicture.asset('assets/illus/$nom.svg', fit: BoxFit.cover, width: width, height: height, excludeFromSemantics: true),
        ),
      );
}

/// Bandeau d'illustration : l'image choisie dans l'espace admin si elle existe, sinon l'illustration dessinée.
class BandeauIllustration extends StatelessWidget {
  const BandeauIllustration(this.nom, {super.key, this.image, this.height = 150});
  final String nom;
  final String? image;
  final double height;
  @override
  Widget build(BuildContext context) => image != null
      ? ImageRubrique(image!, width: double.infinity, height: height, radius: R.md, repli: Illustration(nom, height: height, radius: R.md))
      : Illustration(nom, height: height, radius: R.md);
}

/// Illustration d'un thème de questions ou d'un chapitre de cours.
String illustrationDe(String id) => switch (id) {
      'vehicule' => 'vehicule-theme',
      'signalisation' => 'panneaux',
      'feux-stationnement' => 'feux',
      'circulation' || 'conducteur' || 'route' || 'usagers' || 'divers' || 'secours' || 'mecanique' || 'securite' || 'environnement' || 'vitesse' || 'depasser' || 'priorites' || 'pratique' => id,
      _ => 'route',
    };
