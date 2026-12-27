// Code — l'appli des élèves : code de la route (Côte d'Ivoire), offres des auto-écoles, conduite.
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:provider/provider.dart';
import 'content.dart';
import 'nav.dart';
import 'screens/shell.dart';
import 'services/storage.dart';
import 'state/app_state.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final content = await Content.load();
  final storage = Storage();
  await storage.init();
  final state = AppState(content: content, storage: storage);
  await state.charger();
  runApp(CodeApp(state: state));
}

class CodeApp extends StatelessWidget {
  const CodeApp({super.key, required this.state});
  final AppState state;

  @override
  Widget build(BuildContext context) {
    shell = ShellController();
    return MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: state),
        ChangeNotifierProvider.value(value: shell),
      ],
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle.dark,
        child: MaterialApp(
          title: 'Code',
          debugShowCheckedModeBanner: false,
          theme: theme(),
          navigatorKey: shell.rootKey,
          locale: const Locale('fr'),
          home: const Shell(),
        ),
      ),
    );
  }
}
