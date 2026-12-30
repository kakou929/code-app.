# Génère tous les panneaux de l'appli Mondial Code (SVG 200×200) et leurs textes (signs.json).
# Dessins faits ici, d'après les familles officielles (convention de Vienne, reprise en Côte d'Ivoire) :
# danger (triangle rouge), intersection et priorité, interdiction (cercle rouge), fin d'interdiction,
# obligation (cercle bleu), indication (carré bleu). Les chiffres et lettres sont convertis en tracés
# (police Roboto Condensed Bold, licence Apache 2.0) pour s'afficher pareil sur tous les téléphones.
import json, sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

ROOT = sys.argv[1]
FONT = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'RobotoCondensed-Bold.ttf'))
GS = FONT.getGlyphSet()
CMAP = FONT.getBestCmap()
UPM = FONT['head'].unitsPerEm

ROUGE, BLEU, NOIR, BLANC, JAUNE, VERT, ORANGE, GRIS = '#D52B1E', '#1E5BB8', '#1B1B1B', '#FFFFFF', '#FFC20E', '#1F8F3A', '#F28C00', '#8A8F98'


def texte(t, cx, cy, h, fill=NOIR, max_w=None):
    """Texte converti en tracé, centré sur (cx, cy), hauteur des capitales h."""
    adv = 0
    glyphs = []
    for ch in t:
        g = FONT.getGlyphOrder()[0] if ord(ch) not in CMAP else CMAP[ord(ch)]
        glyphs.append((g, adv))
        adv += GS[g].width
    cap = FONT['OS/2'].sCapHeight or 1456
    s = h / cap
    w = adv * s
    if max_w and w > max_w:
        s *= max_w / w
        w = max_w
    x0 = cx - w / 2
    y0 = cy + cap * s / 2
    pen = SVGPathPen(GS)
    for g, a in glyphs:
        tp = TransformPen(pen, (s, 0, 0, -s, x0 + a * s, y0))
        GS[g].draw(tp)
    return f'<path d="{pen.getCommands()}" fill="{fill}"/>'


def svg(inner):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">{inner}</svg>'


# ——— Formes ———
def danger(p):  # triangle pointe en haut
    return svg(f'<path d="M100 10 Q106 10 109 16 L192 160 Q195 166 192 171 Q189 176 182 176 L18 176 Q11 176 8 171 Q5 166 8 160 L91 16 Q94 10 100 10 Z" fill="{ROUGE}"/>'
               f'<path d="M100 36 L170 158 L30 158 Z" fill="{BLANC}"/><g transform="translate(57 70) scale(0.86)">{p}</g>')


def cedez():
    return svg(f'<path d="M100 190 Q106 190 109 184 L192 40 Q195 34 192 29 Q189 24 182 24 L18 24 Q11 24 8 29 Q5 34 8 40 L91 184 Q94 190 100 190 Z" fill="{ROUGE}"/>'
               f'<path d="M100 164 L170 42 L30 42 Z" fill="{BLANC}"/>')


def rond_rouge(p, fond=BLANC, barre=False, croix=False):
    out = f'<circle cx="100" cy="100" r="94" fill="{ROUGE}"/><circle cx="100" cy="100" r="74" fill="{fond}"/>'
    out += f'<g transform="translate(50 50)">{p}</g>' if p else ''
    if barre:
        out += f'<path d="M48 48 L152 152" stroke="{ROUGE}" stroke-width="17"/>'
    if croix:
        out += f'<path d="M48 48 L152 152 M152 48 L48 152" stroke="{ROUGE}" stroke-width="17"/>'
    return svg(out)


def rond_bleu(p):
    return svg(f'<circle cx="100" cy="100" r="94" fill="{BLEU}"/><circle cx="100" cy="100" r="94" fill="none" stroke="{BLANC}" stroke-width="3"/><g transform="translate(50 50)">{p}</g>')


def fin(p=''):
    stripes = ''.join(f'<path d="M{40 + i * 9} {150 + i * 0} L{150 + i * 9} {40}" stroke="{GRIS}" stroke-width="3" opacity="0"/>' for i in range(0))
    out = f'<circle cx="100" cy="100" r="94" fill="{BLANC}"/><circle cx="100" cy="100" r="92" fill="none" stroke="{NOIR}" stroke-width="4"/>'
    out += f'<g opacity="0.55">{p}</g>' if p else ''
    out += f'<clipPath id="c"><circle cx="100" cy="100" r="90"/></clipPath><g clip-path="url(#c)">'
    for d in (-16, -8, 0, 8, 16):
        out += f'<path d="M{34 + d} {178 + d} L{178 + d} {34 + d}" stroke="{NOIR}" stroke-width="3.5"/>'
    out += '</g>'
    return svg(out)


def carre_bleu(p, fond=BLEU):
    return svg(f'<rect x="10" y="10" width="180" height="180" rx="18" fill="{fond}"/><rect x="16" y="16" width="168" height="168" rx="13" fill="none" stroke="{BLANC}" stroke-width="4"/>{p}')


def losange(fin_=False):
    out = (f'<path d="M100 8 L192 100 L100 192 L8 100 Z" fill="{BLANC}" stroke="{NOIR}" stroke-width="2" stroke-linejoin="round"/>'
           f'<path d="M100 38 L162 100 L100 162 L38 100 Z" fill="{JAUNE}"/>')
    if fin_:
        out += f'<path d="M58 142 L142 58" stroke="{NOIR}" stroke-width="12"/>'
    return svg(out)


def octogone():
    import math
    def pts(r):
        return ' '.join(f'{100 + r * math.cos(math.radians(22.5 + 45 * i)):.1f},{100 + r * math.sin(math.radians(22.5 + 45 * i)):.1f}' for i in range(8))
    return svg(f'<polygon points="{pts(96)}" fill="{BLANC}"/><polygon points="{pts(90)}" fill="{ROUGE}"/><polygon points="{pts(80)}" fill="none" stroke="{BLANC}" stroke-width="4"/>{texte("STOP", 100, 100, 46, BLANC, 140)}')


# ——— Pictogrammes (repère 0..100, centre 50,50) ———
K = NOIR


def fleche_haut(c=K, w=14):
    return f'<path d="M50 12 L78 44 L60 44 L60 90 L40 90 L40 44 L22 44 Z" fill="{c}"/>'


VOITURE = (f'<path d="M6 66 V54 Q6 47 13 46 L27 44 L38 31 Q41 28 46 28 H67 Q72 28 75 32 L84 44 Q94 45 94 54 V66 Z" fill="{K}"/>'
           f'<path d="M41 44 L48 34 H58 V44 Z M62 44 V34 H68 Q70 34 71 36 L77 44 Z" fill="{BLANC}"/>'
           f'<circle cx="26" cy="67" r="11" fill="{K}"/><circle cx="26" cy="67" r="5" fill="{BLANC}"/><circle cx="74" cy="67" r="11" fill="{K}"/><circle cx="74" cy="67" r="5" fill="{BLANC}"/>')


