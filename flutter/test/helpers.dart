import 'dart:io';
import 'package:code_eleves/content.dart';

/// Contenus lus directement dans assets/data, sans passer par Flutter.
Content contenu() => Content.i = Content.parse({for (final n in Content.fichiers) n: File('assets/data/$n.json').readAsStringSync()});
