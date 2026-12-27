// Client de l'API Node.js de Code.
// EXPO_PUBLIC_API_URL : adresse du serveur (ex. https://api.exemple.ci). Vide = appli sans serveur (mode local).
// EXPO_PUBLIC_DEMO=1 : serveur simulé dans l'appli, pour l'aperçu web uniquement.
import { demoApi } from './demo-api';

const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
export const DEMO = process.env.EXPO_PUBLIC_DEMO === '1';
export const EN_LIGNE = !!API_URL || DEMO;

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown, jeton?: string | null): Promise<T> {
  if (DEMO) return demoApi(method, path, body, jeton) as Promise<T>;
  if (!API_URL) throw new ApiError('Serveur non configuré.', 0);
  let r: Response;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    r = await fetch(`${API_URL}/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(jeton ? { authorization: `Bearer ${jeton}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
    clearTimeout(t);
  } catch {
    throw new ApiError('Pas de connexion. Vérifiez votre internet et réessayez.', 0);
  }
  const data = r.status === 204 ? null : await r.json().catch(() => null);
  if (!r.ok) throw new ApiError(messageErreur(data), r.status);
  return data as T;
}

function messageErreur(data: unknown): string {
  const d = data as { erreur?: string; details?: Record<string, string> } | null;
  if (d?.details) {
    const noms: Record<string, string> = { telephone: 'Téléphone', motDePasse: 'Mot de passe', prenom: 'Prénom', nom: 'Nom', date: 'Date', dateExamen: 'Date d\'examen' };
    return Object.entries(d.details).map(([k, v]) => `${noms[k] ?? k} : ${v}`).join('. ');
  }
  return d?.erreur ?? 'Une erreur est survenue. Réessayez.';
}

export type Utilisateur = { id: string; role: 'eleve' | 'ecole' | 'admin'; prenom: string; nom: string; telephone: string; categorie: 'A' | 'B' | 'C'; autoEcoleId: string | null; dateExamen: string | null; creeLe: string };
export type Session = { jeton: string; utilisateur: Utilisateur };
