// Documents PDF de l'espace admin : relevé de l'élève et reçu de paiement (jsPDF, dans le navigateur).
import { jsPDF } from 'jspdf'
import { PREVIEW, dateFr, duree, telFr, type Commande, type FicheEleve, type Versement } from './api'

type Telechargements = { save: (r: { filename: string; data: Blob }) => Promise<unknown> }
declare global { interface Window { claude?: { use: (n: string) => Promise<unknown> } } }

/** Enregistre le PDF : téléchargement direct, ou, dans l'aperçu Claude, par la fenêtre d'enregistrement de Claude. */
async function enregistrer(doc: jsPDF, nom: string) {
  if (PREVIEW && window.claude?.use) {
    const d = (await window.claude.use('downloads')) as Telechargements | null
    if (d) {
      try { await d.save({ filename: nom, data: doc.output('blob') }) } catch { /* refusé par la personne ou indisponible */ }
      return
    }
  }
  doc.save(nom)
}

const BLEU: [number, number, number] = [41, 82, 255]
const ENCRE: [number, number, number] = [11, 18, 51]
const GRIS: [number, number, number] = [84, 93, 128]
// Les polices PDF de base ne connaissent pas l'espace fine insécable : on garde des espaces simples.
const f = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`

function entete(doc: jsPDF, titre: string, sousTitre: string) {
  doc.setFillColor(...BLEU)
  doc.rect(0, 0, 210, 34, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold').setFontSize(24).text('Mondial Code', 16, 21)
  doc.setFont('helvetica', 'normal').setFontSize(10).text('Le code et la conduite, au même endroit', 16, 28)
  doc.setFont('helvetica', 'bold').setFontSize(14).text(titre, 194, 19, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(9).text(sousTitre, 194, 26, { align: 'right' })
  doc.setTextColor(...ENCRE)
}

function lignes(doc: jsPDF, y: number, rows: [string, string][]) {
  for (const [l, v] of rows) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...GRIS).text(l, 16, y)
    doc.setFont('helvetica', 'bold').setTextColor(...ENCRE)
    const t = doc.splitTextToSize(v, 120) as string[]
    doc.text(t, 74, y)
    y += 6 * t.length
  }
  return y
}

function titre(doc: jsPDF, y: number, t: string) {
  if (y > 260) { doc.addPage(); y = 20 }
  doc.setFont('helvetica', 'bold').setFontSize(13).setTextColor(...BLEU).text(t, 16, y)
  doc.setDrawColor(223, 229, 247).line(16, y + 2, 194, y + 2)
  doc.setTextColor(...ENCRE)
  return y + 9
}

function pied(doc: jsPDF) {
  const n = doc.getNumberOfPages()
  for (let i = 1; i <= n; i++) {
    doc.setPage(i)
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS)
    doc.text(`Document émis le ${new Date().toLocaleDateString('fr-FR')} depuis l'espace admin Mondial Code · page ${i}/${n}`, 105, 290, { align: 'center' })
  }
}

const nomFichier = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase()

