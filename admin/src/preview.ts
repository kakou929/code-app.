// Mode APERÇU (VITE_PREVIEW=1) : l'espace admin tourne sans serveur, sur des données de démonstration
// gardées en mémoire (tout revient à zéro au rechargement). Il reprend les règles du vrai serveur (server/src/app.js).
import ecoles from './demo-auto-ecoles.json'

type B = Record<string, any> | undefined
type Any = Record<string, any>
const now = () => new Date().toISOString()
import coursDefaut from './data/cours-defaut.json'
const ICONES_COURS = ['danger', 'priority', 'speed', 'firstAid', 'driver', 'road', 'traffic', 'rain', 'shield', 'key', 'doc', 'cours', 'conduite', 'bus', 'flag', 'pin', 'clock', 'bulb', 'star', 'users']
const coursActuels = (): Any[] => db.cours ?? (coursDefaut as Any[]).map((c, i) => ({ ...c, couleur: null, ordre: i + 1, actif: true, lessons: c.lessons.map((l: Any, j: number) => ({ ...l, ordre: j + 1, actif: true })) }))
const jour = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const ilYa = (h: number) => new Date(Date.now() - h * 3600000).toISOString()
let seq = 100
const uid = () => `d${seq++}`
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
    themes: [{ nom: 'Signalisation', vues: Math.round(p / 3), reussite: p }, { nom: 'Priorités', vues: Math.round(p / 4), reussite: Math.max(0, p - 10) }, { nom: 'Vitesse et distances', vues: Math.round(p / 5), reussite: Math.max(0, p - 5) }],
  } }])) as Record<string, Any>,
  cours: null as Any[] | null,
  inscriptionsPromo: [
    { id: 'ip1', prenom: 'Fatou', nom: 'Bamba', telephone: '2250711223344', commune: 'Yopougon', categorie: 'B', message: 'Disponible le samedi.', offre: 'Code + conduite', prix: 35000, statut: 'a_rappeler', creeLe: ilYa(2) },
    { id: 'ip2', prenom: 'Koffi', nom: 'N\'Guessan', telephone: '2250566778899', commune: 'Abobo', categorie: 'B', message: '', offre: 'Code + conduite', prix: 35000, statut: 'a_rappeler', creeLe: ilYa(20) },
    { id: 'ip3', prenom: 'Aya', nom: 'Kouassi', telephone: '2250102030405', commune: 'Cocody Riviera', categorie: 'B', message: '', offre: 'Code + conduite', prix: 35000, statut: 'rappele', note: 'Vient lundi à l\'agence.', creeLe: ilYa(30) },
  ] as Any[],
  commandes: [
    { id: 'c1', eleveId: 'e0', eleveNom: 'Awa Koné', eleveTelephone: '0700000010', formuleId: 'abcde', formule: 'Catégories A, B, C, D et E', total: 110000, mode: '3x', echeancier: [50000, 30000, 30000], versements: [{ recu: 'CODE-2026-00001', montant: 50000, moyen: 'Wave', reference: 'Démonstration', le: ilYa(72) }], creeLe: ilYa(80) },
    { id: 'c2', eleveId: 'e3', eleveNom: 'Ibrahim Diallo', eleveTelephone: '0700000013', formuleId: 'ab', formule: 'Catégories A et B', total: 85000, mode: '1x', echeancier: [85000], versements: [{ recu: 'CODE-2026-00002', montant: 85000, moyen: 'Orange Money', reference: '', le: ilYa(40) }], creeLe: ilYa(41) },
    { id: 'c3', eleveId: 'e2', eleveNom: 'Grâce Yao', eleveTelephone: '0700000012', formuleId: 'a', formule: 'Catégorie A', total: 65000, mode: '1x', echeancier: [65000], versements: [], creeLe: ilYa(3) },
  ] as Any[],
  recus: 2,
  ecoles: structuredClone(ecoles) as Any[],
  demandes: [
    { id: 'd1', eleveId: 'e0', type: 'inscription', autoEcoleId: 'lagune', offreId: 'lagune-b', date: jour(2), creneau: '09:00', message: 'Je suis disponible le matin', statut: 'nouvelle', reponse: '', creeLe: ilYa(2) },
    { id: 'd2', eleveId: 'e2', type: 'lecon', autoEcoleId: 'yop', date: jour(3), creneau: '15:30', message: '', statut: 'nouvelle', reponse: '', creeLe: ilYa(5) },
    { id: 'd6', eleveId: 'e1', type: 'vehicule', boite: 'automatique', duree: 2, lieu: 'Cocody Angré, devant la pharmacie', depart: { lat: 5.3712, lng: -3.9892 }, arrivee: { lat: 5.3555, lng: -4.0063 }, distanceKm: 3.2, prixTrajet: 2000, autoEcoleId: 'lagune', date: jour(2), creneau: '09:00', message: '', statut: 'confirmee', reponse: '', creeLe: ilYa(3) },
    { id: 'd3', eleveId: 'e3', type: 'inscription', autoEcoleId: 'plateau', offreId: 'plateau-b', date: jour(1), creneau: '10:00', message: '', statut: 'confirmee', reponse: 'Venez avec votre pièce d\'identité.', creeLe: ilYa(30) },
    { id: 'd4', eleveId: 'e1', type: 'lecon', autoEcoleId: 'lagune', date: jour(4), creneau: '17:00', message: 'Créneau du soir si possible', statut: 'nouvelle', reponse: '', creeLe: ilYa(8) },
    { id: 'd5', eleveId: 'e4', type: 'lecon', autoEcoleId: 'lagune', date: jour(-1), creneau: '07:00', message: '', statut: 'annulee', reponse: '', creeLe: ilYa(60) },
  ] as Any[],
  journal: [
    { at: ilYa(1), par: 'u-admin', action: 'connexion', cible: 'u-admin' },
    { at: ilYa(20), par: 'u-supp', action: 'demande confirmee', cible: 'd3' },
    { at: ilYa(48), par: 'u-admin', action: 'membre ajouté (support)', cible: 'u-supp' },
  ] as Any[],
  config: { telephoneAide: '', emailAide: '', lienPaiement: '', prixFormule: 35000, prixPriseEnCharge: 1000, prixKm: 300 } as Any,
  images: {} as Record<string, { url: string; majLe: string }>,
  jetons: {} as Record<string, string>,
}

