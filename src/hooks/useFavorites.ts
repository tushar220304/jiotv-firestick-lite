import { useState, useEffect, useCallback, useMemo } from 'react';
import * as storage from '../services/storage';

export function useFavorites(channels: any[]) {
  const [favorites, setFavorites] = useState<number[]>([]);

  useEffect(() => {
    storage.getFavorites().then(setFavorites);
  }, []);

  useEffect(() => {
    storage.saveFavorites(favorites);
  }, [favorites]);

  const toggleFavorite = useCallback((channelId: number) => {
    setFavorites(prev =>
      prev.includes(channelId)
        ? prev.filter(id => id !== channelId)
        : [...prev, channelId],
    );
  }, []);

  const isFavorite = useCallback(
    (channelId: number) => favorites.includes(channelId),
    [favorites],
  );

  const favoriteChannels = useMemo(
    () => channels.filter(ch => favorites.includes(ch.channel_id)),
    [channels, favorites],
  );

  return { favorites, toggleFavorite, isFavorite, favoriteChannels };
}
