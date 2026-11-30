import React from 'react';
import SeatButton from './SeatButton';
import SeatLegend from './SeatLegend';

export default function SeatMap({ layout, seats = [], selectedSeatId, onSeatClick, disabled = false }) {
  if (!layout) return <p role="status">Seat layout is unavailable.</p>;
  const seatAt = new Map(seats.map((seat) => [`${seat.row}:${seat.col}`, seat]));
  const rows = Array.from({ length: layout.rows }, (_, i) => i + 1);
  const cols = Array.from({ length: layout.cols }, (_, i) => i + 1);
  return <section className="g4-map-wrap" aria-label="Bus seat map">
    <div className="g4-bus-label">Front of bus</div>
    <div className="g4-bus" role="grid" aria-label={`${layout.rows}-row bus seat layout`}>
      <div className="g4-bus-front">
        {layout.driver && <span className="g4-driver" style={{ gridRow: layout.driver.row === 0 ? 1 : layout.driver.row, gridColumn: layout.driver.col === 0 ? 1 : layout.driver.col }} aria-label="Driver position">Driver</span>}
        {(layout.doors || []).map((door, index) => <span key={index} className="g4-door" style={{ gridRow: door.row === 0 ? 1 : door.row, gridColumn: door.col === 0 ? 1 : door.col }}>Door</span>)}
      </div>
      {rows.map((row) => <div className="g4-seat-row" role="row" key={row}>
        <span className="g4-row-label" aria-hidden="true">{String.fromCharCode(64 + row)}</span>
        {cols.map((col) => {
          const seat = seatAt.get(`${row}:${col}`);
          return <React.Fragment key={col}>
            {layout.aisleAfterCol === col && <span className="g4-aisle" aria-hidden="true" />}
            <span role="gridcell">{seat ? <SeatButton seat={seat} isSelected={String(selectedSeatId) === String(seat.seatId)} onClick={onSeatClick} disabled={disabled} /> : <span className="g4-empty-seat" aria-hidden="true" />}</span>
          </React.Fragment>;
        })}
      </div>)}
    </div>
    <SeatLegend />
  </section>;
}
