import React, { useCallback, useEffect, useMemo, useState } from 'react';
import SearchForm from '../components/SearchForm.jsx';
import TripList from '../components/TripList.jsx';
import { useTripSearch } from '../hooks/useTripSearch.js';
import en from '../i18n/en/g4Search.json';
import bn from '../i18n/bn/g4Search.json';

import { getDhakaTomorrow } from '../utils/g4Format.js';

function useG4Lang() {
  return localStorage.getItem('g4_lang') || 'bn';
}

export default function TripSearchPage({ onSelectTrip, navigate } = {}) {
  const lang = useG4Lang();
  const t = lang === 'bn' ? bn : en;
  const { trips, loading, error, search } = useTripSearch();
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [selectedDirection, setSelectedDirection] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [tripResults, setTripResults] = useState([]);
  const [searchError, setSearchError] = useState(null);
  const isSearching = loading;

  useEffect(() => {
    setTripResults(trips);
  }, [trips]);

  useEffect(() => {
    setSearchError(error);
  }, [error]);

  useEffect(() => {
    search({ date: getDhakaTomorrow() });
  }, [search]);

  const routes = useMemo(() => {
    const seen = new Map();
    for (const trip of tripResults) {
      if (trip?.routeId && !seen.has(trip.routeId)) {
        seen.set(trip.routeId, { routeId: trip.routeId, routeName: trip.routeName });
      }
    }
    return Array.from(seen.values());
  }, [tripResults]);

  const handleSearch = useCallback(async (params) => {
    setSelectedRouteId(params.routeId ?? '');
    setSelectedDirection(params.direction ?? '');
    setSelectedDate(params.date ?? '');
    await search(params);
  }, [search]);

  const handleSelectTrip = useCallback((trip) => {
    if (onSelectTrip) return onSelectTrip(trip);
    if (navigate) return navigate(`/g4/trips/${trip.tripId}/seats`);
    window.location.assign(`/g4/trips/${trip.tripId}/seats`);
  }, [navigate, onSelectTrip]);

  return (
    <main className="g4-page g4-trip-search-page">
      <header className="g4-search-hero">
        <p className="g4-eyebrow">CoU · Bus reservations</p>
        <h1>{t.tripSearchTitle}</h1>
        <p>{t.tripSearchSubtitle}</p>
      </header>

      <SearchForm
        onSearch={handleSearch}
        isSearching={isSearching}
        routes={routes}
        labels={t}
      />

      <section aria-live="polite">
        <TripList
          trips={tripResults}
          loading={isSearching}
          error={searchError}
          onSelectTrip={handleSelectTrip}
          lang={lang}
          labels={t}
        />
      </section>

      <input type="hidden" value={selectedRouteId} readOnly />
      <input type="hidden" value={selectedDirection} readOnly />
      <input type="hidden" value={selectedDate} readOnly />
    </main>
  );
}
