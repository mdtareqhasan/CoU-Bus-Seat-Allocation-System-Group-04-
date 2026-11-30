import { useCallback, useEffect, useRef, useState } from 'react';
import { createSeatHold, releaseSeatHold } from '../api/g4Api';

export default function useSeatHold() {
  const [hold, setHold] = useState(null);
  const [holdError, setHoldError] = useState(null);
  const [loading, setLoading] = useState(false);
  const pending = useRef(false);

  const holdSeat = useCallback(async (tripId, seatId) => {
    if (pending.current) return null;
    pending.current = true;
    setLoading(true);
    setHoldError(null);
    try {
      const nextHold = await createSeatHold(tripId, seatId);
      setHold(nextHold);
      return nextHold;
    } catch (err) {
      setHoldError(err);
      throw err;
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }, []);

  const cancelHold = useCallback(async () => {
    const current = hold;
    setHold(null);
    if (!current?.holdId) return;
    try {
      await releaseSeatHold(current.holdId);
    } catch (err) {
      setHoldError(err);
      throw err;
    }
  }, [hold]);

  // Best effort release when leaving the flow; server expiry remains authoritative.
  const holdRef = useRef(hold);
  useEffect(() => { holdRef.current = hold; }, [hold]);
  useEffect(() => () => {
    const current = holdRef.current;
    if (current?.holdId) releaseSeatHold(current.holdId).catch(() => {});
  }, []);

  const clearHold = useCallback(() => setHold(null), []);
  return { hold, holdError, loading, holdSeat, cancelHold, clearHold };
}
