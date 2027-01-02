import 'dart:io';
import 'package:code_eleves/data/photos.dart';
import 'package:flutter_test/flutter_test.dart';
import 'helpers.dart';

void main() {
  test('chaque photo existe et vise une question ou une leçon qui existe', () {
    final c = contenu();
    for (final e in photosQuestions.entries) {
      expect(File(e.value).existsSync(), isTrue, reason: e.value);
      final q = c.question(e.key);
      expect(q, isNotNull, reason: e.key);
      expect(q!.sign, isNull, reason: '${e.key} : une question de panneau garde son panneau');
    }
    final lecons = {for (final l in c.lessons) l.id};
    for (final e in photosLecons.entries) {
      expect(File(e.value).existsSync(), isTrue, reason: e.value);
      expect(lecons.contains(e.key), isTrue, reason: e.key);
    }
  });
}
