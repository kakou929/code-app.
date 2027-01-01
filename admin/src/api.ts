// Client de l'API Node.js de Mondial Code (la même que l'appli élèves). Adresse : VITE_API_URL.
// Sans adresse, l'espace admin appelle le serveur qui le sert (/admin/ sur le même domaine).
import { previewApi } from './preview'

export const PREVIEW = import.meta.env.VITE_PREVIEW === '1'
export const API_URL: string = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

let token: string | null = null
let onExpire: (() => void) | null = null
export const setToken = (t: string | null) => { token = t }
export const setOnExpire = (f: (() => void) | null) => { onExpire = f }
/** Après un changement de mot de passe, le serveur coupe les autres sessions et rend un nouveau jeton. */
let onJeton: ((t: string) => void) | null = null
export const setOnJeton = (f: ((t: string) => void) | null) => { onJeton = f }

const NOMS: Record<string, string> = { telephone: 'Téléphone', motDePasse: 'Mot de passe', prenom: 'Prénom', nom: 'Nom', commune: 'Commune', autoEcoleId: 'Auto-école', nouveau: 'Nouveau mot de passe', offres: 'Offres', creneaux: 'Horaires' }

export async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let status = 0
  let data: any = null
  if (PREVIEW) {
    await new Promise((r) => setTimeout(r, 150))
    try {
      data = structuredClone(previewApi(path, method, body as Record<string, any> | undefined, token))
      status = 200
    } catch (e) {
      const x = e as { status?: number; erreur?: string; code?: string }
      status = x.status ?? 500
      data = { erreur: x.erreur, code: x.code }
    }
  } else {
    let res: Response
    try {
      res = await fetch(`${API_URL}/api${path}`, {
        method,
        headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new ApiError('Serveur injoignable. Vérifiez la connexion.', 0)
    }
    status = res.status
    data = res.status === 204 ? null : await res.json().catch(() => ({}))
  }
  if (status >= 400) {
    if (status === 401 && token && path !== '/auth/connexion') onExpire?.()
    const det = data?.details ? Object.entries(data.details as Record<string, string>).map(([k, v]) => `${NOMS[k] ?? k} : ${v}`).join('. ') : ''
    throw new ApiError(det || data?.erreur || 'Une erreur est survenue.', status, data?.code)
  }
  if (path === '/moi/mot-de-passe' && typeof data?.jeton === 'string') { token = data.jeton; onJeton?.(data.jeton) }
  return data as T
}

/** Adresse complète d'une image servie par le serveur (en aperçu, l'image est déjà une adresse data:). */
export const urlImage = (chemin: string) => (/^(https?:|data:)/.test(chemin) ? chemin : `${API_URL}${chemin}`)

/** Envoie l'image d'une rubrique (fichier JPEG déjà réduit). */
export async function envoyerImage(cle: string, fichier: Blob): Promise<{ cle: string; image: string }> {
  if (PREVIEW) {
    const dataUrl = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(fichier) })
    return api(`/gestion/images/${cle}`, 'PUT', { dataUrl })
  }
  let res: Response
  try {
    res = await fetch(`${API_URL}/api/gestion/images/${cle}`, { method: 'PUT', headers: { 'Content-Type': fichier.type, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: fichier })
  } catch {
    throw new ApiError('Serveur injoignable. Vérifiez la connexion.', 0)
  }
  const data = await res.json().catch(() => ({}))
  if (res.status >= 400) {
    if (res.status === 401) onExpire?.()
    throw new ApiError(data?.erreur || 'Envoi impossible.', res.status)
  }
  return data
}

export const fcfa = (n: number | null | undefined) => (n == null ? '—' : `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`)
export const dateFr = (iso?: string | null) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('fr-FR') : '—')
export const dateHeure = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—')
export const telFr = (t?: string | null) => (t ? t.replace(/^225/, '').replace(/(\d{2})(?=\d)/g, '$1 ') : '—')