def voiture(c=K, fond=BLANC):
    return VOITURE.replace(K, '§').replace(BLANC, fond).replace('§', c)


CAMION = (f'<path d="M4 22 H62 V66 H4 Z" fill="{K}"/><path d="M65 36 H82 Q86 36 88 40 L96 54 V66 H65 Z" fill="{K}"/><path d="M70 40 H81 L87 52 H70 Z" fill="{BLANC}"/>'
          f'<circle cx="20" cy="70" r="10" fill="{K}"/><circle cx="20" cy="70" r="4.5" fill="{BLANC}"/><circle cx="80" cy="70" r="10" fill="{K}"/><circle cx="80" cy="70" r="4.5" fill="{BLANC}"/>')

MOTO = (f'<circle cx="22" cy="66" r="14" fill="none" stroke="{K}" stroke-width="6"/><circle cx="78" cy="66" r="14" fill="none" stroke="{K}" stroke-width="6"/>'
        f'<path d="M22 66 L38 46 H62 L70 54 L78 66" stroke="{K}" stroke-width="6" fill="none" stroke-linejoin="round"/><path d="M36 44 Q50 34 64 44 L58 52 H42 Z" fill="{K}"/>'
        f'<path d="M64 40 L72 30 H80" stroke="{K}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="48" cy="24" r="7" fill="{K}"/><path d="M44 32 L40 44 L54 46 L58 36 Z" fill="{K}"/>')

VELO = (f'<circle cx="24" cy="66" r="15" fill="none" stroke="{K}" stroke-width="5.5"/><circle cx="76" cy="66" r="15" fill="none" stroke="{K}" stroke-width="5.5"/>'
        f'<path d="M24 66 L40 40 H64 L76 66 M40 40 L50 66 L64 40 M50 66 H24 M36 34 H46 M62 32 L66 30 H72" stroke="{K}" stroke-width="5" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
        f'<circle cx="56" cy="16" r="6.5" fill="{K}"/><path d="M52 24 L44 40 M54 24 L64 36" stroke="{K}" stroke-width="6" stroke-linecap="round"/>')

PIETON = (f'<circle cx="54" cy="12" r="9" fill="{K}"/><path d="M50 24 Q58 23 62 30 L70 46 L80 52 L76 58 L64 52 L60 44 L57 60 L68 74 L74 92 L64 94 L58 78 L48 68 L40 94 L29 92 L38 62 L44 38 L36 44 L30 58 L22 55 L30 38 Q38 26 50 24 Z" fill="{K}"/>')

ENFANTS = (f'<circle cx="36" cy="18" r="8" fill="{K}"/><path d="M32 29 Q40 28 43 34 L48 48 L54 52 L51 57 L43 52 L41 46 L39 62 L46 72 L50 90 L42 92 L37 76 L31 68 L26 92 L17 90 L24 64 L27 42 L22 48 L18 58 L11 56 L17 42 Q23 31 32 29 Z" fill="{K}"/>'
           f'<circle cx="70" cy="34" r="7" fill="{K}"/><path d="M66 43 Q73 42 76 47 L80 58 L86 62 L83 66 L76 62 L74 58 L73 70 L79 78 L82 92 L75 93 L71 81 L67 75 L63 93 L56 92 L61 72 L63 54 L58 60 L55 67 L49 65 L55 54 Q60 45 66 43 Z" fill="{K}"/>')

VACHE = (f'<path d="M14 40 Q10 34 14 30 L20 34 Q24 30 30 32 L74 32 Q86 32 88 44 L90 56 L86 58 L84 48 L82 62 V80 H75 V64 H40 V80 H33 V62 Q28 58 26 50 L22 52 Q14 50 14 40 Z" fill="{K}"/>')

CERF = (f'<path d="M22 14 L26 26 L20 22 L22 30 L30 34 L34 26 L30 16 L36 24 L36 34 Q40 36 40 42 L72 44 Q84 46 86 56 L88 66 L84 66 L82 60 L80 70 L82 88 H75 L74 72 L66 66 H46 L42 74 L44 88 H37 L36 70 Q30 62 32 52 L24 50 Q18 48 20 40 L24 38 Q18 34 16 26 Z" fill="{K}"/>')

TRAVAILLEUR = (f'<circle cx="44" cy="18" r="9" fill="{K}"/><path d="M38 30 L56 32 L66 54 L60 56 L54 46 L52 62 L60 92 L50 94 L44 70 L38 94 L28 92 L34 60 L30 44 L22 58 L16 55 Z" fill="{K}"/>'
               f'<path d="M60 56 L82 86" stroke="{K}" stroke-width="5" stroke-linecap="round"/><path d="M76 84 L90 80 L92 92 L80 94 Z" fill="{K}"/><path d="M8 94 Q22 78 36 94 Z" fill="{K}"/>')

FEUX = (f'<rect x="32" y="4" width="36" height="92" rx="8" fill="{K}"/><circle cx="50" cy="22" r="11" fill="{ROUGE}"/><circle cx="50" cy="50" r="11" fill="{JAUNE}"/><circle cx="50" cy="78" r="11" fill="{VERT}"/>')

EXCLAMATION = f'<path d="M42 8 H58 L55 66 H45 Z" fill="{K}"/><circle cx="50" cy="84" r="9" fill="{K}"/>'


def virage(droite=True):
    p = f'<path d="M38 94 V62 Q38 40 58 34 L66 32" stroke="{K}" stroke-width="13" fill="none"/><path d="M60 12 L90 30 L62 50 Z" fill="{K}"/>'
    return p if droite else f'<g transform="translate(100 0) scale(-1 1)">{p}</g>'


def double_virage(droite=True):
    p = (f'<path d="M34 96 V80 Q34 66 48 60 Q62 54 62 42 Q62 32 52 28" stroke="{K}" stroke-width="12" fill="none"/>'
         f'<path d="M58 8 L34 22 L58 40 Z" fill="{K}"/>')
    # premier virage à droite : la route part vers la droite puis revient
    p = (f'<path d="M34 98 V86 Q34 72 50 66 Q66 60 66 48 Q66 38 56 34 Q48 30 48 24" stroke="{K}" stroke-width="12" fill="none"/><path d="M48 2 L64 28 L32 28 Z" fill="{K}"/>')
    return p if droite else f'<g transform="translate(100 0) scale(-1 1)">{p}</g>'


