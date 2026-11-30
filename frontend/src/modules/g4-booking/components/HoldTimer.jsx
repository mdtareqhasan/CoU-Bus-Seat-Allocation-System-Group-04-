import React from 'react';

export default function HoldTimer({ secondsLeft, expiresAt, onExpire }) {
  const [expiredReported, setExpiredReported] = React.useState(false);
  React.useEffect(() => {
    if (secondsLeft === 0 && !expiredReported) {
      setExpiredReported(true);
      onExpire?.();
    }
  }, [secondsLeft, expiredReported, onExpire]);
  React.useEffect(() => setExpiredReported(false), [expiresAt]);
  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
  const seconds = (secondsLeft % 60).toString().padStart(2, '0');
  return <div className={`g4-hold-timer ${secondsLeft <= 30 ? 'is-urgent' : ''}`} role="timer" aria-live="polite">
    <span>{secondsLeft > 0 ? 'Seat held for' : 'Hold expired'}</span>
    <strong>{minutes}:{seconds}</strong>
    {expiresAt && <time dateTime={expiresAt}>Expires {new Date(expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>}
  </div>;
}
