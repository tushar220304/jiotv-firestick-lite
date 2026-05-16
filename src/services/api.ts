import { API_URL } from '../config/env';

export async function checkSession(): Promise<{ logged_in: boolean }> {
  const res = await fetch(`${API_URL}/api/session`);
  return res.json();
}

export async function sendOtp(mobile: string): Promise<{ status: string; message?: string }> {
  const res = await fetch(`${API_URL}/api/send-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile }),
  });
  return res.json();
}

export async function verifyOtp(
  mobile: string,
  otp: string,
): Promise<{ status: string; detail?: any }> {
  const res = await fetch(`${API_URL}/api/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mobile, otp }),
  });
  return res.json();
}

export async function getFilters(): Promise<{
  languages: { id: number; name: string }[];
  categories: { id: number; name: string }[];
}> {
  const res = await fetch(`${API_URL}/api/filters`);
  return res.json();
}

export async function getChannels(
  langs: number[] = [],
  cats: number[] = [],
): Promise<{ result: any[] }> {
  const params = new URLSearchParams();
  if (langs.length) params.set('lang', langs.join(','));
  if (cats.length) params.set('cat', cats.join(','));
  const res = await fetch(`${API_URL}/api/channels?${params}`);
  return res.json();
}

export async function playChannel(
  channelId: number,
): Promise<{ url?: string; detail?: any }> {
  const res = await fetch(`${API_URL}/api/play/${channelId}`);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.detail?.message || JSON.stringify(data.detail) || 'Playback error');
  }
  return data;
}

export async function getCatchup(
  channelId: number,
  offset: number = 0,
): Promise<{ epg: any[] }> {
  const res = await fetch(`${API_URL}/api/catchup/${channelId}?offset=${offset}`);
  return res.json();
}

export async function createRoom(): Promise<{ code: string }> {
  const res = await fetch(`${API_URL}/api/remote/create-room`, { method: 'POST' });
  return res.json();
}

export async function prewarmChannels(channelIds: number[]): Promise<void> {
  try {
    await fetch(`${API_URL}/api/prewarm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel_ids: channelIds }),
    });
  } catch {
    // Fire-and-forget — don't block on failure
  }
}

export function channelLogoUrl(ch: any): string {
  return `https://jiotv.catchup.cdn.jio.com/dare_images/images/${ch.logoUrl}`;
}

export function programThumbnailUrl(thumbnail: string): string {
  return `https://jiotv.catchup.cdn.jio.com/dare_images/shows/${thumbnail}`;
}
