import React, { useState } from 'react';
import { reselectBookingSeat } from '../api/g4Api';
import useSeatHold from '../hooks/useSeatHold';
import useCountdown from '../hooks/useCountdown';
import HoldTimer from './HoldTimer';

export default function ReselectDialog({ booking, seats = [], onClose, onSuccess }) {
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const { hold, loading, holdSeat, cancelHold, clearHold } = useSeatHold();
  const { secondsLeft, isExpired } = useCountdown(hold?.expiresAt, hold?.serverTime);

  async function chooseSeat(seat) {
    setMessage('');
    if (hold) await cancelHold().catch(() => {});
    try {
      const created = await holdSeat(booking.tripId, seat.seatId);
      if (created) setSelected(seat);
    } catch (error) {
      setMessage(error.message || 'Could not hold that seat. Refresh availability and try again.');
    }
  }

  async function submit() {
    if (!hold?.holdId || !selected || isExpired || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const result = await reselectBookingSeat(booking.bookingId, { newSeatId: selected.seatId, newHoldId: hold.holdId });
      clearHold();
      onSuccess?.(result.booking);
    } catch (error) {
      setMessage(error.message || 'Seat change failed. Your current booking remains unchanged.');
    } finally { setBusy(false); }
  }

  async function expire() {
    clearHold(); setSelected(null);
    await cancelHold().catch(() => {});
    setMessage('The seat hold expired. Choose an available seat again.');
  }

  return <div className="g4-dialog-backdrop" role="presentation"><section className="g4-dialog" role="dialog" aria-modal="true" aria-labelledby="g4-reselect-title">
    <button type="button" className="g4-dialog-close" onClick={onClose} aria-label="Close">×</button>
    <h2 id="g4-reselect-title">Change your seat</h2>
    <p>Current seat: <strong>{booking.seatNumber}</strong></p>
    {hold && <HoldTimer secondsLeft={secondsLeft} expiresAt={hold.expiresAt} onExpire={expire} />}
    <div className="g4-reselect-list" aria-label="Available seats">
      {seats.filter((seat) => seat.status === 'AVAILABLE' && String(seat.seatId) !== String(booking.seatId)).map((seat) => <button key={seat.seatId} type="button" disabled={loading || busy} aria-pressed={String(selected?.seatId) === String(seat.seatId)} onClick={() => chooseSeat(seat)}>{seat.seatNumber}</button>)}
    </div>
    {message && <p className="g4-message g4-message--error" role="alert">{message}</p>}
    <div className="g4-actions"><button type="button" className="g4-button g4-button--secondary" onClick={onClose}>Cancel</button><button type="button" className="g4-button" disabled={!hold || isExpired || busy} onClick={submit}>{busy ? 'Updating…' : 'Confirm seat change'}</button></div>
  </section></div>;
}
