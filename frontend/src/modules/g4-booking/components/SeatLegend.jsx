import React from 'react';

const entries = [
  ['available', 'Available'], ['selected', 'Selected'], ['mine', 'Held by you'],
  ['held', 'Held'], ['booked', 'Booked'], ['out-of-service', 'Out of service']
];

export default function SeatLegend() {
  return <ul className="g4-seat-legend" aria-label="Seat status legend">
    {entries.map(([status, label]) => <li key={status}><span className={`g4-legend-dot g4-seat--${status}`} aria-hidden="true" />{label}</li>)}
  </ul>;
}
