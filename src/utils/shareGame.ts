export type ShareResult = 'shared' | 'copied' | 'unavailable';

export function getShareGameUrl(roomCode?: string): string {
  if (typeof window === 'undefined') {
    return 'https://ais-pre-vmf2w6uwdjmu2xbtwcbkc6-295860894466.asia-northeast1.run.app';
  }
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  if (roomCode && roomCode.trim()) {
    return `${baseUrl}?room=${encodeURIComponent(roomCode.trim().toUpperCase())}`;
  }
  return baseUrl;
}

export async function shareGameLink(options?: {
  roomCode?: string;
  winnerName?: string;
}): Promise<ShareResult> {
  const url = getShareGameUrl(options?.roomCode);
  const title = 'Changa Po — Traditional Indian Board Game';
  const text = options?.roomCode
    ? `Join my Changa Po online match! Room Code: ${options.roomCode}`
    : options?.winnerName
      ? `${options.winnerName} just won in Changa Po! Come play with me:`
      : 'Come play Changa Po 5x5 Desi Board Game with me!';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'unavailable';
      }
    }
  }

  const fullText = `${text}\n${url}`;
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(fullText);
      return 'copied';
    } catch {
      // Fallback below
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = fullText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) return 'copied';
    } catch {
      // Ignore fallback error
    }
  }

  return 'unavailable';
}
