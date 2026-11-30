import { useEffect, useMemo, useState } from 'react';

// Derive the remaining time from absolute timestamps so interval drift does not
// accumulate. serverTime corrects for the API server/client clock difference.
export default function useCountdown(expiresAtIso, serverTimeIso) {
  const offsetMs = useMemo(() => {
    if (!serverTimeIso) return 0;
    const serverMs = Date.parse(serverTimeIso);
    return Number.isFinite(serverMs) ? serverMs - Date.now() : 0;
  }, [serverTimeIso]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAtIso) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtIso]);

  const expiry = expiresAtIso ? Date.parse(expiresAtIso) : NaN;
  const secondsLeft = Number.isFinite(expiry)
    ? Math.max(0, Math.ceil((expiry - (now + offsetMs)) / 1000))
    : 0;
  return { secondsLeft, isExpired: Boolean(expiresAtIso) && secondsLeft === 0 };
}