GLISSANT = (VOITURE.replace('M6 66', 'M10 46').replace('V54 Q6 47 13 46', 'V34 Q10 27 17 26') if False else
            f'<g transform="translate(6 -8) scale(0.88)">{VOITURE}</g>'
            f'<path d="M14 92 Q26 80 20 70 M34 94 Q46 82 40 72" stroke="{K}" stroke-width="5" fill="none" stroke-linecap="round"/>'
            f'<path d="M58 92 Q70 80 64 70 M78 94 Q90 82 84 72" stroke="{K}" stroke-width="5" fill="none" stroke-linecap="round"/>')

CASSIS = f'<path d="M4 80 Q26 80 34 64 Q42 48 50 48 Q58 48 66 64 Q74 80 96 80 Z" fill="{K}"/>'
CHAUSSEE_DEFORMEE = f'<path d="M4 82 Q14 62 24 82 Q34 62 44 82 Q54 62 64 82 Q74 62 84 82 Q90 70 96 82 Z" fill="{K}"/>'


def retrecissement(cote='deux'):
    if cote == 'deux':
        return f'<path d="M28 96 V64 L40 48 V8 M72 96 V64 L60 48 V8" stroke="{K}" stroke-width="9" fill="none" stroke-linejoin="round"/>'
    p = f'<path d="M30 96 V8 M70 96 V64 L56 48 V8" stroke="{K}" stroke-width="9" fill="none" stroke-linejoin="round"/>'
    return p if cote == 'droite' else f'<g transform="translate(100 0) scale(-1 1)">{p}</g>'


DOUBLE_SENS = f'<path d="M34 94 V36" stroke="{K}" stroke-width="11"/><path d="M18 40 L34 10 L50 40 Z" fill="{K}"/><path d="M66 6 V64" stroke="{K}" stroke-width="11"/><path d="M50 60 L66 90 L82 60 Z" fill="{K}"/>'

PIERRES = f'<path d="M6 96 L6 10 L34 96 Z" fill="{K}"/><circle cx="54" cy="42" r="8" fill="{K}"/><circle cx="70" cy="62" r="7" fill="{K}"/><circle cx="52" cy="78" r="10" fill="{K}"/><circle cx="80" cy="86" r="7" fill="{K}"/>'

DESCENTE = f'<path d="M4 50 L96 88 H4 Z" fill="{K}"/>'

PASSAGE_BARRIERE = (f'<path d="M6 46 H94 V62 H6 Z" fill="{K}"/><path d="M14 49 H26 V59 H14 Z M38 49 H50 V59 H38 Z M62 49 H74 V59 H62 Z" fill="{BLANC}"/>'
                    f'<path d="M84 46 V94 M78 94 H90" stroke="{K}" stroke-width="7"/>')

LOCOMOTIVE = (f'<path d="M8 76 V36 H34 V20 H52 V36 H76 L76 26 H86 V36 Q94 36 94 46 V76 Z" fill="{K}"/><path d="M14 42 H28 V56 H14 Z" fill="{BLANC}"/>'
              f'<circle cx="24" cy="80" r="9" fill="{K}"/><circle cx="50" cy="80" r="9" fill="{K}"/><circle cx="78" cy="80" r="9" fill="{K}"/><path d="M4 92 H96" stroke="{K}" stroke-width="4"/>')

TRAM = (f'<path d="M14 26 H86 Q92 26 92 32 V76 H8 V32 Q8 26 14 26 Z" fill="{K}"/><path d="M16 34 H40 V54 H16 Z M46 34 H54 V54 H46 Z M60 34 H84 V54 H60 Z" fill="{BLANC}"/>'
        f'<path d="M50 26 V12 M36 8 H64" stroke="{K}" stroke-width="4"/><circle cx="26" cy="80" r="6" fill="{K}"/><circle cx="74" cy="80" r="6" fill="{K}"/><path d="M4 92 H96" stroke="{K}" stroke-width="4"/>')

BUS = (f'<path d="M10 22 H90 Q94 22 94 28 V78 H6 V28 Q6 22 10 22 Z" fill="{K}"/><path d="M12 30 H30 V50 H12 Z M35 30 H53 V50 H35 Z M58 30 H76 V50 H58 Z M80 30 H88 V64 H80 Z" fill="{BLANC}"/>'
       f'<circle cx="24" cy="80" r="9" fill="{K}"/><circle cx="24" cy="80" r="4" fill="{BLANC}"/><circle cx="72" cy="80" r="9" fill="{K}"/><circle cx="72" cy="80" r="4" fill="{BLANC}"/>')

AVION = f'<path d="M50 6 Q56 6 56 16 V38 L94 58 V68 L56 58 V80 L68 88 V96 L50 91 L32 96 V88 L44 80 V58 L6 68 V58 L44 38 V16 Q44 6 50 6 Z" fill="{K}"/>'

VENT = (f'<path d="M24 14 V96" stroke="{K}" stroke-width="6"/><path d="M27 16 L88 26 L88 42 L27 50 Z" fill="{K}"/>'
        f'<path d="M44 21 V46 M60 24 V44 M74 26 V42" stroke="{BLANC}" stroke-width="5"/>')

BERGE = (f'<path d="M4 54 H66 V64 H4 Z" fill="{K}"/><g transform="translate(12 18) scale(0.5)">{VOITURE}</g>'
         f'<path d="M4 76 Q13 69 22 76 T40 76 T58 76 T76 76 T94 76 M4 90 Q13 83 22 90 T40 90 T58 90 T76 90 T94 90" stroke="{K}" stroke-width="5" fill="none"/>')

PONT_MOBILE = f'<path d="M2 66 H38 L64 30" stroke="{K}" stroke-width="11" fill="none"/><path d="M60 66 H98" stroke="{K}" stroke-width="11"/><path d="M14 66 V84 M86 66 V84" stroke="{K}" stroke-width="8"/><path d="M2 92 Q11 85 20 92 T38 92 T56 92 T74 92 T92 92" stroke="{K}" stroke-width="5" fill="none"/>'

GIRATOIRE_DANGER_OLD = (f'<g fill="{K}"><path d="M50 10 L64 28 H55 V34 A17 17 0 0 1 66 50 H72 V41 L90 55 L72 69 V60 H62 A17 17 0 0 1 44 66 V72 H53 L39 90 L25 72 H34 V62 A17 17 0 0 1 30 40 H24 V49 L6 35 L24 21 V30 H40 A17 17 0 0 1 45 28 V28 H36 Z"/></g>'
                    f'<circle cx="48" cy="48" r="8" fill="{BLANC}"/>')

