export const COMPANY = {
  name: 'TRAVEL INFO CENTRE',
  shortName: 'TIC',
  tagline: 'Your Trusted Travel Partner – 25+ Years of Trusted Service.',
  heroHeadline: 'Your Journey, Our Responsibility.',
  location: 'Varanasi, Uttar Pradesh, India',
  addressPlaceholder: 'Central Office — Varanasi Cantt / Lahurabir Corridor, Varanasi, Uttar Pradesh 221002, India (Sample Office Address)',
  phones: ['0542-4543026', '9795903030', '8081947598'] as const,
  primaryMobile: '9795903030',
  secondaryMobile: '8081947598',
  landline: '0542-4543026',
  email: 'ticvns@gmail.com',
  hours: [
    { day: 'Monday – Saturday', time: '08:00 AM – 09:00 PM (Sample Hours)' },
    { day: 'Sunday & Holidays', time: '09:00 AM – 07:00 PM (Sample Hours)' },
    { day: 'Pre-booked Pickups', time: 'Coordinated round-the-clock for confirmed schedules' },
  ],
  whatsappMessage: 'Hello Travel Info Centre, I would like to enquire about a travel booking from Varanasi.',
  stats: [
    { value: '25+', label: 'Years of Service', detail: 'Rooted in Varanasi hospitality' },
    { value: '10+', label: 'Key Circuits', detail: 'Across Uttar Pradesh & Bihar' },
    { value: '8', label: 'Vehicle Classes', detail: 'Sedans to full-size coaches' },
    { value: '365', label: 'Days Available', detail: 'Advance enquiry support' },
  ],
  primaryNav: [
    { label: 'Services', path: '/services' },
    { label: 'Fleet', path: '/fleet' },
    { label: 'Packages', path: '/packages' },
    { label: 'Destinations', path: '/destinations' },
    { label: 'About', path: '/about' },
  ],
  footerLinks: {
    services: [
      { label: 'Car Rentals', path: '/car-rentals' },
      { label: 'All Services', path: '/services' },
      { label: 'Spiritual Tourism', path: '/spiritual-tourism' },
      { label: 'Corporate Travel', path: '/corporate-travel' },
      { label: 'Hotel Enquiries', path: '/hotel-enquiries' },
    ],
    explore: [
      { label: 'Vehicle Fleet', path: '/fleet' },
      { label: 'Tour Packages', path: '/packages' },
      { label: 'Destinations', path: '/destinations' },
      { label: 'Travel Blog', path: '/blog' },
      { label: 'Gallery', path: '/gallery' },
    ],
    company: [
      { label: 'About Us', path: '/about' },
      { label: 'Booking Enquiry', path: '/booking' },
      { label: 'Contact Us', path: '/contact' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Terms & Conditions', path: '/terms-and-conditions' },
    ],
  },
} as const;

export const PICKUP_LOCATIONS = [
  'Varanasi Airport (VNS)',
  'Varanasi Cantt Station (BSB)',
  'Banaras Station (BSBS)',
  'DDU Junction (Mughalsarai)',
  'Varanasi Hotel / Residence',
  'Ayodhya Airport / Station',
  'Prayagraj Airport / Station',
  'Lucknow Airport (LKO)',
] as const;

export const POPULAR_DROP_LOCATIONS = [
  'Varanasi Local Sightseeing',
  'Sarnath',
  'Ayodhya',
  'Prayagraj',
  'Bodh Gaya',
  'Chitrakoot',
  'Lucknow',
  'Agra',
  'Mathura & Vrindavan',
  'Multi-City Circuit',
] as const;
