// Mode APERÇU (VITE_PREVIEW=1) : l'espace admin tourne sans serveur, sur des données de démonstration
// gardées en mémoire (tout revient à zéro au rechargement). Il reprend les règles du vrai serveur (server/src/app.js).
import ecoles from './demo-auto-ecoles.json'

type B = Record<string, any> | undefined
type Any = Record<string, any>
const now = () => new Date().toISOString()
import coursDefaut from './data/cours-defaut.json'
import questionsDefaut from './data/questions-defaut.json'
import seriesDefaut from './data/series-defaut.json'
const ICONES_SERIES = ['traffic', 'driver', 'road', 'speed', 'priority', 'danger', 'firstAid', 'shield', 'key', 'doc', 'cours', 'conduite', 'bus', 'flag', 'pin', 'clock', 'bulb', 'star', 'users', 'rain']
const ICONES_COURS = ['danger', 'priority', 'speed', 'firstAid', 'driver', 'road', 'traffic', 'rain', 'shield', 'key', 'doc', 'cours', 'conduite', 'bus', 'flag', 'pin', 'clock', 'bulb', 'star', 'users']
const coursActuels = (): Any[] => db.cours ?? (coursDefaut as Any[]).map((c, i) => ({ ...c, couleur: null, ordre: i + 1, actif: true, lessons: c.lessons.map((l: Any, j: number) => ({ ...l, ordre: j + 1, actif: true })) }))
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const ilYa = (h: number) => new Date(Date.now() - h * 3600000).toISOString()
let seq = 100
const uid = () => `d${seq++}`
// Calendrier des examens (aperçu) : mêmes règles que le serveur.
const ajJ = (j: string, n: number) => new Date(Date.parse(`${j}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)
const ecartJ = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000)
const etatCal = (c: Any) => {
  const a = now().slice(0, 10)
  const r: Any = { visite: c?.visite ?? null, code: c?.code ?? null, conduite: c?.conduite ?? null, phase: null, jour: null, total: null, joursAvantCode: c?.code ? ecartJ(a, c.code) : null, joursAvantConduite: c?.conduite ? ecartJ(a, c.conduite) : null }
  if (r.code && r.joursAvantCode >= 1 && r.joursAvantCode <= 14) Object.assign(r, { phase: 'code', total: 14, jour: 15 - r.joursAvantCode })
  else if (r.code && r.joursAvantCode === 0) Object.assign(r, { phase: 'jour-code', total: 10, jour: 1 })
  else if (r.conduite && r.joursAvantConduite >= 1 && r.joursAvantConduite <= 10) Object.assign(r, { phase: 'conduite', total: 10, jour: 11 - r.joursAvantConduite })
  else if (r.conduite && r.joursAvantConduite === 0) r.phase = 'jour-conduite'
  return r
}
const calendriers: Record<string, Any> = {}
let calSeme = false
const semerCal = () => {
  if (calSeme) return; calSeme = true
  const a = now().slice(0, 10)
  const el = db.users.filter((x) => x.role === 'eleve')
  const plan = [[-3, 'dates'], [-14, 'jour-code'], [-20, null], [-23, 'jour-conduite']] as const
  el.slice(0, 4).forEach((x, i) => {
    const v = ajJ(a, plan[i][0]); calendriers[x.id] = { visite: v, code: ajJ(v, 14), conduite: ajJ(v, 24) }
    const t = plan[i][1]
    if (t) alertes.push({ id: uid(), type: t, eleve: `${x.prenom} ${x.nom}`, message: t === 'dates' ? `Dates renseignées par l'élève : visite médicale le ${v.split('-').reverse().join('/')}, code le ${ajJ(v, 14).split('-').reverse().join('/')}.` : t === 'jour-code' ? "Examen du code aujourd'hui." : "Examen de conduite aujourd'hui.", creeLe: now(), lue: false })
  })
}
const alertes: Any[] = []
const fail = (status: number, erreur: string, code?: string): never => { throw { status, erreur, code } }
const mdpProvisoire = () => Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('')).join('-')

/** Comptes de démonstration : mot de passe « demo » pour tous. */
export const COMPTES_DEMO = [
  { id: 'u-admin', role: 'admin', prenom: 'Admin', nom: 'Démo', telephone: '0100000001' },
  { id: 'u-gest', role: 'gestionnaire', prenom: 'Kouadio', nom: 'Démo', telephone: '0100000002' },
  { id: 'u-supp', role: 'support', prenom: 'Aya', nom: 'Démo', telephone: '0100000003' },
  { id: 'u-ecole', role: 'ecole', prenom: 'Koffi', nom: 'Démo', telephone: '0100000004', autoEcoleId: 'lagune' },
]

const PANNEAUX = ['Stop', 'Cédez le passage', 'Sens interdit', 'Virage à droite', 'Virage à gauche', 'Passage pour piétons', 'Feux tricolores', 'Route prioritaire', 'Limitation à 50 km/h', 'Stationnement interdit', 'Giratoire', 'Travaux', 'Chaussée glissante', 'Parking', 'Hôpital', 'Dos-d\'âne, ralentisseur', 'Interdiction de dépasser', 'Obligation de tourner à droite', 'Fin de toutes les interdictions', 'Enfants', 'Animaux', 'Rétrécissement', 'Impasse', 'Klaxon interdit', 'Demi-tour interdit', 'Limitation à 30 km/h', 'Fin de route prioritaire', 'Contournement', 'Sens unique', 'Arrêt interdit', 'Circulation interdite']
const LECONS = ['Le permis à points', 'La priorité à droite', 'Les intersections', 'Les ronds-points', 'La vitesse en ville', 'Les distances de sécurité', 'L\'alcool au volant', 'Le dépassement', 'La signalisation horizontale', 'Les feux du véhicule', 'Les usagers vulnérables', 'Le constat amiable']

