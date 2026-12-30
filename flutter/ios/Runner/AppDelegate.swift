import Flutter
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
  /// Protection du contenu Mondial Code sur iPhone.
  /// - Pendant un enregistrement ou une recopie de l'écran, l'appli est cachée par un écran « Contenu protégé ».
  /// - Après une capture d'écran, l'appli prévient l'élève (iOS ne permet pas d'empêcher la capture elle-même).
  private var cache: UIView?
  private var canal: FlutterMethodChannel?

  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    let centre = NotificationCenter.default
    centre.addObserver(self, selector: #selector(captureChangee), name: UIScreen.capturedDidChangeNotification, object: nil)
    centre.addObserver(self, selector: #selector(captureFaite), name: UIApplication.userDidTakeScreenshotNotification, object: nil)
    let ok = super.application(application, didFinishLaunchingWithOptions: launchOptions)
    DispatchQueue.main.async { self.captureChangee() }
    return ok
  }

  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
    if let registrar = engineBridge.pluginRegistry.registrar(forPlugin: "MondialCodeSecurite") {
      canal = FlutterMethodChannel(name: "mondialcode/securite", binaryMessenger: registrar.messenger())
    }
  }

  @objc private func captureChangee() {
    let fenetre = UIApplication.shared.connectedScenes
      .compactMap { ($0 as? UIWindowScene)?.windows.first { $0.isKeyWindow } }
      .first ?? window
    guard let f = fenetre else { return }
    if f.screen.isCaptured {
      if cache == nil {
        let v = UIView(frame: f.bounds)
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        v.backgroundColor = UIColor(red: 0.16, green: 0.32, blue: 1.0, alpha: 1.0)
        let texte = UILabel()
        texte.text = "Contenu protégé\nL'enregistrement de l'écran n'est pas autorisé dans Mondial Code."
        texte.numberOfLines = 0
        texte.textAlignment = .center
        texte.textColor = .white
        texte.font = .boldSystemFont(ofSize: 20)
        texte.translatesAutoresizingMaskIntoConstraints = false
        v.addSubview(texte)
        NSLayoutConstraint.activate([
          texte.centerXAnchor.constraint(equalTo: v.centerXAnchor),
          texte.centerYAnchor.constraint(equalTo: v.centerYAnchor),
          texte.leadingAnchor.constraint(equalTo: v.leadingAnchor, constant: 32),
          texte.trailingAnchor.constraint(equalTo: v.trailingAnchor, constant: -32),
        ])
        f.addSubview(v)
        cache = v
      }
    } else {
      cache?.removeFromSuperview()
      cache = nil
    }
  }

  @objc private func captureFaite() {
    canal?.invokeMethod("capture", arguments: nil)
  }
}
