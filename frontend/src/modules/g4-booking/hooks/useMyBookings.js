import { useCallback, useState } from 'react';
import { fetchUpcomingBookings } from '../api/g4Api.js';

export function useMyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchUpcomingBookings();
      const next = Array.isArray(data?.bookings) ? data.bookings : [];
      setBookings(next);
      return next;
    } catch (err) {
      setBookings([]);
      setError(err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  return { bookings, loading, error, refresh };
}
