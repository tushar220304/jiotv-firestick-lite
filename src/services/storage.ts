import AsyncStorage from '@react-native-async-storage/async-storage';

const KEYS = {
  favorites: 'jiotv_favs',
  langs: 'jiotv_langs',
  cats: 'jiotv_cats',
  langPrefSet: 'jiotv_lang_pref_set',
};

async function getJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function setJson(key: string, value: any): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function getFavorites(): Promise<number[]> {
  return getJson(KEYS.favorites, []);
}

export async function saveFavorites(favs: number[]): Promise<void> {
  return setJson(KEYS.favorites, favs);
}

export async function getSelectedLangs(): Promise<number[]> {
  return getJson(KEYS.langs, []);
}

export async function saveSelectedLangs(langs: number[]): Promise<void> {
  await setJson(KEYS.langs, langs);
  await AsyncStorage.setItem(KEYS.langPrefSet, 'true');
}

export async function hasLangPrefBeenSet(): Promise<boolean> {
  const val = await AsyncStorage.getItem(KEYS.langPrefSet);
  return val === 'true';
}

export async function getSelectedCats(): Promise<number[]> {
  return getJson(KEYS.cats, []);
}

export async function saveSelectedCats(cats: number[]): Promise<void> {
  return setJson(KEYS.cats, cats);
}
