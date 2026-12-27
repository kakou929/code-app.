// Navigation de l'appli : trois onglets, chacun avec sa propre pile d'écrans.
// Elle ne dépend pas de l'adresse web, ce qui la rend fiable dans un aperçu intégré comme sur téléphone.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { BackHandler, Platform } from 'react-native';

export type Tab = 'cours' | 'conduite' | 'profil';

export type Route =
  | { name: 'CoursHome' }
  | { name: 'Series' }
  | { name: 'Quiz'; mode: 'theme' | 'exam' | 'erreurs' | 'panneaux'; theme?: string }
  | { name: 'Resultat'; examAt: number }
  | { name: 'Erreurs' }
  | { name: 'Theorie' }
  | { name: 'Chapitre'; id: string }
  | { name: 'Lecon'; id: string }
  | { name: 'Panneaux' }
  | { name: 'Stats' }
  | { name: 'ConduiteHome' }
  | { name: 'Offres' }
  | { name: 'AutoEcole'; id: string }
  | { name: 'Reserver'; autoEcoleId: string; offreId?: string; type: 'inscription' | 'lecon' }
  | { name: 'Vehicule'; autoEcoleId?: string }
  | { name: 'Demandes' }
  | { name: 'Livret' }
  | { name: 'Heures' }
  | { name: 'ProfilHome' }
  | { name: 'EditProfil' }
  | { name: 'Compte'; mode: 'inscription' | 'connexion' }
  | { name: 'Conditions' };

type Entry = Route & { key: string };
type Stacks = Record<Tab, Entry[]>;

const roots: Record<Tab, Route> = { cours: { name: 'CoursHome' }, conduite: { name: 'ConduiteHome' }, profil: { name: 'ProfilHome' } };
let n = 0;
const entry = (r: Route): Entry => ({ ...r, key: `${r.name}-${++n}` });

type Nav = {
  tab: Tab;
  current: Entry;
  depth: number;
  push: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => boolean;
  goTab: (t: Tab, r?: Route) => void;
  popToRoot: () => void;
};

const NavCtx = createContext<Nav | null>(null);

export function NavProvider({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('cours');
  const [stacks, setStacks] = useState<Stacks>(() => ({ cours: [entry(roots.cours)], conduite: [entry(roots.conduite)], profil: [entry(roots.profil)] }));

  const back = useCallback(() => {
    if (stacks[tab].length > 1) {
      setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, -1) }));
      return true;
    }
    if (tab !== 'cours') {
      setTab('cours');
      return true;
    }
    return false;
  }, [stacks, tab]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', back);
    return () => sub.remove();
  }, [back]);

  const nav = useMemo<Nav>(() => ({
    tab,
    current: stacks[tab][stacks[tab].length - 1],
    depth: stacks[tab].length,
    push: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab], entry(r)] })),
    replace: (r) => setStacks((s) => ({ ...s, [tab]: [...s[tab].slice(0, -1), entry(r)] })),
    back,
    goTab: (t, r) => {
      setTab(t);
      if (r) setStacks((s) => ({ ...s, [t]: [s[t][0], entry(r)] }));
    },
    popToRoot: () => setStacks((s) => ({ ...s, [tab]: [s[tab][0]] })),
  }), [tab, stacks, back]);

  return <NavCtx.Provider value={nav}>{children}</NavCtx.Provider>;
}

export function useNav(): Nav {
  const c = useContext(NavCtx);
  if (!c) throw new Error('useNav hors de NavProvider');
  return c;
}
