import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { confirmBooking } from '../api/g4Api';
import useSeatMap from '../hooks/useSeatMap';
import useSeatHold from '../hooks/useSeatHold';
import useCountdown from '../hooks/useCountdown';
import { getG4ErrorMessage } from '../utils/g4Errors';
import SeatMap from '../components/SeatMap';
import HoldTimer from '../components/HoldTimer';
import BookingSummary from '../components/BookingSummary';
import './g4Seat.css';

export default function SeatSelectionPage({ trip: tripProp, tripId: tripIdProp, language = 'en' }) {
  const tripId = tripProp?.tripId || tripIdProp || window.location.pathname.match(/\/trips\/([^/]+)\/seats/)?.[1] || new URLSearchParams(window.location.search).get('tripId');
  const trip = tripProp || {};
  const { layout, seats, serverTime, loading, error, reload } = useSeatMap(tripId);
  const { hold, holdError, loading: holdLoading, holdSeat, cancelHold, clearHold } = useSeatHold();
  const { secondsLeft, isExpired } = useCountdown(hold?.expiresAt, hold?.serverTime || serverTime);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState('error');

  const selectedId = hold?.seatId || selectedSeat?.seatId;
  const summaryTrip = useMemo(() => ({ ...trip, tripId }), [trip, tripId]);
  const notifyError = useCallback((errorObject) => {
    const code = errorObject?.code || (errorObject?.status === 401 ? 'UNAUTHORIZED' : 'NETWORK_ERROR');
    setMessage(getG4ErrorMessage(code, language));
    setMessageKind('error');
  }, [language]);

  async function selectSeat(seat) {
    setMessage('');
    if (String(hold?.seatId || selectedSeat?.seatId) === String(seat.seatId)) {
      await cancelHold().catch(notifyError);
      setSelectedSeat(null);
      await reload();
      return;
    }
    if (hold) await cancelHold().catch(() => {});
    setSelectedSeat(seat);
    try {
      const created = await holdSeat(tripId, seat.seatId);
      if (created) { setSelectedSeat(seat); await reload(); }
    } catch (err) {
      if (err?.code === 'G4_SEAT_HELD_BY_OTHER' || err?.code === 'G4_SEAT_NOT_AVAILABLE') await reload();
      notifyError(err);
      setSelectedSeat(null);
    }
  }

  const expireHold = useCallback(async () => {
    if (!hold) return;
    clearHold(); setSelectedSeat(null);
    await cancelHold().catch(() => {});
    setMessage(getG4ErrorMessage('G4_HOLD_EXPIRED', language));
    setMessageKind('error');
    reload();
  }, [hold, clearHold, cancelHold, language, reload]);

  async function submitBooking() {
    if (!hold?.holdId || isExpired || isConfirming) return;
    setIsConfirming(true); setMessage('');
    try {
      const result = await confirmBooking({ tripId: Number(tripId), seatId: Number(hold.seatId), holdId: hold.holdId });
      if (!result?.booking?.bookingId) throw new Error('The server did not return booking details.');
      setConfirmedBooking(result.booking);
      clearHold();
      setMessage('Your seat is confirmed.'); setMessageKind('success');
      reload();
    } catch (err) {
      if (err?.code === 'G4_HOLD_EXPIRED') await expireHold();
      else {
        if (['G4_SEAT_NOT_AVAILABLE', 'G4_SEAT_HELD_BY_OTHER'].includes(err?.code)) reload();
        notifyError(err);
      }
    } finally { setIsConfirming(false); }
  }

  if (confirmedBooking) return <main className="g4-page g4-confirmed-view">
    <div className="g4-page-heading"><p className="g4-eyebrow">Reservation complete</p><h1>Seat confirmed</h1></div>
    <BookingSummary booking={confirmedBooking} trip={summaryTrip} />
    <button className="g4-button" type="button" onClick={() => window.location.assign(`/g4/booking/${confirmedBooking.bookingId}`)}>View booking details</button>
  </main>;

  return <main className="g4-page">
    <header className="g4-page-heading"><p className="g4-eyebrow">Comilla University · Bus booking</p><h1>Choose your seat</h1><p>Select an available seat. It will be held temporarily while you confirm.</p></header>
    {message && <p className={`g4-message g4-message--${messageKind}`} role={messageKind === 'error' ? 'alert' : 'status'}>{message}</p>}
    {holdError && !message && <p className="g4-message g4-message--error" role="alert">{holdError.message}</p>}
    <div className="g4-booking-layout">
      <section className="g4-card g4-map-card">
        <div className="g4-section-heading"><div><p className="g4-eyebrow">Trip {tripId}</p><h2>Bus seat map</h2></div><button type="button" className="g4-button g4-button--secondary" onClick={reload} disabled={loading}>Refresh</button></div>
        {loading && !seats.length ? <p className="g4-state" role="status">Loading seat availability…</p> : error && !seats.length ? <div className="g4-state"><p role="alert">{error.message || 'Could not load seats.'}</p><button className="g4-button" onClick={reload}>Try again</button></div> : <SeatMap layout={layout} seats={seats} selectedSeatId={selectedId} onSeatClick={selectSeat} disabled={holdLoading || isConfirming} />}
        <p className="g4-refresh-note">Availability refreshes every 10 seconds. The server verifies your seat when you book.</p>
      </section>
      <aside className="g4-card g4-booking-aside">
        <BookingSummary trip={summaryTrip} seat={selectedSeat || seats.find((item) => String(item.seatId) === String(selectedId))} />
        {hold && <HoldTimer secondsLeft={secondsLeft} expiresAt={hold.expiresAt} onExpire={expireHold} />}
        <button type="button" className="g4-button g4-button--wide" disabled={!hold || isExpired || isConfirming || holdLoading} onClick={submitBooking}>{isConfirming ? 'Confirming booking…' : 'Confirm booking'}</button>
        {hold && <button type="button" className="g4-text-button" disabled={isConfirming} onClick={async () => { await cancelHold().catch(notifyError); setSelectedSeat(null); reload(); }}>Release seat</button>}
        <p className="g4-server-note">Your booking is final only after the server confirms this active hold.</p>
      </aside>
    </div>
  </main>;
}