const db = {
  users: [
    ...COMPTES_DEMO.map((u, i) => ({ autoEcoleId: null, ...u, mdp: 'demo', actif: true, aChanger: false, creeLe: ilYa(500 - i * 50), derniereConnexion: i < 3 ? ilYa(i * 5 + 1) : null })),
    ...['Awa Koné', 'Moussa Traoré', 'Grâce Yao', 'Ibrahim Diallo', 'Marie N\'Guessan', 'Serge Kouamé'].map((n, i) => ({
      id: `e${i}`, role: 'eleve', prenom: n.split(' ')[0], nom: n.split(' ').slice(1).join(' '), telephone: `07000000${10 + i}`, categorie: 'B',
      autoEcoleId: ['lagune', 'lagune', 'yop', 'plateau', 'lagune', null][i], dateExamen: i % 2 ? jour(20 + i * 5) : null, creeLe: ilYa(24 * (i + 1)), actif: true,
    })),
  ] as Any[],
  progressions: Object.fromEntries([62, 88, 35, 71, 92, 12].map((p, i) => [`e${i}`, { majLe: ilYa(i + 2), resume: {
    preparation: p, vues: 20 + p, reussies: Math.round(p * 0.8), examens: Math.round(p / 20), dernierExamen: p > 30 ? Math.round(p * 0.4) : undefined, lecons: Math.round(p / 8), heuresConduite: Math.round(p / 6),
    tempsMinutes: p * 7 + 15,
    panneauxVus: PANNEAUX.slice(0, Math.max(2, Math.round(p / 3))), leconsVues: LECONS.slice(0, Math.max(1, Math.round(p / 8))),
    examensListe: Array.from({ length: Math.round(p / 20) }, (_, k) => ({ le: ilYa(24 * (k + 1) + i), score: Math.min(40, Math.round(p * 0.4) - k), total: 40, secondes: 1500 + k * 60 })),
    seriesListe: [{ le: ilYa(5 + i * 3), nom: 'Teste ton niveau', type: 'niveau', score: Math.min(10, Math.round(p / 10)), total: 10, secondes: 170 + i * 9 }, { le: ilYa(30 + i * 4), nom: ['Signalisation', 'Priorités', 'Vitesse et distances'][i % 3], type: 'serie', score: Math.min(8, Math.round(p / 12)), total: 8, secondes: 240 + i * 11 }],
    themes: [{ nom: 'Signalisation', vues: Math.round(p / 3), reussite: p }, { nom: 'Priorités', vues: Math.round(p / 4), reussite: Math.max(0, p - 10) }, { nom: 'Vitesse et distances', vues: Math.round(p / 5), reussite: Math.max(0, p - 5) }],
  } }])) as Record<string, Any>,
  cours: null as Any[] | null,
  series: (seriesDefaut as Any[]).map((x, i) => ({ ...x, ordre: i + 1, actif: true })) as Any[],
  questions: (questionsDefaut as Any[]).map((q, i) => ({ ...q, sign: q.sign ?? null, ordre: i + 1, actif: true })) as Any[],
  notifications: [
    { id: 'n1', titre: 'Bienvenue sur Mondial Code', message: 'Révisez le code chaque jour et passez un examen blanc par semaine.', type: 'general', cible: 'tous', autoEcoleId: null, eleveId: null, creeLe: ilYa(24 * 9), par: 'u-admin', lues: { e0: ilYa(200), e1: ilYa(190), e3: ilYa(100) } },
    { id: 'n2', titre: 'Promotion 35 000 F', message: 'Le code et la conduite à 35 000 F jusqu\'à la fin du mois.', type: 'promo', cible: 'tous', autoEcoleId: null, eleveId: null, creeLe: ilYa(30), par: 'u-gest', lues: { e0: ilYa(20) } },
    { id: 'n3', titre: 'Examen blanc conseillé', message: 'Votre préparation progresse bien : passez un examen blanc cette semaine.', type: 'examen', cible: 'eleve', autoEcoleId: null, eleveId: 'e1', creeLe: ilYa(6), par: 'u-supp', lues: {} },
  ] as Any[],
  messages: [
    { id: 'm1', eleveId: 'e0', de: 'eleve', par: 'e0', texte: 'Bonjour, quand puis-je commencer la conduite ?', creeLe: ilYa(26), lu: true },
    { id: 'm2', eleveId: 'e0', de: 'equipe', par: 'u-supp', texte: 'Bonjour Awa, dès que vous avez 70/100 de préparation. Vous y êtes presque !', creeLe: ilYa(25), lu: true },
    { id: 'm3', eleveId: 'e2', de: 'eleve', par: 'e2', texte: 'Je n\'arrive pas à voir mes erreurs dans l\'appli.', creeLe: ilYa(3), lu: false },
    { id: 'm4', eleveId: 'e3', de: 'eleve', par: 'e3', texte: 'Merci pour le reçu.', creeLe: ilYa(40), lu: true },
  ] as Any[],
  attestations: [
    { id: 'at1', numero: `MC-ATT-${new Date().getFullYear()}-00001`, eleveId: 'e4', categorie: 'B', heures: 20, lecons: 14, mention: '', autoEcoleId: 'lagune', delivreLe: ilYa(24 * 4), par: 'u-admin' },
  ] as Any[],
  compteurAttestations: 1,
  lecons: [
    { id: 'lec1', moniteurId: 'mon1', eleveId: 'e0', autoEcoleId: 'lagune', date: jour(2), heure: '09:00', duree: 60, lieu: 'Cocody, pharmacie du carrefour', prix: 5000, statut: 'a_valider', par: 'eleve', creeLe: ilYa(1) },
    { id: 'lec2', moniteurId: 'mon2', eleveId: 'e1', autoEcoleId: 'lagune', date: jour(3), heure: '10:00', duree: 60, lieu: 'Angré, devant la station', prix: 5000, statut: 'a_valider', par: 'eleve', creeLe: ilYa(3) },
    { id: 'lec3', moniteurId: 'mon1', eleveId: 'e4', autoEcoleId: 'lagune', date: jour(-2), heure: '08:00', duree: 60, lieu: 'Riviera 2', prix: 5000, statut: 'faite', par: 'eleve', creeLe: ilYa(24 * 4), valideeParNom: 'Admin Démo', commentaire: 'Bons rétroviseurs, travailler les créneaux.', avis: { note: 5, texte: 'Très patient', le: ilYa(24) }, faiteLe: ilYa(30) },
  ] as Any[],
  moniteurs: [
    { id: 'mon1', prenom: 'Moniteur', nom: 'Exemple 1', telephone: '0700000009', autoEcoleId: 'lagune', categories: ['B'], actif: true },
    { id: 'mon2', prenom: 'Monitrice', nom: 'Exemple 2', telephone: '', autoEcoleId: 'lagune', categories: ['A', 'B'], actif: true },
    { id: 'mon3', prenom: 'Moniteur', nom: 'Exemple 3', telephone: '', autoEcoleId: 'plateau', categories: ['B', 'C'], actif: true },
    { id: 'mon4', prenom: 'Monitrice', nom: 'Exemple 4', telephone: '', autoEcoleId: 'yop', categories: ['B'], actif: true },
  ] as Any[],
  vehicules: [
    { id: 'v1', marque: 'Toyota', modele: 'Yaris', immatriculation: 'EXEMPLE-01', boite: 'manuelle', autoEcoleId: 'lagune', actif: true },
    { id: 'v2', marque: 'Suzuki', modele: 'Swift', immatriculation: 'EXEMPLE-02', boite: 'automatique', autoEcoleId: 'lagune', actif: true },
    { id: 'v3', marque: 'Hyundai', modele: 'i10', immatriculation: 'EXEMPLE-03', boite: 'manuelle', autoEcoleId: 'plateau', actif: true },
    { id: 'v4', marque: 'Kia', modele: 'Picanto', immatriculation: 'EXEMPLE-04', boite: 'automatique', autoEcoleId: 'yop', actif: true },
  ] as Any[],
  inscriptionsPromo: [
    { id: 'ip1', prenom: 'Fatou', nom: 'Bamba', telephone: '2250711223344', commune: 'Yopougon', categorie: 'B', message: 'Disponible le samedi.', offre: 'Code + conduite', prix: 35000, statut: 'a_rappeler', creeLe: ilYa(2) },
    { id: 'ip2', prenom: 'Koffi', nom: 'N\'Guessan', telephone: '2250566778899', commune: 'Abobo', categorie: 'B', message: '', offre: 'Code + conduite', prix: 35000, statut: 'a_rappeler', creeLe: ilYa(20) },
    { id: 'ip3', prenom: 'Aya', nom: 'Kouassi', telephone: '2250102030405', commune: 'Cocody Riviera', categorie: 'B', message: '', offre: 'Code + conduite', prix: 35000, statut: 'rappele', note: 'Vient lundi à l\'agence.', creeLe: ilYa(30) },
  ] as Any[],
  commandes: [
    { id: 'c1', eleveId: 'e0', eleveNom: 'Awa Koné', eleveTelephone: '0700000010', formuleId: 'abcde', formule: 'Catégories A, B, C, D et E', total: 110000, mode: '3x', echeancier: [50000, 30000, 30000], versements: [{ recu: 'MC-2026-00001', montant: 50000, moyen: 'Wave', reference: 'Démonstration', le: ilYa(72) }], creeLe: ilYa(80) },
    { id: 'c2', eleveId: 'e3', eleveNom: 'Ibrahim Diallo', eleveTelephone: '0700000013', formuleId: 'ab', formule: 'Catégories A et B', total: 85000, mode: '1x', echeancier: [85000], versements: [{ recu: 'MC-2026-00002', montant: 85000, moyen: 'Orange Money', reference: '', le: ilYa(40) }], creeLe: ilYa(41) },
    { id: 'c3', eleveId: 'e2', eleveNom: 'Grâce Yao', eleveTelephone: '0700000012', formuleId: 'a', formule: 'Catégorie A', total: 65000, mode: '1x', echeancier: [65000], versements: [], declarations: [{ id: 'dc1', moyen: 'Wave', montant: 65000, reference: 'EXEMPLE-WAVE-0001', telephone: '2250700000012', le: ilYa(1), statut: 'a_verifier' }], creeLe: ilYa(3) },
  ] as Any[],
  recus: 2,
  ecoles: structuredClone(ecoles) as Any[],
  demandes: [
    { id: 'd1', eleveId: 'e0', type: 'inscription', autoEcoleId: 'lagune', offreId: 'lagune-b', date: jour(2), creneau: '09:00', message: 'Je suis disponible le matin', statut: 'nouvelle', reponse: '', creeLe: ilYa(2) },
    { id: 'd2', eleveId: 'e2', type: 'lecon', autoEcoleId: 'yop', date: jour(3), creneau: '15:30', message: '', statut: 'nouvelle', reponse: '', creeLe: ilYa(5) },
    { id: 'd6', eleveId: 'e1', type: 'vehicule', moniteurId: 'mon2', vehiculeId: 'v2', boite: 'automatique', duree: 2, lieu: 'Cocody Angré, devant la pharmacie', depart: { lat: 5.3712, lng: -3.9892 }, arrivee: { lat: 5.3555, lng: -4.0063 }, distanceKm: 3.2, prixTrajet: 2000, autoEcoleId: 'lagune', date: jour(2), creneau: '09:00', message: '', statut: 'confirmee', reponse: '', creeLe: ilYa(3) },
    { id: 'd3', eleveId: 'e3', type: 'inscription', autoEcoleId: 'plateau', offreId: 'plateau-b', date: jour(1), creneau: '10:00', message: '', statut: 'confirmee', reponse: 'Venez avec votre pièce d\'identité.', creeLe: ilYa(30) },
    { id: 'd4', eleveId: 'e1', type: 'lecon', autoEcoleId: 'lagune', date: jour(4), creneau: '17:00', message: 'Créneau du soir si possible', statut: 'nouvelle', reponse: '', creeLe: ilYa(8) },
    { id: 'd5', eleveId: 'e4', type: 'lecon', autoEcoleId: 'lagune', date: jour(-1), creneau: '07:00', message: '', statut: 'annulee', reponse: '', creeLe: ilYa(60) },
  ] as Any[],
  journal: [
    { at: ilYa(1), par: 'u-admin', action: 'connexion', cible: 'u-admin' },
    { at: ilYa(20), par: 'u-supp', action: 'demande confirmee', cible: 'd3' },
    { at: ilYa(48), par: 'u-admin', action: 'membre ajouté (support)', cible: 'u-supp' },
  ] as Any[],
  config: { telephoneAide: '2250788005332', emailAide: '', lienPaiement: '', prixFormule: 35000, prixPriseEnCharge: 1000, prixKm: 300, fraisVisite: 21100, fraisPermis: 12500, paiement: { wave: { numero: '', lien: '' }, orange: { numero: '' } } } as Any,
  notes: [
    { id: 'no1', eleveId: 'e0', note: 14, sur: 20, domaine: 'conduite', commentaire: 'Bonne maîtrise du volant. Regarder plus souvent les rétroviseurs.', moniteurId: 'mon1', par: 'u-ecole', parNom: 'Auto-école Lagune', le: ilYa(30) },
    { id: 'no2', eleveId: 'e0', note: 11.5, sur: 20, domaine: 'manoeuvres', commentaire: 'Le créneau est encore hésitant.', moniteurId: 'mon2', par: 'u-ecole', parNom: 'Auto-école Lagune', le: ilYa(80) },
    { id: 'no3', eleveId: 'e1', note: 16, sur: 20, domaine: 'code', commentaire: 'Très bon examen blanc.', moniteurId: null, par: 'u-supp', parNom: 'Support', le: ilYa(12) },
    { id: 'no4', eleveId: 'e4', note: 17.5, sur: 20, domaine: 'circulation', commentaire: 'Prête pour l\'examen.', moniteurId: 'mon1', par: 'u-ecole', parNom: 'Auto-école Lagune', le: ilYa(50) },
  ] as Any[],
  images: {} as Record<string, { url: string; majLe: string }>,
  affiches: [
    { id: 'aff-promo', titre: 'Permis B à 35 000 F', texte: 'Code et conduite, jusqu\'au 31 janvier.', action: 'promo', finLe: null as string | null, statut: 'lancee', creeLe: '2026-12-28T09:00:00Z', lanceeLe: '2026-12-28T09:05:00Z' as string | null },
    { id: 'aff-moto', titre: 'Permis moto : -20 %', texte: 'Pour les 20 premiers inscrits.', action: 'formules', finLe: null as string | null, statut: 'brouillon', creeLe: '2026-12-30T10:00:00Z', lanceeLe: null as string | null },
  ] as { id: string; titre: string; texte: string; action: string; finLe: string | null; statut: string; creeLe: string; lanceeLe: string | null }[],
  jetons: {} as Record<string, string>,
}

