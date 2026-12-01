/** @jest-environment jsdom */

require('@testing-library/jest-dom');
const React = require('react');
const { act, fireEvent, render, screen } = require('@testing-library/react');
const SearchForm = require('../../../frontend/src/modules/g4-booking/components/SearchForm.jsx').default;
const SeatMap = require('../../../frontend/src/modules/g4-booking/components/SeatMap.jsx').default;
const HoldTimer = require('../../../frontend/src/modules/g4-booking/components/HoldTimer.jsx').default;
const { getDhakaTomorrow } = require('../../../frontend/src/modules/g4-booking/utils/g4Format.js');

describe('Group 4 frontend components', () => {
  test('SearchForm submits the selected route, direction, and default Dhaka date', () => {
    const onSearch = jest.fn();
    render(<SearchForm onSearch={onSearch} routes={[{ routeId: 1, routeName: 'Campus - Kandirpar' }]} labels={{ date: 'Date', search: 'Search', route: 'Route', direction: 'Direction', allRoutes: 'All routes', toCampus: 'To Campus', fromCampus: 'From Campus' }} />);
    fireEvent.change(screen.getByLabelText('Route'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Direction'), { target: { value: 'TO_CAMPUS' } });
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    expect(onSearch).toHaveBeenCalledWith({ routeId: 1, direction: 'TO_CAMPUS', date: getDhakaTomorrow() });
  });

  test('SeatMap lets the rider pick an available seat and disables booked seats', () => {
    const onSeatClick = jest.fn();
    render(<SeatMap
      layout={{ rows: 1, cols: 2, aisleAfterCol: 0 }}
      seats={[
        { seatId: 1, seatNumber: 'A1', row: 1, col: 1, status: 'AVAILABLE', heldByMe: false },
        { seatId: 2, seatNumber: 'A2', row: 1, col: 2, status: 'BOOKED', heldByMe: false },
      ]}
      onSeatClick={onSeatClick}
    />);
    const available = screen.getByRole('button', { name: 'Seat A1, available' });
    const booked = screen.getByRole('button', { name: 'Seat A2, booked' });
    fireEvent.click(available);
    expect(onSeatClick).toHaveBeenCalledWith(expect.objectContaining({ seatId: 1 }));
    expect(booked).toBeDisabled();
  });

  test('HoldTimer displays time remaining and reports expiry once', () => {
    const onExpire = jest.fn();
    const view = render(<HoldTimer secondsLeft={31} expiresAt="2026-12-02T01:00:00Z" onExpire={onExpire} />);
    expect(screen.getByRole('timer')).toHaveTextContent('00:31');
    view.rerender(<HoldTimer secondsLeft={0} expiresAt="2026-12-02T01:00:00Z" onExpire={onExpire} />);
    act(() => {});
    expect(screen.getByRole('timer')).toHaveTextContent('Hold expired');
    expect(onExpire).toHaveBeenCalledTimes(1);
  });
});
