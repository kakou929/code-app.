import 'package:code_eleves/logic/calendrier.dart';
import 'package:code_eleves/services/rappels.dart';
import 'package:flutter_test/flutter_test.dart';
import 'helpers.dart';

void main() {
  test('visite → code 14 jours après → conduite 10 jours après', () {
    final c = CalEtat.vide.avec(visite: '2027-01-05');
    expect((c.code, c.conduite), ('2027-01-19', '2027-01-29'));
    final c2 = c.avec(code: '2027-01-21');
    expect(c2.conduite, '2027-01-31');
    final c3 = c2.avec(conduite: '2027-02-05');
    expect((c3.code, c3.conduite), ('2027-01-21', '2027-02-05'));
  });

  test('phases et jours du programme', () {
    CalEtat a(String jour) => CalEtat.calcule(visite: '2027-01-05', code: '2027-01-19', conduite: '2027-01-29', maintenant: DateTime.parse('${jour}T10:00:00Z'));
    expect((a('2027-01-05').phase, a('2027-01-05').jour, a('2027-01-05').total), ('code', 1, 14));
    expect(a('2027-01-18').jour, 14);
    expect((a('2027-01-19').phase, a('2027-01-19').indexProgramme), ('jour-code', 14));
    expect((a('2027-01-20').phase, a('2027-01-20').jour), ('conduite', 2));
    expect(a('2027-01-28').jour, 10);
    expect(a('2027-01-29').phase, 'jour-conduite');
    expect(a('2027-01-04').phase, isNull);
  });

  test('programme du jour : 15 panneaux, 4 créneaux de 3 cours, différents chaque jour', () {
    final c = contenu();
    final j1 = Programme.du(0, c, conduite: false), j2 = Programme.du(1, c, conduite: false);
    expect(j1.panneaux.length, 15);
    expect(j1.cours.length, 4);
    expect(j1.cours.every((g) => g.length == 3), isTrue);
    expect(j1.panneaux.first.id, isNot(j2.panneaux.first.id));
    expect(j1.cours.expand((g) => g).any((l) => c.chapterOf(l.id)?.id == 'pratique'), isFalse);
    // Phase conduite : les cours pour la conduite d'abord.
    final cd = Programme.du(14, c, conduite: true);
    expect(c.chapterOf(cd.cours.first.first.id)?.id, 'pratique');
  });

  test('rappels sur le téléphone : 7 h puis 8 h, 12 h, 16 h et 20 h, sur 3 jours', () {
    final c = contenu();
    final cal = CalEtat.vide.avec(visite: '2027-01-05');
    final r = Rappels.prevus(cal, c, DateTime.parse('2027-01-05T06:00:00Z'));
    expect(r.length, 15);
    expect(r.first.quand, DateTime.parse('2027-01-05T07:00:00Z'));
    expect(r.first.titre, 'Jour 1 sur 14 avant le code');
    expect(r[1].quand.hour, 8);
    expect(r[1].titre, 'C’est l’heure de tes 3 cours');
    // Plus tard dans la journée, les rappels passés ne sont pas programmés.
    expect(Rappels.prevus(cal, c, DateTime.parse('2027-01-05T13:00:00Z')).length, 12);
    // Sans dates, aucun rappel.
    expect(Rappels.prevus(CalEtat.vide, c, DateTime.parse('2027-01-05T06:00:00Z')), isEmpty);
  });
}
