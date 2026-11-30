import React, { useEffect } from 'react';
import BookingListItem from '../components/BookingListItem.jsx';
import { useMyBookings } from '../hooks/useMyBookings.js';
import en from '../i18n/en/g4Search.json';
import bn from '../i18n/bn/g4Search.json';

function useG4Lang() {
  return localStorage.getItem('g4_lang') || 'bn';
}

export default function MyBookingsPage({ onReselect } = {}) {
  const lang = useG4Lang();
  const t = lang === 'bn' ? bn : en;
  const { bookings, loading, error, refresh } = useMyBookings();

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <main className="g4-page g4-my-bookings-page">
      <header>
        <h1>{t.myBookingsTitle}</h1>
        <p>{t.myBookingsSubtitle}</p>
        <button type="button" onClick={refresh} disabled={loading}>
          {loading ? t.loading : t.refresh}
        </button>
      </header>

      {error ? <p role="alert">{error.message || String(error)}</p> : null}
      {!loading && !error && bookings.length === 0 ? <p>{t.noBookings}</p> : null}

      <section className="g4-bookings-list" aria-live="polite">
        {bookings.map((booking) => (
          <BookingListItem
            key={booking.bookingId}
            booking={booking}
            onReselect={onReselect}
            lang={lang}
            labels={t}
          />
        ))}
      </section>
    </main>
  );
}
