import React from 'react';

export default function SeatButton({ seat, isSelected = false, onClick, disabled = false }) {
  const mine = seat.status === 'HELD' && seat.heldByMe;
  const unavailable = !['AVAILABLE'].includes(seat.status) && !mine && !isSelected;
  const blocked = disabled || unavailable;
  const statusLabel = mine ? 'Held by you' : seat.status.replaceAll('_', ' ').toLowerCase();
  return <button
    type="button"
    className={`g4-seat g4-seat--${mine ? 'mine' : seat.status.toLowerCase().replaceAll('_', '-')} ${isSelected ? 'is-selected' : ''}`}
    aria-label={`Seat ${seat.seatNumber}, ${isSelected ? 'selected' : statusLabel}`}
    aria-pressed={isSelected}
    disabled={blocked}
    onClick={() => onClick?.(seat)}
    title={`Seat ${seat.seatNumber} · ${statusLabel}`}
  >{seat.seatNumber}</button>;
}
