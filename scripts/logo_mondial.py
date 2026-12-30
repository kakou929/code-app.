# Logo « Mondial Code » redessiné en vecteur d'après l'image fournie par l'utilisateur :
# anneau noir ouvert en bas, deux arcs, route avec ligne blanche, « MONDIAL » et « CODE ».
# Les lettres sont converties en tracés (police Outfit, licence SIL OFL).
import os, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

OUT = sys.argv[1]
FONTS = sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def texte(s, font_file, taille, cx, base, espace=0.0):
    """Tracé SVG du texte s, centré sur cx, ligne de base à base (repère du logo, 288 x 292)."""
    f = TTFont(font_file)
    gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
    k = taille / upm
    noms = [cmap[ord(c)] for c in s]
    largeurs = [f['hmtx'][n][0] * k for n in noms]
    total = sum(largeurs) + espace * (len(s) - 1)
    x = cx - total / 2
    d = []
    for n, w in zip(noms, largeurs):
        pen = SVGPathPen(gs)
        gs[n].draw(TransformPen(pen, (k, 0, 0, -k, x, base)))
        d.append(pen.getCommands())
        x += w + espace
    return ' '.join(d)

def embleme(c, fond):
    """Anneau, arcs et route, dans le repère 288 x 292. c = couleur du dessin, fond = couleur de la ligne de route."""
    return f'''<clipPath id="coupe"><rect x="0" y="0" width="288" height="212"/></clipPath>
<circle cx="144" cy="143" r="99" fill="none" stroke="{c}" stroke-width="21" clip-path="url(#coupe)"/>
<path d="M86 81 Q144.5 59 203 81" fill="none" stroke="{c}" stroke-width="8" stroke-linecap="round"/>
<path d="M62 120 Q145 95 228 120" fill="none" stroke="{c}" stroke-width="9" stroke-linecap="round"/>
<path d="M127 133 L160 133 L199 212 L88 212 Z" fill="{c}"/>
<g fill="{fond}"><rect x="141.6" y="148" width="4.8" height="10.5" rx="2.2"/><rect x="141.6" y="169" width="4.8" height="14" rx="2.2"/><rect x="141.6" y="195" width="4.8" height="17.5" rx="2.2"/></g>'''

MOT = texte('MONDIAL', os.path.join(FONTS, 'Outfit_800ExtraBold.ttf'), 41.5, 143, 248, 0.6)
CODE = texte('CODE', os.path.join(FONTS, 'Outfit_700Bold.ttf'), 19.5, 144, 279, 11.5)

def logo(c, fond_page, ligne, w, h):
    rect = f'<rect width="288" height="292" fill="{fond_page}"/>' if fond_page else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 288 292">{rect}{embleme(c, ligne)}
<path d="{MOT}" fill="{c}"/><path d="{CODE}" fill="{c}"/></svg>'''

def icone(c, fond, taille, echelle):
    """Emblème seul, centré dans un carré (sert d'icône). echelle = part du carré occupée par l'anneau."""
    # L'emblème occupe x 35..253 et y 34..212 : centre (144, 123), largeur 218.
    k = taille * echelle / 218
    tx = taille / 2 - 144 * k; ty = taille / 2 - 123 * k
    rect = f'<rect width="{taille}" height="{taille}" fill="{fond}"/>' if fond else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{taille}" height="{taille}" viewBox="0 0 {taille} {taille}">{rect}<g transform="translate({tx:.2f} {ty:.2f}) scale({k:.4f})">{embleme(c, fond or '#ffffff')}</g></svg>'''

N, B = '#111111', '#ffffff'
fichiers = {
    'mondial-code-logo-noir-transparent.svg': logo(N, None, B, 1152, 1168),
    'mondial-code-logo-noir-fond-blanc.svg': logo(N, B, B, 1152, 1168),
    'mondial-code-logo-blanc-transparent.svg': logo(B, None, '#2952FF', 1152, 1168),
    'icone-1024.svg': icone(N, B, 1024, 0.74),
    'icone-512.svg': icone(N, B, 512, 0.74),
    'android-premier-plan-432.svg': icone(N, None, 432, 0.56),
    'icone-blanc-transparent-512.svg': icone(B, None, 512, 0.9),
}
for nom, s in fichiers.items():
    open(os.path.join(OUT, nom), 'w').write(s)
print('ok', len(fichiers))
