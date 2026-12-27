// Panneaux de signalisation (modèles de la convention de Vienne, utilisés en Côte d'Ivoire).
// Chaque panneau est dessiné par src/components/Sign.tsx à partir de sa forme et de son pictogramme.

export type SignShape =
  | 'danger' | 'cedez' | 'stop' | 'prioritaire' | 'fin-prioritaire'
  | 'interdiction' | 'interdiction-bleu' | 'obligation' | 'fin' | 'indication';

export type Pictogram =
  | 'exclamation' | 'virage-droite' | 'virage-gauche' | 'dos-ane' | 'glissant' | 'pietons' | 'enfants'
  | 'travaux' | 'feux' | 'intersection' | 'animaux' | 'retrecissement' | 'rond-point'
  | 'barre' | 'voitures' | 'vitesse-50' | 'vitesse-30' | 'stationnement' | 'arret' | 'tourner-gauche' | 'demi-tour' | 'klaxon'
  | 'fleche-droite' | 'fleche-haut' | 'contournement-droite' | 'giratoire'
  | 'fin-50' | 'fin-tout' | 'P' | 'H' | 'sens-unique' | 'impasse' | 'passage-pieton-ind' | 'aucun' | 'STOP';

export type Sign = { id: string; nom: string; forme: SignShape; picto: Pictogram; texte: string };

export type SignCategory = { id: string; titre: string; aide: string; signs: Sign[] };