export type Role = 'admin' | 'gestionnaire' | 'support' | 'ecole' | 'eleve'
export const ROLES: Record<Exclude<Role, 'eleve'>, { nom: string; texte: string }> = {
  admin: { nom: 'Administrateur', texte: 'Tout : équipe, réglages, historique, auto-écoles, demandes, élèves.' },
  gestionnaire: { nom: 'Gestionnaire', texte: 'Auto-écoles et offres, demandes et élèves. Pas l\'équipe ni les réglages.' },
  support: { nom: 'Support', texte: 'Répond aux demandes et consulte les élèves. Ne modifie pas les offres.' },
  ecole: { nom: 'Auto-école', texte: 'Ses propres demandes, ses élèves et sa fiche. Rien des autres auto-écoles.' },
}
export type Utilisateur = { id: string; role: Role; prenom: string; nom: string; telephone: string; autoEcoleId: string | null; aChanger: boolean }
export type Session = { jeton: string; utilisateur: Utilisateur }
export type Resume = { examens7Jours?: number; alertesNonLues?: number; paiementsDeclares?: number | null; noteMoyenne?: number | null; messagesNonLus?: number; attestations?: number; promoARappeler?: number | null; inscriptionsParJour?: { jour: string; n: number }[]; encaissementsParJour?: { jour: string; n: number }[] | null; repartitionPreparation?: { tranche: string; n: number }[]; demandesNouvelles: number; demandes: number; parStatut: Record<string, number>; eleves: number; inscritsSemaine: number; preparationMoyenne: number | null; prets: number; autoEcoles: number; equipe: number | null; dernieresDemandes: { id: string; type: string; statut: string; date: string; creneau: string; autoEcole: string; eleve: string }[]; tempsMoyenMinutes?: number | null; examensPasses?: number; paiementsEnAttente?: number | null; encaisse?: number | null }
export type Demande = { id: string; type: 'inscription' | 'lecon' | 'vehicule'; boite?: 'manuelle' | 'automatique'; duree?: number; lieu?: string; depart?: Point; arrivee?: Point; distanceKm?: number; prixTrajet?: number; position?: Point & { le: string }; statut: string; date: string; creneau: string; message: string; reponse: string; creeLe: string; autoEcole: string; autoEcoleId?: string; offre: string; eleve: { prenom: string; nom: string; telephone: string } | null; moniteurId?: string | null; vehiculeId?: string | null; moniteur?: { prenom: string; nom: string } | null; vehicule?: { marque: string; modele: string; immatriculation: string } | null }
export type InscriptionPromo = { id: string; prenom: string; nom: string; telephone: string; commune: string; categorie: string; message: string; offre: string; prix: number; statut: 'a_rappeler' | 'rappele' | 'inscrit' | 'annule'; note?: string; creeLe: string; majLe?: string; eleveId?: string }
export type Point = { lat: number; lng: number }
export type Eleve = Utilisateur & { categorie: string; dateExamen: string | null; creeLe: string; resume: ResumeEleve | null; majLe: string | null; acces?: boolean }
export type ResumeEleve = { preparation: number; vues: number; reussies: number; examens: number; dernierExamen?: number; lecons: number; heuresConduite: number; tempsMinutes?: number; panneauxVus?: string[]; leconsVues?: string[]; examensListe?: { le: string; score: number; total: number; secondes: number }[]; themes?: { nom: string; vues: number; reussite: number }[] }
export type Versement = { recu: string; montant: number; moyen: string; reference: string; le: string }
export type Commande = { id: string; eleveId: string | null; eleveNom: string; eleveTelephone: string; formuleId: string; formule: string; total: number; mode: '1x' | '3x'; echeancier: number[]; versements: Versement[]; creeLe: string; paye: number; reste: number; prochain: number; statut: 'en_attente' | 'en_cours' | 'payee' }
export type FicheEleve = Eleve & { autoEcole: string | null; demandes: number; commandes: Commande[] }
export const MOYENS = ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Espèces', 'Carte bancaire', 'Autre']
export const duree = (min?: number | null) => (min == null ? '—' : min >= 60 ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}` : `${min} min`)
export type Offre = { id?: string; titre: string; prix: number; prixAvant?: number; heures: number; details: string[]; finLe?: string }
export type AutoEcole = { id: string; nom: string; commune: string; adresse: string; telephone: string; categories: string[]; creneaux: string[]; actif: boolean; offres: Offre[]; note?: number; avis?: number }
export type Membre = Utilisateur & { actif: boolean; derniereConnexion: string | null; autoEcole: string | null; creeLe: string }
export type Ligne = { at: string; par: string | null; parNom: string; action: string; cible: string | null; cibleNom: string | null }
export type Serie = { id: string; titre: string; icon: string; ordre: number; actif: boolean; questions: number; actives: number }
export type Question = { id: string; theme: string; q: string; choices: string[]; good: number[]; why: string; sign: string | null; ordre: number; actif: boolean; image: string | null }
export type Tentative = { eleveId: string; eleve: string; serie: string; type: string; le: string; secondes: number; score: number; total: number; pourcentage: number; reussi: boolean }
export type Notif = { id: string; titre: string; message: string; type: 'general' | 'promo' | 'rappel' | 'examen' | 'paiement' | 'note'; cible: 'tous' | 'ecole' | 'eleve'; autoEcoleId: string | null; eleveId: string | null; creeLe: string; destinataire: string; destinataires: number; lues: number; parNom: string }
export type Fil = { eleveId: string; eleve: string; telephone: string; nombre: number; nonLus: number; dernier: { texte: string; de: 'eleve' | 'equipe'; creeLe: string; lu: boolean } }
export type MessageFil = { id: string; de: 'eleve' | 'equipe'; texte: string; creeLe: string; lu: boolean; parNom: string | null }
export type Attestation = { id: string; numero: string; eleveId: string; eleve: string; categorie: string; heures: number; lecons: number; mention: string; autoEcoleId: string | null; delivreLe: string; parNom: string }
export type Moniteur = { id: string; prenom: string; nom: string; telephone?: string; autoEcoleId: string; categories?: string[]; actif: boolean }
export type Vehicule = { id: string; marque: string; modele: string; immatriculation: string; boite: 'manuelle' | 'automatique'; autoEcoleId: string; actif: boolean }
export const TYPES_NOTIF: Record<string, string> = { general: 'Général', promo: 'Promotion', rappel: 'Rappel', examen: 'Examen' }
/** Libellé de tous les types, y compris ceux envoyés automatiquement (paiement reçu, nouvelle note). */
export const LIBELLE_NOTIF: Record<string, string> = { ...TYPES_NOTIF, paiement: 'Paiement', note: 'Note' }

export type Declaration = { id: string; commandeId: string; formule: string; eleveId: string; eleve: string; moyen: string; montant: number; reference: string; telephone: string; le: string; statut: 'a_verifier' | 'validee' | 'refusee'; reste: number; recu?: string; motif?: string }
export type Note = { id: string; eleveId: string; eleve: string; note: number | null; sur: number; domaine: string; commentaire: string; moniteurId: string | null; moniteur: { prenom: string; nom: string } | null; parNom: string; le: string }
export const DOMAINES_NOTE: [string, string][] = [['code', 'Code'], ['conduite', 'Conduite'], ['manoeuvres', 'Manœuvres'], ['circulation', 'Circulation'], ['comportement', 'Comportement'], ['examen-blanc', 'Examen blanc']]
