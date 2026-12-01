import React, { useState } from 'react';
import G4Routes from './modules/g4-booking/g4Routes.jsx';
import ReselectDialog from './modules/g4-booking/components/ReselectDialog.jsx';
import { fetchSeatMap } from './modules/g4-booking/api/g4Api.js';

export default function App() {
  const [path, setPath] = useState(window.location.pathname);
  const [language, setLanguage] = useState(localStorage.getItem('g4_lang') || 'bn');
  const [reselectState, setReselectState] = useState(null);

  function navigate(nextPath) {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
    window.scrollTo(0, 0);
  }

  React.useEffect(() => {
    const handlePopState = () => setPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function changeLanguage(event) {
    const nextLanguage = event.target.value;
    localStorage.setItem('g4_lang', nextLanguage);
    setLanguage(nextLanguage);
  }

  async function openReselectDialog(booking) {
    setReselectState({ booking, seats: [], loading: true, error: '' });
    try {
      const map = await fetchSeatMap(booking.tripId);
      setReselectState({ booking, seats: map.seats || [], loading: false, error: '' });
    } catch (error) {
      setReselectState({ booking, seats: [], loading: false, error: error.message || 'Could not load seat availability.' });
    }
  }

  return (
    <div className="app-shell">
      <nav className="app-nav" aria-label="Main navigation">
        <a className="brand" href="/g4/search" onClick={(event) => { event.preventDefault(); navigate('/g4/search'); }}>
          <span className="brand-mark">CoU</span><span>Bus Seat Allocation</span>
        </a>
        <div className="nav-actions">
          <button type="button" onClick={() => navigate('/g4/search')}>Find a trip</button>
          <button type="button" onClick={() => navigate('/g4/my-bookings')}>My bookings</button>
          <label className="language-select"><span className="sr-only">Language</span>
            <select aria-label="Language" value={language} onChange={changeLanguage}>
              <option value="bn">বাংলা</option><option value="en">English</option>
            </select>
          </label>
        </div>
      </nav>
      <G4Routes path={path} language={language} navigate={navigate} onReselect={openReselectDialog} />
      {reselectState?.loading && <div className="g4-dialog-backdrop" role="presentation"><section className="g4-dialog" role="status">Loading available seats…</section></div>}
      {reselectState?.error && <div className="g4-dialog-backdrop" role="presentation"><section className="g4-dialog" role="alert"><p>{reselectState.error}</p><button type="button" onClick={() => setReselectState(null)}>Close</button></section></div>}
      {reselectState && !reselectState.loading && !reselectState.error && <ReselectDialog
        booking={reselectState.booking}
        seats={reselectState.seats}
        onClose={() => setReselectState(null)}
        onSuccess={() => { setReselectState(null); window.location.assign('/g4/my-bookings'); }}
      />}
      <footer className="app-footer">Comilla University · Bus Seat Allocation</footer>
    </div>
  );
}
