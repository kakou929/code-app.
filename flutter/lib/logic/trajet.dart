// Trajet du véhicule : distance de route estimée et prix selon la distance (mêmes calculs que le serveur).
import 'dart:math' as math;

class Point {
  final double lat, lng;
  const Point(this.lat, this.lng);
  factory Point.fromJson(Map<String, dynamic> j) => Point((j['lat'] as num).toDouble(), (j['lng'] as num).toDouble());
  Map<String, dynamic> toJson() => {'lat': lat, 'lng': lng};
  @override
  bool operator ==(Object other) => other is Point && other.lat == lat && other.lng == lng;
  @override
  int get hashCode => Object.hash(lat, lng);
}

/// Centre d'Abidjan (Plateau), point de départ de la carte quand la position de l'élève est inconnue.
const abidjan = Point(5.3237, -4.0268);

/// Distance de route estimée en km : vol d'oiseau × 1,3, arrondie au dixième.
double distanceKm(Point a, Point b) {
  double r(double x) => x * math.pi / 180;
  final h = math.pow(math.sin(r(b.lat - a.lat) / 2), 2) + math.cos(r(a.lat)) * math.cos(r(b.lat)) * math.pow(math.sin(r(b.lng - a.lng) / 2), 2);
  return (2 * 6371 * math.asin(math.sqrt(h)) * 1.3 * 10).round() / 10;
}

/// Prix du trajet : prise en charge + prix au km, arrondi à la centaine supérieure.
int prixTrajet(double km, {required int priseEnCharge, required int parKm}) => ((priseEnCharge + km * parKm) / 100).ceil() * 100;

/// Temps estimé en minutes, à 25 km/h de moyenne en ville.
int minutesEstimees(double km) => math.max(1, (km / 25 * 60).round());

/// Point entre [a] et [b] (t de 0 à 1).
Point entre(Point a, Point b, double t) => Point(a.lat + (b.lat - a.lat) * t, a.lng + (b.lng - a.lng) * t);

String kmFr(double km) => '${km.toStringAsFixed(1).replaceAll('.', ',')} km';
