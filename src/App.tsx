// Point d'entrée de l'appli « Code ».
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, S } from './theme';
import { NavProvider, useNav, type Route, type Tab } from './nav';
import { AppStateProvider, useApp } from './state';
import { Icon } from './components/Icon';
import type { IconName } from './icons';
import { Chapitre, CoursHome, Erreurs, Lecon, Panneaux, Series, Stats, Theorie } from './screens/cours';
import { Quiz, Resultat } from './screens/quiz';
import { AutoEcoleScreen, ConduiteHome, Demandes, Heures, Livret, Offres, Reserver, Vehicule } from './screens/conduite';
import { Compte, Conditions, EditProfil, ProfilHome } from './screens/profil';

function renderRoute(r: Route) {
  switch (r.name) {
    case 'CoursHome': return <CoursHome />;
    case 'Series': return <Series />;
    case 'Quiz': return <Quiz mode={r.mode} theme={r.theme} />;
    case 'Resultat': return <Resultat examAt={r.examAt} />;
    case 'Erreurs': return <Erreurs />;
    case 'Theorie': return <Theorie />;
    case 'Chapitre': return <Chapitre id={r.id} />;
    case 'Lecon': return <Lecon id={r.id} />;
    case 'Panneaux': return <Panneaux />;
    case 'Stats': return <Stats />;
    case 'ConduiteHome': return <ConduiteHome />;
    case 'Offres': return <Offres />;
    case 'AutoEcole': return <AutoEcoleScreen id={r.id} />;
    case 'Reserver': return <Reserver autoEcoleId={r.autoEcoleId} offreId={r.offreId} type={r.type} />;
    case 'Vehicule': return <Vehicule autoEcoleId={r.autoEcoleId} />;
    case 'Demandes': return <Demandes />;
    case 'Livret': return <Livret />;
    case 'Heures': return <Heures />;
    case 'ProfilHome': return <ProfilHome />;
    case 'EditProfil': return <EditProfil />;
    case 'Conditions': return <Conditions />;
    case 'Compte': return <Compte mode={r.mode} />;
  }
}

/** Écrans plein écran, sans barre d'onglets. */
const SANS_ONGLETS = new Set<Route['name']>(['Quiz', 'Resultat', 'Lecon', 'Reserver', 'Vehicule', 'EditProfil', 'Compte']);

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'cours', label: 'Cours', icon: 'cours' },
  { id: 'conduite', label: 'Conduite', icon: 'conduite' },
  { id: 'profil', label: 'Profil', icon: 'profil' },
];

function TabBar() {
  const nav = useNav();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.tabWrap, { paddingBottom: Math.max(insets.bottom, S.md) + 4 }]}>
      <View style={styles.tabBar} accessibilityRole="tablist">
        {TABS.map((t) => {
          const on = nav.tab === t.id;
          return (
            <Pressable key={t.id} onPress={() => (on ? nav.popToRoot() : nav.goTab(t.id))} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label}
              style={[styles.tab, on && styles.tabOn]}>
              <Icon name={t.icon} size={22} color={on ? C.primary : C.muted} />
              <Text style={[styles.tabText, { color: on ? C.primary : C.muted }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Shell() {
  const nav = useNav();
  const { ready } = useApp();
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View key={nav.current.key} style={{ flex: 1 }}>{renderRoute(nav.current)}</View>
      {SANS_ONGLETS.has(nav.current.name) ? null : <TabBar />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={{ backgroundColor: C.bg }}>
      <StatusBar style="dark" />
      <AppStateProvider>
        <NavProvider>
          <Shell />
        </NavProvider>
      </AppStateProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  tabWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  tabBar: { flexDirection: 'row', gap: 4, padding: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.97)', borderWidth: 1, borderColor: C.line, shadowColor: '#1D2A5C', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 12 },
  tab: { width: 86, height: 54, borderRadius: 999, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabOn: { backgroundColor: C.primarySoft },
  tabText: { fontSize: 11, fontWeight: '800' },
});