/** Rubriques de l'appli dont l'image peut être changée (mêmes clés que le serveur). */
export const RUBRIQUES = [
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
]

const pub = (u: Any) => ({ id: u.id, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, categorie: u.categorie ?? 'B', autoEcoleId: u.autoEcoleId ?? null, dateExamen: u.dateExamen ?? null, creeLe: u.creeLe, aChanger: !!u.aChanger, acces: u.role === 'eleve' ? db.commandes.some((c) => c.eleveId === u.id && c.versements.length > 0) : undefined })
const vue = (c: Any) => {
  const paye = c.versements.reduce((s: number, v: Any) => s + v.montant, 0)
  const prochain = paye >= c.total ? 0 : Math.min(c.echeancier[c.versements.length] ?? c.total - paye, c.total - paye)
  return { ...c, paye, reste: c.total - paye, prochain, statut: paye >= c.total ? 'payee' : paye > 0 ? 'en_cours' : 'en_attente' }
}
const membre = (u: Any) => ({ ...pub(u), actif: u.actif !== false, derniereConnexion: u.derniereConnexion ?? null, autoEcole: db.ecoles.find((a) => a.id === u.autoEcoleId)?.nom ?? null })
const journal = (par: string, action: string, cible: string) => db.journal.push({ at: now(), par, action, cible })

