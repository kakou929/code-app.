// Intègre le JavaScript et le CSS dans index.html : l'aperçu tient en un seul fichier, sans chemin à résoudre.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
let html = readFileSync(path.join(dir, 'index.html'), 'utf8');
const assets = path.join(dir, 'assets');
for (const f of readdirSync(assets)) {
  const content = readFileSync(path.join(assets, f), 'utf8');
  if (f.endsWith('.js')) {
    const re = new RegExp(`<script[^>]*src="[^"]*${f.replace('.', '\\.')}"[^>]*></script>`);
    html = html.replace(re, '');
    // « </script » et « <!-- » couperaient la balise script : on les écrit autrement, sans changer le code.
    const sur = content.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\x21--');
    html = html.replace('</body>', () => `<script type="module">${sur}</script>\n</body>`);
  } else if (f.endsWith('.css')) {
    const re = new RegExp(`<link[^>]*href="[^"]*${f.replace('.', '\\.')}"[^>]*>`);
    html = html.replace(re, () => `<style>${content}</style>`);
  }
}
if (/assets\//.test(html)) throw new Error('Un fichier n\'a pas été intégré.');
writeFileSync(path.join(dir, 'index.html'), html);
console.log('index.html', Math.round(html.length / 1024), 'Ko');