INTERSECTION = f'<path d="M42 96 V58 H6 V42 H42 V6 H58 V42 H94 V58 H58 V96 Z" fill="{K}"/>'
INTERSECTION_PRIO = f'<path d="M40 96 V4 H60 V96 Z" fill="{K}"/><path d="M8 50 H92" stroke="{K}" stroke-width="10"/>'


# Flèches d'obligation (blanches)
W = BLANC
def fl_tout_droit():
    return f'<path d="M50 2 L86 42 L62 42 L62 98 L38 98 L38 42 L14 42 Z" fill="{W}"/>'


def fl_droite():
    return f'<path d="M92 50 L58 80 L58 60 L8 60 L8 40 L58 40 L58 20 Z" fill="{W}"/>'


def fl_tourner_droite():
    return f'<path d="M30 98 V50 Q30 32 48 32 H58 V12 L94 41 L58 70 V50 H50 V98 Z" fill="{W}"/>'


def fl_tout_droit_droite():
    return (f'<path d="M30 96 V40 H18 L38 10 L58 40 H46 V96 Z" fill="{W}"/>'
            f'<path d="M46 80 V66 Q46 56 56 56 H66 V44 L92 62 L66 80 V70 H58 V80 Z" fill="{W}"/>')


def fl_contournement_droite():
    return f'<path d="M14 14 L72 72 L72 50 L88 50 L88 88 L50 88 L50 72 L72 72" fill="none"/><path d="M14 26 L26 14 L70 58 L70 40 L86 40 L86 86 L40 86 L40 70 L58 70 Z" fill="{W}"/>'


def miroir(p):
    return f'<g transform="translate(100 0) scale(-1 1)">{p}</g>'


def giratoire_oblig(c=None):
    # Trois flèches qui tournent dans le sens inverse des aiguilles d'une montre (on roule à droite).
    import math
    c = c or W
    R, ep = 33, 12
    out = ''
    for k in range(3):
        a0 = math.radians(-20 + 120 * k)          # départ de l'arc
        a1 = a0 - math.radians(68)                # fin (sens inverse des aiguilles, repère écran)
        x0, y0 = 50 + R * math.cos(a0), 50 + R * math.sin(a0)
        x1, y1 = 50 + R * math.cos(a1), 50 + R * math.sin(a1)
        out += f'<path d="M{x0:.1f} {y0:.1f} A{R} {R} 0 0 0 {x1:.1f} {y1:.1f}" stroke="{c}" stroke-width="{ep}" fill="none"/>'
        # pointe tangente à l'arc
        tx, ty = math.sin(a1), -math.cos(a1)       # tangente dans le sens du mouvement
        nx, ny = math.cos(a1), math.sin(a1)
        L, Wd = 20, 13
        px, py = x1 + tx * L, y1 + ty * L
        b1 = (x1 + nx * Wd, y1 + ny * Wd); b2 = (x1 - nx * Wd, y1 - ny * Wd)
        out += f'<path d="M{px:.1f} {py:.1f} L{b1[0]:.1f} {b1[1]:.1f} L{b2[0]:.1f} {b2[1]:.1f} Z" fill="{c}"/>'
    return out


def fl_demi_tour(c=K):
    return f'<path d="M30 96 V40 Q30 14 52 14 Q74 14 74 40 V58" stroke="{c}" stroke-width="12" fill="none"/><path d="M58 54 L74 82 L90 54 Z" fill="{c}"/>'


def fl_tourner_gauche(c=K):
    return f'<path d="M60 96 V50 Q60 36 46 36 H36" stroke="{c}" stroke-width="13" fill="none"/><path d="M40 16 L10 36 L40 56 Z" fill="{c}"/>'


KLAXON = (f'<path d="M14 40 H34 L66 18 V82 L34 60 H14 Z" fill="{K}"/><path d="M74 34 Q84 50 74 66 M82 26 Q96 50 82 74" stroke="{K}" stroke-width="5" fill="none" stroke-linecap="round"/>')

DEPASSEMENT = (f'<g transform="translate(2 22) scale(0.46)">{voiture(ROUGE)}</g>'
               f'<g transform="translate(52 22) scale(0.46)">{VOITURE}</g>')
DEPASSEMENT = (f'<g transform="translate(-6 22) scale(0.56)">{VOITURE.replace(K, ROUGE)}</g>'
               f'<g transform="translate(50 22) scale(0.56)">{VOITURE}</g>')
DEPASSEMENT_CAMION = (f'<g transform="translate(-6 22) scale(0.56)">{CAMION.replace(K, ROUGE)}</g>'
                      f'<g transform="translate(50 22) scale(0.56)">{VOITURE}</g>')

P_LETTRE = lambda c=W: texte('P', 100, 100, 100, c)
H_LETTRE = texte('H', 100, 100, 96, BLEU)


def cartouche_blanc(inner):
    return f'<rect x="44" y="44" width="112" height="112" rx="10" fill="{BLANC}"/>{inner}'


def plaque(texte_haut, couleur_fond=BLANC, barre=False):
    pass


SIGNS = []
FAMILLES = {}


def ajoute(groupe, id_, nom, contenu, sens, faire, forme):
    os.makedirs(f'{ROOT}/assets/signs', exist_ok=True)
    open(f'{ROOT}/assets/signs/{id_}.svg', 'w').write(contenu)
    FAMILLES.setdefault(groupe, []).append({'id': id_, 'nom': nom, 'forme': forme, 'picto': id_, 'texte': sens, 'faire': faire})


def D(id_, nom, p, sens, faire):
    ajoute('danger', id_, nom, danger(p), sens, faire, 'danger')


