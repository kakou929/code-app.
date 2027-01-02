// Parcours de l'élève dans l'appli, avec le serveur simulé. Les captures des écrans fixes sont comparées
// à test/captures (flutter test --update-goldens pour les régénérer). Quiz et résultats changent à chaque tirage.
import 'dart:io';
import 'package:code_eleves/widgets/affiches.dart';
import 'package:code_eleves/models.dart';
import 'package:code_eleves/config.dart';
import 'package:code_eleves/main.dart';
import 'package:code_eleves/nav.dart';
import 'package:code_eleves/widgets/carte.dart';
import 'package:code_eleves/screens/cours/promo.dart';
import 'package:code_eleves/screens/offres/inscription_promo.dart';
import 'package:code_eleves/services/demo_backend.dart';
import 'package:code_eleves/services/api.dart';
import 'package:code_eleves/services/storage.dart';
import 'package:code_eleves/state/app_state.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:code_eleves/screens/conduite/nos_offres.dart';
import 'package:code_eleves/screens/conduite/paiement.dart';
import 'package:code_eleves/screens/conduite/notes.dart';
import 'package:code_eleves/screens/cours/theorie.dart';
import 'package:code_eleves/screens/cours/cours_home.dart';
import 'package:code_eleves/theme.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'helpers.dart';
import 'package:code_eleves/services/rappels.dart';
import 'package:code_eleves/screens/programme/programme.dart';
import 'package:code_eleves/logic/calendrier.dart';
import 'package:code_eleves/widgets/ouverture.dart';
import 'package:code_eleves/services/achats.dart';
import 'dart:async';
import 'package:code_eleves/screens/offres/acces_store.dart';
import 'package:code_eleves/widgets/ui.dart';
import 'package:code_eleves/screens/moniteur/appli_moniteur.dart';
import 'package:provider/provider.dart';

Future<void> chargerPolices() async {
  for (final famille in ['Inter', 'Outfit']) {
    final loader = FontLoader(famille);
    for (final f in Directory('assets/fonts').listSync().whereType<File>().where((f) => f.path.contains('${famille}_'))) {
      loader.addFont(Future.value(ByteData.sublistView(f.readAsBytesSync())));
    }
    await loader.load();
  }
}

Future<AppState> demarrer(WidgetTester tester, {Backend? backend, Boutique? boutique}) async {
  Rappels.enTest = true;
  GuetteurNouvelleOffre.actif = false;
  Boutique.desactivee = true;
  tester.view.physicalSize = const Size(390 * 2, 844 * 2);
  tester.view.devicePixelRatio = 2;
  addTearDown(tester.view.reset);
  final storage = Storage();
  final state = AppState(content: contenu(), storage: storage, backend: backend ?? DemoBackend(), boutique: boutique);
  await tester.runAsync(() async {
    await storage.init();
    await state.charger();
    // Laisse le serveur simulé renvoyer les auto-écoles.
    await Future<void>.delayed(const Duration(milliseconds: 700));
  });
  await tester.pumpWidget(CodeApp(state: state, ouverture: false));
  await tester.runAsync(() => precacheImage(const AssetImage('assets/images/promo.jpg'), tester.element(find.byType(Scaffold).first)));
  await tester.pump(const Duration(seconds: 1));
  // La plupart des tests partent de l'écran « Code de la route » (le contenu de la carte gratuite des Offres).
  shell.allerA(Onglet.offres, const CoursHome());
  await tester.pumpAndSettle();
  return state;
}

Future<void> toucher(WidgetTester tester, String texte) async {
  final f = find.text(texte).last;
  await tester.ensureVisible(f);
  await tester.pumpAndSettle();
  await tester.tap(f);
  await tester.pumpAndSettle();
}

Future<void> capture(String nom) => expectLater(find.byType(MaterialApp), matchesGoldenFile('captures/$nom.png'));

/// Écrans qui montrent des dates ou des créneaux du jour : comparés seulement quand on le demande
/// (CAPTURES_DATEES=1 flutter test --update-goldens), sinon ils changeraient chaque jour.
Future<void> captureDatee(String nom) async {
  if (Platform.environment['CAPTURES_DATEES'] == '1') await capture(nom);
}

