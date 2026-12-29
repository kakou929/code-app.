# Images de la fiche Google Play : captures 1080x1920 (9:16), image de présentation 1024x500, icône 512x512.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SRC = '/mnt/project-files/code-app/app-store/captures/'
OUT = '/mnt/project-files/code-app/play-store/'
F = '/home/user/work/code_flutter/assets/fonts/'
BLEU = (41, 82, 255); NUIT = (11, 18, 51); CITRON = (198, 245, 77)
titre = ImageFont.truetype(F + 'Outfit_800ExtraBold.ttf', 78)
sous = ImageFont.truetype(F + 'Inter_600SemiBold.ttf', 38)

def arrondi(im, r):
    m = Image.new('L', im.size, 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, im.size[0] - 1, im.size[1] - 1], r, fill=255)
    out = im.convert('RGBA'); out.putalpha(m); return out

def capture(src, t1, t2, fond, n):
    W, H = 1080, 1920
    im = Image.new('RGB', (W, H), fond)
    d = ImageDraw.Draw(im)
    d.text((W // 2, 120), t1, font=titre, fill=CITRON if fond == NUIT else (255, 255, 255), anchor='mm')
    d.text((W // 2, 205), t2, font=sous, fill=(220, 228, 255), anchor='mm')
    tel = Image.open(SRC + src).convert('RGB')
    h = 1600; w = round(tel.width * h / tel.height)
    tel = tel.resize((w, h), Image.LANCZOS)
    x, y = (W - w) // 2, 280
    ombre = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(ombre).rounded_rectangle([x - 6, y + 14, x + w + 6, y + h + 26], 64, fill=(0, 0, 0, 110))
    im.paste(ombre.filter(ImageFilter.GaussianBlur(22)), (0, 0), ombre.filter(ImageFilter.GaussianBlur(22)))
    cadre = Image.new('RGBA', (w + 24, h + 24), (0, 0, 0, 0))
    ImageDraw.Draw(cadre).rounded_rectangle([0, 0, w + 23, h + 23], 70, fill=(255, 255, 255, 255))
    im.paste(cadre, (x - 12, y - 12), cadre)
    t = arrondi(tel, 60)
    im.paste(t, (x, y), t)
    im.save(OUT + f'captures/{n}.png', optimize=True)

capture('1-offres.png', 'Ton permis à 35 000 F', 'Code et conduite avec les auto-écoles partenaires', BLEU, '1-offres')
capture('2-teste-ton-niveau.png', 'Teste ton niveau', '10 questions en 3 minutes, gratuitement', NUIT, '2-teste-ton-niveau')
capture('3-question.png', 'Comprends tes erreurs', 'La correction expliquée après chaque réponse', BLEU, '3-question')
capture('4-code.png', 'Révise le code', 'Examen blanc, séries, cours et statistiques', NUIT, '4-code')
capture('5-panneaux.png', 'Tous les panneaux', 'Expliqués simplement, groupe par groupe', BLEU, '5-panneaux')
capture('6-conduite.png', 'Commande ta voiture', 'Moniteur, jour, heure et lieu au choix', NUIT, '6-conduite')

# Image de présentation 1024x500
W, H = 1024, 500
im = Image.new('RGB', (W, H), BLEU)
d = ImageDraw.Draw(im)
logo = Image.open('/mnt/project-files/code-app/logo/ovolant-logo-fond-bleu.png').convert('RGBA')
lw = 470; logo = logo.resize((lw, round(logo.height * lw / logo.width)), Image.LANCZOS)
im.paste(logo, (60, 120), logo)
d.text((64, 300), 'Code et conduite', font=ImageFont.truetype(F + 'Outfit_800ExtraBold.ttf', 56), fill=CITRON)
d.text((64, 370), 'Ton permis en Côte d\'Ivoire', font=ImageFont.truetype(F + 'Inter_600SemiBold.ttf', 34), fill=(255, 255, 255))
tel = Image.open(SRC + '1-offres.png').convert('RGB')
h = 440; w = round(tel.width * h / tel.height); tel = arrondi(tel.resize((w, h), Image.LANCZOS), 26)
cad = Image.new('RGBA', (w + 12, h + 12), (0, 0, 0, 0)); ImageDraw.Draw(cad).rounded_rectangle([0, 0, w + 11, h + 11], 30, fill=(255, 255, 255, 255))
x = W - w - 90; im.paste(cad, (x - 6, 24), cad); im.paste(tel, (x, 30), tel)
im.save(OUT + 'image-presentation-1024x500.png', optimize=True)

# Icône 512x512 sans transparence
ic = Image.open('/mnt/project-files/code-app/logo/ovolant-icone.png').convert('RGBA').resize((512, 512), Image.LANCZOS)
fond = Image.new('RGB', (512, 512), BLEU); fond.paste(ic, (0, 0), ic); fond.save(OUT + 'icone-512.png', optimize=True)
print('ok')
