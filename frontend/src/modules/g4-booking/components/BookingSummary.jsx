import React from 'react';

export default function BookingSummary({ trip, seat, booking }) {
  const item = booking || {};
  const chosenSeat = seat || (item.seatId ? { seatNumber: item.seatNumber } : null);
  return <section className="g4-summary" aria-label="Booking summary">
    <h2>{booking ? 'Booking confirmed' : 'Your selection'}</h2>
    {booking?.bookingRef && <p className="g4-reference">Reference <strong>{booking.bookingRef}</strong></p>}
    <dl>
      <div><dt>Route</dt><dd>{item.routeName || trip?.routeName || '—'}</dd></div>
      <div><dt>Departure</dt><dd>{(item.departureTime || trip?.departureTime) ? new Date(item.departureTime || trip.departureTime).toLocaleString() : '—'}</dd></div>
      <div><dt>Seat</dt><dd>{chosenSeat?.seatNumber || 'Not selected'}</dd></div>
      <div><dt>Fare</dt><dd>Not provided by the current API</dd></div>
    </dl>
  </section>;
}
