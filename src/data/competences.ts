// Livret d'apprentissage : les compétences de conduite à acquérir, en quatre étapes.
export type Competence = { id: string; titre: string };
export type Etape = { id: string; titre: string; items: Competence[] };

export const ETAPES: Etape[] = [
  { id: 'e1', titre: 'Maîtriser le véhicule', items: [
    { id: 'e1a', titre: 'S\'installer, régler le siège et les rétroviseurs' },
    { id: 'e1b', titre: 'Démarrer et s\'arrêter en douceur' },
    { id: 'e1c', titre: 'Passer les vitesses au bon moment' },
    { id: 'e1d', titre: 'Tenir le volant et diriger la voiture' },
    { id: 'e1e', titre: 'Démarrer en côte sans reculer' },
  ] },
  { id: 'e2', titre: 'Circuler en ville', items: [
    { id: 'e2a', titre: 'Regarder loin et utiliser les rétroviseurs' },
    { id: 'e2b', titre: 'Franchir les carrefours et les ronds-points' },
    { id: 'e2c', titre: 'Cohabiter avec gbakas, woro-woro et motos' },
    { id: 'e2d', titre: 'Respecter les piétons et les passages' },
    { id: 'e2e', titre: 'Se garer (créneau, bataille, épi)' },
  ] },
  { id: 'e3', titre: 'Route et autoroute', items: [
    { id: 'e3a', titre: 'Adapter sa vitesse hors agglomération' },
    { id: 'e3b', titre: 'S\'insérer et sortir d\'une voie rapide' },
    { id: 'e3c', titre: 'Dépasser en sécurité' },
    { id: 'e3d', titre: 'Conduire de nuit et sous la pluie' },
  ] },
  { id: 'e4', titre: 'Conduite autonome et sûre', items: [
    { id: 'e4a', titre: 'Suivre un itinéraire sans aide' },
    { id: 'e4b', titre: 'Anticiper les dangers' },
    { id: 'e4c', titre: 'Conduire de façon économique' },
    { id: 'e4d', titre: 'Savoir réagir en cas de panne ou d\'accident' },
  ] },
];

export const ALL_COMPETENCES = ETAPES.flatMap((e) => e.items);
export type NiveauCompetence = 0 | 1 | 2; // 0 à voir, 1 en cours, 2 acquis
export const NIVEAUX = ['À voir', 'En cours', 'Acquis'] as const;
