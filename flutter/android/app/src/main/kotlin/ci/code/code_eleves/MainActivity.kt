package ci.code.code_eleves

import android.os.Bundle
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity

/**
 * Protection du contenu Mondial Code : FLAG_SECURE interdit les captures et les enregistrements
 * d'écran (l'image obtenue est noire) et cache l'appli dans la liste des applis récentes.
 */
class MainActivity : FlutterActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
    super.onCreate(savedInstanceState)
  }
}
