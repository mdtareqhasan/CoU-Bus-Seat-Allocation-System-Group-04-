import { useCallback, useState } from 'react';
import { searchTrips } from '../api/g4Api.js';

export function useTripSearch() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const search = useCallback(async (params) => {
    setLoading(true);
    setError(null);
    try {
      const data = await searchTrips(params || {});
      const nextTrips = Array.isArray(data?.trips) ? data.trips : [];
      setTrips(nextTrips);
      return nextTrips;
    } catch (err) {
      setTrips([]);
      setError(err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  return { trips, loading, error, search };
}