# ——— 1. Danger ———
D('virage-droite', 'Virage à droite', virage(True), 'La route tourne à droite. Le virage peut cacher ce qui arrive.', 'Je ralentis avant le virage et je reste bien à droite.')
D('virage-gauche', 'Virage à gauche', virage(False), 'La route tourne à gauche. On voit mal ce qui arrive en face.', 'Je ralentis avant le virage et je ne coupe pas la ligne du milieu.')
D('double-virage-droite', 'Virages, le premier à droite', double_virage(True), 'Plusieurs virages se suivent. Le premier tourne à droite.', 'Je ralentis avant le premier virage et je garde une vitesse basse jusqu’au dernier.')
D('double-virage-gauche', 'Virages, le premier à gauche', double_virage(False), 'Plusieurs virages se suivent. Le premier tourne à gauche.', 'Je ralentis avant le premier virage et je reste à droite.')
D('chaussee-deformee', 'Chaussée déformée', CHAUSSEE_DEFORMEE, 'La route est abîmée : trous, bosses ou vagues.', 'Je ralentis pour garder le contrôle du véhicule.')
D('dos-ane', 'Cassis ou dos-d’âne', CASSIS, 'Il y a une bosse sur la route (dos-d’âne) ou un creux (cassis).', 'Je ralentis beaucoup avant de passer dessus.')
D('glissant', 'Chaussée glissante', GLISSANT, 'La route peut glisser, surtout quand il pleut ou s’il y a de l’huile.', 'Je ralentis, je freine doucement et je tourne le volant sans geste brusque.')
D('retrecissement', 'Chaussée rétrécie', retrecissement('deux'), 'La route devient plus étroite des deux côtés.', 'Je ralentis et je laisse passer celui qui arrive en face si la place manque.')
D('retrecissement-droite', 'Chaussée rétrécie par la droite', retrecissement('droite'), 'La route devient plus étroite sur ma droite.', 'Je ralentis et je me décale un peu sans gêner ceux d’en face.')
D('retrecissement-gauche', 'Chaussée rétrécie par la gauche', retrecissement('gauche'), 'La route devient plus étroite sur ma gauche.', 'Je reste bien à droite et je ralentis.')
D('descente', 'Descente dangereuse', DESCENTE + texte('10%', 62, 58, 18, K), 'La route descend fort. Le chiffre donne la pente.', 'Je ralentis et je passe une vitesse plus basse pour freiner avec le moteur.')
D('chute-pierres', 'Chute de pierres', PIERRES, 'Des pierres peuvent tomber ou être sur la route.', 'Je ralentis et je regarde loin devant.')
D('pietons', 'Passage pour piétons', PIETON, 'Un passage pour piétons arrive.', 'Je ralentis et je m’arrête pour laisser traverser les piétons.')
D('enfants', 'Enfants', ENFANTS, 'Une école ou un lieu avec des enfants est proche.', 'Je roule très doucement : un enfant peut traverser sans regarder.')
D('cyclistes', 'Cyclistes', VELO, 'Des cyclistes peuvent arriver sur la route.', 'Je ralentis et je laisse au moins 1 mètre quand je dépasse un cycliste.')
D('animaux', 'Animaux domestiques', VACHE, 'Des animaux de ferme (bœufs, moutons, chèvres) peuvent traverser.', 'Je ralentis et je suis prêt à m’arrêter. Je ne klaxonne pas fort près d’eux.')
D('animaux-sauvages', 'Animaux sauvages', CERF, 'Des animaux sauvages peuvent traverser, surtout le soir et la nuit.', 'Je ralentis et je regarde bien les bords de la route.')
D('travaux', 'Travaux', TRAVAILLEUR, 'Des travaux sont en cours. Des ouvriers ou des engins peuvent être sur la route.', 'Je ralentis fortement et je suis les panneaux et les ouvriers.')
D('feux', 'Feux tricolores', FEUX, 'Des feux rouge, orange et vert arrivent.', 'Je ralentis pour pouvoir m’arrêter si le feu passe au rouge.')
D('autres-dangers', 'Autres dangers', EXCLAMATION, 'Il y a un danger que le dessin ne précise pas. Un petit panneau en dessous peut l’expliquer.', 'Je ralentis et je reste prêt à m’arrêter.')
D('priorite-droite', 'Intersection : priorité à droite', INTERSECTION, 'Un croisement arrive. Ceux qui viennent de ma droite passent avant moi.', 'Je ralentis et je laisse passer les véhicules qui arrivent par la droite.')
D('rond-point-danger', 'Carrefour à sens giratoire', f'<g transform="translate(8 10) scale(0.84)">{giratoire_oblig(K)}</g>', 'Un rond-point arrive.', 'Je ralentis et je laisse passer ceux qui tournent déjà dans le rond-point.')
D('double-sens', 'Circulation dans les deux sens', DOUBLE_SENS, 'Après une route à sens unique, les voitures roulent de nouveau dans les deux sens.', 'Je reste bien à droite : des véhicules arrivent en face.')
D('passage-niveau-barrieres', 'Passage à niveau avec barrières', PASSAGE_BARRIERE, 'Une voie ferrée croise la route, avec des barrières.', 'Je ne m’engage jamais quand les barrières descendent ou que le feu rouge clignote.')
D('passage-niveau-sans', 'Passage à niveau sans barrière', LOCOMOTIVE, 'Une voie ferrée croise la route, sans barrière.', 'Je ralentis, je regarde des deux côtés et j’écoute. Le train passe toujours en premier.')
D('traversee-tram', 'Traversée de tramway', TRAM, 'Un tramway peut couper la route.', 'Je le laisse passer : il ne peut pas s’arrêter vite.')
D('traversee-bus', 'Débouché de bus', BUS, 'Des bus peuvent sortir et couper la route.', 'Je ralentis et je les laisse passer.')
D('berge', 'Débouché sur un quai ou une berge', BERGE, 'La route arrive au bord de l’eau (quai, berge, bac).', 'Je ralentis et je suis prêt à m’arrêter.')
D('pont-mobile', 'Pont mobile', PONT_MOBILE, 'Un pont peut se lever pour laisser passer les bateaux.', 'Je ralentis et je m’arrête si le pont se lève.')
D('avions', 'Passage d’avions à basse altitude', AVION, 'Des avions passent très bas, près d’un aéroport.', 'Je ne freine pas brusquement si le bruit me surprend.')
D('vent-lateral', 'Vent latéral', VENT, 'Un vent fort peut souffler sur le côté et pousser le véhicule.', 'Je tiens bien le volant et je ralentis.')

# ——— 2. Intersection et priorité ———
ajoute('priorite', 'cedez', 'Cédez le passage', cedez(), 'Au croisement, les autres passent avant moi.', 'Je ralentis, je regarde et je laisse passer. Je m’arrête seulement si quelqu’un arrive.', 'cedez')
ajoute('priorite', 'stop', 'Arrêt obligatoire (STOP)', octogone(), 'Je dois m’arrêter complètement avant le croisement.', 'Je m’arrête à la ligne blanche, même si personne ne vient. Je repars quand la voie est libre.', 'stop')
ajoute('priorite', 'route-prioritaire', 'Route prioritaire', losange(), 'Je suis sur une route prioritaire : aux croisements, je passe avant les autres.', 'Je reste prudent : un autre conducteur peut ne pas respecter ma priorité.', 'losange')
ajoute('priorite', 'fin-prioritaire', 'Fin de route prioritaire', losange(True), 'Ma route n’est plus prioritaire.', 'Aux prochains croisements, je laisse passer ceux qui viennent de droite, sauf panneau contraire.', 'losange')
ajoute('priorite', 'intersection-prioritaire', 'Croisement avec une route non prioritaire', danger(INTERSECTION_PRIO), 'Au prochain croisement, je suis prioritaire sur la route qui coupe la mienne.', 'Je passe en premier mais je surveille ceux qui arrivent sur les côtés.', 'danger')
ajoute('priorite', 'priorite-sens-inverse', 'Priorité aux véhicules d’en face', rond_rouge(f'<path d="M30 96 V40" stroke="{ROUGE}" stroke-width="11"/><path d="M16 44 L30 14 L44 44 Z" fill="{ROUGE}"/><path d="M70 4 V60" stroke="{K}" stroke-width="11"/><path d="M56 56 L70 86 L84 56 Z" fill="{K}"/>'),
       'Le passage est étroit : ceux qui arrivent en face passent avant moi.', 'Je m’arrête et j’attends que le passage soit libre.', 'interdiction')