/** Rubriques de l'appli dont l'image peut être changée (mêmes clés que le serveur). */
export const RUBRIQUES = [
  { cle: 'banniere', nom: 'Bannière publicitaire', ou: 'En haut de toutes les rubriques (format large, 4 fois plus large que haut)' },
  { cle: 'promo', nom: 'Offre promotionnelle', ou: 'Onglet Offres, grand encart du haut' },
  { cle: 'offres', nom: 'Nos offres', ou: 'Onglet Offres et page Nos offres' },
  { cle: 'examen', nom: 'Examen blanc', ou: 'Onglet Code' },
  { cle: 'series', nom: 'Séries de quiz', ou: 'Onglet Code' },
  { cle: 'theorie', nom: 'Cours de théorie', ou: 'Onglet Code' },
  { cle: 'panneaux', nom: 'Panneaux de signalisation', ou: 'Onglet Code' },
  { cle: 'erreurs', nom: 'Mes erreurs', ou: 'Onglet Code' },
  { cle: 'stats', nom: 'Mes statistiques', ou: 'Onglet Code' },
  { cle: 'vehicule', nom: 'Commander un véhicule', ou: 'Onglet Conduite' },
  { cle: 'autoecoles', nom: 'Offres des auto-écoles', ou: 'Onglet Conduite' },
  { cle: 'livret', nom: "Livret d'apprentissage", ou: 'Onglet Conduite' },
  { cle: 'heures', nom: 'Mes heures de conduite', ou: 'Onglet Conduite' },
  { cle: 'notes', nom: 'Mes notes', ou: 'Onglet Profil et Conduite' },
  { cle: 'theme-circulation', nom: 'Questions : Circulation routière', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-conducteur', nom: 'Questions : Le conducteur', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-route', nom: 'Questions : La route', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-usagers', nom: 'Questions : Les autres usagers', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-divers', nom: 'Questions : Notions diverses', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-secours', nom: 'Questions : Premiers secours', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-vehicule', nom: 'Questions : Prendre et quitter son véhicule', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-mecanique', nom: 'Questions : Mécanique et équipements', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-securite', nom: 'Questions : Sécurité du passager et du véhicule', ou: 'Quiz, questions sans panneau' },
  { cle: 'theme-environnement', nom: 'Questions : Environnement', ou: 'Quiz, questions sans panneau' },
]

const pub = (u: Any) => ({ id: u.id, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, categorie: u.categorie ?? 'B', autoEcoleId: u.autoEcoleId ?? null, dateExamen: u.dateExamen ?? null, creeLe: u.creeLe, aChanger: !!u.aChanger, acces: u.role === 'eleve' ? db.commandes.some((c) => c.eleveId === u.id && c.versements.length > 0) : undefined })
const vue = (c: Any) => {
  const paye = c.versements.reduce((s: number, v: Any) => s + v.montant, 0)
  const prochain = paye >= c.total ? 0 : Math.min(c.echeancier[c.versements.length] ?? c.total - paye, c.total - paye)
  return { ...c, paye, reste: c.total - paye, prochain, statut: paye >= c.total ? 'payee' : paye > 0 ? 'en_cours' : 'en_attente' }
}
const membre = (u: Any) => ({ ...pub(u), actif: u.actif !== false, derniereConnexion: u.derniereConnexion ?? null, autoEcole: db.ecoles.find((a) => a.id === u.autoEcoleId)?.nom ?? null })
const journal = (par: string, action: string, cible: string) => db.journal.push({ at: now(), par, action, cible })
/** Versement : reçu numéroté et notification « Paiement reçu » envoyée à l'élève, comme sur le serveur. */
const versement = (c: Any, montant: number, moyen: string, reference: string) => {
  db.recus++
  const v = { recu: `MC-${new Date().getFullYear()}-${String(db.recus).padStart(5, '0')}`, montant, moyen, reference, le: now() }
  c.versements.push(v)
  const reste = vue(c).reste
  const f = (n: number) => `${n.toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} F`
  db.notifications.push({ id: uid(), titre: 'Paiement reçu', message: `Nous avons bien reçu ${f(montant)} (${moyen}). Reçu ${v.recu}. ${reste > 0 ? `Reste à payer : ${f(reste)}.` : 'Votre formule est entièrement payée.'}`, type: 'paiement', cible: 'eleve', autoEcoleId: null, eleveId: c.eleveId, creeLe: now(), par: null, lues: {} })
  journal('u-admin', `versement ${v.recu} (${montant} FCFA)`, c.eleveId)
  return v
}

