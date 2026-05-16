import { useState, useEffect, useCallback, useMemo } from 'react';
import * as api from '../services/api';
import * as storage from '../services/storage';
import { getCachedChannels, waitForPreload, clearCache } from '../services/channelCache';

export function useChannels() {
  const [channels, setChannels] = useState<any[]>([]);
  const [filters, setFilters] = useState<{
    languages: { id: number; name: string }[];
    categories: { id: number; name: string }[];
  }>({ languages: [], categories: [] });
  const [selCats, setSelCats] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    (async () => {
      const cats = await storage.getSelectedCats();
      setSelCats(cats);
    })();
  }, []);

  useEffect(() => {
    storage.saveSelectedCats(selCats);
  }, [selCats]);

  const loadFilters = useCallback(async () => {
    try {
      const data = await api.getFilters();
      setFilters(data);
      return data;
    } catch {
      return null;
    }
  }, []);

  const loadChannels = useCallback(async (cats: number[] = []) => {
    setLoading(true);
    try {
      // Language is hardcoded in BE — only pass category filter
      const data = await api.getChannels([], cats);
      setChannels(data.result || []);
    } catch (e) {
      if (__DEV__) console.warn('[useChannels] Failed to load channels:', e);
    }
    setLoading(false);
  }, []);

  const applyFilters = useCallback(() => {
    setShowFilters(false);
    clearCache();
    loadChannels(selCats);
  }, [selCats, loadChannels]);

  const clearFilters = useCallback(() => {
    setSelCats([]);
    setShowFilters(false);
    clearCache();
    loadChannels([]);
  }, [loadChannels]);

  const toggleFilter = useCallback((type: 'lang' | 'cat', id: number) => {
    if (type === 'cat') {
      setSelCats(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    }
  }, []);

  const filteredChannels = useMemo(
    () =>
      channels.filter(ch =>
        ch.channel_name?.toLowerCase().includes(search.toLowerCase()),
      ),
    [channels, search],
  );

  const activeFilterCount = selCats.length;

  const initialize = useCallback(async () => {
    // Try to use preloaded data from SplashScreen first
    const cached = getCachedChannels() || (await waitForPreload());
    if (cached && cached.channels.length > 0) {
      setChannels(cached.channels);
      setFilters(cached.filters);
      setSelCats(cached.selCats);
      return;
    }

    // Fallback: fetch fresh (preload missed or failed)
    await loadFilters();
    const cats = await storage.getSelectedCats();
    await loadChannels(cats);
  }, [loadFilters, loadChannels]);

  return {
    channels,
    filteredChannels,
    filters,
    selLangs: [] as number[],
    selCats,
    search,
    setSearch,
    loading,
    showFilters,
    setShowFilters,
    activeFilterCount,
    loadChannels,
    loadFilters,
    applyFilters,
    clearFilters,
    toggleFilter,
    initialize,
  };
}
