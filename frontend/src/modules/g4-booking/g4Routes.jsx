import React from 'react';
import TripSearchPage from './pages/TripSearchPage.jsx';
import MyBookingsPage from './pages/MyBookingsPage.jsx';

/**
 * M3-owned route components. M5 can mount these in the main app router:
 * <Route path="/g4/search" element={<G4TripSearchRoute />} />
 * <Route path="/g4/my-bookings" element={<G4MyBookingsRoute />} />
 */
export function G4TripSearchRoute(props) {
  return <TripSearchPage {...props} />;
}

export function G4MyBookingsRoute(props) {
  return <MyBookingsPage {...props} />;
}

// Backward-compatible placeholder export.
export default function G4Routes() {
  return <G4TripSearchRoute />;
}