/** Relevé de l'élève : résultats, temps passé, panneaux et leçons vus, paiements. */
export async function releve(e: FicheEleve) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const r = e.resume
  entete(doc, 'Relevé de l\'élève', `${e.prenom} ${e.nom}`)
  let y = titre(doc, 48, 'Élève')
  y = lignes(doc, y, [
    ['Nom', `${e.prenom} ${e.nom}`], ['Téléphone', telFr(e.telephone)], ['Permis', e.categorie], ['Auto-école', e.autoEcole ?? '—'],
    ['Inscrit le', dateFr(e.creeLe)], ['Date d\'examen', dateFr(e.dateExamen)], ['Accès', e.acces ? 'Illimité (formule payée)' : 'Gratuit (5 panneaux et 5 leçons)'],
  ])
  y = titre(doc, y + 6, 'Résultats')
  if (!r) {
    doc.setFont('helvetica', 'normal').setFontSize(10).text('Pas encore de progression envoyée par l\'appli.', 16, y); y += 8
  } else {
    const ex = r.examensListe ?? []
    const moy = ex.length ? ex.reduce((s, x) => s + x.score, 0) / ex.length : null
    const statut = r.preparation >= 85 && (r.dernierExamen ?? 0) >= 35 ? 'Prêt pour l\'examen du code' : 'Doit poursuivre son apprentissage avant l\'examen'
    y = lignes(doc, y, [
      ['Statut', statut], ['Préparation', `${r.preparation}/100`], ['Questions faites', String(r.vues)], ['Questions maîtrisées', String(r.reussies)],
      ['Examens blancs', String(r.examens)], ['Note moyenne', moy == null ? '—' : `${moy.toFixed(1).replace('.', ',')}/40`], ['Dernier examen', r.dernierExamen != null ? `${r.dernierExamen}/40` : '—'],
      ['Temps dans l\'appli', duree(r.tempsMinutes)], ['Leçons terminées', String(r.lecons)], ['Heures de conduite', `${r.heuresConduite} h`],
    ])
    if (ex.length) {
      y = titre(doc, y + 6, 'Examens blancs')
      doc.setFontSize(10)
      for (const x of ex.slice(0, 30)) {
        if (y > 280) { doc.addPage(); y = 20 }
        doc.setFont('helvetica', 'normal').setTextColor(...ENCRE).text(new Date(x.le).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }), 16, y)
        doc.text(`${Math.floor(x.secondes / 60)} min`, 120, y)
        doc.setFont('helvetica', 'bold').setTextColor(...(x.score >= 35 ? [14, 159, 110] as [number, number, number] : [220, 53, 69] as [number, number, number])).text(`${x.score}/${x.total}`, 194, y, { align: 'right' })
        y += 6
      }
    }
    if (r.themes?.some((t) => t.vues > 0)) {
      y = titre(doc, y + 6, 'Par thème')
      y = lignes(doc, y, r.themes.filter((t) => t.vues > 0).map((t) => [t.nom, `${t.vues} questions vues · ${t.reussite} % maîtrisées`]))
    }
    y = titre(doc, y + 6, `Panneaux vus (${r.panneauxVus?.length ?? 0})`)
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...ENCRE)
    const p = doc.splitTextToSize((r.panneauxVus ?? []).join(' · ') || '—', 178) as string[]
    doc.text(p, 16, y); y += 5 * p.length
    y = titre(doc, y + 6, `Leçons ouvertes (${r.leconsVues?.length ?? 0})`)
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...ENCRE)
    const l = doc.splitTextToSize((r.leconsVues ?? []).join(' · ') || '—', 178) as string[]
    doc.text(l, 16, y); y += 5 * l.length
  }
  if (e.commandes.length) {
    y = titre(doc, y + 6, 'Paiements')
    for (const c of e.commandes) {
      y = lignes(doc, y, [[c.formule, `${f(c.paye)} payés sur ${f(c.total)} · reste ${f(c.reste)}`], ...c.versements.map((v) => [`Reçu ${v.recu}`, `${f(v.montant)} · ${v.moyen} · ${dateFr(v.le)}`] as [string, string])])
    }
  }
  pied(doc)
  await enregistrer(doc, `releve-${nomFichier(`${e.prenom}-${e.nom}`)}.pdf`)
}