ajoute('priorite', 'priorite-sur-sens-inverse', 'Priorité sur les véhicules d’en face', carre_bleu(f'<path d="M78 156 V84" stroke="{W}" stroke-width="16"/><path d="M58 90 L78 50 L98 90 Z" fill="{W}"/><path d="M124 44 V116" stroke="{ROUGE}" stroke-width="16"/><path d="M104 110 L124 150 L144 110 Z" fill="{ROUGE}"/>'),
       'Dans ce passage étroit, je passe avant ceux qui arrivent en face.', 'Je passe, mais doucement et en restant attentif.', 'indication')

# ——— 3. Interdiction ———
def I(id_, nom, contenu, sens, faire):
    ajoute('interdiction', id_, nom, contenu, sens, faire, 'interdiction')


def vitesse(n):
    return rond_rouge('') .replace('</svg>', texte(str(n), 100, 100, 64, K, 112) + '</svg>')


I('sens-interdit', 'Sens interdit', svg(f'<circle cx="100" cy="100" r="94" fill="{ROUGE}"/><rect x="36" y="86" width="128" height="28" rx="3" fill="{BLANC}"/>'), 'Je n’ai pas le droit d’entrer dans cette rue : les voitures viennent en sens contraire.', 'Je n’entre pas et je prends une autre rue.')
I('interdit-circulation', 'Interdit à tous les véhicules', rond_rouge(''), 'Aucun véhicule n’a le droit de passer, dans les deux sens.', 'Je ne passe pas avec mon véhicule.')
I('interdit-voitures', 'Interdit aux voitures', rond_rouge(f'<g transform="translate(0 8)">{VOITURE}</g>'), 'Les voitures n’ont pas le droit de passer.', 'Avec une voiture, je prends un autre chemin.')
I('interdit-camions', 'Interdit aux camions', rond_rouge(f'<g transform="translate(0 6)">{CAMION}</g>'), 'Les camions et véhicules de marchandises lourds n’ont pas le droit de passer.', 'Avec un camion, je prends un autre chemin.')
I('interdit-motos', 'Interdit aux motos', rond_rouge(f'<g transform="translate(0 6)">{MOTO}</g>'), 'Les motos n’ont pas le droit de passer.', 'À moto, je prends un autre chemin.')
I('interdit-cycles', 'Interdit aux vélos', rond_rouge(f'<g transform="translate(0 4)">{VELO}</g>'), 'Les vélos n’ont pas le droit de passer.', 'À vélo, je prends un autre chemin.')
I('interdit-pietons', 'Interdit aux piétons', rond_rouge(f'<g transform="translate(8 2) scale(0.86)">{PIETON}</g>'), 'Les piétons n’ont pas le droit de passer à pied ici.', 'À pied, je prends un autre passage.')
I('tourner-gauche', 'Interdiction de tourner à gauche', rond_rouge(fl_tourner_gauche(), barre=True), 'Au prochain croisement, je n’ai pas le droit de tourner à gauche.', 'Je continue tout droit ou je tourne à droite.')
I('tourner-droite', 'Interdiction de tourner à droite', rond_rouge(miroir(fl_tourner_gauche()), barre=True), 'Au prochain croisement, je n’ai pas le droit de tourner à droite.', 'Je continue tout droit ou je tourne à gauche.')
I('demi-tour', 'Demi-tour interdit', rond_rouge(fl_demi_tour(), barre=True), 'Je n’ai pas le droit de faire demi-tour ici.', 'Je continue et je fais demi-tour plus loin, là où c’est permis.')
I('depassement-interdit', 'Dépassement interdit', rond_rouge(DEPASSEMENT), 'Je n’ai pas le droit de dépasser les voitures (les deux-roues, si).', 'Je reste derrière le véhicule devant moi jusqu’au panneau de fin.')
I('depassement-camions-interdit', 'Dépassement interdit aux camions', rond_rouge(DEPASSEMENT_CAMION), 'Les camions de plus de 3,5 tonnes n’ont pas le droit de dépasser.', 'En camion, je reste derrière jusqu’au panneau de fin.')
for n in (30, 50, 70, 90, 110):
    I(f'vitesse-{n}', f'Vitesse limitée à {n} km/h', vitesse(n), f'Je n’ai pas le droit de rouler à plus de {n} km/h.', 'Je regarde mon compteur et je ralentis si besoin. Moins vite, c’est permis.')
I('klaxon', 'Klaxon interdit', rond_rouge(KLAXON, barre=True), 'Je n’ai pas le droit de klaxonner ici (près d’un hôpital par exemple).', 'Je klaxonne seulement pour éviter un accident.')
I('poids-limite', 'Poids limité', rond_rouge('').replace('</svg>', texte('5,5t', 100, 100, 50, K, 112) + '</svg>'), 'Les véhicules qui pèsent plus que le chiffre (ici 5,5 tonnes) n’ont pas le droit de passer.', 'Si mon véhicule est plus lourd, je prends un autre chemin.')
I('hauteur-limitee', 'Hauteur limitée', rond_rouge(f'<path d="M50 4 L38 18 H62 Z M50 96 L38 82 H62 Z" fill="{K}"/>').replace('</svg>', texte('3,5m', 100, 100, 40, K, 108) + '</svg>'), 'Les véhicules plus hauts que le chiffre (ici 3,5 mètres) ne passent pas : un pont ou un toit est bas.', 'Si mon véhicule est plus haut, je fais demi-tour avant.')
I('largeur-limitee', 'Largeur limitée', rond_rouge(f'<path d="M0 50 L14 38 V62 Z M100 50 L86 38 V62 Z" fill="{K}"/>').replace('</svg>', texte('2 m', 100, 100, 40, K, 64) + '</svg>'), 'Les véhicules plus larges que le chiffre (ici 2 mètres) ne passent pas.', 'Si mon véhicule est plus large, je prends un autre chemin.')
I('stationnement-interdit', 'Stationnement interdit', rond_rouge('', fond=BLEU, barre=True), 'Je n’ai pas le droit de garer mon véhicule ici. Je peux m’arrêter un court instant (déposer quelqu’un).', 'Je ne laisse pas mon véhicule et je vais me garer ailleurs.')
I('arret-interdit', 'Arrêt et stationnement interdits', rond_rouge('', fond=BLEU, croix=True), 'Je n’ai pas le droit de m’arrêter ici, même un instant.', 'Je continue sans m’arrêter.')
I('douane', 'Douane : arrêt obligatoire', rond_rouge('').replace('</svg>', f'<rect x="30" y="86" width="140" height="28" fill="{ROUGE}"/>' + texte('DOUANE', 100, 100, 18, BLANC, 120) + '</svg>'), 'Un poste de douane arrive.', 'Je m’arrête au poste et je présente mes papiers si on me le demande.')
I('police', 'Arrêt au poste de police', rond_rouge('').replace('</svg>', f'<rect x="30" y="86" width="140" height="28" fill="{ROUGE}"/>' + texte('POLICE', 100, 100, 18, BLANC, 120) + '</svg>'), 'Un poste de contrôle (police ou gendarmerie) arrive.', 'Je ralentis, je m’arrête et je suis les gestes des agents.')

