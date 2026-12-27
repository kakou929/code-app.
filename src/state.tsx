// État de l'appli : progression du code, compte élève, auto-écoles, conduite.
// Avec un serveur (EXPO_PUBLIC_API_URL) : compte en ligne, offres et demandes du serveur, progression synchronisée.
// Sans serveur : tout reste sur le téléphone (profil local, offres d'exemple).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { lire, ecrire } from './storage';
import { emptyProgress, isCorrect, readiness, recordAnswer, recordExam } from './logic/quiz.ts';
import type { ExamResult, Progress, Question } from './logic/types.ts';
import type { NiveauCompetence } from './data/competences';
import { AUTO_ECOLES, type AutoEcole } from './data/partners';
import { QUESTIONS } from './data/questions';
import { APP } from './config';
import { api, ApiError, EN_LIGNE, type Session, type Utilisateur } from './api';

export type Profil = {
  prenom: string;
  nom: string;
  telephone: string;
  categorie: 'B' | 'A' | 'C';
  autoEcoleId?: string;
  dateExamen?: string; // AAAA-MM-JJ
  creeLe: number;
};

export type StatutDemande = 'nouvelle' | 'confirmee' | 'refusee' | 'annulee';
export type Demande = {
  id: string;
  type: 'inscription' | 'lecon' | 'vehicule';
  autoEcoleId: string;
  /** Commande de véhicule : boîte, durée en heures, lieu de prise en charge (vide = à l'auto-école). */
  boite?: 'manuelle' | 'automatique';
  duree?: number;
  lieu?: string;
  offreId?: string;
  date: string;
  creneau: string;
  message: string;
  creeLe: number | string;
  statut?: StatutDemande;
  reponse?: string;
};

export type Seance = { id: string; date: string; minutes: number; moniteur: string; notes: string };

export type Conduite = {
  demandes: Demande[];
  seances: Seance[];
  competences: Record<string, NiveauCompetence>;
  objectifHeures: number;
};

type Data = { progress: Progress; profil: Profil | null; conduite: Conduite; majLe: number };

const emptyConduite = (): Conduite => ({ demandes: [], seances: [], competences: {}, objectifHeures: 20 });
const CLE = 'code.v1';
const CLE_SESSION = 'code.session';
const CLE_ECOLES = 'code.ecoles';

const profilDe = (u: Utilisateur): Profil => ({
  prenom: u.prenom, nom: u.nom, telephone: u.telephone, categorie: u.categorie,
  autoEcoleId: u.autoEcoleId ?? undefined, dateExamen: u.dateExamen ?? undefined, creeLe: Date.parse(u.creeLe) || Date.now(),
});

type Ctx = Omit<Data, 'majLe'> & {
  ready: boolean;
  enLigne: boolean;
  connecte: boolean;
  autoEcoles: AutoEcole[];
  telephoneAide: string;
  answer: (q: Question, picked: number[]) => boolean;
  saveExam: (r: ExamResult) => void;
  markLesson: (id: string) => void;
  saveProfil: (p: Profil | null) => Promise<void>;
  inscription: (x: { prenom: string; nom: string; telephone: string; motDePasse: string; categorie: Profil['categorie'] }) => Promise<void>;
  connexion: (telephone: string, motDePasse: string) => Promise<void>;
  deconnexion: () => void;
  supprimerCompte: () => Promise<void>;
  addDemande: (d: Omit<Demande, 'id' | 'creeLe'>) => Promise<Demande>;
  removeDemande: (id: string) => Promise<void>;
  rafraichirDemandes: () => Promise<void>;
  addSeance: (s: Omit<Seance, 'id'>) => void;
  removeSeance: (id: string) => void;
  setCompetence: (id: string, n: NiveauCompetence) => void;
  setObjectif: (h: number) => void;
  resetProgress: () => void;
};

