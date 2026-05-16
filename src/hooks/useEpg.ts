import { useState, useEffect, useCallback } from 'react';
import * as api from '../services/api';

function findCurrentProgram(epg: any[]): any | null {
  if (!epg.length) return null;
  const now = Date.now() / 1000;
  return epg.find(
    p => p.startEpoch && p.endEpoch && p.startEpoch <= now && now <= p.endEpoch,
  ) || null;
}

export function useEpg(channelId: number | null) {
  const [currentProgram, setCurrentProgram] = useState<any>(null);
  const [todayEpg, setTodayEpg] = useState<any[]>([]);

  useEffect(() => {
    if (!channelId) {
      setCurrentProgram(null);
      setTodayEpg([]);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const data = await api.getCatchup(channelId);
        if (cancelled) return;
        const epg = data.epg || [];
        setTodayEpg(epg);
        setCurrentProgram(findCurrentProgram(epg));
      } catch {
        if (cancelled) return;
        setTodayEpg([]);
        setCurrentProgram(null);
      }
    })();

    return () => { cancelled = true; };
  }, [channelId]);

  // Refresh current program every 60s
  useEffect(() => {
    if (!todayEpg.length) return;
    const interval = setInterval(() => {
      setCurrentProgram(findCurrentProgram(todayEpg));
    }, 60000);
    return () => clearInterval(interval);
  }, [todayEpg]);

  return { currentProgram, todayEpg };
}
