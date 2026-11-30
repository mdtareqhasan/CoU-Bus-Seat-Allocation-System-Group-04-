import React from 'react';
import TripCard from './TripCard.jsx';

export default function TripList({ trips = [], onSelectTrip, loading = false, error = null, lang = 'bn', labels = {} }) {
  const t = {
    empty: lang === 'bn' ? 'কোনো ট্রিপ পাওয়া যায়নি।' : 'No trips found.',
    loading: lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...',
    ...labels,
  };

  if (loading) return <p role="status">{t.loading}</p>;
  if (error) return <p role="alert">{error.message || String(error)}</p>;
  if (!trips.length) return <p>{t.empty}</p>;

  return (
    <div className="g4-trip-list">
      {trips.map((trip) => (
        <TripCard key={trip.tripId} trip={trip} onSelect={onSelectTrip} lang={lang} labels={labels} />
      ))}
    </div>
  );
}
