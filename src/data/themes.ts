import type { ThemeId } from '../logic/types.ts';
import type { IconName } from '../icons.ts';

export const THEMES: { id: ThemeId; titre: string; icon: IconName }[] = [
  { id: 'circulation', titre: 'Circulation routière', icon: 'traffic' },
  { id: 'conducteur', titre: 'Le conducteur', icon: 'driver' },
  { id: 'route', titre: 'La route', icon: 'road' },
  { id: 'usagers', titre: 'Les autres usagers', icon: 'users' },
  { id: 'divers', titre: 'Notions diverses', icon: 'doc' },
  { id: 'secours', titre: 'Premiers secours', icon: 'firstAid' },
  { id: 'vehicule', titre: 'Prendre et quitter son véhicule', icon: 'key' },
  { id: 'mecanique', titre: 'Mécanique et équipements', icon: 'settings' },
  { id: 'securite', titre: 'Sécurité du passager et du véhicule', icon: 'shield' },
  { id: 'environnement', titre: 'Environnement', icon: 'bulb' },
];
