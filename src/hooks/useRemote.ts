import { useState, useRef, useCallback, useEffect } from 'react';
import * as api from '../services/api';
import { connectAsTV, sendTvState as wsSendTvState, WsMessage } from '../services/websocket';
import { API_URL } from '../config/env';

type RemoteActions = {
  togglePlay: () => void;
  navigateChannel: (direction: string) => void;
  toggleFavorite: () => void;
  selectQuality: (levelIndex: number) => void;
  playChannel: (ch: any) => void;
};

export function useRemote(actions: RemoteActions) {
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [showRoomCode, setShowRoomCode] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  const handleMessage = useCallback((msg: WsMessage) => {
    if (msg.type === 'peer_joined' && 'role' in msg && msg.role === 'remote') {
      setRemoteConnected(true);
    } else if (msg.type === 'peer_left' && 'role' in msg && msg.role === 'remote') {
      setRemoteConnected(false);
    } else if (msg.type === 'command' && 'action' in msg) {
      const a = actionsRef.current;
      switch (msg.action) {
        case 'toggle_play':
          a.togglePlay();
          break;
        case 'navigate_channel':
          a.navigateChannel(msg.direction || 'next');
          break;
        case 'toggle_favorite':
          a.toggleFavorite();
          break;
        case 'select_quality':
          a.selectQuality(msg.levelIndex ?? -1);
          break;
        case 'play_channel':
          if (msg.channel) a.playChannel(msg.channel);
          break;
        case 'request_state':
          break;
      }
    }
  }, []);

  const openRemote = useCallback(async () => {
    // Close any existing connection before opening a new one
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    try {
      const data = await api.createRoom();
      const code = data.code;
      setRoomCode(code);
      setShowRoomCode(true);
      setRemoteConnected(false);

      const ws = connectAsTV(code, handleMessage, () => {
        setRemoteConnected(false);
      });
      wsRef.current = ws;
    } catch (e) {
      if (__DEV__) console.warn('[useRemote] Failed to create room:', e);
    }
  }, [handleMessage]);

  const closeRemote = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setShowRoomCode(false);
    setRoomCode(null);
    setRemoteConnected(false);
  }, []);

  const broadcastState = useCallback(
    (state: {
      isPlaying: boolean;
      isMuted: boolean;
      currentChannel: any;
      currentProgram: any;
      levels: any[];
      currentLevel: number;
      favorites: number[];
    }) => {
      wsSendTvState(wsRef.current, state);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const remoteUrl = roomCode ? `${API_URL.replace(/^ws/, 'http')}?remote=${roomCode}` : '';

  return {
    roomCode,
    remoteConnected,
    showRoomCode,
    setShowRoomCode,
    openRemote,
    closeRemote,
    broadcastState,
    remoteUrl,
  };
}
