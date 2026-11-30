const messages = {
  en: {
    G4_SEAT_NOT_AVAILABLE: 'That seat is no longer available. Choose another seat.',
    G4_SEAT_HELD_BY_OTHER: 'Another passenger is holding that seat. Availability has been refreshed.',
    G4_HOLD_EXPIRED: 'Your seat hold expired. Select an available seat again.',
    G4_HOLD_NOT_FOUND: 'This seat hold could not be found. Select an available seat again.',
    G4_BOOKING_LIMIT_REACHED: 'You have reached the booking limit for this trip.',
    G4_BOOKING_WINDOW_CLOSED: 'Booking for this trip is closed.',
    G4_TRIP_NOT_BOOKABLE: 'This trip is not open for booking.',
    G4_BOOKING_NOT_FOUND: 'Booking details could not be found.',
    G4_VALIDATION_FAILED: 'Some booking information is invalid. Please try again.',
    G4_FORBIDDEN: 'You are not allowed to make this change.',
    UNAUTHORIZED: 'Your session has expired. Sign in and try again.',
    NETWORK_ERROR: 'The service could not be reached. Check your connection and try again.'
  },
  bn: {
    G4_SEAT_NOT_AVAILABLE: 'আসনটি আর খালি নেই। অন্য আসন বেছে নিন।',
    G4_SEAT_HELD_BY_OTHER: 'অন্য যাত্রী আসনটি ধরে রেখেছেন। আসনের তথ্য হালনাগাদ করা হয়েছে।',
    G4_HOLD_EXPIRED: 'আসন ধরে রাখার সময় শেষ হয়েছে। আবার আসন বেছে নিন।',
    G4_HOLD_NOT_FOUND: 'আসন ধরে রাখার তথ্য পাওয়া যায়নি। আবার আসন বেছে নিন।',
    G4_BOOKING_LIMIT_REACHED: 'এই যাত্রার জন্য আপনার বুকিং সীমা পূর্ণ হয়েছে।',
    G4_BOOKING_WINDOW_CLOSED: 'এই যাত্রার বুকিং বন্ধ হয়েছে।',
    G4_TRIP_NOT_BOOKABLE: 'এই যাত্রার বুকিং চালু নেই।',
    G4_BOOKING_NOT_FOUND: 'বুকিংয়ের তথ্য পাওয়া যায়নি।',
    G4_VALIDATION_FAILED: 'বুকিংয়ের কিছু তথ্য সঠিক নয়। আবার চেষ্টা করুন।',
    G4_FORBIDDEN: 'এই পরিবর্তন করার অনুমতি আপনার নেই।',
    UNAUTHORIZED: 'আপনার সেশনের মেয়াদ শেষ হয়েছে। আবার প্রবেশ করে চেষ্টা করুন।',
    NETWORK_ERROR: 'সেবায় সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।'
  }
};

export function getG4ErrorMessage(code, lang = 'en') {
  return messages[lang]?.[code] || messages.en[code] || messages.en.NETWORK_ERROR;
}