# ——— 4. Fin d'interdiction ———
def F(id_, nom, p, sens, faire):
    ajoute('fin', id_, nom, fin(p), sens, faire, 'fin')


F('fin-50', 'Fin de la limitation à 50 km/h', texte('50', 100, 100, 64, K, 112), 'La limite de 50 km/h s’arrête ici.', 'Je reprends la vitesse normale de la route, sans jamais dépasser le maximum permis.')
F('fin-depassement', 'Fin de l’interdiction de dépasser', f'<g transform="translate(50 50)">{DEPASSEMENT.replace(ROUGE, K)}</g>', 'J’ai de nouveau le droit de dépasser.', 'Je dépasse seulement si je vois bien et que la voie est libre.')
F('fin-tout', 'Fin de toutes les interdictions', '', 'Toutes les interdictions signalées avant (vitesse, dépassement) s’arrêtent.', 'Je reprends les règles normales de la route.')

# ——— 5. Obligation ———
def O(id_, nom, p, sens, faire):
    ajoute('obligation', id_, nom, rond_bleu(p), sens, faire, 'obligation')


O('obligation-tout-droit', 'Obligation d’aller tout droit', fl_tout_droit(), 'Au prochain croisement, je dois aller tout droit.', 'Je ne tourne ni à gauche ni à droite.')
O('obligation-droite', 'Obligation de tourner à droite', fl_tourner_droite(), 'Au prochain croisement, je dois tourner à droite.', 'Je me place à droite et je tourne à droite.')
O('obligation-gauche', 'Obligation de tourner à gauche', miroir(fl_tourner_droite()), 'Au prochain croisement, je dois tourner à gauche.', 'Je me place à gauche de ma voie et je tourne à gauche.')
O('tout-droit-ou-droite', 'Tout droit ou à droite', fl_tout_droit_droite(), 'Je peux aller tout droit ou tourner à droite. Pas à gauche.', 'Je choisis l’une des deux directions.')
O('tout-droit-ou-gauche', 'Tout droit ou à gauche', miroir(fl_tout_droit_droite()), 'Je peux aller tout droit ou tourner à gauche. Pas à droite.', 'Je choisis l’une des deux directions.')
O('contournement', 'Contournement par la droite', f'<path d="M24 12 L12 24 L56 68 L40 68 L40 84 L84 84 L84 40 L68 40 L68 56 Z" fill="{W}"/>', 'Je dois passer à droite de l’obstacle (îlot, travaux).', 'Je contourne l’obstacle par la droite.')
O('contournement-gauche', 'Contournement par la gauche', miroir(f'<path d="M24 12 L12 24 L56 68 L40 68 L40 84 L84 84 L84 40 L68 40 L68 56 Z" fill="{W}"/>'), 'Je dois passer à gauche de l’obstacle.', 'Je contourne l’obstacle par la gauche.')
O('giratoire', 'Sens giratoire obligatoire', giratoire_oblig(), 'Je dois tourner autour du rond-point dans le sens des flèches.', 'Je tourne en laissant le centre du rond-point à ma gauche.')
O('piste-cyclable', 'Piste cyclable obligatoire', VELO.replace(K, W), 'Cette voie est réservée aux vélos. Les cyclistes doivent l’utiliser.', 'En voiture ou à moto, je ne roule pas dessus.')
O('chemin-pietons', 'Chemin pour piétons', f'<g transform="translate(14 4) scale(0.72)">{PIETON.replace(K, W)}</g>', 'Ce chemin est réservé aux piétons.', 'Avec un véhicule, je ne l’emprunte pas.')
O('vitesse-minimale', 'Vitesse minimale obligatoire', texte('30', 50, 50, 50, W, 70), 'Je dois rouler au moins à 30 km/h, si la route le permet.', 'Je ne roule pas trop lentement pour ne pas gêner.')
O('feux-allumes', 'Feux de croisement obligatoires', f'<path d="M14 30 Q50 18 50 50 Q50 82 14 70 Z" fill="{W}"/><path d="M58 30 L92 24 M58 42 L92 38 M58 54 L92 52 M58 66 L92 66" stroke="{W}" stroke-width="6" stroke-linecap="round"/>', 'Je dois allumer mes feux de croisement (par exemple dans un tunnel).', 'J’allume mes feux de croisement, même de jour.')

# ——— 6. Indication ———
def N(id_, nom, contenu, sens, faire):
    ajoute('indication', id_, nom, contenu, sens, faire, 'indication')