void main() {
  setUpAll(() async {
    carteSansTuiles = true;
    await chargerPolices();
  });
  setUp(() => SharedPreferences.setMockInitialValues({}));

  testWidgets('pastille rouge sur Profil pour un message non lu, bannière à plusieurs annonces', (tester) async {
    final s = await demarrer(tester);
    expect(find.bySemanticsLabel(RegExp(r'^Publicité')), findsWidgets, reason: 'bannière avec le visuel livré');
    expect(find.bySemanticsLabel(RegExp(r'^Profil, ')), findsNothing);
    s.messages = [const MessageEleve(id: 'm1', de: 'equipe', texte: 'Bonjour', creeLe: '2026-12-31T10:00:00Z')];
    s.notifyListeners();
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Profil, 1 non lu'), findsOneWidget);
    expect(find.text('1'), findsWidgets);
  });

  testWidgets("notification envoyée depuis l'espace admin : pastille rouge sans redémarrer l'appli", (tester) async {
    final demo = DemoBackend();
    final s = await demarrer(tester, backend: demo);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Koffi', nom: 'Yao', telephone: '0755443322', motDePasse: 'essai1234', categorie: 'B');
      await s.rafraichirEchanges();
      await s.marquerNotificationsLues();
    });
    await tester.pumpAndSettle();
    expect(s.notificationsNonLues, 0);
    expect(find.bySemanticsLabel(RegExp(r'^Profil, ')), findsNothing);
    demo.envoyerNotification(s.session!.utilisateur['id'] as String, 'Examen du code', 'Les inscriptions sont ouvertes.');
    late List<NotifEleve> nouvelles;
    await tester.runAsync(() async => nouvelles = await s.rafraichirNotifications());
    await tester.pumpAndSettle();
    expect(nouvelles.map((n) => n.titre), ['Examen du code']);
    expect(s.nonLusIcone, 1);
    expect(find.bySemanticsLabel('Profil, 1 non lu'), findsOneWidget);
  });

  testWidgets('offre lancée : fenêtre « Nouvelle offre » une seule fois, puis affiche sur l\'accueil', (tester) async {
    final s = await demarrer(tester);
    expect(s.affiches.map((a) => a.titre), ['Permis B à 35 000 F', 'Permis moto : -20 %']);
    GuetteurNouvelleOffre.actif = true;
    addTearDown(() => GuetteurNouvelleOffre.actif = false);
    s.notifyListeners();
    await tester.pumpAndSettle();
    expect(find.text('Plus tard'), findsOneWidget);
    expect(find.text('Permis B à 35 000 F'), findsWidgets);
    await tester.tap(find.text('Plus tard'));
    await tester.pumpAndSettle();
    // La deuxième offre pas encore vue s'affiche à son tour, puis plus rien.
    expect(find.text('Permis moto : -20 %'), findsWidgets);
    await tester.tap(find.text('Plus tard'));
    await tester.pumpAndSettle();
    expect(find.text('Plus tard'), findsNothing);
    expect(s.nouvelleAffiche, isNull);
    shell.choisir(Onglet.offres);
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Offres du moment'), 300, scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    expect(find.text('Offres du moment'), findsOneWidget);
    expect(find.text("Je m'inscris à la promo"), findsWidgets);
  });

  testWidgets('espace moniteur : demandes à accepter, revenus, numéro de moniteur', (tester) async {
    final s = await demarrer(tester);
    await tester.runAsync(() => s.connexion('0700000009', 'moniteur2027'));
    await tester.pump();
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 400));
    }
    expect(find.text('Bonjour Ibrahim'), findsOneWidget);
    expect(find.text('Revenus du mois'), findsOneWidget);
    expect(find.text('Demandes à accepter (1)'), findsOneWidget);
    await captureDatee('moniteur-accueil');
    await tester.tap(find.text('Accepter').first);
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 400));
    }
    expect(find.text('Demandes à accepter'), findsOneWidget);
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(seconds: 1));
    }
    await tester.tap(find.bySemanticsLabel('Profil'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('48210'), findsOneWidget);
    await captureDatee('moniteur-profil');
    await tester.tap(find.bySemanticsLabel('Élèves'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Awa Traoré'), findsOneWidget);
    await captureDatee('moniteur-eleves');
    await tester.tap(find.bySemanticsLabel('Horaires'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Enregistrer mes horaires'), findsOneWidget);
    await captureDatee('moniteur-horaires');
    await tester.tap(find.bySemanticsLabel('Calendrier'));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Ajouter une leçon'), findsOneWidget);
    await captureDatee('moniteur-calendrier');
  });

  testWidgets('appli Mondial Moniteur : connexion réservée aux moniteurs, puis ses écrans', (tester) async {
    final s = await demarrer(tester);
    await tester.pumpWidget(MultiProvider(
      providers: [ChangeNotifierProvider.value(value: s), ChangeNotifierProvider.value(value: shell)],
      child: MaterialApp(theme: theme(), home: const MoniteurRacine()),
    ));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Mondial Moniteur'), findsOneWidget);
    await captureDatee('moniteur-connexion');
    await tester.enterText(find.byType(TextField).at(0), '07 00 00 00 09');
    await tester.enterText(find.byType(TextField).at(1), 'moniteur2027');
    await tester.tap(find.text('Se connecter'));
    for (var i = 0; i < 8; i++) {
      await tester.pump(const Duration(milliseconds: 400));
    }
    expect(find.text('Bonjour Ibrahim'), findsOneWidget);
  });

  testWidgets('élève : réserver une leçon avec le numéro du moniteur', (tester) async {
    final s = await demarrer(tester);
    await tester.runAsync(() => s.inscription(prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'Bonne-route-2027', categorie: 'B'));
    shell.choisir(Onglet.conduite);
    await tester.pumpAndSettle();
    await toucher(tester, 'Nos moniteurs');
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('Créneaux libres'), findsOneWidget);
    expect(find.text('IK'), findsOneWidget, reason: 'initiales quand il n\'y a pas encore de photo');
    await captureDatee('eleve-liste-moniteurs');
    await tester.tap(find.text('Ibrahim Koné'));
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    expect(find.text('Ibrahim Koné'), findsOneWidget);
    expect(find.text('Choisissez un créneau'), findsWidgets);
    await captureDatee('eleve-reserver-moniteur');
    final chip = find.byType(CChip).first;
    await tester.ensureVisible(chip);
    await tester.pumpAndSettle();
    await tester.tap(chip);
    await tester.pumpAndSettle();
    final bouton = find.textContaining('Demander le ');
    await tester.ensureVisible(bouton);
    await tester.pumpAndSettle();
    await tester.tap(bouton);
    await tester.pump();
    for (var i = 0; i < 4; i++) {
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 400)));
      await tester.pump(const Duration(milliseconds: 300));
    }
    expect(find.text('Mes leçons avec un moniteur'), findsOneWidget);
    expect(find.text("Chez l'auto-école"), findsOneWidget, reason: "la demande passe d'abord par l'espace admin");
  });

  testWidgets('bulle du chat en direct : pastille des messages non lus, ouvre le chat', (tester) async {
    final s = await demarrer(tester);
    shell.choisir(Onglet.conduite);
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel("Chat avec l'équipe"), findsOneWidget);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Awa', nom: 'Koné', telephone: '0707070707', motDePasse: 'Bonne-route-2027', categorie: 'B');
    });
    s.messages = [const MessageEleve(id: 'm9', de: 'equipe', texte: 'Bonjour Awa', creeLe: '2026-12-31T10:00:00Z')];
    s.notifyListeners();
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel("Chat avec l'équipe, 1 message non lu"), findsOneWidget);
    await tester.tap(find.bySemanticsLabel("Chat avec l'équipe, 1 message non lu"));
    await tester.pump();
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text("Chat en direct : la réponse s'affiche ici"), findsOneWidget);
    expect(s.chatOuvert, isTrue);
    await tester.tap(find.bySemanticsLabel('Retour').last);
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 200));
    }
    expect(s.chatOuvert, isFalse);
  });

  testWidgets('capsules vidéo de conduite : 10 vidéos commentées dans Conduite', (tester) async {
    await demarrer(tester);
    shell.choisir(Onglet.conduite);
    await tester.pumpAndSettle();
    expect(find.text('Module de conduite'), findsOneWidget);
    expect(find.text('Cours pour la conduite'), findsNothing, reason: 'les cours écrits sont remplacés par les vidéos');
    await toucher(tester, 'S’installer au volant');
    expect(find.textContaining('Capsule 1 sur 10'), findsOneWidget);
    expect(find.text('Ce que dit la voix'), findsOneWidget);
    expect(find.textContaining('Je règle d’abord mon siège'), findsOneWidget);
  });

  testWidgets('onglet Moniteurs à la place de Code, code gratuit dans les Offres', (tester) async {
    await demarrer(tester);
    expect(find.bySemanticsLabel('Code'), findsNothing);
    expect(find.bySemanticsLabel('Moniteurs'), findsWidgets);
    expect(find.text('Cours'), findsNothing);
    expect(find.text('Passez à la vitesse supérieure !'), findsNothing, reason: "l'encart promotionnel est dans l'onglet Offres");
    expect(find.text('Examen blanc'), findsOneWidget);
    expect(find.text('Préparez votre examen'), findsNothing);
    await capture('01-cours');
    // L'onglet Moniteurs montre la liste de tous les moniteurs, avec photo.
    shell.choisir(Onglet.moniteurs);
    await tester.pumpAndSettle();
    expect(find.text('Nos moniteurs'), findsOneWidget);
    expect(find.bySemanticsLabel('Retour'), findsNothing);
    expect(find.text('Offres des auto-écoles'), findsOneWidget, reason: 'les auto-écoles partenaires sont dans Moniteurs');
    await capture('01b-moniteurs');
    shell.choisir(Onglet.offres);
    shell.accueil();
    await tester.pumpAndSettle();
    expect(find.text('Offres des auto-écoles'), findsNothing, reason: 'plus dans les Offres');
  });

  testWidgets('quiz par thème : correction immédiate', (tester) async {
    final s = await demarrer(tester);
    await toucher(tester, 'Séries de quiz');
    await toucher(tester, 'Circulation routière');
    expect(find.textContaining('Question 1 sur'), findsOneWidget);
    await tester.tap(find.text('A').first);
    await tester.pumpAndSettle();
    await toucher(tester, 'Valider');
    expect(find.textContaining('réponse'), findsWidgets);
    expect(s.progress.answers.length, 1);
  });

  testWidgets('examen blanc : 40 questions puis résultat', (tester) async {
    final s = await demarrer(tester);
    await toucher(tester, 'Examen blanc');
    // Examen blanc lu à voix haute, avec un bouton pour couper la voix et un pour réécouter.
    expect(find.byTooltip('Couper la voix'), findsOneWidget);
    expect(find.text('Réécouter la question'), findsOneWidget);
    await tester.tap(find.byTooltip('Couper la voix'));
    await tester.pump();
    expect(find.text('Réécouter la question'), findsNothing);
    for (var i = 0; i < 40; i++) {
      await tester.tap(find.text('A').first);
      await tester.pump();
      await tester.tap(find.text('Valider'));
      await tester.pump();
    }
    await tester.pumpAndSettle();
    expect(find.text("Résultat de l'examen blanc"), findsOneWidget);
    expect(s.progress.exams.single.total, 40);
  });

  testWidgets('panneaux et leçon', (tester) async {
    await demarrer(tester);
    await toucher(tester, 'Panneaux de signalisation');
    expect(find.text('Danger'), findsWidgets);
    expect(find.text('Indication'), findsOneWidget);
    await capture('04-panneaux');
    await toucher(tester, 'Danger');
    expect(find.textContaining('Triangle à bord rouge'), findsOneWidget);
    expect(find.text('Touchez pour voir l’explication'), findsWidgets);
    await tester.tap(find.text('Virage à droite'));
    await tester.pumpAndSettle();
    expect(find.text('Ce que je fais'), findsOneWidget);
    expect(find.textContaining('Je ralentis avant le virage et je reste bien à droite'), findsOneWidget);
    await capture('04b-panneaux-danger');
    await tester.tap(find.text('Virage à droite'));
    await tester.pumpAndSettle();
    expect(find.text('Fermer'), findsOneWidget);
  });

  testWidgets('onglet Offres : encart photo, sticker 35 000 F, formules ABCDE, AB et A, paiement en 3 fois', (tester) async {
    final s = await demarrer(tester);
    await toucher(tester, 'Offres');
    expect(find.bySemanticsLabel(RegExp(r'^Affiche : grande promotion')), findsOneWidget, reason: "affiche d'accueil livrée");
    expect(find.text("Je m'inscris à la promo"), findsWidgets);
    await capture('00-offres');
    expect(find.text('Teste ton niveau au code de la route'), findsNothing, reason: 'carte retirée');
    expect(find.byType(InscriptionPromo), findsNothing, reason: 'le formulaire ne reste pas affiché');
    expect(find.byType(StickerPromo), findsNothing, reason: "l'affiche livrée a déjà son titre");
    // « Je m'inscris » de la grande photo : déroule le formulaire, réservé aux élèves qui ont un compte.
    await tester.tap(find.text("Je m'inscris à la promo").first);
    await tester.pumpAndSettle();
    expect(find.text('Inscription réservée aux élèves Mondial Code'), findsOneWidget);
    expect(find.text('Gratuit'), findsOneWidget, reason: 'grande carte Code de la route');
    expect(find.text('Catégories A, B, C, D et E'), findsNothing, reason: 'dans la grande carte Permis');
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Fatou', nom: 'Bamba', telephone: '0711223344', motDePasse: 'essai1234', categorie: 'B');
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await tester.pumpAndSettle();
    final champs = find.descendant(of: find.byType(InscriptionPromo), matching: find.byType(TextField));
    expect(tester.widget<TextField>(champs.at(0)).controller!.text, 'Fatou', reason: 'prérempli depuis le compte');
    await tester.enterText(champs.at(3), '');
    await toucher(tester, "M'inscrire à la promotion");
    expect(find.text('Remplissez votre prénom, votre nom et votre commune.'), findsOneWidget);
    await tester.enterText(champs.at(3), 'Yopougon');
    await tester.pumpAndSettle();
    await capture('09-inscription-promo');
    await toucher(tester, "M'inscrire à la promotion");
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 500)));
    await tester.pumpAndSettle();
    expect(find.text('Vous êtes déjà inscrit à la promotion'), findsOneWidget);
    expect(s.promoInscrite, isTrue);

    // Grande carte Permis : les formules repliées (catégorie et prix).
    await toucher(tester, 'Permis');
    expect(find.text('Catégories A, B, C, D et E'), findsOneWidget);
    expect(find.text(fcfa(110000)), findsOneWidget);
    expect(find.text('Paiement en 3 fois'), findsNothing, reason: 'repliée : catégorie et prix seulement');
    await capture('08-permis-code');
    // Formule 35 000 F : un toucher déroule ce qu'elle comprend puis le mode de paiement, et replie le formulaire.
    await toucher(tester, 'Code + conduite');
    expect(find.text('Budget total de ton permis'), findsOneWidget);
    expect(find.text('Paiement en une fois'), findsOneWidget);
    expect(find.byType(InscriptionPromo), findsNothing);
    await toucher(tester, 'Code + conduite');
    expect(find.text('Budget total de ton permis'), findsNothing, reason: 'un second toucher replie');

    // Catégorie A à E : détails puis paiement en 3 fois.
    await toucher(tester, 'Catégories A, B, C, D et E');
    expect(find.text('Paiement en 3 fois'), findsOneWidget);
    expect(find.text('${fcfa(50000)}, puis 2 × ${fcfa(30000)}'), findsOneWidget);
    await capture('10-formules');
    await toucher(tester, 'Paiement en 3 fois');
    expect(find.text('Payer ${fcfa(50000)}'), findsOneWidget);
    expect(find.text('Créez votre compte Mondial Code pour choisir votre formule et recevoir vos reçus.'), findsNothing);
    expect(lienPaiementOk(''), isFalse);
    expect(lienPaiementOk('http://exemple.ci'), isFalse);
    expect(lienPaiementOk('https://pay.wave.com/m/exemple'), isTrue);
  });

  testWidgets('code gratuit : tous les panneaux et leçons ouverts, sans bandeau ni fenêtre fermée', (tester) async {
    final s = await demarrer(tester);
    expect(App.codeGratuit, isTrue);
    final danger = [for (final x in s.content.signCategories.firstWhere((c) => c.id == 'danger').signs) x.id];
    for (final id in danger.take(8)) {
      s.voirPanneau(id);
    }
    expect(s.peutVoirPanneau(danger[7]), isTrue);
    expect(s.peutVoirPanneau(danger.last), isTrue);
    final c = s.content.chapters.firstWhere((c) => c.lessons.length > 5);
    for (final l in c.lessons.take(5)) {
      s.voirLecon(l.id);
    }
    expect(s.peutVoirLecon(c.lessons[5].id), isTrue);
    await toucher(tester, 'Panneaux de signalisation');
    expect(find.textContaining('Accès gratuit'), findsNothing);
    await toucher(tester, 'Danger');
    expect(find.textContaining('panneaux gratuits'), findsNothing);
    final huitieme = s.content.signCategories.firstWhere((c) => c.id == 'danger').signs[7].nom;
    await tester.ensureVisible(find.text(huitieme).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text(huitieme).first);
    await tester.pumpAndSettle();
    expect(find.text('Accès réservé aux élèves inscrits'), findsNothing);
    // Chaque panneau peut être écouté ; en grand, il a Réécouter et Couper la voix.
    expect(find.byTooltip('Écouter $huitieme'), findsOneWidget);
    expect(find.text('Réécouter'), findsOneWidget);
    expect(find.text('Couper la voix'), findsOneWidget);
    await tester.tap(find.text('Couper la voix'));
    await tester.pumpAndSettle();
    expect(find.text('Remettre la voix'), findsOneWidget);
    await tester.tap(find.text('Remettre la voix'));
    await tester.pumpAndSettle();
  });

  testWidgets('si le code redevient payant : 5 panneaux par groupe, puis les autres du groupe sont fermés', (tester) async {
    App.codeGratuit = false;
    addTearDown(() => App.codeGratuit = true);
    final s = await demarrer(tester);
    final danger = [for (final x in s.content.signCategories.firstWhere((c) => c.id == 'danger').signs) x.id];
    final priorite = [for (final x in s.content.signCategories.firstWhere((c) => c.id == 'priorite').signs) x.id];
    for (final id in danger.take(5)) {
      s.voirPanneau(id);
    }
    expect(s.peutVoirPanneau(danger[2]), isTrue);
    expect(s.peutVoirPanneau(danger[7]), isFalse);
    expect(s.peutVoirPanneau(priorite.first), isTrue, reason: 'les autres groupes gardent leurs 5 panneaux gratuits');
    expect(s.panneauxGratuitsRestants('danger'), 0);
    expect(s.panneauxGratuitsRestants('priorite'), 5);
    await toucher(tester, 'Panneaux de signalisation');
    expect(find.textContaining('5 panneaux par groupe'), findsOneWidget);
    await toucher(tester, 'Danger');
    expect(find.textContaining('Vous avez vu vos 5 panneaux gratuits de ce groupe'), findsOneWidget);
    await capture('12-panneaux-fermes');
    final ferme = s.content.signCategories.firstWhere((c) => c.id == 'danger').signs[7].nom;
    await tester.ensureVisible(find.text(ferme).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text(ferme).first);
    await tester.pumpAndSettle();
    expect(find.text('Accès réservé aux élèves inscrits'), findsOneWidget);
  });

  test('si le code redevient payant : 5 leçons par chapitre', () async {
    App.codeGratuit = false;
    addTearDown(() => App.codeGratuit = true);
    SharedPreferences.setMockInitialValues({});
    final storage = Storage();
    await storage.init();
    final s = AppState(content: contenu(), storage: storage, backend: DemoBackend());
    final c = s.content.chapters.firstWhere((c) => c.lessons.length > 1);
    for (final l in c.lessons.take(5)) {
      s.voirLecon(l.id);
    }
    expect(s.leconsGratuitesRestantes(c.id), (5 - c.lessons.length.clamp(0, 5)).clamp(0, 5));
    final autre = s.content.chapters.firstWhere((x) => x.id != c.id);
    expect(s.peutVoirLecon(autre.lessons.first.id), isTrue);
  });

  testWidgets('compte puis commande de véhicule, suivie dans Mes demandes', (tester) async {
    final s = await demarrer(tester);
    await toucher(tester, 'Conduite');
    expect(find.text('Commander un véhicule'), findsOneWidget);
    await capture('05-conduite');
    await toucher(tester, 'Commander un véhicule');
    expect(find.text('Créez votre compte Mondial Code pour commander un véhicule et suivre la réponse de l\'auto-école.'), findsOneWidget);
    await toucher(tester, 'Créer mon compte');
    await tester.enterText(find.byType(TextField).at(0), 'Awa');
    await tester.enterText(find.byType(TextField).at(1), 'Koné');
    await tester.enterText(find.byType(TextField).at(2), '07 01 02 03 04');
    await tester.enterText(find.byType(TextField).at(3), 'essai1234');
    await toucher(tester, 'Créer mon compte');
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 700)));
    await tester.pumpAndSettle();
    expect(s.connecte, isTrue);
    expect(s.profil?.prenom, 'Awa');
    // Retour direct sur la commande, qui peut maintenant être envoyée.
    expect(find.text('Commander le véhicule'), findsOneWidget);
    await toucher(tester, 'Automatique');
    await toucher(tester, '2 h');
    // Départ puis arrivée, placés en touchant la carte.
    await tester.ensureVisible(find.byType(CarteTrajet));
    await tester.pumpAndSettle();
    final carte = tester.getRect(find.byType(CarteTrajet));
    await tester.tapAt(carte.center);
    await tester.pumpAndSettle();
    await tester.tapAt(carte.center + const Offset(80, 70));
    await tester.pumpAndSettle();
    expect(find.text('Prix du trajet'), findsOneWidget);
    await capture('06-vehicule');
    await tester.enterText(find.byType(TextField).first, 'Cocody Angré, devant la pharmacie');
    await tester.pumpAndSettle();
    await toucher(tester, 'Commander le véhicule');
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 500)));
    await tester.pumpAndSettle();
    expect(find.text('Commande envoyée'), findsWidgets);
    final d = s.conduite.demandes.single;
    expect((d.boite, d.duree, d.lieu), ('automatique', 2, 'Cocody Angré, devant la pharmacie'));
    expect(d.depart, isNotNull);
    expect(d.arrivee, isNotNull);
    expect(d.prixTrajet! >= 1000, isTrue);

    await toucher(tester, 'Voir mes demandes');
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 500)));
    await tester.pumpAndSettle();
    expect(find.text('Commande de véhicule'), findsOneWidget);
    expect(find.textContaining('Boîte automatique · 2 h · Prise en charge'), findsOneWidget);
    // Pas de capture ici : l'écran affiche la date du jour.

    // L'auto-école d'exemple confirme au bout de 20 s ; l'élève actualise et voit la réponse.
    await tester.pump(const Duration(seconds: 21));
    await tester.tap(find.byTooltip('Actualiser'));
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Confirmée'), findsOneWidget);
    expect(s.conduite.demandes.single.statut, 'confirmee');

    // Suivi du véhicule en direct sur la carte.
    await toucher(tester, 'Suivre le véhicule');
    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.text('Suivi du véhicule'), findsOneWidget);
    expect(find.textContaining('environ'), findsWidgets);
    shell.rootKey.currentState!.pop();
    await tester.pumpAndSettle();
  });

  testWidgets('profil : progression et numéros d\'urgence', (tester) async {
    await demarrer(tester);
    await toucher(tester, 'Profil');
    expect(find.text('Numéros d\'urgence'), findsOneWidget);
    expect(find.text('185'), findsOneWidget);
    await capture('08-profil');
  });

  testWidgets('paiement Wave : référence envoyée, vérifiée, reçu et reste à payer ; notes et texte officiel', (tester) async {
    final s = await demarrer(tester);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Awa', nom: 'Koné', telephone: '0701020304', motDePasse: 'essai1234', categorie: 'B');
      await s.choisirFormule('abcde', '3x');
      await s.rafraichirEchanges();
    });
    await tester.pumpAndSettle();
    final ctx = tester.element(find.byType(Scaffold).first);
    ouvrir(ctx, const PaiementScreen());
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await tester.pumpAndSettle();
    expect(find.text('Choisissez votre moyen de paiement'), findsOneWidget);
    await tester.ensureVisible(find.text('Wave'));
    await tester.pumpAndSettle();
    await capture('13-moyens-paiement');
    await tester.tap(find.text('Wave'));
    await tester.pumpAndSettle();
    // Le paiement automatique est proposé d'abord ; la saisie de la référence reste possible.
    expect(find.text('Payer 50\u202F000 FCFA avec Wave'), findsOneWidget);
    await capture('14a-payer-auto');
    await toucher(tester, 'J’ai déjà payé : saisir la référence');
    expect(find.text('Saisissez la référence'), findsOneWidget);
    await capture('14-payer-wave');
    final champs = find.byType(TextField);
    await tester.enterText(champs.at(champs.evaluate().length - 2), 'TX12345678');
    await tester.enterText(champs.last, '07 01 02 03 04');
    await tester.pumpAndSettle();
    await toucher(tester, 'J’ai payé, envoyer la référence');
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await tester.pumpAndSettle();
    expect(find.text('Paiement envoyé pour vérification'), findsOneWidget);
    await toucher(tester, 'Terminé');
    // L'équipe « vérifie » au bout de 12 s dans le serveur simulé.
    await tester.pump(const Duration(seconds: 13));
    await tester.runAsync(() async {
      await s.rafraichirPaiements();
      await s.rafraichirEchanges();
    });
    await tester.pumpAndSettle();
    expect(s.notifications.first.titre, 'Paiement reçu');
    expect(s.notifications.first.message, contains('Reste à payer : 60 000 F'));
    Navigator.of(tester.element(find.byType(Scaffold).last)).pop();
    await tester.pumpAndSettle();

    ouvrir(tester.element(find.byType(Scaffold).first), const MesNotes());
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await tester.pumpAndSettle();
    expect(find.text('Mes notes'), findsWidgets);
    expect(find.textContaining('rétroviseurs'), findsOneWidget);
    await capture('15-mes-notes');
    Navigator.of(tester.element(find.byType(Scaffold).last)).pop();
    await tester.pumpAndSettle();

    ouvrir(tester.element(find.byType(Scaffold).first), const LeconScreen(id: 'pri-droite'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text('Texte officiel'), 300, scrollable: find.byType(Scrollable).last);
    expect(find.textContaining('2016-864'), findsWidgets);
    // La photo de la leçon se charge à son rythme : capture comparée seulement sur demande.
    await captureDatee('16-lecon-loi');
  });

  testWidgets('paiement automatique Orange Money : confirmé seul, reçu et reste à payer', (tester) async {
    final s = await demarrer(tester);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Koffi', nom: 'Yao', telephone: '0701020399', motDePasse: 'essai1234', categorie: 'B');
      await s.choisirFormule('abcde', '3x');
    });
    await tester.pumpAndSettle();
    ouvrir(tester.element(find.byType(Scaffold).first), const PaiementScreen());
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 300)));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Orange Money'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Orange Money'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Payer 50\u202F000 FCFA avec Orange Money'));
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 200));
    }
    expect(find.text('En attente de la confirmation'), findsOneWidget);
    await capture('14b-attente-auto');
    // Le serveur simulé confirme au bout de 6 s ; l'appli regarde toutes les 4 s.
    for (var i = 0; i < 3; i++) {
      await tester.pump(const Duration(seconds: 4));
      await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 200)));
      await tester.pump();
    }
    expect(find.text('Paiement reçu'), findsOneWidget);
    expect(find.textContaining('Reste à payer : 60\u202F000 FCFA'), findsOneWidget);
    expect(s.commandeEnCours!.versements.single.moyen, 'Orange Money');
    expect(s.accesIllimite, isTrue);
    await capture('14c-paiement-recu');
    await toucher(tester, 'Voir mon reçu');
  });

  testWidgets('formule 35 000 F détaillée, calendrier et programme du jour, mot de bienvenue', (tester) async {
    final s = await demarrer(tester);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Fatou', nom: 'Bamba', telephone: '0701020311', motDePasse: 'essai1234', categorie: 'B');
      await s.rafraichirEchanges();
    });
    await tester.pumpAndSettle();
    expect(s.notifications.any((n) => n.titre == 'Bienvenue sur Mondial Code, Fatou !'), isTrue);

    // Détail de la formule.
    ouvrir(tester.element(find.byType(Scaffold).first), const NosOffres());
    await tester.pumpAndSettle();
    expect(find.text('Budget total de ton permis'), findsNothing, reason: 'repliée au départ');
    await toucher(tester, 'Permis');
    await toucher(tester, 'Code + conduite');
    expect(find.text('Budget total de ton permis'), findsOneWidget);
    expect(find.text('68\u202F600 F'), findsOneWidget);
    expect(find.text("Tu ne paies plus un seul franc à l'auto-école."), findsOneWidget);
    await capture('17-detail-formule');
    Navigator.of(tester.element(find.byType(Scaffold).last)).pop();
    await tester.pumpAndSettle();

    // Calendrier : visite aujourd'hui → code dans 14 jours, conduite 10 jours après.
    expect(find.text('Ta visite médicale est faite ?'), findsOneWidget);
    final auj = aujourdhui();
    await tester.runAsync(() => s.enregistrerCalendrier(visite: auj));
    await tester.pumpAndSettle();
    expect(s.calendrier.code, ajouterJours(auj, 14));
    expect(s.calendrier.conduite, ajouterJours(auj, 24));
    expect(find.text('Jour 1 sur 14 avant le code'), findsOneWidget);
    await tester.runAsync(() => s.rafraichirEchanges());
    expect(s.notifications.any((n) => n.titre == 'Tes dates sont à jour'), isTrue);
    await capture('18-carte-programme');

    ouvrir(tester.element(find.byType(Scaffold).first), const CalendrierScreen());
    await tester.pumpAndSettle();
    expect(find.text('2. Examen du code'), findsOneWidget);
    expect(find.textContaining('dans 14 jours'), findsOneWidget);
    await capture('19-mon-calendrier');
    await toucher(tester, 'Voir mon programme du jour');
    expect(find.text('Tes 15 panneaux du jour'), findsOneWidget);
    expect(find.text('Tes cours du jour'), findsOneWidget);
    await capture('20-programme-du-jour');
    await tester.scrollUntilVisible(find.text('20 h'), 300, scrollable: find.byType(Scrollable).last);
    expect(find.text('8 h'), findsOneWidget);
  });

  testWidgets("écran d'ouverture : logo puis le slogan, puis l'appli", (tester) async {
    tester.view.physicalSize = const Size(390 * 2, 844 * 2);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(const MaterialApp(home: Ouverture(duree: Duration(seconds: 2), child: Scaffold(body: Text('Appli')))));
    await tester.runAsync(() => precacheImage(const AssetImage('assets/images/logo-mondial-code-blanc.png'), tester.element(find.byType(Material).first)));
    await tester.pump(const Duration(milliseconds: 1000));
    expect(find.text('Le permis rapide et fiable'), findsOneWidget);
    expect(find.text('Appli'), findsNothing);
    await capture('00-ouverture');
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();
    expect(find.text('Appli'), findsOneWidget);
  });

  testWidgets('accès complet au code acheté dans Google Play : vérifié par le serveur avant d\'ouvrir', (tester) async {
    final boutique = FausseBoutique();
    final backend = ServeurAvecAchats();
    final s = await demarrer(tester, backend: backend, boutique: boutique);
    await tester.runAsync(() async {
      await s.inscription(prenom: 'Awa', nom: 'Koné', telephone: '0701020399', motDePasse: 'essai1234', categorie: 'B');
      await Future<void>.delayed(const Duration(milliseconds: 50));
    });
    await tester.pumpAndSettle();
    expect(s.storeOuvert, isTrue);
    expect(s.accesIllimite, isFalse);
    ouvrir(tester.element(find.byType(Scaffold).first), const NosOffres());
    await tester.pumpAndSettle();
    expect(find.byType(CarteAccesStore), findsOneWidget);
    expect(find.text('4\u202F900 FCFA'), findsOneWidget);
    await tester.ensureVisible(find.text('Restaurer mes achats'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Accès complet au code'));
    await tester.pumpAndSettle();
    await capture('21-acces-store');
    await tester.tap(find.text('Débloquer tout le code'));
    // L'achat passe par le flux du store puis par le serveur : on attend qu'il soit traité (2 s au plus).
    for (var i = 0; i < 60 && boutique.termines == 0; i++) {
      await tester.pump(const Duration(milliseconds: 100));
      await tester.runAsync(() async => Future<void>.delayed(const Duration(milliseconds: 50)));
    }
    await tester.pumpAndSettle();
    expect(boutique.compte, s.session!.utilisateur['id']);
    expect(backend.verifies, [{'produit': 'acces_code', 'jeton': 'jeton-google-test-0001'}]);
    expect(s.achatMessage, 'Accès complet débloqué. Bonne révision !');
    expect(s.accesIllimite, isTrue);
    expect(boutique.termines, 1);
    expect(find.text('Accès complet au code débloqué'), findsOneWidget);
    expect(find.text('Accès complet débloqué. Bonne révision !'), findsOneWidget);
  });
}

class FausseBoutique implements Boutique {
  final _flux = StreamController<AchatStore>.broadcast();
  String? compte;
  int termines = 0;
  @override
  String get store => 'google';
  @override
  String? get prix => '4\u202F900 FCFA';
  @override
  bool get pret => true;
  @override
  Stream<AchatStore> get achats => _flux.stream;
  @override
  Future<void> preparer(String produit) async {}
  @override
  Future<bool> acheter(String produit, String compte) async {
    this.compte = compte;
    scheduleMicrotask(() => _flux.add(AchatStore(store: 'google', produit: produit, preuve: 'jeton-google-test-0001')));
    return true;
  }
  @override
  Future<void> restaurer(String compte) async {}
  @override
  Future<void> terminer(AchatStore a) async => termines++;
}

/// Serveur simulé qui accepte les achats Google Play (le vrai serveur les redemande à Google).
class ServeurAvecAchats extends DemoBackend {
  final verifies = <Object?>[];
  var achete = false;
  @override
  Future<dynamic> call(String method, String path, {Object? body, String? jeton}) async {
    if (path == '/achats/config') return {'produit': 'acces_code', 'google': true, 'apple': false};
    if (method == 'POST' && path == '/achats/google') {
      verifies.add(body);
      achete = true;
      return {'acces': true, 'nouveau': true};
    }
    final r = await super.call(method, path, body: body, jeton: jeton);
    // Comme le vrai serveur : une fois l'achat vérifié, le compte de l'élève garde son accès.
    if (achete && r is Map) {
      if (r['role'] == 'eleve' || r.containsKey('acces')) r['acces'] = true;
      if (r['utilisateur'] is Map) (r['utilisateur'] as Map)['acces'] = true;
    }
    return r;
  }
}