export function previewApi(path: string, method: string, b: B, token: string | null): unknown {
  const me = token ? db.users.find((u) => u.id === db.jetons[token] && u.actif !== false) : undefined
  const role = (...roles: string[]) => {
    if (!me) fail(401, 'Connexion requise.')
    if (path.startsWith('/gestion') && me!.aChanger) fail(403, 'Changez d\'abord votre mot de passe provisoire.', 'MOT_DE_PASSE_A_CHANGER')
    if (roles.length && !roles.includes(me!.role)) fail(403, 'Vous n\'avez pas accès à cette fonction.')
    return me!
  }
  const ecoleDe = (u: Any) => (u.role === 'ecole' ? u.autoEcoleId : null)
  const [, , res, id, sub] = path.split('/')
  const k = `${method} ${path.startsWith('/gestion') ? `/gestion/${res}${id ? (sub ? '/:id/' + sub : '/:id') : ''}` : path}`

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
      return { ok: true }
    }
    case 'GET /config': return db.config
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
        paiementsEnAttente: e ? null : db.commandes.filter((c) => vue(c).statut === 'en_attente').length, encaisse: e ? null : db.commandes.reduce((s, c) => s + vue(c).paye, 0),
        promoARappeler: e ? null : db.inscriptionsPromo.filter((i: Any) => i.statut === 'a_rappeler').length,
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
        return { ...d, eleve: x ? { prenom: x.prenom, nom: x.nom, telephone: x.telephone } : null, autoEcole: a?.nom ?? '', offre: a?.offres?.find((o: Any) => o.id === d.offreId)?.titre ?? '' }
      })
    }
    case 'PATCH /gestion/demandes/:id': {
      const u = role('admin', 'gestionnaire', 'support', 'ecole'); const e = ecoleDe(u)
      const d = db.demandes.find((x) => x.id === id && (!e || x.autoEcoleId === e)) ?? fail(404, 'Demande introuvable.')
      if (d.statut === 'annulee') fail(409, 'L\'élève a annulé cette demande.')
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
      db.recus++
      const v = { recu: `CODE-${new Date().getFullYear()}-${String(db.recus).padStart(5, '0')}`, montant: m, moyen: b?.moyen ?? 'Wave', reference: b?.reference ?? '', le: now() }
      c!.versements.push(v)
      journal(me!.id, `versement ${v.recu} (${m} FCFA)`, c!.eleveId)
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
      db.config = { telephoneAide: b?.telephoneAide ? `225${String(b.telephoneAide).replace(/\D/g, '').slice(-10)}` : '', emailAide: b?.emailAide ?? '', lienPaiement: lien, prixFormule: Number(b?.prixFormule ?? db.config.prixFormule), prixPriseEnCharge: Number(b?.prixPriseEnCharge ?? db.config.prixPriseEnCharge ?? 1000), prixKm: Number(b?.prixKm ?? db.config.prixKm ?? 300) }
      journal(me!.id, 'réglages modifiés', '')
      return db.config
    }
    case 'GET /gestion/images': role('admin', 'gestionnaire'); return RUBRIQUES.map((r) => ({ ...r, image: db.images[r.cle]?.url ?? null, majLe: db.images[r.cle]?.majLe ?? null }))
    case 'PUT /gestion/images/:id': {
      role('admin', 'gestionnaire')
      if (!RUBRIQUES.some((r) => r.cle === id) && !/^(cours|lecon)-[a-z0-9-]+$/.test(String(id))) fail(404, 'Rubrique inconnue.')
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
    case 'GET /gestion/journal': {
      role('admin')
      const noms = new Map(db.users.map((u) => [u.id, `${u.prenom} ${u.nom}`]))
      return [...db.journal].reverse().map((j) => ({ ...j, parNom: noms.get(j.par) ?? 'Compte supprimé', cibleNom: noms.get(j.cible) ?? db.ecoles.find((a) => a.id === j.cible)?.nom ?? null }))
    }
  }
  return fail(404, 'Adresse inconnue.')
}
