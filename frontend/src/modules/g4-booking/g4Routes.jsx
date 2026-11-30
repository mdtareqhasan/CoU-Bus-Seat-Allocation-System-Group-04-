import React from 'react';
import BookingConfirmationPage from './pages/BookingConfirmationPage.jsx';
import SeatSelectionPage from './pages/SeatSelectionPage.jsx';
import TripSearchPage from './pages/TripSearchPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';

/**
 * M3-owned route components. M5 can mount these in the main app router.
 */
export function G4TripSearchRoute(props) {
  return <TripSearchPage {...props} />;
}

export function G4MyBookingsRoute(props) {
  return <MyBookingsPage {...props} />;
}

// Router-library agnostic module entry; host router can pass `path`.
export default function G4Routes({ path, trip, language = 'en', ...rest } = {}) {
  const currentPath = path || (typeof window !== 'undefined' ? window.location.pathname : '/');

  if (/\/g4\/my-bookings\/?$/.test(currentPath)) {
    return <MyBookingsPage language={language} {...rest} />;
  }

  const bookingMatch = currentPath.match(/\/g4\/booking\/([^/]+)\/?$/);
  if (bookingMatch) {
    return <BookingConfirmationPage bookingId={decodeURIComponent(bookingMatch[1])} language={language} {...rest} />;
  }

  const seatMatch = currentPath.match(/\/g4\/trips\/([^/]+)\/seats\/?$/);
  if (seatMatch) {
    return <SeatSelectionPage trip={trip} tripId={decodeURIComponent(seatMatch[1])} language={language} {...rest} />;
  }

  if (/\/g4\/(search|trips\/search)\/?$/.test(currentPath)) {
    return <TripSearchPage language={language} {...rest} />;
  }

  return <TripSearchPage language={language} {...rest} />;
}
