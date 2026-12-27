// Construit l'aperçu web en UN SEUL fichier HTML (le JavaScript est intégré dans la page).
// Aucun fichier n'est chargé depuis la racine du site : c'est ce qui rendait l'aperçu blanc auparavant.
// Usage : npx expo export --platform web --output-dir dist && node scripts/build-preview.mjs
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
const dir = new URL('../dist/_expo/static/js/web/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.js'));
if (files.length !== 1) throw new Error('Un seul bundle attendu, trouvé : ' + files.join(', '));
let js = readFileSync(new URL(files[0], dir), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
// Les images (ex. la photo de l'offre) sont intégrées en data: URI, pour ne dépendre d'aucun chemin.
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
js = js.replace(/"(\/assets\/[^"]+\.(jpg|jpeg|png|webp|gif))"/g, (m, chemin, ext) => {
  const f = new URL('../dist' + chemin, import.meta.url);
  if (!existsSync(f)) throw new Error('Image introuvable : ' + chemin);
  return `"data:${MIME[ext]};base64,${readFileSync(f).toString('base64')}"`;
});
if (/"\/assets\//.test(js)) throw new Error('Un fichier du dossier assets n\'a pas été intégré.');
const html = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Code, l'appli élèves</title>
<meta name="claude:search" content="Aperçu de l'appli mobile Code pour les élèves conducteurs : séries de quiz du code de la route, examen blanc chronométré de 40 questions, cours de théorie, panneaux de signalisation, offres d'auto-écoles et suivi des heures de conduite. Interface sombre bleu nuit avec onglets Cours, Conduite et Profil, comme une appli de révision du permis.">
<meta name="theme-color" content="#070C24">
<style>
html,body{height:100%;margin:0;background:#03061A;color:#F4F6FF;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
body{overflow:hidden;display:flex;justify-content:center}
#root{display:flex;flex:1;height:100%;width:100%;max-width:480px;background:#070C24;position:relative}
@media(min-width:520px){#root{box-shadow:0 0 0 1px #1a2659,0 20px 60px rgba(0,0,0,.6)}}
#boot{margin:auto;text-align:center;padding:24px;font-size:16px;color:#A7B0D6}
#boot b{display:block;font-size:28px;color:#FFC83D;margin-bottom:8px}
</style>
</head>
<body>
<div id="root"><div id="boot"><b>Code</b>Chargement de l'appli…</div></div>
<script>
window.addEventListener('error',function(e){var b=document.getElementById('boot');if(b){b.innerHTML='<b>Code</b>L\\'appli n\\'a pas pu démarrer : '+String(e.message||'erreur inconnue').replace(/[<>&]/g,'')+'. Rechargez la page.';}});
</script>
<script>
${js}
</script>
</body>
</html>
`;
mkdirSync(new URL('../preview/', import.meta.url), { recursive: true });
writeFileSync(new URL('../preview/index.html', import.meta.url), html);
console.log('preview/index.html', Math.round(html.length / 1024), 'Ko');
