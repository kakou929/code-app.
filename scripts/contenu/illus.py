#!/usr/bin/env python3
"""Illustrations de Mondial Code : scènes plates 320 x 200, dessinées ici (aucune image tierce).

Usage : python3 -I illus.py ROOT   (ROOT contient assets/signs ; écrit assets/illus/*.svg)
"""
import os
import re
import sys

ROOT = sys.argv[1]
OUT = os.path.join(ROOT, 'assets', 'illus')
os.makedirs(OUT, exist_ok=True)

BLEU, BLEU2, CITRON, JAUNE, ENCRE = '#2952FF', '#5B7BFF', '#C6F24E', '#FFC83D', '#0B1233'
CIEL, CIEL2, ROUGE, VERT, ORANGE, PEAU, PEAU2 = '#DCE6FF', '#EEF3FF', '#E5484D', '#2FBF71', '#FF8A3D', '#8D5A3B', '#6B4229'
GRIS, GRIS2, ROUTE, BLANC = '#C9D1E6', '#E7ECF7', '#4A5168', '#FFFFFF'


def signe(nom, x, y, taille):
    """Panneau officiel déjà dessiné (assets/signs), posé en (x, y) à la taille donnée."""
    s = open(os.path.join(ROOT, 'assets', 'signs', nom + '.svg')).read()
    inner = re.sub(r'^<svg[^>]*>', '', s).replace('</svg>', '')
    k = taille / 200
    return f'<g transform="translate({x} {y}) scale({k:.4f})">{inner}</g>'


def poteau(nom, x, sol, taille=46, haut=70):
    return (f'<rect x="{x - 2.5}" y="{sol - haut}" width="5" height="{haut}" rx="2" fill="#8A93AD"/>'
            + signe(nom, x - taille / 2, sol - haut - taille + 6, taille))


def fond(c1=CIEL2, c2=CIEL, sol=None, sol_c='#CFE9B9'):
    g = (f'<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{c1}"/>'
         f'<stop offset="1" stop-color="{c2}"/></linearGradient></defs><rect width="320" height="200" fill="url(#ciel)"/>')
    if sol is not None:
        g += f'<rect y="{sol}" width="320" height="{200 - sol}" fill="{sol_c}"/>'
    return g


def nuage(x, y, k=1.0):
    return (f'<g transform="translate({x} {y}) scale({k})" fill="#FFFFFF" opacity="0.95">'
            '<ellipse cx="0" cy="8" rx="22" ry="9"/><circle cx="-8" cy="2" r="9"/><circle cx="7" cy="-1" r="12"/></g>')


def soleil(x, y, r=16):
    return f'<circle cx="{x}" cy="{y}" r="{r + 7}" fill="{JAUNE}" opacity="0.25"/><circle cx="{x}" cy="{y}" r="{r}" fill="{JAUNE}"/>'


def arbre(x, sol, k=1.0, c='#3FA66B'):
    return (f'<g transform="translate({x} {sol}) scale({k})"><rect x="-3" y="-22" width="6" height="22" rx="2" fill="#8B5E3C"/>'
            f'<circle cx="0" cy="-34" r="16" fill="{c}"/><circle cx="-9" cy="-26" r="10" fill="{c}"/><circle cx="10" cy="-27" r="11" fill="{c}"/>'
            '<circle cx="-4" cy="-40" r="6" fill="#FFFFFF" opacity="0.18"/></g>')


