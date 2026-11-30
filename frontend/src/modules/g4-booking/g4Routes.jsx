import React from 'react';
import BookingConfirmationPage from './pages/BookingConfirmationPage';
import SeatSelectionPage from './pages/SeatSelectionPage';

// This module is router-library agnostic so the host application can mount it
// inside its existing router. `path` may be passed by that router; when omitted,
// the current browser path is used.
export default function G4Routes({ path, trip, language = 'en' } = {}) {
  const currentPath = path || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const bookingMatch = currentPath.match(/\/g4\/booking\/([^/]+)\/?$/);
  if (bookingMatch) {
    return <BookingConfirmationPage bookingId={decodeURIComponent(bookingMatch[1])} language={language} />;
  }

  const seatMatch = currentPath.match(/\/g4\/trips\/([^/]+)\/seats\/?$/);
  if (seatMatch) {
    return <SeatSelectionPage trip={trip} tripId={decodeURIComponent(seatMatch[1])} language={language} />;
  }

  return <main className="g4-page"><p role="status">Choose a trip to continue to seat selection.</p></main>;
}
