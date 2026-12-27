// Exporte les contenus de l'appli Expo (questions, cours, panneaux, icônes) pour la version Flutter.
import ts from '/home/user/work/code/node_modules/typescript/lib/typescript.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire('/home/user/work/code/package.json');
const React = require('react');
globalThis.__React = React;
const mk = (tag) => ({ children, ...p }) => React.createElement(tag, p, children);
globalThis.__Svg = { Svg: ({ children, width, height, viewBox, style, ...p }) => React.createElement('svg', { width, height, viewBox, ...p }, children), G: mk('g'), Path: mk('path'), Circle: mk('circle'), Rect: mk('rect'), Line: mk('line'), Polygon: mk('polygon'), Text: mk('text'), Ellipse: mk('ellipse'), Polyline: mk('polyline') };
const SRC = '/home/user/work/code/src/';
const OUT = process.argv[2];
mkdirSync(OUT + '/assets/data', { recursive: true });
mkdirSync(OUT + '/assets/signs', { recursive: true });

async function load(rel) {
  const code = readFileSync(SRC + rel, 'utf8');
  const js = 'const h = globalThis.__React.createElement;\n' + ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, jsxFactory: 'h' } }).outputText
    .replace(/from '\.\.\/logic\/types\.ts';?/g, "from 'data:text/javascript,';")
    .replace(/^import type.*$/gm, '')
    .replace(/^import Svg, \{([^}]*)\} from ['"]react-native-svg['"];?/m, (m, names) => `const { Svg, ${names.replace(/Text as SvgText/, 'Text: SvgText')} } = globalThis.__Svg;`)
    .replace(/^import \{([^}]*)\} from ['"]react['"];?/m, (m, names) => `const { ${names.replace(/type \w+,?/g, '')} } = globalThis.__React;`)
    .replace(/from '\.\.\/data\/signs'/g, "from 'data:text/javascript,'");
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}

const { QUESTIONS } = await load('data/questions.ts');
const { THEMES } = await load('data/themes.ts');
const { CHAPTERS } = await load('data/lessons.ts');
const { SIGN_CATEGORIES } = await load('data/signs.ts');
const { AUTO_ECOLES } = await load('data/partners.ts');
const { ETAPES, NIVEAUX } = await load('data/competences.ts');
const icons = await load('icons.ts');
const w = (n, v) => writeFileSync(`${OUT}/assets/data/${n}.json`, JSON.stringify(v, null, 1));
w('questions', QUESTIONS); w('themes', THEMES); w('lessons', CHAPTERS); w('signs', SIGN_CATEGORIES);
w('auto_ecoles', AUTO_ECOLES); w('competences', { etapes: ETAPES, niveaux: NIVEAUX });
// Icônes : un SVG complet par icône.
const ICONS = icons.ICONS;
const iconSvgs = Object.fromEntries(Object.entries(ICONS).map(([k, v]) => [k, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${v.w} ${v.h}" width="${v.w}" height="${v.h}">${v.body}</svg>`]));
w('icons', iconSvgs);
// Panneaux : rendu du composant Sign en SVG statique.
const { renderToStaticMarkup } = require('react-dom/server');
const signMod = await load('components/Sign.tsx');
const SignView = signMod.SignView;
let n = 0;
for (const c of SIGN_CATEGORIES) for (const s of c.signs) {
  const svg = renderToStaticMarkup(React.createElement(SignView, { sign: s, size: 100 })).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  writeFileSync(`${OUT}/assets/signs/${s.id}.svg`, svg); n++;
}
console.log('questions', QUESTIONS.length, 'chapitres', CHAPTERS.length, 'panneaux', n, 'icônes', Object.keys(ICONS).length, 'auto-écoles', AUTO_ECOLES.length);
