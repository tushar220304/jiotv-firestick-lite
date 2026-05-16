import { WS_URL } from '../config/env';

export type TvStatePayload = {
  type: 'state';
  isPlaying: boolean;
  isMuted: boolean;
  currentChannel: any;
  currentProgram: any;
  levels: any[];
  currentLevel: number;
  favorites: number[];
};

export type RemoteCommand = {
  type: 'command';
  action: string;
  [key: string]: any;
};

export type WsMessage =
  | TvStatePayload
  | RemoteCommand
  | { type: 'peer_joined'; role: string }
  | { type: 'peer_left'; role: string };

export function connectAsTV(
  roomCode: string,
  onMessage: (msg: WsMessage) => void,
  onClose: () => void,
): WebSocket {
  const ws = new WebSocket(`${WS_URL}/ws/remote/${roomCode}?role=tv`);

  ws.onmessage = (e: any) => {
    try {
      const msg = JSON.parse(e.data);
      onMessage(msg);
    } catch {}
  };

  ws.onclose = onClose;

  return ws;
}

export function sendTvState(ws: WebSocket | null, state: Omit<TvStatePayload, 'type'>): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'state', ...state }));
}
