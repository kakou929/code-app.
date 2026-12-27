// Stockage local : AsyncStorage sur téléphone, localStorage sur le web.
// Si le navigateur refuse le stockage (aperçu dans un cadre protégé), on garde les données en mémoire.
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const memoire = new Map<string, string>();

function webStore(): Storage | null {
  try {
    const s = globalThis.localStorage;
    const k = '__code_test__';
    s.setItem(k, '1');
    s.removeItem(k);
    return s;
  } catch {
    return null;
  }
}

export async function lire<T>(cle: string, defaut: T): Promise<T> {
  try {
    let brut: string | null = null;
    if (Platform.OS === 'web') brut = webStore()?.getItem(cle) ?? memoire.get(cle) ?? null;
    else brut = await AsyncStorage.getItem(cle);
    return brut ? (JSON.parse(brut) as T) : defaut;
  } catch {
    return defaut;
  }
}

export async function ecrire(cle: string, valeur: unknown): Promise<void> {
  const brut = JSON.stringify(valeur);
  memoire.set(cle, brut);
  try {
    if (Platform.OS === 'web') webStore()?.setItem(cle, brut);
    else await AsyncStorage.setItem(cle, brut);
  } catch {
    // Données gardées en mémoire pour cette session.
  }
}
