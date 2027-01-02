// Code — l'appli des élèves : code de la route (Côte d'Ivoire), offres des auto-écoles, conduite.
import 'dart:async';
import 'config.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'content.dart';
import 'nav.dart';
import 'screens/shell.dart';
import 'screens/moniteur/appli_moniteur.dart';
import 'services/storage.dart';
import 'state/app_state.dart';
import 'theme.dart';
import 'widgets/ouverture.dart';
import 'widgets/protection.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final content = await Content.load();
  final storage = Storage();
  await storage.init();
  final state = AppState(content: content, storage: storage);
  await state.charger();
  runApp(CodeApp(state: state));
}

class CodeApp extends StatefulWidget {
  const CodeApp({super.key, required this.state, this.ouverture = true});
  final AppState state;
  /// Écran d'ouverture (logo et slogan) au lancement ; pas pendant les tests.
  final bool ouverture;
  @override
  State<CodeApp> createState() => _CodeAppState();
}

/// Compte le temps passé dans l'appli : le chrono tourne seulement quand l'appli est au premier plan.
class _CodeAppState extends State<CodeApp> with WidgetsBindingObserver {
  final _messager = GlobalKey<ScaffoldMessengerState>();
  AppState get state => widget.state;

  @override
  void initState() {
    super.initState();
    shell = ShellController();
    WidgetsBinding.instance.addObserver(this);
    state.reprendreChrono();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (s == AppLifecycleState.resumed) {
      state.reprendreChrono();
      state.rafraichirPaiements().catchError((_) {});
      state.rafraichirAffiches().catchError((_) {});
      unawaited(state.rafraichirNotifications());
      unawaited(state.rafraichirMessages());
    } else {
      state.suspendreChrono();
    }
  }

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: state),
        ChangeNotifierProvider.value(value: shell),
      ],
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: MaterialApp(
          title: App.nom,
          debugShowCheckedModeBanner: false,
          theme: theme(),
          navigatorKey: shell.rootKey,
          scaffoldMessengerKey: _messager,
          builder: (context, child) => kCaptures ? (child ?? const SizedBox.shrink()) : Protection(messengerKey: _messager, child: child ?? const SizedBox.shrink()),
          locale: const Locale('fr'),
          home: kAppliMoniteur ? const MoniteurRacine() : kCaptures || !widget.ouverture ? const Shell() : const Ouverture(child: Shell()),
        ),
      ),
    );
  }
}
