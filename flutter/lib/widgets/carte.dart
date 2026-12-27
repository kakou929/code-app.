// Carte du trajet (flutter_map). Fond OpenStreetMap dans l'appli ; dans l'aperçu web, un plan dessiné,
// car l'aperçu ne peut pas charger d'images venant d'un autre site.
import 'dart:math' as math;
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:material_ui/material_ui.dart';
import '../config.dart';
import '../logic/trajet.dart';
import '../theme.dart';
import 'icon.dart';

LatLng ll(Point p) => LatLng(p.lat, p.lng);
Point pt(LatLng l) => Point(l.latitude, l.longitude);

/// Adresse des tuiles de la carte. OpenStreetMap convient pour l'essai ; pour beaucoup d'élèves,
/// prenez un service de tuiles (avec sa clé) et mettez son adresse ici.
const tuilesUrl = String.fromEnvironment('TUILES_URL', defaultValue: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png');

/// Plan dessiné à la place des tuiles : aperçu web et tests (pas d'accès à Internet).
bool carteSansTuiles = kDemo;

class CarteTrajet extends StatelessWidget {
  const CarteTrajet({super.key, this.depart, this.arrivee, this.vehicule, this.onTap, this.controller, this.hauteur = 260, this.centre});
  final Point? depart, arrivee, vehicule, centre;
  final void Function(Point)? onTap;
  final MapController? controller;
  final double hauteur;

  @override
  Widget build(BuildContext context) {
    final c = centre ?? depart ?? arrivee ?? abidjan;
    return ClipRRect(
      borderRadius: BorderRadius.circular(R.lg),
      child: Container(
        height: hauteur,
        decoration: BoxDecoration(color: const Color(0xFFEEF1F6), border: Border.all(color: K.line), borderRadius: BorderRadius.circular(R.lg)),
        child: FlutterMap(
          mapController: controller,
          options: MapOptions(
            initialCenter: ll(c),
            initialZoom: 13.5,
            minZoom: 10,
            maxZoom: 18,
            backgroundColor: const Color(0xFFEEF1F6),
            interactionOptions: const InteractionOptions(flags: InteractiveFlag.drag | InteractiveFlag.pinchZoom | InteractiveFlag.doubleTapZoom | InteractiveFlag.scrollWheelZoom),
            onTap: onTap == null ? null : (_, l) => onTap!(pt(l)),
          ),
          children: [
            if (carteSansTuiles) ..._planDessine(c) else TileLayer(urlTemplate: tuilesUrl, userAgentPackageName: 'ci.code.code_eleves', maxZoom: 19),
            if (depart != null && arrivee != null)
              PolylineLayer(polylines: [Polyline(points: [ll(depart!), ll(arrivee!)], color: K.primary, strokeWidth: 4, pattern: StrokePattern.dashed(segments: const [10, 8]))]),
            if (vehicule != null && depart != null)
              PolylineLayer(polylines: [Polyline(points: [ll(vehicule!), ll(depart!)], color: K.ink.withValues(alpha: 0.5), strokeWidth: 3)]),
            MarkerLayer(markers: [
              if (depart != null) Marker(point: ll(depart!), width: 40, height: 40, alignment: Alignment.topCenter, child: const _Epingle(couleur: K.ok, icone: 'profil')),
              if (arrivee != null) Marker(point: ll(arrivee!), width: 40, height: 40, alignment: Alignment.topCenter, child: const _Epingle(couleur: K.primary, icone: 'flag')),
              if (vehicule != null)
                Marker(
                  point: ll(vehicule!),
                  width: 46,
                  height: 46,
                  child: Container(
                    decoration: BoxDecoration(color: K.sun, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 3), boxShadow: const [BoxShadow(color: Color(0x40000000), blurRadius: 6)]),
                    alignment: Alignment.center,
                    child: const AppIcon('ilCarFront', size: 26),
                  ),
                ),
            ]),
            Align(
              alignment: Alignment.bottomRight,
              child: Container(
                margin: const EdgeInsets.all(6),
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                color: const Color(0xCCFFFFFF),
                child: Text(carteSansTuiles ? 'Plan de démonstration' : '© OpenStreetMap', style: const TextStyle(fontSize: 10, color: K.muted)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Plan simplifié pour l'aperçu : rues en grille, grands axes et lagune.
List<Widget> _planDessine(Point c) {
  const pas = 0.0045;
  final rues = <Polyline>[];
  for (var i = -12; i <= 12; i++) {
    final dLat = c.lat + i * pas, dLng = c.lng + i * pas;
    rues.add(Polyline(points: [LatLng(dLat, c.lng - 0.06), LatLng(dLat, c.lng + 0.06)], color: Colors.white, strokeWidth: i % 4 == 0 ? 7 : 3));
    rues.add(Polyline(points: [LatLng(c.lat - 0.06, dLng), LatLng(c.lat + 0.06, dLng)], color: Colors.white, strokeWidth: i % 4 == 0 ? 7 : 3));
  }
  rues.add(Polyline(points: [LatLng(c.lat - 0.05, c.lng - 0.05), LatLng(c.lat + 0.05, c.lng + 0.05)], color: const Color(0xFFFFE7A3), strokeWidth: 8));
  final lagune = [
    for (var k = 0; k <= 24; k++) LatLng(c.lat - 0.018 + 0.006 * math.sin(k / 3), c.lng - 0.06 + k * 0.005),
    LatLng(c.lat - 0.06, c.lng + 0.06),
    LatLng(c.lat - 0.06, c.lng - 0.06),
  ];
  return [
    PolygonLayer(polygons: [Polygon(points: lagune, color: const Color(0xFFBFDDF5), borderStrokeWidth: 0)]),
    PolylineLayer(polylines: rues),
  ];
}

class _Epingle extends StatelessWidget {
  const _Epingle({required this.couleur, required this.icone});
  final Color couleur;
  final String icone;
  @override
  Widget build(BuildContext context) => Column(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: 30, height: 30,
          decoration: BoxDecoration(color: couleur, shape: BoxShape.circle, border: Border.all(color: Colors.white, width: 3), boxShadow: const [BoxShadow(color: Color(0x40000000), blurRadius: 4)]),
          alignment: Alignment.center,
          child: AppIcon(icone, size: 15, color: Colors.white),
        ),
        Container(width: 3, height: 8, color: couleur),
      ]);
}
