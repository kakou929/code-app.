// Auto-écoles partenaires et leurs offres. DONNÉES D'EXEMPLE : à remplacer par les vraies auto-écoles,
// leurs prix et leurs numéros avant la publication. Aucun numéro n'est renseigné ici.

export type Offre = { id: string; titre: string; prix: number; prixAvant?: number; heures: number; details: string[]; finLe?: string };
export type AutoEcole = {
  id: string;
  nom: string;
  commune: string;
  adresse: string;
  /** Format international sans espaces, ex. '2250700000000'. Vide = à renseigner. */
  telephone: string;
  note: number;
  avis: number;
  categories: string[];
  creneaux: string[];
  offres: Offre[];
};

export const AUTO_ECOLES: AutoEcole[] = [
  {
    id: 'lagune', nom: 'Auto-école Lagune', commune: 'Cocody', adresse: 'Riviera 2, près du carrefour', telephone: '',
    note: 4.7, avis: 128, categories: ['B', 'A'], creneaux: ['07:00', '09:00', '11:00', '15:00', '17:00'],
    offres: [
      { id: 'lagune-b', titre: 'Permis B tout compris', prix: 175000, prixAvant: 210000, heures: 20, details: ['Code illimité dans l\'appli', '20 heures de conduite', 'Frais de dossier inclus', 'Présentation à l\'examen'], finLe: '2027-01-31' },
      { id: 'lagune-h', titre: 'Pack 5 heures de conduite', prix: 40000, heures: 5, details: ['Pour les élèves déjà inscrits', 'Moniteur au choix'] },
    ],
  },
  {
    id: 'plateau', nom: 'Auto-école Plateau Conduite', commune: 'Plateau', adresse: 'Avenue principale, immeuble du centre', telephone: '',
    note: 4.5, avis: 86, categories: ['B'], creneaux: ['08:00', '10:00', '14:00', '16:00'],
    offres: [
      { id: 'plateau-b', titre: 'Permis B accéléré', prix: 195000, heures: 25, details: ['Leçons tous les jours', '25 heures de conduite', 'Examen blanc en salle'] },
    ],
  },
  {
    id: 'yop', nom: 'Auto-école Yop Permis', commune: 'Yopougon', adresse: 'Quartier Selmer, face au marché', telephone: '',
    note: 4.3, avis: 64, categories: ['B', 'A', 'C'], creneaux: ['07:30', '09:30', '13:30', '15:30', '17:30'],
    offres: [
      { id: 'yop-b', titre: 'Permis B économique', prix: 150000, prixAvant: 165000, heures: 15, details: ['15 heures de conduite', 'Paiement en 3 fois'], finLe: '2027-01-15' },
      { id: 'yop-a', titre: 'Permis A (moto)', prix: 60000, heures: 8, details: ['8 heures de pratique', 'Casque prêté'] },
    ],
  },
];

export const autoEcoleById = (id: string) => AUTO_ECOLES.find((a) => a.id === id);