N('parking', 'Parking', carre_bleu(P_LETTRE()), 'Un lieu pour garer les véhicules.', 'Je peux m’y garer en respectant les places.')
N('sens-unique', 'Sens unique', carre_bleu(f'<path d="M100 32 L146 82 L118 82 L118 168 L82 168 L82 82 L54 82 Z" fill="{W}"/>'), 'Tous les véhicules roulent dans le même sens dans cette rue.', 'J’entre dans le sens de la flèche. Aucun véhicule ne vient en face.')
N('impasse', 'Impasse', carre_bleu(f'<rect x="84" y="80" width="32" height="88" fill="{W}"/><rect x="46" y="44" width="108" height="36" fill="{ROUGE}"/>'), 'La route est sans issue : elle s’arrête plus loin.', 'Je n’y entre que si je vais là-bas. Il faudra faire demi-tour.')
N('passage-pieton-ind', 'Passage pour piétons', svg(f'<rect x="10" y="10" width="180" height="180" rx="18" fill="{BLEU}"/><path d="M100 26 L174 160 L26 160 Z" fill="{BLANC}"/><g transform="translate(62 78) scale(0.62)">{PIETON}</g><path d="M40 168 H160" stroke="{BLANC}" stroke-width="6" stroke-dasharray="12 8"/>'), 'Un passage pour piétons est ici.', 'Je laisse traverser les piétons qui sont engagés ou qui attendent.')
N('hopital', 'Hôpital', carre_bleu(cartouche_blanc(H_LETTRE)), 'Un hôpital est proche.', 'Je roule calmement, je ne klaxonne pas et je laisse passer les ambulances.')
N('arret-bus', 'Arrêt de bus', carre_bleu(cartouche_blanc(f'<g transform="translate(58 60) scale(0.84)">{BUS}</g>')), 'Les bus s’arrêtent ici pour prendre des passagers.', 'Je ne me gare pas sur l’arrêt et je fais attention aux piétons.')
N('station-service', 'Station-service', carre_bleu(cartouche_blanc(f'<path d="M66 66 H110 V146 H66 Z" fill="{K}"/><path d="M74 74 H102 V96 H74 Z" fill="{BLANC}"/><path d="M110 86 H122 Q130 86 130 94 V128 Q130 136 136 136 Q142 136 142 128 V96 L132 84" stroke="{K}" stroke-width="6" fill="none"/>')), 'Une station où l’on peut acheter du carburant.', 'Je ralentis et je mets mon clignotant avant d’y entrer.')
N('poste-secours', 'Poste de secours', carre_bleu(cartouche_blanc(f'<path d="M88 60 H112 V88 H140 V112 H112 V140 H88 V112 H60 V88 H88 Z" fill="{ROUGE}"/>')), 'On peut trouver des premiers secours ici.', 'J’y vais en cas de blessé ou de malaise.')
N('telephone', 'Téléphone d’urgence', carre_bleu(cartouche_blanc(f'<path d="M70 70 Q66 74 68 84 Q78 118 112 132 Q122 136 128 130 L136 120 L118 108 L110 116 Q94 108 84 92 L92 84 L80 64 Z" fill="{K}"/>')), 'Un téléphone pour appeler les secours.', 'J’appelle les secours en cas d’accident ou de panne.')
N('ralentisseur', 'Ralentisseur', carre_bleu(f'<path d="M100 26 L174 160 L26 160 Z" fill="{BLANC}"/><path d="M50 150 Q76 150 84 132 Q92 116 100 116 Q108 116 116 132 Q124 150 150 150 Z" fill="{K}"/>'), 'Un ralentisseur (dos-d’âne) est sur la route.', 'Je ralentis beaucoup avant de passer.')
N('voie-bus', 'Voie réservée aux bus', carre_bleu(texte('BUS', 100, 112, 44, W, 120) + f'<path d="M100 30 L118 54 H82 Z" fill="{W}"/>'), 'Cette voie est réservée aux bus.', 'Avec une voiture, je ne roule pas dessus.')
N('autoroute', 'Début d’autoroute', carre_bleu(f'<path d="M58 168 L86 60 H114 L142 168 Z" fill="{W}"/><path d="M100 70 V96 M100 110 V136 M100 150 V164" stroke="{BLEU}" stroke-width="8"/><path d="M40 52 H160" stroke="{W}" stroke-width="10"/><path d="M60 52 V40 M140 52 V40" stroke="{W}" stroke-width="8"/>', fond=VERT), 'Une autoroute commence. Les piétons, vélos et cyclomoteurs y sont interdits.', 'Je roule à droite, je dépasse par la gauche et je ne m’arrête jamais sur la chaussée.')
N('fin-autoroute', 'Fin d’autoroute', carre_bleu(f'<path d="M58 168 L86 60 H114 L142 168 Z" fill="{W}"/><path d="M100 70 V96 M100 110 V136 M100 150 V164" stroke="{VERT}" stroke-width="8"/><path d="M40 52 H160" stroke="{W}" stroke-width="10"/><path d="M42 172 L162 36" stroke="{ROUGE}" stroke-width="14"/>', fond=VERT), 'L’autoroute se termine.', 'Je ralentis et je reprends les règles d’une route normale.')
N('agglomeration', 'Entrée d’agglomération', svg(f'<rect x="6" y="46" width="188" height="108" rx="8" fill="{BLANC}"/><rect x="12" y="52" width="176" height="96" rx="5" fill="none" stroke="{ROUGE}" stroke-width="8"/>' + texte('ABIDJAN', 100, 100, 30, K, 150)), 'J’entre dans une ville ou un village.', 'Je ralentis à la vitesse permise en ville et je fais attention aux piétons.')
N('fin-agglomeration', 'Sortie d’agglomération', svg(f'<rect x="6" y="46" width="188" height="108" rx="8" fill="{BLANC}"/><rect x="12" y="52" width="176" height="96" rx="5" fill="none" stroke="{ROUGE}" stroke-width="8"/>' + texte('ABIDJAN', 100, 100, 30, K, 150) + f'<path d="M18 146 L182 54" stroke="{ROUGE}" stroke-width="9"/>'), 'Je sors de la ville ou du village.', 'Je peux reprendre la vitesse permise hors de la ville, si les panneaux le permettent.')


GROUPES = [
    ('danger', 'Danger', 'Triangle à bord rouge : un danger arrive. Il prévient environ 150 m avant en rase campagne et 50 m avant en ville. Je ralentis.'),
    ('priorite', 'Intersection et priorité', 'Ces panneaux disent qui passe en premier aux croisements et dans les passages étroits.'),
    ('interdiction', 'Interdiction', 'Cercle rouge : quelque chose est interdit à partir du panneau.'),
    ('fin', 'Fin d’interdiction', 'Cercle blanc barré de noir : l’interdiction s’arrête ici.'),
    ('obligation', 'Obligation', 'Cercle bleu : je dois faire ce que montre le dessin.'),
    ('indication', 'Indication', 'Carré ou rectangle : une information utile (parking, hôpital, sens unique…).'),
]
out = []
for gid, titre, aide in GROUPES:
    out.append({'id': gid, 'titre': titre, 'aide': aide, 'signs': FAMILLES[gid],
                'source': 'Dessins Mondial Code d’après les familles officielles de panneaux (convention de Vienne, appliquée en Côte d’Ivoire, décret n° 2016-864, art. 50).'})
json.dump(out, open(f'{ROOT}/assets/data/signs.json', 'w'), ensure_ascii=False, indent=1)
print(sum(len(g['signs']) for g in out), 'panneaux')
