import * as api from './api';
import * as storage from './storage';

type CacheData = {
  channels: any[];
  filters: { languages: { id: number; name: string }[]; categories: { id: number; name: string }[] };
  selCats: number[];
};

let _cache: CacheData | null = null;
let _loading: Promise<CacheData | null> | null = null;

/** Start preloading channels + filters in the background (call from SplashScreen). */
export function preloadChannels(): void {
  if (_cache || _loading) return;
  _loading = _doPreload();
}

/** Get the cached data if available, or null. Does NOT trigger a fetch. */
export function getCachedChannels(): CacheData | null {
  return _cache;
}

/** Wait for preload to complete and return data. */
export async function waitForPreload(): Promise<CacheData | null> {
  if (_cache) return _cache;
  if (_loading) return _loading;
  return null;
}

/** Clear cache (e.g. when filters change and channels need re-fetch). */
export function clearCache(): void {
  _cache = null;
  _loading = null;
}

async function _doPreload(): Promise<CacheData | null> {
  try {
    const [filtersData, savedCats] = await Promise.all([
      api.getFilters(),
      storage.getSelectedCats(),
    ]);

    // Language is hardcoded in BE — just pass category filter
    const data = await api.getChannels([], savedCats);

    _cache = {
      channels: data.result || [],
      filters: filtersData,
      selCats: savedCats,
    };
    return _cache;
  } catch (e) {
    _loading = null;
    return null;
  }
}