/** Reçu d'un versement, à remettre à l'élève. */
export async function recu(c: Commande, v: Versement) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' })
  doc.setFillColor(...BLEU).rect(0, 0, 148, 28, 'F')
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'bold').setFontSize(20).text('Mondial Code', 12, 17)
  doc.setFontSize(12).text('Reçu de paiement', 136, 13, { align: 'right' })
  doc.setFont('helvetica', 'normal').setFontSize(9).text(`N° ${v.recu}`, 136, 20, { align: 'right' })
  doc.setTextColor(...ENCRE).setFont('helvetica', 'bold').setFontSize(26).text(f(v.montant), 12, 46)
  const avant = c.versements.slice(0, c.versements.findIndex((x) => x.recu === v.recu) + 1).reduce((s, x) => s + x.montant, 0)
  let y = 60
  for (const [l, val] of [
    ['Date', new Date(v.le).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })], ['Élève', c.eleveNom], ['Téléphone', telFr(c.eleveTelephone)],
    ['Formule', c.formule], ['Mode', c.mode === '3x' ? `En ${c.echeancier.length} fois` : 'En une fois'], ['Moyen de paiement', v.moyen], ...(v.reference ? [['Référence', v.reference]] : []),
    ['Total de la formule', f(c.total)], ['Payé à ce jour', f(avant)], ['Reste à payer', f(Math.max(0, c.total - avant))],
  ] as [string, string][]) {
    doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(...GRIS).text(l, 12, y)
    doc.setFont('helvetica', 'bold').setTextColor(...ENCRE).text(val, 60, y)
    y += 7
  }
  doc.setDrawColor(223, 229, 247).line(12, y + 2, 136, y + 2)
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...GRIS).text('Reçu émis depuis l\'espace admin Mondial Code. Accès illimité à la formation dès le premier versement.', 12, y + 9, { maxWidth: 124 })
  await enregistrer(doc, `recu-${v.recu}.pdf`)
}

/** Attestation de formation, format paysage, à remettre à l'élève. */
export async function attestation(a: { numero: string; eleve: string; categorie: string; heures: number; lecons: number; mention: string; delivreLe: string; autoEcole?: string | null; parNom: string }) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' })
  doc.setDrawColor(...BLEU).setLineWidth(1.2).rect(10, 10, 277, 190)
  doc.setLineWidth(0.3).rect(14, 14, 269, 182)
  doc.setTextColor(...BLEU).setFont('helvetica', 'bold').setFontSize(22).text('Mondial Code', 148.5, 34, { align: 'center' })
  doc.setTextColor(...GRIS).setFont('helvetica', 'normal').setFontSize(10).text('Le code et la conduite, au même endroit', 148.5, 41, { align: 'center' })
  doc.setTextColor(...ENCRE).setFont('helvetica', 'bold').setFontSize(30).text('Attestation de formation', 148.5, 66, { align: 'center' })
  doc.setFont('helvetica', 'normal').setFontSize(13).text('Nous attestons que', 148.5, 84, { align: 'center' })
  doc.setFont('helvetica', 'bold').setFontSize(26).text(a.eleve, 148.5, 100, { align: 'center' })
  doc.setFont('helvetica', 'normal').setFontSize(13).text(`a suivi la formation au permis de conduire, catégorie ${a.categorie},`, 148.5, 116, { align: 'center' })
  doc.text(`${a.autoEcole ? `avec ${a.autoEcole}, ` : ''}soit ${a.lecons} leçon${a.lecons > 1 ? 's' : ''} et ${a.heures} heure${a.heures > 1 ? 's' : ''} de conduite.`, 148.5, 124, { align: 'center' })
  if (a.mention) doc.setFont('helvetica', 'italic').text(a.mention, 148.5, 136, { align: 'center', maxWidth: 220 })
  doc.setFont('helvetica', 'normal').setFontSize(11).setTextColor(...GRIS)
  doc.text(`Délivrée le ${new Date(a.delivreLe).toLocaleDateString('fr-FR', { dateStyle: 'long' })}`, 30, 170)
  doc.text(`N° ${a.numero}`, 30, 177)
  doc.text(`Pour l'équipe : ${a.parNom}`, 267, 170, { align: 'right' })
  doc.setDrawColor(...GRIS).line(200, 182, 267, 182)
  doc.setFontSize(8).text('Signature et cachet', 267, 187, { align: 'right' })
  doc.text('Cette attestation résume la formation suivie. Elle ne remplace pas le permis de conduire.', 148.5, 193, { align: 'center' })
  await enregistrer(doc, `attestation-${a.numero}.pdf`)
}