export const SIGN_CATEGORIES: SignCategory[] = [
  {
    id: 'danger',
    titre: 'Danger',
    aide: 'Triangle bordé de rouge, pointe en haut : un danger approche. Ralentissez.',
    signs: [
      { id: 'autres-dangers', nom: 'Autres dangers', forme: 'danger', picto: 'exclamation', texte: 'Danger non précisé, souvent complété par un panonceau. Ralentissez et soyez prêt à vous arrêter.' },
      { id: 'virage-droite', nom: 'Virage à droite', forme: 'danger', picto: 'virage-droite', texte: 'Virage dangereux à droite. Réduisez votre vitesse avant d\'entrer dans le virage.' },
      { id: 'virage-gauche', nom: 'Virage à gauche', forme: 'danger', picto: 'virage-gauche', texte: 'Virage dangereux à gauche. Restez bien à droite de la chaussée.' },
      { id: 'priorite-droite', nom: 'Intersection, priorité à droite', forme: 'danger', picto: 'intersection', texte: 'Carrefour où vous devez céder le passage aux véhicules venant de droite.' },
      { id: 'dos-ane', nom: 'Dos-d\'âne, ralentisseur', forme: 'danger', picto: 'dos-ane', texte: 'Cassis ou ralentisseur. Franchissez-le lentement.' },
      { id: 'glissant', nom: 'Chaussée glissante', forme: 'danger', picto: 'glissant', texte: 'Route qui peut glisser, surtout sous la pluie. Pas de freinage ni de coup de volant brusque.' },
      { id: 'pietons', nom: 'Passage pour piétons', forme: 'danger', picto: 'pietons', texte: 'Passage piéton proche. Soyez prêt à laisser traverser.' },
      { id: 'enfants', nom: 'Endroit fréquenté par des enfants', forme: 'danger', picto: 'enfants', texte: 'École ou aire de jeux. Les enfants peuvent surgir.' },
      { id: 'travaux', nom: 'Travaux', forme: 'danger', picto: 'travaux', texte: 'Chantier sur la route. Ralentissez et suivez la signalisation provisoire.' },
      { id: 'feux', nom: 'Feux tricolores', forme: 'danger', picto: 'feux', texte: 'Signaux lumineux proches. Préparez-vous à vous arrêter.' },
      { id: 'animaux', nom: 'Passage d\'animaux', forme: 'danger', picto: 'animaux', texte: 'Troupeaux ou animaux domestiques peuvent traverser.' },
      { id: 'retrecissement', nom: 'Chaussée rétrécie', forme: 'danger', picto: 'retrecissement', texte: 'La route devient plus étroite. Ralentissez, croisez avec prudence.' },
      { id: 'rond-point-danger', nom: 'Carrefour à sens giratoire', forme: 'danger', picto: 'rond-point', texte: 'Rond-point annoncé. En général, on cède le passage aux véhicules déjà dans l\'anneau.' },
    ],
  },
  {
    id: 'priorite',
    titre: 'Priorité',
    aide: 'Ces panneaux disent qui passe en premier aux intersections.',
    signs: [
      { id: 'cedez', nom: 'Cédez le passage', forme: 'cedez', picto: 'aucun', texte: 'Cédez le passage aux véhicules de la route que vous abordez. Arrêtez-vous si nécessaire.' },
      { id: 'stop', nom: 'Stop', forme: 'stop', picto: 'STOP', texte: 'Arrêt obligatoire à la ligne, puis cédez le passage.' },
      { id: 'route-prioritaire', nom: 'Route prioritaire', forme: 'prioritaire', picto: 'aucun', texte: 'Vous êtes prioritaire aux prochaines intersections.' },
      { id: 'fin-prioritaire', nom: 'Fin de route prioritaire', forme: 'fin-prioritaire', picto: 'aucun', texte: 'Vous n\'êtes plus prioritaire : la règle de la priorité à droite reprend.' },
    ],
  },
  {
    id: 'interdiction',
    titre: 'Interdiction',
    aide: 'Rond bordé de rouge : ce qui est dessiné est interdit.',
    signs: [
      { id: 'sens-interdit', nom: 'Sens interdit', forme: 'interdiction', picto: 'barre', texte: 'Accès interdit à tous les véhicules dans ce sens.' },
      { id: 'interdit-circulation', nom: 'Circulation interdite', forme: 'interdiction', picto: 'aucun', texte: 'Interdit à tout véhicule, dans les deux sens.' },
      { id: 'vitesse-50', nom: 'Vitesse limitée à 50 km/h', forme: 'interdiction', picto: 'vitesse-50', texte: 'Ne dépassez pas la vitesse indiquée.' },
      { id: 'vitesse-30', nom: 'Vitesse limitée à 30 km/h', forme: 'interdiction', picto: 'vitesse-30', texte: 'Souvent près des écoles et des marchés.' },
      { id: 'depassement-interdit', nom: 'Dépassement interdit', forme: 'interdiction', picto: 'voitures', texte: 'Interdit de dépasser les véhicules à moteur.' },
      { id: 'tourner-gauche', nom: 'Interdit de tourner à gauche', forme: 'interdiction', picto: 'tourner-gauche', texte: 'Interdit de tourner à gauche à la prochaine intersection.' },
      { id: 'demi-tour', nom: 'Demi-tour interdit', forme: 'interdiction', picto: 'demi-tour', texte: 'Interdit de faire demi-tour jusqu\'à la prochaine intersection.' },
      { id: 'klaxon', nom: 'Signaux sonores interdits', forme: 'interdiction', picto: 'klaxon', texte: 'Klaxon interdit, sauf danger immédiat.' },
      { id: 'stationnement-interdit', nom: 'Stationnement interdit', forme: 'interdiction-bleu', picto: 'stationnement', texte: 'Stationnement interdit. L\'arrêt bref reste possible.' },
      { id: 'arret-interdit', nom: 'Arrêt et stationnement interdits', forme: 'interdiction-bleu', picto: 'arret', texte: 'Ni arrêt ni stationnement.' },
    ],
  },
  {
    id: 'obligation',
    titre: 'Obligation',
    aide: 'Rond bleu : ce qui est dessiné est obligatoire.',
    signs: [
      { id: 'obligation-droite', nom: 'Direction obligatoire à droite', forme: 'obligation', picto: 'fleche-droite', texte: 'Tournez à droite à la prochaine intersection.' },
      { id: 'obligation-tout-droit', nom: 'Tout droit obligatoire', forme: 'obligation', picto: 'fleche-haut', texte: 'Continuez tout droit.' },
      { id: 'contournement', nom: 'Contournement par la droite', forme: 'obligation', picto: 'contournement-droite', texte: 'Passez à droite de l\'obstacle, du terre-plein ou du refuge.' },
      { id: 'giratoire', nom: 'Carrefour giratoire', forme: 'obligation', picto: 'giratoire', texte: 'Tournez dans le sens indiqué par les flèches.' },
    ],
  },
  {
    id: 'fin',
    titre: 'Fin d\'interdiction',
    aide: 'Rond blanc barré : la règle précédente s\'arrête.',
    signs: [
      { id: 'fin-50', nom: 'Fin de limitation à 50 km/h', forme: 'fin', picto: 'fin-50', texte: 'La limitation à 50 km/h s\'arrête. La règle générale du lieu s\'applique.' },
      { id: 'fin-tout', nom: 'Fin de toutes les interdictions', forme: 'fin', picto: 'fin-tout', texte: 'Toutes les interdictions signalées pour les véhicules en marche prennent fin.' },
    ],
  },
  {
    id: 'indication',
    titre: 'Indication',
    aide: 'Carré ou rectangle bleu : une information utile.',
    signs: [
      { id: 'parking', nom: 'Parking', forme: 'indication', picto: 'P', texte: 'Lieu aménagé pour stationner.' },
      { id: 'hopital', nom: 'Hôpital', forme: 'indication', picto: 'H', texte: 'Hôpital proche : évitez le bruit, le klaxon.' },
      { id: 'sens-unique', nom: 'Sens unique', forme: 'indication', picto: 'sens-unique', texte: 'La circulation se fait dans un seul sens.' },
      { id: 'impasse', nom: 'Impasse', forme: 'indication', picto: 'impasse', texte: 'Voie sans issue.' },
      { id: 'passage-pieton-ind', nom: 'Passage pour piétons', forme: 'indication', picto: 'passage-pieton-ind', texte: 'Indique l\'emplacement exact du passage piéton.' },
    ],
  },
];

export const ALL_SIGNS: Sign[] = SIGN_CATEGORIES.flatMap((c) => c.signs);
export const signById = (id: string) => ALL_SIGNS.find((s) => s.id === id);