const AppState = createContext<Ctx | null>(null);
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>({ progress: emptyProgress(), profil: null, conduite: emptyConduite(), majLe: 0 });
  const [session, setSession] = useState<Session | null>(null);
  const [autoEcoles, setAutoEcoles] = useState<AutoEcole[]>(EN_LIGNE ? [] : AUTO_ECOLES);
  const [telephoneAide, setTelephoneAide] = useState(APP.telephoneAide);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);
  const synchro = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Chargement : données locales, session, puis données du serveur.
  useEffect(() => {
    (async () => {
      const d = await lire<Partial<Data>>(CLE, {});
      setData({ progress: { ...emptyProgress(), ...(d.progress ?? {}) }, profil: d.profil ?? null, conduite: { ...emptyConduite(), ...(d.conduite ?? {}) }, majLe: d.majLe ?? 0 });
      if (EN_LIGNE) {
        setSession(await lire<Session | null>(CLE_SESSION, null));
        setAutoEcoles(await lire<AutoEcole[]>(CLE_ECOLES, []));
        api<AutoEcole[]>('GET', '/auto-ecoles').then((l) => { setAutoEcoles(l); ecrire(CLE_ECOLES, l); }).catch(() => undefined);
        api<{ telephoneAide: string }>('GET', '/config').then((c) => setTelephoneAide(c.telephoneAide || '')).catch(() => undefined);
      }
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded.current) ecrire(CLE, data);
  }, [data]);

  const fermerSession = useCallback(() => {
    setSession(null);
    ecrire(CLE_SESSION, null);
    setData((d) => ({ ...d, profil: null, conduite: { ...d.conduite, demandes: [] } }));
  }, []);

  const appel = useCallback(async <T,>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> => {
    try {
      return await api<T>(method, path, body, session?.jeton);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401 && session) fermerSession();
      throw e;
    }
  }, [session, fermerSession]);

  // Progression : envoyée au serveur 3 s après chaque changement, avec un résumé pour l'auto-école.
  useEffect(() => {
    if (!loaded.current || !session || session.utilisateur.role !== 'eleve' || !data.majLe) return;
    if (synchro.current) clearTimeout(synchro.current);
    synchro.current = setTimeout(() => {
      const { progress, conduite } = data;
      const dernier = progress.exams[progress.exams.length - 1];
      const resume = {
        preparation: readiness(QUESTIONS, progress),
        vues: Object.keys(progress.answers).length,
        reussies: Object.keys(progress.mastered).length,
        examens: progress.exams.length,
        ...(dernier ? { dernierExamen: dernier.score } : {}),
        lecons: Object.keys(progress.lessonsDone).length,
        heuresConduite: Math.round((conduite.seances.reduce((s, x) => s + x.minutes, 0) / 60) * 10) / 10,
      };
      const etat = { progress, conduite: { seances: conduite.seances, competences: conduite.competences, objectifHeures: conduite.objectifHeures }, majLe: data.majLe };
      appel('PUT', '/moi/progression', { etat, resume }).catch(() => undefined);
    }, 3000);
    return () => { if (synchro.current) clearTimeout(synchro.current); };
  }, [data.progress, data.conduite.seances, data.conduite.competences, data.conduite.objectifHeures, data.majLe, session, appel]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Après connexion : on garde la progression la plus récente (téléphone ou serveur). */
  const ouvrirSession = useCallback(async (s: Session) => {
    setSession(s);
    await ecrire(CLE_SESSION, s);
    let distant: { etat?: { progress?: Progress; conduite?: Partial<Conduite>; majLe?: number } } | null = null;
    try { distant = await api('GET', '/moi/progression', undefined, s.jeton); } catch { distant = null; }
    let demandes: Demande[] = [];
    try { demandes = await api<Demande[]>('GET', '/moi/demandes', undefined, s.jeton); } catch { demandes = []; }
    setData((d) => {
      const e = distant?.etat;
      const prendreDistant = !!e?.progress && (e.majLe ?? 0) > d.majLe;
      return {
        ...d,
        profil: profilDe(s.utilisateur),
        progress: prendreDistant ? { ...emptyProgress(), ...e!.progress } : d.progress,
        conduite: { ...d.conduite, ...(prendreDistant ? e!.conduite : {}), demandes },
        majLe: prendreDistant ? e!.majLe! : d.majLe || Date.now(),
      };
    });
  }, []);

  const changer = useCallback((f: (d: Data) => Data) => setData((d) => ({ ...f(d), majLe: Date.now() })), []);

  const answer = useCallback((q: Question, picked: number[]) => {
    changer((d) => ({ ...d, progress: recordAnswer(d.progress, q, picked) }));
    return isCorrect(q, picked);
  }, [changer]);

  const api_ = useMemo<Ctx>(() => ({
    progress: data.progress,
    profil: data.profil,
    conduite: data.conduite,
    ready,
    enLigne: EN_LIGNE,
    connecte: !!session,
    autoEcoles,
    telephoneAide,
    answer,
    saveExam: (r) => changer((d) => ({ ...d, progress: recordExam(d.progress, r) })),
    markLesson: (id) => changer((d) => ({ ...d, progress: { ...d.progress, lessonsDone: { ...d.progress.lessonsDone, [id]: true } } })),
    saveProfil: async (p) => {
      if (EN_LIGNE && session && p) {
        const u = await appel<Utilisateur>('PATCH', '/moi', { prenom: p.prenom, nom: p.nom, categorie: p.categorie, autoEcoleId: p.autoEcoleId ?? null, dateExamen: p.dateExamen ?? null });
        const s = { ...session, utilisateur: u };
        setSession(s);
        ecrire(CLE_SESSION, s);
        setData((d) => ({ ...d, profil: profilDe(u) }));
      } else setData((d) => ({ ...d, profil: p }));
    },
    inscription: async (x) => ouvrirSession(await api<Session>('POST', '/auth/inscription', x)),
    connexion: async (telephone, motDePasse) => {
      const s = await api<Session>('POST', '/auth/connexion', { telephone, motDePasse });
      if (s.utilisateur.role !== 'eleve') throw new ApiError('Ce compte est un compte de l\'équipe. Utilisez l\'espace admin sur ordinateur.', 403);
      await ouvrirSession(s);
    },
    deconnexion: fermerSession,
    supprimerCompte: async () => {
      await appel('DELETE', '/moi');
      fermerSession();
    },
    addDemande: async (x) => {
      if (EN_LIGNE) {
        const dem = await appel<Demande>('POST', '/moi/demandes', { type: x.type, autoEcoleId: x.autoEcoleId, offreId: x.offreId, date: x.date, creneau: x.creneau, message: x.message || undefined, boite: x.boite, duree: x.duree, lieu: x.lieu || undefined });
        setData((d) => ({ ...d, conduite: { ...d.conduite, demandes: [dem, ...d.conduite.demandes] } }));
        return dem;
      }
      const dem: Demande = { ...x, id: uid(), creeLe: Date.now() };
      setData((d) => ({ ...d, conduite: { ...d.conduite, demandes: [dem, ...d.conduite.demandes] } }));
      return dem;
    },
    removeDemande: async (id) => {
      if (EN_LIGNE) {
        const dem = await appel<Demande>('POST', `/moi/demandes/${id}/annuler`);
        setData((d) => ({ ...d, conduite: { ...d.conduite, demandes: d.conduite.demandes.map((x) => (x.id === id ? dem : x)) } }));
      } else setData((d) => ({ ...d, conduite: { ...d.conduite, demandes: d.conduite.demandes.filter((x) => x.id !== id) } }));
    },
    rafraichirDemandes: async () => {
      if (!EN_LIGNE || !session) return;
      const demandes = await appel<Demande[]>('GET', '/moi/demandes');
      setData((d) => ({ ...d, conduite: { ...d.conduite, demandes } }));
    },
    addSeance: (s) => changer((d) => ({ ...d, conduite: { ...d.conduite, seances: [{ ...s, id: uid() }, ...d.conduite.seances] } })),
    removeSeance: (id) => changer((d) => ({ ...d, conduite: { ...d.conduite, seances: d.conduite.seances.filter((x) => x.id !== id) } })),
    setCompetence: (id, n) => changer((d) => ({ ...d, conduite: { ...d.conduite, competences: { ...d.conduite.competences, [id]: n } } })),
    setObjectif: (h) => changer((d) => ({ ...d, conduite: { ...d.conduite, objectifHeures: h } })),
    resetProgress: () => changer((d) => ({ ...d, progress: emptyProgress() })),
  }), [data, ready, session, autoEcoles, telephoneAide, answer, changer, appel, ouvrirSession, fermerSession]);

  return <AppState.Provider value={api_}>{children}</AppState.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppState);
  if (!c) throw new Error('useApp hors de AppStateProvider');
  return c;
}

export const ecoleDe = (list: AutoEcole[], id?: string) => list.find((a) => a.id === id);
