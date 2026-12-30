import java.util.Properties
import java.io.FileInputStream

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Clé de signature Google Play : lue dans android/key.properties (jamais envoyé sur GitHub).
// Sur GitHub, ce fichier est créé à partir des secrets du dépôt (voir play-store/ETAPES.md).
val cleSignature = Properties()
val fichierCle = rootProject.file("key.properties")
if (fichierCle.exists()) cleSignature.load(FileInputStream(fichierCle))

android {
    // L'analyse « lint » d'Android plante sur le module du plugin d'achats intégrés (bogue de lint) :
    // elle ne tourne plus pendant la fabrication de la version publiée. Le code Dart reste vérifié par « flutter analyze ».
    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
    namespace = "ci.code.code_eleves"
    // 37 : demandé par flutter_local_notifications (rappels du programme du jour).
    compileSdk = 37
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    defaultConfig {
        // Même identifiant que sur l'App Store. Il ne pourra plus changer après la première publication.
        applicationId = "ci.mondialcode.app"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    signingConfigs {
        if (fichierCle.exists()) {
            create("publication") {
                keyAlias = cleSignature["keyAlias"] as String
                keyPassword = cleSignature["keyPassword"] as String
                storeFile = file(cleSignature["storeFile"] as String)
                storePassword = cleSignature["storePassword"] as String
            }
        }
    }

    buildTypes {
        release {
            // Avec la clé de publication si elle est là (Google Play), sinon la clé d'essai (APK de test).
            signingConfig = if (fichierCle.exists()) signingConfigs.getByName("publication") else signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}

dependencies {
    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
