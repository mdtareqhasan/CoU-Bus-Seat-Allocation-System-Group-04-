import React, { useMemo, useState } from 'react';

import { getDhakaTomorrow } from '../utils/g4Format.js';

const defaultLabels = {
  route: 'রুট',
  direction: 'দিক',
  date: 'তারিখ',
  search: 'খুঁজুন',
  searching: 'খোঁজা হচ্ছে...',
  toCampus: 'ক্যাম্পাসে',
  fromCampus: 'ক্যাম্পাস থেকে',
  allRoutes: 'সব রুট',
};

export default function SearchForm({ onSearch, isSearching = false, routes = [], labels = {} }) {
  const t = { ...defaultLabels, ...labels };
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [selectedDirection, setSelectedDirection] = useState('');
  const [selectedDate, setSelectedDate] = useState(getDhakaTomorrow);

  const routeOptions = useMemo(() => routes.filter((r) => r && r.routeId), [routes]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch?.({
      routeId: selectedRouteId ? Number(selectedRouteId) : undefined,
      direction: selectedDirection || undefined,
      date: selectedDate || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="g4-search-form" aria-label={t.search}>
      <label>
        <span>{t.route}</span>
        <select value={selectedRouteId} onChange={(e) => setSelectedRouteId(e.target.value)}>
          <option value="">{t.allRoutes}</option>
          {routeOptions.map((route) => (
            <option key={route.routeId} value={route.routeId}>
              {route.routeName || route.routeId}
            </option>
          ))}
        </select>
      </label>

      <label>
        <span>{t.direction}</span>
        <select value={selectedDirection} onChange={(e) => setSelectedDirection(e.target.value)}>
          <option value="">{t.direction}</option>
          <option value="TO_CAMPUS">{t.toCampus}</option>
          <option value="FROM_CAMPUS">{t.fromCampus}</option>
        </select>
      </label>

      <label>
        <span>{t.date}</span>
        <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
      </label>

      <button type="submit" disabled={isSearching}>
        {isSearching ? t.searching : t.search}
      </button>
    </form>
  );
}
