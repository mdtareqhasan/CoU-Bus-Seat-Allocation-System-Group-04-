import { useCallback, useEffect, useState } from 'react';
import { fetchSeatMap } from '../api/g4Api';

export default function useSeatMap(tripId) {
  const [seatMap, setSeatMap] = useState({ layout: null, seats: [], serverTime: null });
  const [loading, setLoading] = useState(Boolean(tripId));
  const [error, setError] = useState(null);
  const reload = useCallback(async () => {
    if (!tripId) return;
    setError(null);
    try {
      const result = await fetchSeatMap(tripId);
      setSeatMap({ layout: result.layout, seats: result.seats || [], serverTime: result.serverTime });
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    setLoading(true);
    reload();
    const interval = window.setInterval(reload, 10000);
    return () => window.clearInterval(interval);
  }, [reload]);

  return { ...seatMap, loading, error, reload };
}
