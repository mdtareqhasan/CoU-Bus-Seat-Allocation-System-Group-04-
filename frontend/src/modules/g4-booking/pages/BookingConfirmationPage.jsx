import React, { useEffect, useState } from 'react';
import { fetchBooking } from '../api/g4Api';
import BookingSummary from '../components/BookingSummary';
import { getG4ErrorMessage } from '../utils/g4Errors';
import './g4Seat.css';

export default function BookingConfirmationPage({ bookingId: bookingIdProp, language = 'en' }) {
  const bookingId = bookingIdProp || window.location.pathname.match(/\/booking\/([^/]+)/)?.[1];
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetchBooking(bookingId).then((result) => { if (active) setBooking(result.booking); })
      .catch((err) => { if (active) setError(getG4ErrorMessage(err.code || (err.status === 401 ? 'UNAUTHORIZED' : 'NETWORK_ERROR'), language)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [bookingId, language]);

  return <main className="g4-page g4-confirmed-view">
    <header className="g4-page-heading"><p className="g4-eyebrow">Comilla University · Bus booking</p><h1>Booking details</h1></header>
    {loading ? <p className="g4-state" role="status">Loading booking…</p> : error ? <p className="g4-message g4-message--error" role="alert">{error}</p> : booking ? <BookingSummary booking={booking} /> : <p className="g4-message g4-message--error" role="alert">{getG4ErrorMessage('G4_BOOKING_NOT_FOUND', language)}</p>}
  </main>;
}
