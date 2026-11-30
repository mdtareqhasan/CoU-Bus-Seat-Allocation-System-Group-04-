import React from 'react';
import { formatDateTime, formatDirection, toBengaliNumber } from '../utils/g4Format.js';

const defaultLabels = {
  capacity: 'ধারণক্ষমতা',
  remaining: 'খালি আসন',
  booked: 'বুকড',
  select: 'আসন দেখুন',
  closed: 'বুকিং বন্ধ',
};

export default function TripCard({ trip, onSelect, lang = 'bn', labels = {} }) {
  const t = { ...defaultLabels, ...labels };
  if (!trip) return null;

  const remaining = trip.remaining ?? Math.max((trip.capacity ?? 0) - (trip.booked ?? 0), 0);
  const localizeNum = (n) => (lang === 'bn' ? toBengaliNumber(n) : String(n));

  return (
    <article className="g4-trip-card">
      <div className="g4-trip-card__main">
        <h3>{trip.routeName || `Route ${trip.routeId}`}</h3>
        <p>{formatDirection(trip.direction, lang)}</p>
        <p>{formatDateTime(trip.departureTime, lang)}</p>
      </div>
      <div className="g4-trip-card__meta">
        <p>{t.capacity}: {localizeNum(trip.capacity ?? '-')}</p>
        <p>{t.booked}: {localizeNum(trip.booked ?? '-')}</p>
        <p>{t.remaining}: {localizeNum(remaining)}</p>
      </div>
      <button type="button" onClick={() => onSelect?.(trip)} disabled={!trip.bookingOpen}>
        {trip.bookingOpen ? t.select : t.closed}
      </button>
    </article>
  );
}
