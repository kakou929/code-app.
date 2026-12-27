export type ThemeId =
  | 'circulation' | 'conducteur' | 'route' | 'usagers' | 'divers'
  | 'secours' | 'vehicule' | 'mecanique' | 'securite' | 'environnement';

export type Question = {
  id: string;
  theme: ThemeId;
  q: string;
  choices: string[];
  /** Index des bonnes réponses (une ou plusieurs). */
  good: number[];
  why: string;
  /** Panneau affiché avec la question. */
  sign?: string;
};

/** Réponse donnée par l'élève à une question. */
export type Answer = { id: string; picked: number[]; ok: boolean; at: number };

export type ExamResult = { at: number; score: number; total: number; secondes: number; ids: string[]; wrong: string[] };

export type Progress = {
  /** Dernière réponse par question. */
  answers: Record<string, Answer>;
  /** Questions déjà réussies au moins une fois. */
  mastered: Record<string, true>;
  exams: ExamResult[];
  lessonsDone: Record<string, true>;
  /** Jours d'entraînement (AAAA-MM-JJ), pour la série de jours. */
  days: string[];
};