export function previewApi(path: string, method: string, b: B, token: string | null): unknown {
  const me = token ? db.users.find((u) => u.id === db.jetons[token] && u.actif !== false) : undefined
  const role = (...roles: string[]) => {
    if (!me) fail(401, 'Connexion requise.')
    if (path.startsWith('/gestion') && me!.aChanger) fail(403, 'Changez d\'abord votre mot de passe provisoire.', 'MOT_DE_PASSE_A_CHANGER')
    if (roles.length && !roles.includes(me!.role)) fail(403, 'Vous n\'avez pas accès à cette fonction.')
    return me!
  }
  const ecoleDe = (u: Any) => (u.role === 'ecole' ? u.autoEcoleId : null)
  const chemin = path.split('?')[0]
  const [, , res, id, sub] = chemin.split('/')
  const k = `${method} ${chemin.startsWith('/gestion') ? `/gestion/${res}${id ? (sub ? '/:id/' + sub : '/:id') : ''}` : chemin}`

  semerCal()
  switch (k) {
    case 'POST /auth/connexion': {
      const t = String(b?.telephone ?? '').replace(/\D/g, '')
      const u = db.users.find((x) => x.telephone === t && x.actif !== false && x.mdp === b?.motDePasse)
      if (!u) fail(401, 'Numéro ou mot de passe incorrect.')
      const j = `t${seq++}`; db.jetons[j] = u!.id; u!.derniereConnexion = now()
      if (u!.role !== 'eleve') journal(u!.id, 'connexion', u!.id)
      return { jeton: j, utilisateur: pub(u!) }
    }
    case 'GET /moi': return pub(role())
    case 'POST /moi/mot-de-passe': {
      const u = role()
      if (b?.actuel !== u.mdp) fail(400, 'Mot de passe actuel incorrect.')
      if ((b?.nouveau ?? '').length < 8) fail(400, 'Nouveau mot de passe : 8 caractères au moins')
      if (b?.nouveau === b?.actuel) fail(400, 'Choisissez un mot de passe différent de l\'actuel.')
      u.mdp = b!.nouveau; u.aChanger = false
      return { ok: true, jeton: token }
    }
    case 'GET /config': return { ...db.config, paiementAuto: { wave: true, orange: true } }
    case 'GET /gestion/paiements-en-ligne': {
      role('admin', 'gestionnaire')
      // Aperçu : exemples de paiements automatiques (inventés).
      const ex = db.users.filter((x) => x.role === 'eleve').slice(0, 3)
      const il = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()
      return { actif: { wave: true, orange: true }, liste: ex.map((u, i) => ({ ref: `MCEXEMPLE${i + 1}`, moyen: i % 2 ? 'orange' : 'wave', montant: i === 2 ? 35000 : 50000, statut: i === 1 ? 'en_attente' : 'paye', creeLe: il(i * 5 + 1), payeLe: i === 1 ? null : il(i * 5), recu: i === 1 ? null : `MC-2026-0010${i}`, motif: null, eleve: `${u.prenom} ${u.nom}` })) }
    }
    case 'GET /gestion/calendrier': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      return db.users.filter((x) => x.role === 'eleve' && (!e || x.autoEcoleId === e)).map((x): Any => ({ eleveId: x.id, eleve: `${x.prenom} ${x.nom}`, telephone: x.telephone, ...etatCal(calendriers[x.id]) })).sort((a, c) => (a.code ?? '9999').localeCompare(c.code ?? '9999'))
    }
    case 'PUT /gestion/calendrier/:id': {
      role('admin', 'gestionnaire', 'support', 'ecole')
      const x = db.users.find((y) => y.id === id && y.role === 'eleve') ?? fail(404, 'Élève introuvable.')
      const c = { ...(calendriers[id] ?? {}) }
      if (b?.visite !== undefined) c.visite = b.visite
      if (b?.code !== undefined) c.code = b.code; else if (b?.visite) c.code = ajJ(b.visite, 14)
      if (b?.conduite !== undefined) c.conduite = b.conduite; else if (c.code && c.code !== calendriers[id]?.code) c.conduite = ajJ(c.code, 10)
      calendriers[id] = c
      alertes.push({ id: uid(), type: 'dates', eleve: `${x.prenom} ${x.nom}`, message: 'Dates modifiées par l\'équipe.', creeLe: now(), lue: true })
      return etatCal(c)
    }
    case 'GET /gestion/alertes': { role('admin', 'gestionnaire', 'support', 'ecole'); return [...alertes].reverse() }
    case 'POST /gestion/alertes/:id': { role('admin', 'gestionnaire', 'support', 'ecole'); alertes.forEach((a) => { a.lue = true }); return { ok: true } }
    case 'GET /gestion/push':
      return { actif: true, appareils: 3, eleves: 2 }
    case 'GET /gestion/resume': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const dem = db.demandes.filter((d) => !e || d.autoEcoleId === e)
      const el = db.users.filter((x) => x.role === 'eleve' && (!e || x.autoEcoleId === e))
      const rs = el.map((x) => db.progressions[x.id]?.resume).filter(Boolean)
      const parStatut = Object.fromEntries(['nouvelle', 'confirmee', 'refusee', 'annulee'].map((s) => [s, dem.filter((d) => d.statut === s).length]))
      const semaine = new Date(Date.now() - 7 * 86400000).toISOString()
      return {
        demandesNouvelles: parStatut.nouvelle, demandes: dem.length, parStatut, eleves: el.length, inscritsSemaine: el.filter((x) => x.creeLe >= semaine).length,
        preparationMoyenne: rs.length ? Math.round(rs.reduce((s, r) => s + r.preparation, 0) / rs.length) : null, prets: rs.filter((r) => r.preparation >= 85).length,
        autoEcoles: e ? 1 : db.ecoles.filter((a) => a.actif !== false).length, equipe: e ? null : db.users.filter((x) => x.role !== 'eleve' && x.actif !== false).length,
        tempsMoyenMinutes: rs.length ? Math.round(rs.reduce((s, r) => s + (r.tempsMinutes ?? 0), 0) / rs.length) : null, examensPasses: rs.reduce((s, r) => s + (r.examens ?? 0), 0),
        examens7Jours: el.reduce((s, x) => { const c = etatCal(calendriers[x.id]); return s + [c.joursAvantCode, c.joursAvantConduite].filter((j: number | null) => j != null && j >= 0 && j <= 7).length }, 0), alertesNonLues: alertes.filter((x) => !x.lue).length, leconsAValider: db.lecons.filter((l) => l.statut === 'a_valider').length,
        paiementsEnAttente: e ? null : db.commandes.filter((c) => vue(c).statut === 'en_attente').length, encaisse: e ? null : db.commandes.reduce((s, c) => s + vue(c).paye, 0),
        promoARappeler: e ? null : db.inscriptionsPromo.filter((i: Any) => i.statut === 'a_rappeler').length,
        messagesNonLus: db.messages.filter((m) => m.de === 'eleve' && !m.lu && el.some((x) => x.id === m.eleveId)).length,
        attestations: db.attestations.filter((x) => el.some((y) => y.id === x.eleveId)).length,
        paiementsDeclares: e ? null : db.commandes.reduce((s, c) => s + (c.declarations ?? []).filter((d: Any) => d.statut === 'a_verifier').length, 0),
        noteMoyenne: (() => { const l = db.notes.filter((n) => el.some((x) => x.id === n.eleveId)); return l.length ? Math.round((l.reduce((a, n) => a + n.note, 0) / l.length) * 10) / 10 : null })(),
        ...(() => {
          const jours = Array.from({ length: 14 }, (_, i) => new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10))
          const vs = e ? null : db.commandes.flatMap((c: Any) => c.versements ?? [])
          const tr: [number, number, string][] = [[0, 25, 'Moins de 25'], [25, 50, '25 à 49'], [50, 85, '50 à 84'], [85, 101, '85 et plus']]
          return {
            inscriptionsParJour: jours.map((j) => ({ jour: j, n: el.filter((x) => (x.creeLe ?? '').slice(0, 10) === j).length })),
            encaissementsParJour: vs ? jours.map((j) => ({ jour: j, n: vs.filter((v: Any) => (v.le ?? '').slice(0, 10) === j).reduce((s: number, v: Any) => s + v.montant, 0) })) : null,
            repartitionPreparation: tr.map(([a, b, l]) => ({ tranche: l, n: rs.filter((r) => r.preparation >= a && r.preparation < b).length })),
          }
        })(),
        dernieresDemandes: [...dem].sort((a, c) => c.creeLe.localeCompare(a.creeLe)).slice(0, 5).map((d) => ({ id: d.id, type: d.type, statut: d.statut, date: d.date, creneau: d.creneau, autoEcole: db.ecoles.find((a) => a.id === d.autoEcoleId)?.nom ?? '', eleve: (() => { const x = db.users.find((y) => y.id === d.eleveId); return x ? `${x.prenom} ${x.nom}` : '' })() })),
      }
    }
    case 'GET /gestion/demandes': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      return db.demandes.filter((d) => !e || d.autoEcoleId === e).sort((a, c) => c.creeLe.localeCompare(a.creeLe)).map((d) => {
        const x = db.users.find((y) => y.id === d.eleveId); const a = db.ecoles.find((y) => y.id === d.autoEcoleId)
        const m = db.moniteurs.find((y) => y.id === d.moniteurId); const v = db.vehicules.find((y) => y.id === d.vehiculeId)
        return { ...d, eleve: x ? { prenom: x.prenom, nom: x.nom, telephone: x.telephone } : null, autoEcole: a?.nom ?? '', offre: a?.offres?.find((o: Any) => o.id === d.offreId)?.titre ?? '', moniteur: m ? { prenom: m.prenom, nom: m.nom } : null, vehicule: v ? { marque: v.marque, modele: v.modele, immatriculation: v.immatriculation } : null }
      })
    }
    case 'PATCH /gestion/demandes/:id': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const d = db.demandes.find((x) => x.id === id && (!e || x.autoEcoleId === e)) ?? fail(404, 'Demande introuvable.')
      if (d.statut === 'annulee') fail(409, 'L\'élève a annulé cette demande.')
      for (const [cle, champ] of [['moniteurs', 'moniteurId'], ['vehicules', 'vehiculeId']] as const) if (b?.[champ]) { if (!db[cle].some((x) => x.id === b[champ] && x.autoEcoleId === d.autoEcoleId)) fail(400, 'Ce moniteur ou ce véhicule n\'est pas dans cette auto-école.'); d[champ] = b[champ] }
      d.statut = b?.statut; d.reponse = b?.reponse ?? ''; journal(u.id, `demande ${b?.statut}`, d.id)
      return d
    }
    case 'PUT /gestion/demandes/:id/position': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const d = db.demandes.find((x) => x.id === id && (!e || x.autoEcoleId === e)) ?? fail(404, 'Demande introuvable.')
      if (d.type !== 'vehicule') fail(400, 'Seulement pour une commande de véhicule.')
      if (d.statut !== 'confirmee') fail(409, 'Confirmez d\'abord la commande.')
      d.position = { lat: Number(b?.lat), lng: Number(b?.lng), le: new Date().toISOString() }
      return { ok: true }
    }
    case 'GET /gestion/eleves': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      return db.users.filter((x) => x.role === 'eleve' && (!e || x.autoEcoleId === e)).map((x) => ({ ...pub(x), resume: db.progressions[x.id]?.resume ?? null, majLe: db.progressions[x.id]?.majLe ?? null }))
    }
    case 'GET /gestion/eleves/:id': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const x = db.users.find((y) => y.id === id && y.role === 'eleve' && (!e || y.autoEcoleId === e))
      if (!x) fail(404, 'Élève introuvable.')
      return { ...pub(x!), autoEcole: db.ecoles.find((a) => a.id === x!.autoEcoleId)?.nom ?? null, resume: db.progressions[x!.id]?.resume ?? null, majLe: db.progressions[x!.id]?.majLe ?? null,
        demandes: db.demandes.filter((d) => d.eleveId === x!.id).length, commandes: e ? [] : db.commandes.filter((c) => c.eleveId === x!.id).map(vue) }
    }
    case 'GET /gestion/cours': {
      role('admin', 'gestionnaire')
      const img = (k: string) => db.images[k]?.url ?? null
      return { icones: ICONES_COURS, personnalises: db.cours != null, cours: coursActuels().map((c: Any) => ({ ...c, image: img(`cours-${c.id}`), lessons: c.lessons.map((l: Any) => ({ ...l, image: img(`lecon-${l.id}`) })) })) }
    }
    case 'PUT /gestion/cours': {
      const u = role('admin', 'gestionnaire')
      const l = b?.cours
      if (!Array.isArray(l) || l.length === 0) fail(400, 'Il faut au moins un cours.')
      const ids = new Set<string>()
      for (const c of l as Any[]) {
        for (const x of [c, ...(c.lessons ?? [])]) { if (!/^[a-z0-9-]{1,60}$/.test(x.id) || ids.has(x.id)) fail(400, `Identifiant invalide ou en double (${x.id}).`); ids.add(x.id); if (!String(x.titre ?? '').trim()) fail(400, `Titre obligatoire (${x.id}).`) }
        for (const x of c.lessons ?? []) for (const bl of x.blocks ?? []) { if ((bl.t === 'list' && !(bl.items ?? []).every((i: string) => i.trim())) || (['p', 'tip', 'warn'].includes(bl.t) && !String(bl.text ?? '').trim())) fail(400, `Leçon ${x.id} : un bloc est vide.`) }
      }
      db.cours = structuredClone(l); journal(u.id, 'cours modifiés', '')
      return { ok: true }
    }
    case 'GET /gestion/inscriptions-promo': role('admin', 'gestionnaire', 'support'); return [...db.inscriptionsPromo].sort((a, c) => c.creeLe.localeCompare(a.creeLe))
    case 'PATCH /gestion/inscriptions-promo/:id': {
      const u = role('admin', 'gestionnaire', 'support')
      const i = db.inscriptionsPromo.find((x) => x.id === id) ?? fail(404, 'Inscription introuvable.')
      i.statut = b?.statut; if (b?.note !== undefined) i.note = b.note; i.majLe = new Date().toISOString(); journal(u.id, `inscription promo : ${b?.statut}`, i.id)
      return i
    }
    case 'GET /gestion/paiements': role('admin', 'gestionnaire'); return [...db.commandes].sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map(vue)
    case 'POST /gestion/paiements/:id/versements': {
      role('admin', 'gestionnaire')
      const c = db.commandes.find((x) => x.id === id)
      if (!c) fail(404, 'Commande introuvable.')
      const m = Number(b?.montant)
      if (!Number.isInteger(m) || m < 1) fail(400, 'Montant : nombre entier attendu.')
      if (m > vue(c!).reste) fail(400, `Montant : ${vue(c!).reste} FCFA au plus (reste à payer)`)
      const v = versement(c!, m, b?.moyen ?? 'Wave', b?.reference ?? '')
      return { commande: vue(c!), versement: v }
    }
    case 'GET /gestion/auto-ecoles': { const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u); return db.ecoles.filter((a) => !e || a.id === e) }
    case 'POST /gestion/auto-ecoles': {
      const u = role('admin', 'gestionnaire')
      if (!b?.nom?.trim() || !b?.commune?.trim()) fail(400, 'Nom et commune requis.')
      const a: Any = { id: uid(), adresse: '', telephone: '', categories: ['B'], creneaux: ['08:00', '10:00', '15:00'], actif: true, offres: [] as Any[], note: 0, avis: 0, ...b }
      a.offres = (a.offres as Any[]).map((o) => ({ ...o, id: o.id || uid() }))
      db.ecoles.push(a); journal(u.id, 'auto-école créée', a.id)
      return a
    }
    case 'PUT /gestion/auto-ecoles/:id': {
      const u = role('admin', 'gestionnaire', 'ecole'); const e = ecoleDe(u)
      const a = db.ecoles.find((x) => x.id === id && (!e || x.id === e)) ?? fail(404, 'Auto-école introuvable.')
      if (!b?.nom?.trim() || !b?.commune?.trim()) fail(400, 'Nom et commune requis.')
      if ((b?.offres ?? []).some((o: Any) => !o.titre || !(o.prix >= 0))) fail(400, 'Offres : chaque offre a besoin d\'un titre et d\'un prix.')
      const { actif, ...rest } = b!
      Object.assign(a, rest, e ? {} : { actif }); a.offres = (a.offres as Any[]).map((o) => ({ ...o, id: o.id || uid() }))
      journal(u.id, 'auto-école modifiée', a.id)
      return a
    }
    case 'PUT /gestion/config': {
      role('admin')
      const lien = String(b?.lienPaiement ?? '')
      if (lien && !/^https:\/\/\S+$/.test(lien)) fail(400, 'Lien de paiement : adresse https:// attendue.')
      const num = (v: unknown) => String(v ?? '').replace(/\D/g, '').slice(-10)
      for (const [k, v] of [['Numéro marchand Wave', b?.waveNumero], ['Numéro Orange Money', b?.orangeNumero]] as const) if (v && num(v).length !== 10) fail(400, `${k} : numéro ivoirien à 10 chiffres attendu`)
      if (b?.waveLien && !/^https:\/\/\S+$/.test(b.waveLien)) fail(400, 'Lien de paiement Wave : adresse https:// attendue.')
      if (b?.banniereLien && !/^https:\/\/\S+$/.test(b.banniereLien)) fail(400, 'Lien de la bannière : adresse https:// attendue.')
      db.config = { telephoneAide: b?.telephoneAide ? `225${String(b.telephoneAide).replace(/\D/g, '').slice(-10)}` : '', emailAide: b?.emailAide ?? '', lienPaiement: lien, prixFormule: Number(b?.prixFormule ?? db.config.prixFormule), prixPriseEnCharge: Number(b?.prixPriseEnCharge ?? db.config.prixPriseEnCharge ?? 1000), prixKm: Number(b?.prixKm ?? db.config.prixKm ?? 300),
        paiement: { wave: { numero: b?.waveNumero ? num(b.waveNumero) : '', lien: b?.waveLien ?? '' }, orange: { numero: b?.orangeNumero ? num(b.orangeNumero) : '' } },
        banniere: { active: b?.banniereActive === true, texte: String(b?.banniereTexte ?? ''), lien: String(b?.banniereLien ?? '') } }
      journal(me!.id, 'réglages modifiés', '')
      return db.config
    }
    case 'GET /gestion/images': role('admin', 'gestionnaire'); return RUBRIQUES.map((r) => ({ ...r, image: db.images[r.cle]?.url ?? null, majLe: db.images[r.cle]?.majLe ?? null }))
    case 'GET /gestion/affiches': role('admin', 'gestionnaire'); return [...db.affiches].sort((a, c) => c.creeLe.localeCompare(a.creeLe)).map((a) => ({ ...a, image: db.images[`affiche-${a.id}`]?.url ?? null }))
    case 'POST /gestion/affiches': {
      const u = role('admin', 'gestionnaire')
      if (!String(b?.titre ?? '').trim()) fail(400, 'Le titre est obligatoire.')
      const a = { id: uid(), titre: String(b!.titre).trim(), texte: String(b?.texte ?? ''), action: String(b?.action ?? 'aucune'), finLe: (b?.finLe as string) || null, statut: 'brouillon', creeLe: now(), lanceeLe: null }
      db.affiches.push(a); journal(u.id, `affiche préparée : ${a.titre}`, a.id); return { ...a, image: null }
    }
    case 'PUT /gestion/affiches/:id': {
      role('admin', 'gestionnaire'); const a = db.affiches.find((x) => x.id === id) ?? fail(404, 'Affiche introuvable.')
      Object.assign(a, { titre: String(b?.titre ?? a.titre).trim(), texte: String(b?.texte ?? ''), action: String(b?.action ?? a.action), finLe: (b?.finLe as string) || null })
      return { ...a, image: db.images[`affiche-${a.id}`]?.url ?? null }
    }
    case 'DELETE /gestion/affiches/:id': role('admin', 'gestionnaire'); db.affiches = db.affiches.filter((x) => x.id !== id); return { ok: true }
    case 'POST /gestion/affiches/:id/lancer': {
      const u = role('admin', 'gestionnaire'); const a = db.affiches.find((x) => x.id === id) ?? fail(404, 'Affiche introuvable.')
      const premiere = a.statut !== 'lancee' && !a.lanceeLe
      a.statut = 'lancee'; a.lanceeLe = now()
      if (premiere) db.notifications.push({ id: uid(), titre: `Nouvelle offre : ${a.titre}`.slice(0, 80), message: a.texte || 'Découvrez la nouvelle offre dans l\'appli Mondial Code.', type: 'promo', cible: 'tous', autoEcoleId: null, eleveId: null, creeLe: now(), par: u.id, lues: {} })
      journal(u.id, `offre lancée : ${a.titre}`, a.id); return { ...a, notificationEnvoyee: premiere }
    }
    case 'POST /gestion/affiches/:id/arreter': { role('admin', 'gestionnaire'); const a = db.affiches.find((x) => x.id === id) ?? fail(404, 'Affiche introuvable.'); a.statut = 'arretee'; return a }
    case 'PUT /gestion/images/:id': {
      role('admin', 'gestionnaire')
      if (!RUBRIQUES.some((r) => r.cle === id) && !/^(cours|lecon|question|affiche|moniteur)-[a-z0-9-]+$/.test(String(id))) fail(404, 'Rubrique inconnue.')
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(String(b?.dataUrl ?? ''))) fail(400, 'Envoyez une image JPEG, PNG ou WebP.')
      db.images[id] = { url: b!.dataUrl, majLe: now() }
      journal(me!.id, `image changée : ${id}`, '')
      return { cle: id, image: b!.dataUrl }
    }
    case 'DELETE /gestion/images/:id': { role('admin', 'gestionnaire'); delete db.images[id]; journal(me!.id, `image d'origine remise : ${id}`, ''); return { cle: id, image: null } }
    case 'GET /gestion/equipe': role('admin'); return db.users.filter((u) => u.role !== 'eleve').map(membre)
    case 'POST /gestion/equipe': {
      const u = role('admin')
      const t = String(b?.telephone ?? '').replace(/\D/g, '')
      if (!b?.prenom?.trim() || !b?.nom?.trim()) fail(400, 'Prénom et nom requis.')
      if (t.length !== 10) fail(400, 'Téléphone : numéro ivoirien à 10 chiffres attendu')
      if (db.users.some((x) => x.telephone === t)) fail(409, 'Ce numéro a déjà un compte.')
      if (b?.role === 'ecole' && !db.ecoles.some((a) => a.id === b.autoEcoleId)) fail(400, 'Auto-école : auto-école requise pour ce rôle')
      const mdp = mdpProvisoire()
      const x = { id: uid(), prenom: b!.prenom.trim(), nom: b!.nom.trim(), telephone: t, role: b!.role, autoEcoleId: b!.role === 'ecole' ? b!.autoEcoleId : null, mdp, aChanger: true, actif: true, creeLe: now() }
      db.users.push(x); journal(u.id, `membre ajouté (${x.role})`, x.id)
      return { membre: membre(x), motDePasseProvisoire: mdp }
    }
    case 'PATCH /gestion/equipe/:id': {
      const u = role('admin')
      const x = db.users.find((y) => y.id === id && y.role !== 'eleve') ?? fail(404, 'Membre introuvable.')
      if (x.id === u.id && (b?.actif === false || (b?.role && b.role !== 'admin'))) fail(400, 'Vous ne pouvez pas retirer vos propres droits d\'administrateur.')
      const admins = db.users.filter((y) => y.role === 'admin' && y.actif !== false).length
      if (x.role === 'admin' && ((b?.role && b.role !== 'admin') || b?.actif === false) && admins <= 1) fail(400, 'Il faut garder au moins un administrateur actif.')
      const r = b?.role ?? x.role
      const ec = r === 'ecole' ? (b?.autoEcoleId ?? x.autoEcoleId) : null
      if (r === 'ecole' && !db.ecoles.some((a) => a.id === ec)) fail(400, 'Auto-école : auto-école requise pour ce rôle')
      const avant = { ...x }
      x.role = r; x.autoEcoleId = ec; if (b?.actif !== undefined) x.actif = b.actif
      journal(u.id, `membre ${[b?.role && b.role !== avant.role ? `rôle ${avant.role} → ${b.role}` : '', b?.actif === false ? 'désactivé' : '', b?.actif === true && avant.actif === false ? 'réactivé' : ''].filter(Boolean).join(', ') || 'modifié'}`, x.id)
      return membre(x)
    }
    case 'POST /gestion/equipe/:id/reinitialiser': {
      const u = role('admin')
      const x = db.users.find((y) => y.id === id && y.role !== 'eleve') ?? fail(404, 'Membre introuvable.')
      const mdp = mdpProvisoire(); x.mdp = mdp; x.aChanger = true; journal(u.id, 'mot de passe réinitialisé', x.id)
      return { motDePasseProvisoire: mdp }
    }
    case 'GET /gestion/series': role('admin', 'gestionnaire'); return { icones: ICONES_SERIES, series: [...db.series].sort((a, c) => a.ordre - c.ordre).map((x) => ({ ...x, questions: db.questions.filter((q) => q.theme === x.id).length, actives: db.questions.filter((q) => q.theme === x.id && q.actif).length })) }
    case 'POST /gestion/series': {
      const u = role('admin', 'gestionnaire')
      if (!String(b?.titre ?? '').trim()) fail(400, 'Nom : requis')
      const sid = String(b!.titre).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || uid()
      if (db.series.some((x) => x.id === sid)) fail(409, 'Une série porte déjà cet identifiant.')
      const x = { id: sid, titre: String(b!.titre).trim(), icon: b!.icon, ordre: b!.ordre ?? db.series.length + 1, actif: b!.actif ?? true }
      db.series.push(x); journal(u.id, 'série ajoutée', sid); return x
    }
    case 'PUT /gestion/series/:id': { const u = role('admin', 'gestionnaire'); const x = db.series.find((y) => y.id === id) ?? fail(404, 'Série introuvable.'); Object.assign(x, { titre: b?.titre, icon: b?.icon, ...(b?.ordre != null ? { ordre: b.ordre } : {}), actif: b?.actif ?? x.actif }); journal(u.id, 'série modifiée', x.id); return x }
    case 'GET /gestion/questions': role('admin', 'gestionnaire'); return [...db.questions].sort((a, c) => a.ordre - c.ordre).map((q) => ({ ...q, image: db.images[`question-${q.id}`]?.url ?? null }))
    case 'POST /gestion/questions': case 'PUT /gestion/questions/:id': {
      const u = role('admin', 'gestionnaire')
      const ch: string[] = (b?.choices ?? []).map((x: string) => String(x).trim())
      if (!String(b?.q ?? '').trim() || !String(b?.why ?? '').trim() || ch.length < 2 || ch.some((x) => !x)) fail(400, 'Énoncé, explication et au moins 2 réponses sont requis.')
      if (!(b?.good ?? []).length || b!.good.some((i: number) => i < 0 || i >= ch.length)) fail(400, 'Bonne réponse : hors de la liste')
      const champs = { theme: b!.theme, q: String(b!.q).trim(), choices: ch, good: [...b!.good].sort(), why: String(b!.why).trim(), sign: b!.sign || null, actif: b!.actif ?? true }
      if (id) { const x = db.questions.find((y) => y.id === id) ?? fail(404, 'Question introuvable.'); Object.assign(x, champs, b!.ordre != null ? { ordre: b!.ordre } : {}); journal(u.id, 'question modifiée', x.id); return x }
      const x = { id: `q-${uid()}`, ...champs, ordre: b!.ordre ?? Math.max(0, ...db.questions.map((y) => y.ordre)) + 1 }
      db.questions.push(x); journal(u.id, 'question ajoutée', x.id); return x
    }
    case 'DELETE /gestion/questions/:id': { const u = role('admin', 'gestionnaire'); db.questions = db.questions.filter((y) => y.id !== id); journal(u.id, 'question supprimée', String(id)); return { ok: true } }
    case 'GET /gestion/achats-stores': {
      const e = db.users.filter((x) => x.role === 'eleve')
      return [0, 1].filter((i) => e[i]).map((i) => ({ id: `as${i}`, store: i ? 'apple' : 'google', produit: 'acces_code', commande: i ? '2000000123' : 'GPA.0000-0000-0000-00000', essai: true, le: new Date(Date.now() - (i + 1) * 86400000).toISOString(), eleveId: e[i].id, eleveNom: `${e[i].prenom} ${e[i].nom}` }))
    }
    case 'GET /gestion/tentatives': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const out: Any[] = []
      for (const x of db.users.filter((y) => y.role === 'eleve' && (!e || y.autoEcoleId === e))) {
        const r = db.progressions[x.id]?.resume; if (!r) continue
        for (const t of r.examensListe ?? []) out.push({ eleveId: x.id, eleve: `${x.prenom} ${x.nom}`, serie: 'Examen blanc', type: 'examen', le: t.le, secondes: t.secondes, score: t.score, total: t.total })
        for (const t of r.seriesListe ?? []) out.push({ eleveId: x.id, eleve: `${x.prenom} ${x.nom}`, serie: t.nom, type: t.type, le: t.le, secondes: t.secondes, score: t.score, total: t.total })
      }
      return out.map((t): Any => ({ ...t, pourcentage: Math.round(100 * t.score / t.total), reussi: t.type === 'examen' ? t.score >= 35 : t.score / t.total >= 0.8 })).sort((a, c) => c.le.localeCompare(a.le))
    }
    case 'GET /gestion/notifications': {
      role('admin', 'gestionnaire', 'support')
      const el = db.users.filter((x) => x.role === 'eleve')
      const cible = (n: Any, x: Any) => n.cible === 'tous' || (n.cible === 'ecole' && x.autoEcoleId === n.autoEcoleId) || (n.cible === 'eleve' && x.id === n.eleveId)
      const noms = new Map(db.users.map((x) => [x.id, `${x.prenom} ${x.nom}`]))
      return [...db.notifications].sort((a, c) => c.creeLe.localeCompare(a.creeLe)).map((n) => {
        const dest = el.filter((x) => cible(n, x))
        return { ...n, destinataire: n.cible === 'tous' ? 'Tous les élèves' : n.cible === 'ecole' ? `Élèves de ${db.ecoles.find((a) => a.id === n.autoEcoleId)?.nom ?? ''}` : noms.get(n.eleveId) ?? '', destinataires: dest.length, lues: dest.filter((x) => n.lues?.[x.id]).length, parNom: noms.get(n.par) ?? '' }
      })
    }
    case 'POST /gestion/notifications': {
      const u = role('admin', 'gestionnaire', 'support')
      if (!String(b?.titre ?? '').trim() || !String(b?.message ?? '').trim()) fail(400, 'Titre et message : requis')
      const n = { id: uid(), titre: b!.titre.trim(), message: b!.message.trim(), type: b!.type, cible: b!.cible, autoEcoleId: b!.autoEcoleId ?? null, eleveId: b!.eleveId ?? null, creeLe: now(), par: u.id, lues: {} }
      db.notifications.push(n); journal(u.id, 'notification envoyée', n.id); return n
    }
    case 'DELETE /gestion/notifications/:id': role('admin', 'gestionnaire', 'support'); db.notifications = db.notifications.filter((n) => n.id !== id); return { ok: true }
    case 'GET /gestion/messages': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const fils = new Map<string, Any>()
      for (const m of [...db.messages].sort((a, c) => a.creeLe.localeCompare(c.creeLe))) {
        const x = db.users.find((y) => y.id === m.eleveId); if (!x || (e && x.autoEcoleId !== e)) continue
        const f = fils.get(x.id) ?? { eleveId: x.id, eleve: `${x.prenom} ${x.nom}`, telephone: x.telephone, nombre: 0, nonLus: 0, dernier: null }
        f.nombre++; if (m.de === 'eleve' && !m.lu) f.nonLus++; f.dernier = { texte: m.texte, de: m.de, creeLe: m.creeLe, lu: m.lu }; fils.set(x.id, f)
      }
      return [...fils.values()].sort((a, c) => c.dernier.creeLe.localeCompare(a.dernier.creeLe))
    }
    case 'GET /gestion/messages/:id': {
      role('admin', 'gestionnaire', 'support', 'ecole')
      const x = db.users.find((y) => y.id === id) ?? fail(404, 'Élève introuvable.')
      const noms = new Map(db.users.map((y) => [y.id, `${y.prenom} ${y.nom}`]))
      db.messages.forEach((m) => { if (m.eleveId === id && m.de === 'eleve') m.lu = true })
      return { eleve: { id, nom: `${x.prenom} ${x.nom}`, telephone: x.telephone }, messages: db.messages.filter((m) => m.eleveId === id).sort((a, c) => a.creeLe.localeCompare(c.creeLe)).map((m) => ({ id: m.id, de: m.de, texte: m.texte, creeLe: m.creeLe, lu: m.lu, parNom: m.de === 'equipe' ? noms.get(m.par) ?? null : null })) }
    }
    case 'POST /gestion/messages/:id': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole')
      if (!String(b?.texte ?? '').trim()) fail(400, 'Message : requis')
      db.messages.forEach((m) => { if (m.eleveId === id && m.de === 'eleve') m.lu = true })
      const m = { id: uid(), eleveId: id, de: 'equipe', par: u.id, texte: String(b!.texte).trim(), creeLe: now(), lu: false }
      db.messages.push(m); return m
    }
    case 'GET /gestion/attestations': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const noms = new Map(db.users.map((y) => [y.id, `${y.prenom} ${y.nom}`]))
      return db.attestations.filter((a) => !e || a.autoEcoleId === e).sort((a, c) => c.delivreLe.localeCompare(a.delivreLe)).map((a) => ({ ...a, eleve: noms.get(a.eleveId) ?? '', parNom: noms.get(a.par) ?? '' }))
    }
    case 'POST /gestion/attestations': {
      const u = role('admin', 'gestionnaire', 'ecole')
      const x = db.users.find((y) => y.id === b?.eleveId && y.role === 'eleve') ?? fail(404, 'Élève introuvable.')
      db.compteurAttestations++
      const a = { id: uid(), numero: `MC-ATT-${new Date().getFullYear()}-${String(db.compteurAttestations).padStart(5, '0')}`, eleveId: x.id, categorie: b!.categorie, heures: b!.heures, lecons: b!.lecons, mention: b!.mention ?? '', autoEcoleId: x.autoEcoleId ?? null, delivreLe: now(), par: u.id }
      db.attestations.push(a); journal(u.id, 'attestation délivrée', x.id)
      return { ...a, eleve: `${x.prenom} ${x.nom}`, parNom: `${u.prenom} ${u.nom}` }
    }
    case 'GET /gestion/moniteurs-comptes': {
      const u = role('admin', 'gestionnaire', 'ecole'); const e = ecoleDe(u)
      return db.moniteurs.filter((x) => !e || x.autoEcoleId === e).map((m, i) => ({ id: m.id, numero: String(48210 + i * 1379), photo: db.images[`moniteur-${m.id}`]?.url ?? null, compte: i === 0 ? { telephone: m.telephone ?? '', actif: true, derniereConnexion: now() } : null, documents: i === 0 ? { permis: true, carte: true } : {}, avis: i === 0 ? { moyenne: 4.7, nombre: 12 } : { moyenne: null, nombre: 0 }, lecons: i === 0 ? 34 : 0 }))
    }
    case 'POST /gestion/moniteurs/:id/compte': role('admin', 'gestionnaire', 'ecole'); return { motDePasseProvisoire: String(100000 + Math.floor(Math.random() * 900000)), relie: false }
    case 'PUT /gestion/moniteurs/:id/documents': role('admin', 'gestionnaire', 'ecole'); return { documents: b }
    case 'GET /gestion/moniteurs': case 'GET /gestion/vehicules': { const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u); return db[res as 'moniteurs' | 'vehicules'].filter((x) => !e || x.autoEcoleId === e) }
    case 'POST /gestion/moniteurs': case 'POST /gestion/vehicules': case 'PUT /gestion/moniteurs/:id': case 'PUT /gestion/vehicules/:id': {
      const u = role('admin', 'gestionnaire', 'ecole'); const e = ecoleDe(u)
      const liste = db[res as 'moniteurs' | 'vehicules']
      if (e && b?.autoEcoleId !== e) fail(400, 'Auto-école : auto-école inconnue')
      if (id) { const x = liste.find((y) => y.id === id && (!e || y.autoEcoleId === e)) ?? fail(404, 'Introuvable.'); Object.assign(x, b); return x }
      const x = { id: uid(), ...b, actif: b?.actif ?? true }
      liste.push(x); journal(u.id, `${res === 'moniteurs' ? 'moniteur' : 'véhicule'} ajouté`, x.id); return x
    }
    case 'GET /gestion/lecons': {
      const u = role('admin', 'gestionnaire', 'ecole'); const e = ecoleDe(u)
      return db.lecons.filter((l) => !e || l.autoEcoleId === e).sort((a, c) => (a.statut === 'a_valider' ? 0 : 1) - (c.statut === 'a_valider' ? 0 : 1) || c.creeLe.localeCompare(a.creeLe)).map((l) => {
        const m = db.moniteurs.find((x) => x.id === l.moniteurId); const el = db.users.find((x) => x.id === l.eleveId)
        return { ...l, refuseePar: l.refuseePar ?? null, motif: l.motif ?? '', valideePar: l.valideeParNom ?? null, valideeLe: l.valideeLe ?? null, commentaire: l.commentaire ?? '', avis: l.avis ?? null, annuleePar: null,
          eleve: el ? { id: el.id, prenom: el.prenom, nom: el.nom, telephone: el.telephone } : null, moniteur: m ? { id: m.id, prenom: m.prenom, nom: m.nom, numero: '48210', telephone: m.telephone || null } : null, autoEcole: db.ecoles.find((a) => a.id === l.autoEcoleId)?.nom ?? '' }
      })
    }
    case 'POST /gestion/lecons/:id/valider': {
      const u = role('admin', 'gestionnaire', 'ecole'); const l = db.lecons.find((x) => x.id === id) ?? fail(404, 'Leçon introuvable.')
      if (l.statut !== 'a_valider') fail(409, 'Cette leçon a déjà été traitée.')
      if (b?.moniteurId) l.moniteurId = b.moniteurId
      l.statut = 'demandee'; l.valideeParNom = `${u.prenom} ${u.nom}`; l.valideeLe = now(); journal(u.id, 'leçon validée', l.id); return l
    }
    case 'POST /gestion/lecons/:id/refuser': {
      const u = role('admin', 'gestionnaire', 'ecole'); const l = db.lecons.find((x) => x.id === id) ?? fail(404, 'Leçon introuvable.')
      l.statut = 'refusee'; l.refuseePar = 'admin'; l.motif = b?.motif ?? ''; journal(u.id, 'leçon refusée', l.id); return l
    }
    case 'GET /gestion/echanges': {
      const u = role('admin', 'gestionnaire', 'ecole'); const e = ecoleDe(u)
      const el = new Map(db.users.filter((x) => x.role === 'eleve' && (!e || x.autoEcoleId === e)).map((x) => [x.id, `${x.prenom} ${x.nom}`]))
      const nomM = (id: string) => { const m = db.moniteurs.find((x) => x.id === id); return m ? `${m.prenom} ${m.nom}` : 'Moniteur' }
      const out: Any[] = []
      for (const m of db.messages) if (el.has(m.eleveId)) out.push({ id: `m-${m.id}`, type: 'message', le: m.creeLe, de: m.de === 'eleve' ? el.get(m.eleveId) : 'Équipe Mondial Code', vers: m.de === 'eleve' ? 'Équipe Mondial Code' : el.get(m.eleveId), texte: m.texte, eleveId: m.eleveId })
      for (const l of db.lecons) if (el.has(l.eleveId)) {
        out.push({ id: `r-${l.id}`, type: 'reservation', le: l.creeLe, de: el.get(l.eleveId), vers: nomM(l.moniteurId), texte: `Leçon du ${l.date.slice(8, 10)}/${l.date.slice(5, 7)} à ${l.heure}, ${l.lieu} (${(({ a_valider: 'à valider', demandee: 'chez le moniteur', acceptee: 'confirmée', refusee: 'refusée', annulee: 'annulée', faite: 'faite' }) as Record<string, string>)[l.statut] ?? l.statut})`, eleveId: l.eleveId })
        if (l.commentaire) out.push({ id: `c-${l.id}`, type: 'commentaire', le: l.faiteLe, de: nomM(l.moniteurId), vers: el.get(l.eleveId), texte: l.commentaire, eleveId: l.eleveId })
        if (l.avis) out.push({ id: `a-${l.id}`, type: 'avis', le: l.avis.le, de: el.get(l.eleveId), vers: nomM(l.moniteurId), texte: `${'★'.repeat(l.avis.note)} ${l.avis.texte ?? ''}`, eleveId: l.eleveId })
      }
      return out.sort((a, c) => c.le.localeCompare(a.le))
    }
    case 'GET /gestion/notes': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const el = new Map(db.users.filter((x) => x.role === 'eleve' && (!e || x.autoEcoleId === e)).map((x) => [x.id, x]))
      const q = new URLSearchParams(path.split('?')[1] ?? '').get('eleveId')
      return db.notes.filter((n) => el.has(n.eleveId) && (!q || n.eleveId === q)).sort((a, c) => c.le.localeCompare(a.le)).map((n) => ({ ...n, eleve: `${el.get(n.eleveId)!.prenom} ${el.get(n.eleveId)!.nom}`, moniteur: db.moniteurs.find((m) => m.id === n.moniteurId) ?? null }))
    }
    case 'POST /gestion/notes': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole')
      const note = Number(b?.note)
      if (!(note >= 0 && note <= 20) || Math.round(note * 2) !== note * 2) fail(400, 'Note : entre 0 et 20, par demi-point')
      if (!db.users.some((x) => x.id === b?.eleveId && x.role === 'eleve')) fail(400, 'Élève introuvable.')
      const n = { id: uid(), eleveId: b!.eleveId, note, sur: 20, domaine: b?.domaine ?? 'conduite', commentaire: b?.commentaire ?? '', moniteurId: b?.moniteurId ?? null, par: u.id, parNom: `${u.prenom} ${u.nom}`, le: now() }
      db.notes.push(n); journal(u.id, `note ${note}/20 (${n.domaine})`, n.eleveId)
      return n
    }
    case 'DELETE /gestion/notes/:id': { role('admin', 'gestionnaire', 'support', 'ecole'); db.notes = db.notes.filter((n) => n.id !== id); return { ok: true } }
    case 'GET /gestion/declarations': {
      role('admin', 'gestionnaire')
      const out: Any[] = []
      for (const c of db.commandes) for (const d of c.declarations ?? []) out.push({ ...d, commandeId: c.id, formule: c.formule, eleveId: c.eleveId, eleve: c.eleveNom, reste: vue(c).reste })
      return out.sort((a, c) => (a.statut === 'a_verifier' ? 0 : 1) - (c.statut === 'a_verifier' ? 0 : 1) || c.le.localeCompare(a.le))
    }
    case 'POST /gestion/declarations/:id': {
      role('admin', 'gestionnaire')
      const c = db.commandes.find((x) => (x.declarations ?? []).some((d: Any) => d.id === id)) ?? fail(404, 'Paiement déclaré introuvable.')
      const d = c.declarations.find((x: Any) => x.id === id)
      if (d.statut !== 'a_verifier') fail(409, 'Ce paiement a déjà été traité.')
      d.traiteLe = now()
      if (b?.decision === 'refuser') { d.statut = 'refusee'; d.motif = b?.motif ?? ''; journal(me!.id, `paiement déclaré refusé (${d.reference})`, c.eleveId); return { declaration: d, commande: vue(c) } }
      if (d.montant > vue(c).reste) fail(400, `Montant : ${vue(c).reste} FCFA au plus (reste à payer)`)
      d.statut = 'validee'
      const v = versement(c, d.montant, d.moyen, d.reference); d.recu = v.recu
      return { declaration: d, commande: vue(c), versement: v }
    }
    case 'GET /gestion/journal': {
      role('admin')
      const noms = new Map(db.users.map((u) => [u.id, `${u.prenom} ${u.nom}`]))
      return [...db.journal].reverse().map((j) => ({ ...j, parNom: noms.get(j.par) ?? 'Compte supprimé', cibleNom: noms.get(j.cible) ?? db.ecoles.find((a) => a.id === j.cible)?.nom ?? null }))
    }
  }
  return fail(404, 'Adresse inconnue.')
}
