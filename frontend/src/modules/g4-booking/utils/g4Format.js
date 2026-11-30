const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\d/g, (d) => bnDigits[Number(d)]);
}

export function formatDateTime(isoString, lang = 'bn') {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatTime(isoString, lang = 'bn') {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  const locale = lang === 'bn' ? 'bn-BD' : 'en-US';
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
}

export function formatDirection(direction, lang = 'bn') {
  const labels = {
    TO_CAMPUS: { bn: 'ক্যাম্পাসে', en: 'To Campus' },
    FROM_CAMPUS: { bn: 'ক্যাম্পাস থেকে', en: 'From Campus' },
  };
  return labels[direction]?.[lang] || labels[direction]?.en || direction || '';
}