def immeuble(x, sol, w, h, c='#B9C5E8'):
    g = f'<rect x="{x}" y="{sol - h}" width="{w}" height="{h}" rx="3" fill="{c}"/>'
    for i in range(int((h - 14) // 16)):
        for j in range(int((w - 8) // 14)):
            g += f'<rect x="{x + 6 + j * 14}" y="{sol - h + 8 + i * 16}" width="7" height="9" rx="1.5" fill="#FFFFFF" opacity="0.75"/>'
    return g


def route_horizon(y0=112, couleur=ROUTE):
    """Route qui part vers l'horizon, vue de face."""
    return (f'<polygon points="140,{y0} 180,{y0} 300,200 20,200" fill="{couleur}"/>'
            f'<polygon points="158,{y0 + 6} 162,{y0 + 6} 163,{y0 + 22} 157,{y0 + 22}" fill="{BLANC}"/>'
            f'<polygon points="156,{y0 + 34} 164,{y0 + 34} 166,{y0 + 58} 154,{y0 + 58}" fill="{BLANC}"/>'
            f'<polygon points="152,{y0 + 72} 168,{y0 + 72} 171,{200}" fill="{BLANC}" opacity="0"/>'
            f'<polygon points="151,{y0 + 72} 169,{y0 + 72} 172,200 148,200" fill="{BLANC}"/>')


def route_plate(y, h=46, couleur=ROUTE, pointilles=True):
    g = f'<rect x="0" y="{y}" width="320" height="{h}" fill="{couleur}"/>'
    g += f'<rect x="0" y="{y}" width="320" height="3" fill="#6B738D"/><rect x="0" y="{y + h - 3}" width="320" height="3" fill="#6B738D"/>'
    if pointilles:
        g += ''.join(f'<rect x="{x}" y="{y + h / 2 - 2}" width="22" height="4" rx="2" fill="{BLANC}"/>' for x in range(6, 320, 40))
    return g


def voiture(x, y, c=BLEU, k=1.0, sens=1, phares=False):
    """Voiture de profil ; (x, y) = milieu bas des roues."""
    g = (f'<g transform="translate({x} {y}) scale({k * sens} {k})">'
         f'<ellipse cx="0" cy="2" rx="46" ry="4" fill="#000000" opacity="0.12"/>'
         f'<path d="M-44 -10 Q-44 -22 -32 -24 L-20 -26 L-8 -40 Q-4 -44 4 -44 L22 -44 Q30 -44 34 -38 L42 -26 Q48 -24 48 -16 L48 -8 Q48 -4 44 -4 L-40 -4 Q-44 -4 -44 -10 Z" fill="{c}"/>'
         '<path d="M-14 -26 L-4 -38 Q-2 -40 2 -40 L12 -40 L12 -26 Z" fill="#DDE8FF"/>'
         '<path d="M16 -40 L22 -40 Q28 -40 31 -35 L37 -26 L16 -26 Z" fill="#DDE8FF"/>'
         f'<rect x="40" y="-20" width="7" height="5" rx="2" fill="{JAUNE}"/>'
         '<rect x="-44" y="-20" width="5" height="5" rx="2" fill="#FF6B6B"/>'
         '<circle cx="-24" cy="-4" r="9" fill="#1C2235"/><circle cx="-24" cy="-4" r="4" fill="#B8C0D6"/>'
         '<circle cx="28" cy="-4" r="9" fill="#1C2235"/><circle cx="28" cy="-4" r="4" fill="#B8C0D6"/>')
    if phares:
        g += f'<polygon points="47,-18 96,-30 96,0" fill="{JAUNE}" opacity="0.35"/>'
    return g + '</g>'


def voiture_dessus(x, y, c=BLEU, angle=0, k=1.0):
    """Voiture vue de dessus, avant vers le haut avant rotation."""
    return (f'<g transform="translate({x} {y}) rotate({angle}) scale({k})">'
            f'<rect x="-13" y="-24" width="26" height="48" rx="9" fill="{c}"/>'
            '<rect x="-10" y="-14" width="20" height="10" rx="3" fill="#DDE8FF"/>'
            '<rect x="-10" y="8" width="20" height="8" rx="3" fill="#DDE8FF"/>'
            f'<rect x="-11" y="-25" width="6" height="3" rx="1.5" fill="{JAUNE}"/><rect x="5" y="-25" width="6" height="3" rx="1.5" fill="{JAUNE}"/></g>')


def personne(x, sol, k=1.0, haut=BLEU, bas=ENCRE, peau=PEAU, bras=None, enfant=False):
    k2 = k * (0.72 if enfant else 1)
    g = f'<g transform="translate({x} {sol}) scale({k2})">'
    g += f'<rect x="-8" y="-30" width="6" height="30" rx="3" fill="{bas}"/><rect x="2" y="-30" width="6" height="30" rx="3" fill="{bas}"/>'
    g += f'<rect x="-11" y="-62" width="22" height="36" rx="9" fill="{haut}"/>'
    if bras == 'leve':
        g += f'<rect x="8" y="-82" width="6" height="26" rx="3" fill="{haut}" transform="rotate(20 11 -60)"/>'
    g += f'<circle cx="0" cy="-74" r="10" fill="{peau}"/><path d="M-10 -76 Q-9 -88 1 -87 Q10 -86 10 -77 Q4 -82 -10 -76 Z" fill="{ENCRE}"/>'
    return g + '</g>'


def carte(x, y, w, h, c=BLANC, r=14, ombre=True):
    g = f'<rect x="{x + 2}" y="{y + 5}" width="{w}" height="{h}" rx="{r}" fill="#0B1233" opacity="0.10"/>' if ombre else ''
    return g + f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}"/>'


def svg(contenu):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">{contenu}</svg>'


I = {}

# ── Onglet Code ──────────────────────────────────────────────────────────────
I['examen'] = svg(fond('#E9EEFF', '#D5DFFF')
    + carte(78, 26, 120, 150) + ''.join(
        f'<circle cx="100" cy="{60 + i * 28}" r="8" fill="{VERT if i < 3 else GRIS}"/>'
        + (f'<path d="M96 {60 + i * 28} l3 3 l6 -6" stroke="#FFFFFF" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' if i < 3 else '')
        + f'<rect x="116" y="{56 + i * 28}" width="{62 - (i % 2) * 14}" height="8" rx="4" fill="{GRIS2}"/>' for i in range(4))
    + f'<rect x="108" y="18" width="60" height="16" rx="8" fill="{BLEU}"/>'
    + f'<circle cx="226" cy="118" r="50" fill="{BLEU}"/><circle cx="226" cy="118" r="40" fill="#FFFFFF"/>'
    + f'<rect x="219" y="58" width="14" height="10" rx="3" fill="{BLEU}"/><rect x="213" y="52" width="26" height="8" rx="4" fill="{ENCRE}"/>'
    + f'<path d="M226 118 L226 92" stroke="{ENCRE}" stroke-width="5" stroke-linecap="round"/><path d="M226 118 L244 128" stroke="{ROUGE}" stroke-width="4" stroke-linecap="round"/>'
    + f'<circle cx="226" cy="118" r="5" fill="{ENCRE}"/>' + ''.join(
        f'<rect x="224.5" y="80" width="3" height="7" rx="1.5" fill="{GRIS}" transform="rotate({a} 226 118)"/>' for a in range(0, 360, 30))
    + f'<rect x="196" y="164" width="60" height="18" rx="9" fill="{CITRON}"/><text x="226" y="177" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="12" fill="{ENCRE}">30:00</text>')

I['series'] = svg(fond('#F1F8D9', '#E1F0B4')
    + carte(56, 50, 150, 118, '#B9C9FF') + carte(70, 40, 150, 118, '#D7E0FF') + carte(84, 30, 160, 124)
    + f'<rect x="100" y="46" width="110" height="10" rx="5" fill="{ENCRE}"/><rect x="100" y="62" width="76" height="10" rx="5" fill="{ENCRE}"/>'
    + ''.join(f'<rect x="100" y="{84 + i * 22}" width="128" height="17" rx="8.5" fill="{(CITRON if i == 1 else GRIS2)}"/>'
              f'<circle cx="110" cy="{92.5 + i * 22}" r="6" fill="#FFFFFF"/><text x="110" y="{96.5 + i * 22}" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="9" fill="{ENCRE}">{"ABC"[i]}</text>' for i in range(3))
    + poteau('cedez', 268, 178, 48, 64))

I['theorie'] = svg(fond('#FFF3D6', '#FFE3A3')
    + f'<path d="M50 150 Q110 128 160 148 Q210 128 270 150 L270 176 Q210 156 160 176 Q110 156 50 176 Z" fill="{BLEU}"/>'
    + '<path d="M58 54 Q110 36 158 56 L158 160 Q110 142 58 160 Z" fill="#FFFFFF"/><path d="M162 56 Q210 36 262 54 L262 160 Q210 142 162 160 Z" fill="#F7F9FF"/>'
    + ''.join(f'<rect x="72" y="{70 + i * 14}" width="{70 - (i % 3) * 10}" height="6" rx="3" fill="{GRIS}"/>' for i in range(5))
    + signe('priorite-droite', 182, 64, 62) + f'<rect x="178" y="134" width="70" height="6" rx="3" fill="{GRIS}"/>'
    + f'<rect x="156" y="48" width="8" height="120" rx="4" fill="{ENCRE}" opacity="0.08"/>'
    + f'<path d="M232 36 L232 70 L242 62 L252 70 L252 36 Z" fill="{ROUGE}"/>')

I['panneaux'] = svg(fond('#E6F0FF', '#CFE0FF', 160)
    + nuage(60, 40) + nuage(250, 30, 0.8) + arbre(30, 162, 1.1) + arbre(296, 162, 0.9)
    + poteau('virage-droite', 92, 166, 60, 70) + poteau('stop', 160, 166, 66, 86) + poteau('vitesse-50', 228, 166, 60, 70))

I['erreurs'] = svg(fond('#FFE9E6', '#FFD3CC')
    + ''.join(f'<circle cx="150" cy="104" r="{r}" fill="{c}"/>' for r, c in [(70, ROUGE), (56, BLANC), (42, ROUGE), (28, BLANC), (14, ROUGE)])
    + f'<path d="M150 104 L246 40" stroke="{ENCRE}" stroke-width="5" stroke-linecap="round"/>'
    + f'<path d="M246 40 L262 28 L258 44 L274 42 L256 54 Z" fill="{BLEU}"/><circle cx="150" cy="104" r="5" fill="{ENCRE}"/>'
    + carte(222, 120, 70, 54) + f'<path d="M244 138 l8 8 l14 -16" stroke="{VERT}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    + f'<rect x="236" y="158" width="42" height="6" rx="3" fill="{GRIS}"/>')

I['stats'] = svg(fond('#E8FFF2', '#C9F5DD')
    + carte(40, 30, 240, 146)
    + ''.join(f'<rect x="{70 + i * 40}" y="{150 - h}" width="24" height="{h}" rx="6" fill="{c}"/>' for i, (h, c) in enumerate([(34, '#B9C9FF'), (52, '#8FA6FF'), (70, BLEU2), (92, BLEU), (104, VERT)]))
    + f'<path d="M80 108 L120 92 L160 78 L200 54 L240 40" stroke="{ORANGE}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
    + ''.join(f'<circle cx="{x}" cy="{y}" r="5" fill="#FFFFFF" stroke="{ORANGE}" stroke-width="3"/>' for x, y in [(80, 108), (120, 92), (160, 78), (200, 54), (240, 40)])
    + f'<rect x="60" y="154" width="200" height="3" rx="1.5" fill="{GRIS}"/>')

# ── Onglet Conduite ──────────────────────────────────────────────────────────
I['vehicule'] = svg(fond('#E6EEFF', '#CCDBFF', 118, '#BFE3A8')
    + soleil(268, 40) + nuage(70, 36) + immeuble(14, 120, 46, 62) + immeuble(64, 120, 34, 44, '#A9B8E6') + arbre(110, 120, 0.8)
    + route_plate(122, 54) + voiture(150, 166, BLEU, 1.25, 1, True)
    + f'<g transform="translate(248 66)"><path d="M0 46 Q-26 14 -26 0 A26 26 0 0 1 26 0 Q26 14 0 46 Z" fill="{ROUGE}"/><circle cx="0" cy="0" r="10" fill="#FFFFFF"/></g>'
)

I['livret'] = svg(fond('#F3EEFF', '#E2D8FF')
    + carte(70, 24, 150, 156, '#7B61FF', 12) + f'<rect x="86" y="24" width="8" height="156" fill="{ENCRE}" opacity="0.2"/>'
    + f'<circle cx="152" cy="86" r="34" fill="none" stroke="#FFFFFF" stroke-width="8"/><circle cx="152" cy="86" r="8" fill="#FFFFFF"/>'
    + '<rect x="118" y="83" width="68" height="6" rx="3" fill="#FFFFFF"/><rect x="149" y="86" width="6" height="34" rx="3" fill="#FFFFFF"/>'
    + '<rect x="106" y="140" width="92" height="8" rx="4" fill="#FFFFFF" opacity="0.8"/><rect x="118" y="154" width="68" height="6" rx="3" fill="#FFFFFF" opacity="0.5"/>'
    + carte(196, 98, 86, 74) + ''.join(
        f'<circle cx="212" cy="{116 + i * 18}" r="6" fill="{VERT if i < 2 else GRIS}"/><rect x="224" y="{113 + i * 18}" width="46" height="6" rx="3" fill="{GRIS2}"/>' for i in range(3)))

I['heures'] = svg(fond('#FFF6DF', '#FFE6A8')
    + f'<circle cx="122" cy="96" r="62" fill="#FFFFFF"/><circle cx="122" cy="96" r="62" fill="none" stroke="{ORANGE}" stroke-width="8"/>'
    + f'<path d="M122 96 L122 58 A38 38 0 0 1 155 115 Z" fill="{CITRON}" opacity="0.9"/>'
    + ''.join(f'<rect x="120.5" y="40" width="3" height="9" rx="1.5" fill="{ENCRE}" transform="rotate({a} 122 96)"/>' for a in range(0, 360, 30))
    + f'<path d="M122 96 L122 62" stroke="{ENCRE}" stroke-width="5" stroke-linecap="round"/><path d="M122 96 L148 108" stroke="{ENCRE}" stroke-width="4" stroke-linecap="round"/><circle cx="122" cy="96" r="5" fill="{ENCRE}"/>'
    + route_plate(160, 30) + voiture(238, 184, BLEU, 0.85))

I['notes'] = svg(fond('#FFF1DC', '#FFDDB0')
    + f'<path d="M126 120 L104 186 L126 172 L140 192 L152 128 Z" fill="{BLEU}"/><path d="M194 120 L216 186 L194 172 L180 192 L168 128 Z" fill="{BLEU2}"/>'
    + f'<circle cx="160" cy="88" r="62" fill="{JAUNE}"/><circle cx="160" cy="88" r="50" fill="#FFD86B"/>'
    + f'<path d="M160 50 L170 74 L196 76 L176 92 L182 118 L160 104 L138 118 L144 92 L124 76 L150 74 Z" fill="#FFFFFF"/>'
    + f'<rect x="210" y="22" width="74" height="34" rx="17" fill="{ENCRE}"/><text x="247" y="45" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="17" fill="{CITRON}">16/20</text>')

I['autoecoles'] = svg(fond('#E3F7FF', '#C3EBFF', 156, '#BFE3A8')
    + nuage(270, 36) + arbre(24, 158) + arbre(298, 158, 0.9)
    + f'<rect x="76" y="62" width="168" height="96" rx="6" fill="#FFFFFF"/><rect x="66" y="50" width="188" height="22" rx="6" fill="{BLEU}"/>'
    + f'<text x="160" y="66" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="13" fill="#FFFFFF">AUTO-ÉCOLE</text>'
    + f'<rect x="142" y="104" width="36" height="54" rx="4" fill="{ENCRE}" opacity="0.85"/>'
    + ''.join(f'<rect x="{x}" y="88" width="40" height="30" rx="4" fill="#CFE0FF"/>' for x in (92, 188))
    + route_plate(170, 30, ROUTE, False) + voiture(112, 194, ROUGE, 0.75) + f'<rect x="96" y="160" width="32" height="8" rx="3" fill="{CITRON}"/>')

# ── Thèmes des questions et des cours ────────────────────────────────────────
I['circulation'] = svg(fond('#D9EFD0', '#C7E6BA')
    + '<rect x="128" y="0" width="64" height="200" fill="#4A5168"/><rect x="0" y="70" width="320" height="64" fill="#4A5168"/>'
    + ''.join(f'<rect x="158" y="{y}" width="4" height="16" rx="2" fill="#FFFFFF"/>' for y in (6, 34, 150, 178))
    + ''.join(f'<rect x="{x}" y="100" width="16" height="4" rx="2" fill="#FFFFFF"/>' for x in (8, 40, 72, 104, 206, 238, 270, 302))
    + ''.join(f'<rect x="{196 + i * 6}" y="74" width="3" height="56" fill="#FFFFFF" opacity="0.85"/>' for i in range(4))
    + voiture_dessus(176, 166, BLEU, 0) + voiture_dessus(64, 86, ROUGE, 90) + voiture_dessus(256, 118, JAUNE, -90)
    + arbre(40, 54, 0.8) + arbre(270, 54, 0.8) + arbre(290, 190, 0.7) + arbre(30, 188, 0.7))

I['route'] = svg(fond('#E3EEFF', '#C9DBFF', 108, '#BFE3A8')
    + '<path d="M90 108 Q40 108 60 70" fill="none"/><path d="M118 108 L150 108 Q238 150 300 200 L150 200 Q190 150 118 108 Z" fill="#4A5168"/>'
    + '<path d="M134 110 Q205 148 226 200" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-dasharray="12 10"/>'
    + '<path d="M0 108 Q90 80 160 96 Q240 112 320 84 L320 108 Z" fill="#9ED18B"/>'
    + soleil(56, 44) + nuage(220, 36) + arbre(60, 150) + arbre(30, 176, 1.1) + poteau('virage-droite', 270, 156, 50, 56))

I['conducteur'] = svg(fond('#EAF0FF', '#D3DFFF')
    + f'<path d="M0 0 L320 0 L320 70 Q160 40 0 70 Z" fill="{ENCRE}" opacity="0.9"/>'
    + '<path d="M30 70 Q160 44 290 70 L300 130 L20 130 Z" fill="#BFD8FF"/><path d="M110 130 L150 82 L170 82 L210 130 Z" fill="#4A5168"/>'
    + '<rect x="0" y="126" width="320" height="74" fill="#26304F"/>'
    + f'<circle cx="160" cy="168" r="44" fill="none" stroke="{ENCRE}" stroke-width="12"/><circle cx="160" cy="168" r="10" fill="{ENCRE}"/>'
    + f'<rect x="118" y="163" width="84" height="10" rx="5" fill="{ENCRE}"/>'
    + f'<circle cx="114" cy="148" r="11" fill="{PEAU}"/><circle cx="206" cy="148" r="11" fill="{PEAU}"/>'
    + f'<rect x="234" y="140" width="56" height="34" rx="8" fill="{ENCRE}"/><text x="262" y="163" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="15" fill="{CITRON}">50</text>'
    + f'<path d="M232 4 L320 56 L320 70 L222 12 Z" fill="{ROUGE}" opacity="0.0"/>')

I['usagers'] = svg(fond('#E6F3FF', '#CBE5FF', 112, '#C9C9D6')
    + immeuble(10, 114, 60, 70, '#B9C5E8') + immeuble(250, 114, 60, 84, '#A9B8E6') + nuage(160, 30)
    + route_plate(124, 76, ROUTE, False) + ''.join(f'<rect x="{x}" y="128" width="14" height="68" rx="2" fill="#FFFFFF"/>' for x in range(92, 230, 24))
    + personne(128, 178, 0.9, ORANGE) + personne(152, 180, 0.9, VERT, enfant=True, bras='leve')
    + f'<circle cx="214" cy="172" r="9" fill="{ROUGE}"/><path d="M206 170 Q214 166 222 170" stroke="#FFFFFF" stroke-width="2" fill="none"/>'
    + voiture(52, 186, BLEU, 0.8) + poteau('passage-pieton-ind', 290, 120, 40, 50))

I['divers'] = svg(fond('#FFF1E3', '#FFDDBB', 150, '#C9C9D6')
    + route_plate(150, 50, ROUTE, False)
    + ''.join(f'<g transform="translate({x} 168)"><polygon points="-14,22 14,22 6,-18 -6,-18" fill="{ORANGE}"/><rect x="-11" y="-2" width="22" height="6" fill="#FFFFFF"/><rect x="-18" y="20" width="36" height="6" rx="2" fill="{ENCRE}"/></g>' for x in (70, 120))
    + personne(210, 176, 1.15, '#1F3C88', '#1F3C88', bras='leve') + f'<rect x="198" y="88" width="24" height="7" rx="3" fill="{ENCRE}"/>'
    + poteau('travaux', 270, 150, 52, 60) + nuage(80, 40) + soleil(160, 46, 14))

I['secours'] = svg(fond('#FFE7E7', '#FFCFCF', 150, '#C9C9D6')
    + route_plate(150, 50, ROUTE, False) + voiture(96, 186, '#8A93AD', 1.0)
    + f'<g transform="translate(196 186)"><polygon points="0,-46 26,0 -26,0" fill="none" stroke="{ROUGE}" stroke-width="7" stroke-linejoin="round"/><rect x="-3" y="0" width="6" height="6" fill="{ENCRE}"/></g>'
    + carte(226, 44, 74, 60, ROUGE, 12) + '<rect x="256" y="56" width="14" height="36" rx="3" fill="#FFFFFF"/><rect x="245" y="67" width="36" height="14" rx="3" fill="#FFFFFF"/>'
    + f'<rect x="250" y="34" width="26" height="12" rx="6" fill="none" stroke="{ENCRE}" stroke-width="4"/>'
    + f'<rect x="30" y="34" width="70" height="46" rx="10" fill="{ENCRE}"/><text x="65" y="64" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="20" fill="{CITRON}">185</text>')

I['mecanique'] = svg(fond('#EDEFF5', '#D9DEEA', 160, '#C9C9D6')
    + voiture(150, 178, BLEU, 1.5)
    + f'<path d="M188 120 L232 84 L240 92 L200 124 Z" fill="{BLEU2}"/>'
    + f'<g transform="translate(250 60) rotate(-35)"><rect x="-6" y="0" width="12" height="60" rx="6" fill="#8A93AD"/><path d="M-16 -8 Q-16 -24 0 -24 Q16 -24 16 -8 L8 -8 L8 -16 L-8 -16 L-8 -8 Z" fill="#8A93AD"/></g>'
    + f'<g transform="translate(66 64)"><circle r="22" fill="{JAUNE}"/><circle r="9" fill="#FFFFFF"/>' + ''.join(
        f'<rect x="-5" y="-30" width="10" height="12" rx="2" fill="{JAUNE}" transform="rotate({a})"/>' for a in range(0, 360, 45)) + '</g>')

I['vehicule-theme'] = svg(fond('#E8EDFF', '#D0DAFF')
    + f'<circle cx="104" cy="104" r="62" fill="{ENCRE}"/><circle cx="104" cy="104" r="38" fill="#B8C0D6"/><circle cx="104" cy="104" r="12" fill="#6B738D"/>'
    + ''.join(f'<rect x="100" y="44" width="8" height="12" rx="2" fill="#26304F" transform="rotate({a} 104 104)"/>' for a in range(0, 360, 30))
    + ''.join(f'<rect x="101" y="70" width="6" height="22" rx="3" fill="#8A93AD" transform="rotate({a} 104 104)"/>' for a in range(0, 360, 72))
    + f'<g transform="translate(222 100)"><ellipse rx="44" ry="30" fill="#FFFFFF"/><ellipse rx="34" ry="22" fill="{JAUNE}"/><ellipse rx="14" ry="10" fill="#FFFFFF"/></g>'
    + f'<polygon points="260,90 318,70 318,130 260,110" fill="{JAUNE}" opacity="0.4"/>')

I['securite'] = svg(fond('#E6FAEF', '#C5F0D7')
    + '<path d="M40 200 L60 70 Q64 50 84 50 L140 50 Q160 50 162 70 L176 200 Z" fill="#26304F"/>'
    + f'<rect x="76" y="28" width="70" height="30" rx="12" fill="#26304F"/>'
    + personne(112, 200, 1.6, BLEU) + f'<path d="M84 104 L150 182" stroke="{ENCRE}" stroke-width="10" stroke-linecap="round"/>'
    + f'<path d="M84 104 L150 182" stroke="#3D4766" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 6"/><rect x="142" y="172" width="18" height="12" rx="3" fill="#B8C0D6"/>'
    + f'<g transform="translate(240 112)"><path d="M-44 10 Q-44 -40 0 -40 Q44 -40 44 10 L44 18 L-44 18 Z" fill="{ROUGE}"/><path d="M-30 -4 Q-24 -28 6 -30 L6 -2 Z" fill="#FFFFFF" opacity="0.35"/><rect x="-48" y="16" width="96" height="10" rx="5" fill="{ENCRE}"/></g>')

I['environnement'] = svg(fond('#E8FBE9', '#C8F2CC', 150, '#9ED18B')
    + soleil(262, 44, 18) + arbre(40, 152, 1.2) + arbre(84, 152, 0.9, '#58B67A') + arbre(290, 152, 1.0)
    + route_plate(150, 50) + voiture(170, 186, VERT, 1.0)
    + f'<g transform="translate(170 76)"><path d="M0 34 Q-40 0 -10 -34 Q30 -40 34 0 Q30 30 0 34 Z" fill="{VERT}"/><path d="M0 34 Q8 0 22 -24" stroke="#FFFFFF" stroke-width="4" fill="none" stroke-linecap="round"/></g>')

I['vitesse'] = svg(fond('#FFEDEE', '#FFD6D8')
    + f'<path d="M60 160 A100 100 0 0 1 260 160" fill="none" stroke="{GRIS2}" stroke-width="22" stroke-linecap="round"/>'
    + f'<path d="M60 160 A100 100 0 0 1 160 60" fill="none" stroke="{VERT}" stroke-width="22" stroke-linecap="round"/>'
    + f'<path d="M160 60 A100 100 0 0 1 231 89" fill="none" stroke="{JAUNE}" stroke-width="22"/>'
    + f'<path d="M231 89 A100 100 0 0 1 260 160" fill="none" stroke="{ROUGE}" stroke-width="22" stroke-linecap="round"/>'
    + f'<path d="M160 160 L120 92" stroke="{ENCRE}" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="160" r="12" fill="{ENCRE}"/>'
    + f'<text x="160" y="192" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="18" fill="{ENCRE}">50 km/h</text>'
    + signe('vitesse-50', 244, 16, 60))

I['depasser'] = svg(fond('#E3EEFF', '#CBDCFF', 96, '#BFE3A8')
    + nuage(60, 34) + arbre(250, 98, 0.9) + arbre(290, 98, 0.8)
    + route_plate(100, 100) + voiture(214, 138, '#8A93AD', 1.0) + voiture(118, 182, BLEU, 1.0)
    + f'<path d="M100 196 Q160 150 260 168" fill="none" stroke="{CITRON}" stroke-width="5" stroke-dasharray="10 8"/>'
    + f'<polygon points="262,160 276,170 260,178" fill="{CITRON}"/>')

I['priorites'] = svg(fond('#D9EFD0', '#C7E6BA')
    + '<rect x="128" y="0" width="64" height="200" fill="#4A5168"/><rect x="0" y="70" width="320" height="64" fill="#4A5168"/>'
    + '<rect x="128" y="134" width="64" height="5" fill="#FFFFFF"/>' + ''.join(f'<rect x="{128 + i * 13}" y="140" width="8" height="4" fill="#FFFFFF"/>' for i in range(5))
    + voiture_dessus(176, 172, BLEU, 0) + voiture_dessus(270, 86, ROUGE, -90)
    + poteau('cedez', 220, 170, 40, 26) + arbre(40, 54, 0.8) + arbre(276, 190, 0.7) + arbre(50, 192, 0.7))

I['feux'] = svg(fond('#EAEFFF', '#D2DCFF', 160, '#C9C9D6')
    + immeuble(12, 162, 70, 100) + immeuble(238, 162, 70, 120, '#A9B8E6')
    + f'<rect x="136" y="96" width="8" height="68" rx="3" fill="#6B738D"/><rect x="118" y="22" width="44" height="82" rx="10" fill="{ENCRE}"/>'
    + f'<circle cx="140" cy="40" r="10" fill="{ROUGE}"/><circle cx="140" cy="63" r="10" fill="#5C4A1E"/><circle cx="140" cy="86" r="10" fill="#1E4A33"/>'
    + f'<circle cx="140" cy="40" r="16" fill="{ROUGE}" opacity="0.25"/>'
    + signe('parking', 186, 74, 52) + f'<rect x="209" y="122" width="6" height="42" rx="2" fill="#8A93AD"/>'
    + route_plate(164, 36, ROUTE, False) + voiture(88, 194, BLEU, 0.8))

I['pratique'] = svg(fond('#E6EEFF', '#CCDBFF')
    + '<path d="M0 0 L320 0 L320 64 Q160 36 0 64 Z" fill="#26304F"/>'
    + '<path d="M24 64 Q160 40 296 64 L304 128 L16 128 Z" fill="#CFE4FF"/>'
    + '<path d="M0 128 L320 128 L320 200 L0 200 Z" fill="#26304F"/><path d="M120 128 L150 80 L170 80 L200 128 Z" fill="#6B738D"/>'
    + arbre(70, 112, 0.8) + arbre(260, 110, 0.7)
    + f'<circle cx="160" cy="176" r="50" fill="none" stroke="#0B1233" stroke-width="14"/><circle cx="160" cy="176" r="12" fill="#0B1233"/>'
    + f'<rect x="112" y="170" width="96" height="12" rx="6" fill="#0B1233"/>'
    + f'<rect x="232" y="20" width="60" height="22" rx="6" fill="#0B1233"/><rect x="236" y="24" width="52" height="14" rx="4" fill="#9FB2E6"/>'
    + f'<rect x="240" y="146" width="52" height="30" rx="8" fill="{CITRON}"/><text x="266" y="167" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="14" fill="{ENCRE}">GO</text>')

I['offres'] = svg(fond('#F1F8D9', '#E1F0B4')
    + f'<g transform="rotate(-8 160 100)">{carte(60, 60, 180, 100, BLEU, 18)}'
    + f'<text x="150" y="112" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="40" fill="{CITRON}">PERMIS</text>'
    + f'<text x="150" y="138" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="15" fill="#FFFFFF">A · B · C · D · E</text></g>'
    + f'<circle cx="270" cy="40" r="28" fill="{JAUNE}"/><text x="270" y="45" text-anchor="middle" font-family="Outfit" font-weight="700" font-size="14" fill="{ENCRE}">PROMO</text>')

for nom, contenu in I.items():
    open(os.path.join(OUT, nom + '.svg'), 'w').write(contenu)
print(len(I), 'illustrations')
