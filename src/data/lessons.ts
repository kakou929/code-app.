// Cours de théorie, rédigés pour la Côte d'Ivoire. À faire relire par un moniteur (voir A_VERIFIER.md).
import type { IconName } from '../icons.ts';

export type Block =
  | { t: 'p'; text: string }
  | { t: 'tip'; text: string }
  | { t: 'warn'; text: string }
  | { t: 'list'; items: string[] }
  | { t: 'signs'; ids: string[] };

export type Lesson = { id: string; titre: string; minutes: number; blocks: Block[] };
export type Chapter = { id: string; titre: string; icon: IconName; lessons: Lesson[] };

export const CHAPTERS: Chapter[] = [
  {
    id: 'signalisation',
    titre: 'La signalisation',
    icon: 'danger',
    lessons: [
      {
        id: 'sig-formes', titre: 'Formes et couleurs des panneaux', minutes: 4,
        blocks: [
          { t: 'p', text: 'Un panneau se lit d\'abord par sa forme et sa couleur, avant même son dessin. Retenir ces familles vous fait gagner du temps à l\'examen et sur la route.' },
          { t: 'list', items: [
            'Triangle bordé de rouge, pointe en haut : danger.',
            'Rond bordé de rouge : interdiction.',
            'Rond bleu : obligation.',
            'Rond blanc barré : fin d\'interdiction.',
            'Carré ou rectangle bleu : indication.',
          ] },
          { t: 'signs', ids: ['autres-dangers', 'sens-interdit', 'obligation-droite', 'fin-tout', 'parking'] },
          { t: 'tip', text: 'Les panneaux de danger sont placés avant le danger, souvent à environ 150 mètres hors agglomération et plus près en ville.' },
        ],
      },
      {
        id: 'sig-feux', titre: 'Les feux et les agents', minutes: 3,
        blocks: [
          { t: 'p', text: 'Le feu rouge impose l\'arrêt à la ligne. Le feu jaune fixe impose aussi l\'arrêt, sauf si vous êtes trop près pour vous arrêter sans danger. Le feu vert autorise le passage si le carrefour est libre.' },
          { t: 'p', text: 'Le feu jaune clignotant demande de passer avec une prudence particulière, en respectant les règles de priorité.' },
          { t: 'warn', text: 'Les gestes d\'un agent de la circulation passent avant les feux et les panneaux.' },
          { t: 'signs', ids: ['feux'] },
        ],
      },
      {
        id: 'sig-marquages', titre: 'Les marquages au sol', minutes: 3,
        blocks: [
          { t: 'p', text: 'Une ligne continue ne se franchit pas et ne se chevauche pas. Une ligne discontinue peut être franchie pour dépasser ou tourner, si la manœuvre est sûre.' },
          { t: 'list', items: [
            'Ligne d\'arrêt : là où l\'on s\'arrête au stop ou au feu.',
            'Bandes blanches : passage pour piétons.',
            'Flèches de rabattement : la ligne va devenir continue, terminez votre dépassement.',
          ] },
        ],
      },
    ],
  },
  {
    id: 'priorites',
    titre: 'Les priorités',
    icon: 'priority',
    lessons: [
      {
        id: 'pri-droite', titre: 'La priorité à droite', minutes: 3,
        blocks: [
          { t: 'p', text: 'À une intersection sans panneau, sans feu et sans agent, vous cédez le passage au véhicule qui arrive par votre droite.' },
          { t: 'signs', ids: ['priorite-droite'] },
          { t: 'tip', text: 'Même prioritaire, restez prudent : à Abidjan, beaucoup de conducteurs forcent le passage. Mieux vaut céder que subir un choc.' },
        ],
      },
      {
        id: 'pri-stop-cedez', titre: 'Stop, cédez le passage, route prioritaire', minutes: 4,
        blocks: [
          { t: 'p', text: 'Au panneau STOP, l\'arrêt complet est obligatoire, à la ligne, même si personne n\'arrive. Au panneau « Cédez le passage », on ralentit et on s\'arrête seulement si c\'est nécessaire.' },
          { t: 'signs', ids: ['stop', 'cedez', 'route-prioritaire', 'fin-prioritaire'] },
          { t: 'p', text: 'Sur une route prioritaire, vous passez avant les véhicules des routes qui la croisent, jusqu\'au panneau de fin.' },
        ],
      },
      {
        id: 'pri-giratoire', titre: 'Ronds-points et véhicules prioritaires', minutes: 3,
        blocks: [
          { t: 'p', text: 'Dans la plupart des ronds-points, vous cédez le passage aux véhicules déjà engagés dans l\'anneau, qui laissent le centre à leur gauche.' },
          { t: 'signs', ids: ['rond-point-danger', 'giratoire'] },
          { t: 'warn', text: 'Ambulances, pompiers et police en intervention, sirène en marche, passent avant tout le monde. Rangez-vous dès que possible.' },
        ],
      },
    ],
  },
  {
    id: 'vitesse',
    titre: 'Vitesse et distances',
    icon: 'speed',
    lessons: [
      {
        id: 'vit-limites', titre: 'Les limitations de vitesse', minutes: 3,
        blocks: [
          { t: 'p', text: 'En agglomération, la vitesse est limitée à 50 km/h, sauf panneau contraire. Hors agglomération et sur autoroute, les limites dépendent de la route et du type de véhicule : suivez toujours les panneaux.' },
          { t: 'signs', ids: ['vitesse-50', 'vitesse-30', 'fin-50'] },
          { t: 'p', text: 'Le décret de 2022 classe les excès de vitesse en quatre niveaux d\'amende, de quelques milliers de FCFA à 10 000 FCFA et plus selon le dépassement.' },
          { t: 'warn', text: 'La limite est un maximum. Pluie, nuit, foule ou route abîmée imposent de rouler moins vite.' },
        ],
      },
      {
        id: 'vit-arret', titre: 'Distance de réaction et de freinage', minutes: 4,
        blocks: [
          { t: 'p', text: 'Il faut environ une seconde pour réagir. À 50 km/h, vous parcourez près de 14 mètres avant même de toucher le frein.' },
          { t: 'list', items: [
            'Distance d\'arrêt = distance de réaction + distance de freinage.',
            'La distance de freinage augmente beaucoup plus vite que la vitesse.',
            'Sur route mouillée, elle peut presque doubler.',
          ] },
          { t: 'tip', text: 'Gardez au moins deux secondes entre vous et le véhicule qui vous précède. Davantage sous la pluie.' },
        ],
      },
      {
        id: 'vit-depasser', titre: 'Bien dépasser', minutes: 3,
        blocks: [
          { t: 'p', text: 'Avant de dépasser : vérifier que c\'est autorisé, que la voie est libre assez loin, regarder dans les rétroviseurs et l\'angle mort, mettre le clignotant.' },
          { t: 'signs', ids: ['depassement-interdit'] },
          { t: 'warn', text: 'Ne dépassez jamais dans un virage, en haut d\'une côte ou à l\'approche d\'un passage piéton.' },
        ],
      },
    ],
  },
  {
    id: 'secours',
    titre: 'Accident et premiers secours',
    icon: 'firstAid',
    lessons: [
      {
        id: 'sec-pas', titre: 'Protéger, alerter, secourir', minutes: 3,
        blocks: [
          { t: 'p', text: 'Face à un accident, on suit toujours le même ordre : protéger pour éviter un deuxième accident, alerter les secours, puis secourir les victimes.' },
          { t: 'list', items: [
            'Protéger : feux de détresse, triangle placé assez loin, gilet si vous en avez un.',
            'Alerter : donner le lieu exact, le nombre de victimes, leur état et les dangers.',
            'Secourir : rester auprès des victimes, les rassurer, ne pas leur donner à boire.',
          ] },
        ],
      },
      {
        id: 'sec-numeros', titre: 'Les numéros d\'urgence', minutes: 2,
        blocks: [
          { t: 'list', items: [
            'Sapeurs-pompiers (GSPM) : 180',
            'SAMU : 185',
            'Police secours : 110, 111 ou 170',
          ] },
          { t: 'tip', text: 'Enregistrez ces numéros dans votre téléphone dès aujourd\'hui.' },
        ],
      },
      {
        id: 'sec-gestes', titre: 'Les bons gestes', minutes: 4,
        blocks: [
          { t: 'p', text: 'Ne déplacez une victime qu\'en cas de danger immédiat, comme un incendie. Ne retirez pas le casque d\'un motocycliste.' },
          { t: 'list', items: [
            'Saignement abondant : appuyez fortement sur la plaie.',
            'Victime inconsciente qui respire : position latérale de sécurité.',
            'Victime qui ne respire plus : alertez et pratiquez le massage cardiaque si vous avez été formé.',
          ] },
          { t: 'tip', text: 'Une formation aux premiers secours (Croix-Rouge, sapeurs-pompiers) vaut tous les cours écrits.' },
        ],
      },
    ],
  },
  {
    id: 'conducteur',
    titre: 'Le conducteur et la loi',
    icon: 'driver',
    lessons: [
      {
        id: 'cond-alcool', titre: 'Alcool, fatigue, téléphone', minutes: 3,
        blocks: [
          { t: 'p', text: 'L\'alcool ralentit les réflexes et rétrécit le champ de vision. Depuis décembre 2024, un conducteur contrôlé à 0,80 g/l ou plus est présenté au procureur.' },
          { t: 'warn', text: 'Le téléphone tenu en main au volant est interdit. Arrêtez-vous dans un endroit sûr pour appeler.' },
          { t: 'tip', text: 'Fatigue : une pause toutes les deux heures environ sur les longs trajets.' },
        ],
      },
      {
        id: 'cond-points', titre: 'Le permis à points', minutes: 3,
        blocks: [
          { t: 'p', text: 'Le permis de conduire est doté d\'un capital de 12 points. Certaines infractions graves en retirent : alcool, gros excès de vitesse, téléphone en main, refus d\'obtempérer.' },
          { t: 'p', text: 'Quand le capital tombe à zéro, le permis n\'est plus valable.' },
        ],
      },
      {
        id: 'cond-papiers', titre: 'Les papiers à bord', minutes: 2,
        blocks: [
          { t: 'list', items: [
            'Permis de conduire de la bonne catégorie',
            'Carte grise du véhicule',
            'Attestation d\'assurance',
            'Certificat de visite technique à jour',
          ] },
        ],
      },
    ],
  },
];

export const ALL_LESSONS = CHAPTERS.flatMap((c) => c.lessons);
