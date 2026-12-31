#!/bin/bash
# Prépare la signature Apple sur la machine GitHub (macOS) avant `flutter build ipa`.
# Utilisé seulement par le job « app-store » du fichier .github/workflows/appli-code.yml.
# Variables attendues (secrets GitHub) :
#   CERTIFICAT_P12_BASE64  certificat « Apple Distribution » exporté en .p12, puis en base64
#   CERTIFICAT_MDP         mot de passe choisi à l'export du .p12
#   PROFIL_BASE64          profil d'approvisionnement « App Store » de ci.mondialcode.app, en base64
#   APPLE_TEAM_ID          identifiant d'équipe Apple (10 caractères)
set -euo pipefail
cd "$(dirname "$0")/.."   # dossier flutter/ios

for v in CERTIFICAT_P12_BASE64 CERTIFICAT_MDP PROFIL_BASE64 APPLE_TEAM_ID; do
  if [ -z "${!v:-}" ]; then echo "::error::Secret GitHub manquant : $v (voir app-store/ETAPES.md)"; exit 1; fi
done

T="${RUNNER_TEMP:-/tmp}"
KC="$T/mondialcode.keychain-db"
KCP="$(openssl rand -hex 16)"
echo "$CERTIFICAT_P12_BASE64" | base64 --decode > "$T/certificat.p12"
echo "$PROFIL_BASE64" | base64 --decode > "$T/profil.mobileprovision"

security create-keychain -p "$KCP" "$KC"
security set-keychain-settings -lut 21600 "$KC"
security unlock-keychain -p "$KCP" "$KC"
security import "$T/certificat.p12" -P "$CERTIFICAT_MDP" -A -t cert -f pkcs12 -k "$KC"
security set-key-partition-list -S apple-tool:,apple: -k "$KCP" "$KC" > /dev/null
security list-keychain -d user -s "$KC" $(security list-keychains -d user | tr -d '"')

security cms -D -i "$T/profil.mobileprovision" > "$T/profil.plist"
UUID="$(/usr/libexec/PlistBuddy -c 'Print UUID' "$T/profil.plist")"
NOM="$(/usr/libexec/PlistBuddy -c 'Print Name' "$T/profil.plist")"
for d in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
  mkdir -p "$d" && cp "$T/profil.mobileprovision" "$d/$UUID.mobileprovision"
done

# Alertes immédiates (Firebase) : le droit « Push Notifications » est ajouté quand le profil Apple le permet
# (case Push Notifications cochée sur l'identifiant ci.mondialcode.app avant de créer le profil).
APS="$(/usr/libexec/PlistBuddy -c 'Print Entitlements:aps-environment' "$T/profil.plist" 2>/dev/null || true)"
if [ -n "$APS" ]; then
  cat > Runner/Runner.entitlements <<EN
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>aps-environment</key><string>$APS</string>
</dict>
</plist>
EN
  echo "Alertes Push : activées dans la version iPhone ($APS)."
else
  echo "::warning::Le profil Apple ne permet pas les alertes Push : cochez Push Notifications sur l'identifiant ci.mondialcode.app, puis refaites le profil (voir app-store/ETAPES.md)."
fi

# Signature manuelle pour la cible Runner seulement (identifiant ci.mondialcode.app).
python3 - "$APPLE_TEAM_ID" "$NOM" "$APS" <<'PY'
import sys
equipe, nom, aps = sys.argv[1], sys.argv[2], sys.argv[3]
p = 'Runner.xcodeproj/project.pbxproj'
s = open(p).read()
ligne = '\t\t\t\tPRODUCT_BUNDLE_IDENTIFIER = ci.mondialcode.app;\n'
ajout = (ligne
         + '\t\t\t\tCODE_SIGN_STYLE = Manual;\n'
         + f'\t\t\t\tDEVELOPMENT_TEAM = {equipe};\n'
         + f'\t\t\t\tPROVISIONING_PROFILE_SPECIFIER = "{nom}";\n'
         + '\t\t\t\tCODE_SIGN_IDENTITY = "Apple Distribution";\n'
         + '\t\t\t\t"CODE_SIGN_IDENTITY[sdk=iphoneos*]" = "Apple Distribution";\n'
         + ('\t\t\t\tCODE_SIGN_ENTITLEMENTS = Runner/Runner.entitlements;\n' if aps else ''))
n = s.count(ligne)
if n != 3:
    sys.exit(f'Cible Runner introuvable ({n} réglages au lieu de 3)')
open(p, 'w').write(s.replace(ligne, ajout))
PY

cat > ExportOptions.plist <<PL
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key><string>app-store-connect</string>
  <key>teamID</key><string>${APPLE_TEAM_ID}</string>
  <key>signingStyle</key><string>manual</string>
  <key>provisioningProfiles</key>
  <dict><key>ci.mondialcode.app</key><string>${NOM}</string></dict>
  <key>uploadSymbols</key><true/>
</dict>
</plist>
PL
echo "Signature prête : profil « $NOM »"
