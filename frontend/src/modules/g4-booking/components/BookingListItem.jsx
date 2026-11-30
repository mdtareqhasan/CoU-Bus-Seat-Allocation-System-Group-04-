import React from 'react';
import { formatDateTime, toBengaliNumber } from '../utils/g4Format.js';

const defaultLabels = {
  bookingRef: 'বুকিং রেফারেন্স',
  seat: 'আসন',
  status: 'স্ট্যাটাস',
  reselect: 'আসন পরিবর্তন',
};

export default function BookingListItem({ booking, onReselect, lang = 'bn', labels = {} }) {
  const t = { ...defaultLabels, ...labels };
  if (!booking) return null;
  const localize = (v) => (lang === 'bn' ? toBengaliNumber(v) : String(v));

  return (
    <article className="g4-booking-item">
      <div>
        <h3>{booking.routeName || `Trip ${booking.tripId}`}</h3>
        <p>{formatDateTime(booking.departureTime, lang)}</p>
        <p>{t.bookingRef}: {booking.bookingRef}</p>
        <p>{t.seat}: {booking.seatNumber || localize(booking.seatId)}</p>
        <p>{t.status}: {booking.status}</p>
      </div>
      {onReselect ? (
        <button type="button" onClick={() => onReselect(booking)}>
          {t.reselect}
        </button>
      ) : null}
    </article>
  );
}
