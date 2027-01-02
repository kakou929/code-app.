// Capsules vidéo de conduite : liste et lecteur. Chaque vidéo a une voix off en français,
// et son texte est écrit sous la vidéo pour la lire sans le son. Les vidéos sont livrées avec l'appli.
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';
import '../../data/capsules.dart';
import '../../services/rappels.dart';
import '../../theme.dart';
import '../../widgets/ui.dart';

/// Les vidéos sont dans l'appli : elles se lisent sans internet.
String fichierCapsule(Capsule c) => 'assets/videos/${c.id}.mp4';

String dureeCapsule(int s) => s < 60 ? '$s s' : '${s ~/ 60} min ${(s % 60).toString().padLeft(2, '0')}';

class CapsuleScreen extends StatefulWidget {
  const CapsuleScreen({super.key, required this.capsule});
  final Capsule capsule;
  @override
  State<CapsuleScreen> createState() => _CapsuleScreenState();
}

class _CapsuleScreenState extends State<CapsuleScreen> {
  VideoPlayerController? _v;
  String _erreur = '';

  @override
  void initState() {
    super.initState();
    if (Rappels.enTest) {
      _erreur = 'La vidéo se lit ici.'; // pas de lecteur vidéo pendant les tests
      return;
    }
    final v = VideoPlayerController.asset(fichierCapsule(widget.capsule));
    _v = v;
    v.addListener(_maj);
    v.initialize().then((_) {
      if (mounted) {
        setState(() {});
        v.play();
      }
    }).catchError((_) {
      if (mounted) setState(() => _erreur = 'La vidéo ne peut pas être lue sur ce téléphone.');
    });
  }

  void _maj() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _v?.removeListener(_maj);
    _v?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.capsule;
    final v = _v;
    final pret = v != null && v.value.isInitialized;
    final n = capsules.indexOf(c) + 1;
    return CScreen(
      title: c.titre,
      back: true,
      pub: false,
      children: [
        Text('Capsule $n sur ${capsules.length} · ${dureeCapsule(c.secondes)} · voix off en français', style: T.small),
        const Gap(S.md),
        Center(
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.62),
            child: AspectRatio(
              aspectRatio: 9 / 16,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(R.lg),
                child: Container(
                  color: K.primary,
                  child: Stack(fit: StackFit.expand, children: [
                    if (pret) FittedBox(fit: BoxFit.cover, child: SizedBox(width: v.value.size.width, height: v.value.size.height, child: VideoPlayer(v))),
                    if (!pret && _erreur.isEmpty) const Center(child: CircularProgressIndicator(color: Colors.white)),
                    if (_erreur.isNotEmpty)
                      Padding(padding: const EdgeInsets.all(S.lg), child: Center(child: Text(_erreur, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)))),
                    if (pret)
                      Semantics(
                        button: true,
                        label: v.value.isPlaying ? 'Mettre en pause' : 'Lire la vidéo',
                        excludeSemantics: true,
                        child: GestureDetector(
                          onTap: () => v.value.isPlaying ? v.pause() : v.play(),
                          child: AnimatedOpacity(
                            opacity: v.value.isPlaying ? 0 : 1,
                            duration: const Duration(milliseconds: 200),
                            child: Container(
                              color: const Color(0x55000000),
                              alignment: Alignment.center,
                              child: const CircleAvatar(radius: 34, backgroundColor: Colors.white, child: Icon(Icons.play_arrow_rounded, size: 46, color: K.primary)),
                            ),
                          ),
                        ),
                      ),
                    if (pret)
                      Positioned(left: 0, right: 0, bottom: 0, child: VideoProgressIndicator(v, allowScrubbing: true, padding: const EdgeInsets.only(top: 12), colors: const VideoProgressColors(playedColor: K.accent, bufferedColor: Color(0x88FFFFFF), backgroundColor: Color(0x44FFFFFF)))),
                  ]),
                ),
              ),
            ),
          ),
        ),
        if (pret) ...[
          const Gap(S.sm),
          Row(mainAxisAlignment: MainAxisAlignment.center, children: [
            IconButton(tooltip: 'Revoir depuis le début', onPressed: () { v.seekTo(Duration.zero); v.play(); }, icon: const Icon(Icons.replay_rounded, color: K.primary)),
            IconButton(tooltip: v.value.isPlaying ? 'Pause' : 'Lecture', onPressed: () => v.value.isPlaying ? v.pause() : v.play(), icon: Icon(v.value.isPlaying ? Icons.pause_rounded : Icons.play_arrow_rounded, color: K.primary, size: 32)),
          ]),
        ],
        const Section('Ce que dit la voix'),
        for (final (i, t) in c.texte.indexed) Padding(
          padding: const EdgeInsets.only(bottom: S.sm),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Container(width: 26, height: 26, alignment: Alignment.center, decoration: BoxDecoration(color: K.primarySoft, borderRadius: BorderRadius.circular(13)), child: Text('${i + 1}', style: const TextStyle(fontWeight: FontWeight.w800, color: K.primary, fontSize: 13))),
            const SizedBox(width: S.sm),
            Expanded(child: Text(t, style: T.body)),
          ]),
        ),
        const Gap(S.sm),
        const Text('Dessins Mondial Code. Voix de synthèse Piper, voix SIWIS (licence CC BY 4.0).', style: T.small),
        if (n < capsules.length) ...[
          const Gap(S.md),
          CButton('Capsule suivante : ${capsules[n].titre}', onPressed: () => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => CapsuleScreen(capsule: capsules[n])))),
        ],
      ],
    );
  }
}

/// Une ligne de la liste des capsules.
class LigneCapsule extends StatelessWidget {
  const LigneCapsule(this.capsule, {super.key, required this.onTap});
  final Capsule capsule;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => RowTile(
        icon: 'play',
        title: capsule.titre,
        subtitle: 'Vidéo commentée · ${dureeCapsule(capsule.secondes)}',
        onTap: onTap,
      );
}
