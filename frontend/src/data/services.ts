import type { ServiceItem } from '../types/travel';

export const SERVICES: ServiceItem[] = [
  {
    id: 'local-car-rentals',
    number: '01',
    slug: 'local-car-rentals',
    title: 'Local Car Rentals',
    shortDescription:
      'Chauffeur-driven city travel across Varanasi ghats, temples, Sarnath, and business districts with flexible hourly slabs.',
    fullDescription:
      'Navigate Varanasi smoothly with experienced local chauffeurs familiar with temple-corridor access points, morning boat-ride schedules, and heritage-area parking zones. Available in half-day, full-day, and multi-day local formats.',
    highlights: [
      'Flexible 8 hr / 80 km and 12 hr / 120 km slabs',
      'Early-morning Subah-e-Banaras pickups',
      'Chauffeurs familiar with Kashi Vishwanath & Dashashwamedh routes',
      'Clean, air-conditioned sample vehicle classes',
    ],
    defaultServiceType: 'Local Car Rental',
  },
  {
    id: 'outstation-travel',
    number: '02',
    slug: 'outstation-travel',
    title: 'Outstation Travel',
    shortDescription:
      'Comfortable highway journeys connecting Varanasi with Ayodhya, Prayagraj, Lucknow, Bodh Gaya, Agra, and beyond.',
    fullDescription:
      'Plan dependable intercity road journeys across Uttar Pradesh and Bihar. Every outstation enquiry includes clear itinerary planning, rest-stop guidance, and vehicle recommendations tailored to your group size and luggage.',
    highlights: [
      'Multi-day highway itineraries across North India',
      'Experienced highway chauffeurs for family and senior travellers',
      'Custom stopovers at heritage and dining landmarks',
      'Transparent per-kilometre quote structure on enquiry',
    ],
    defaultServiceType: 'Outstation Travel',
  },
  {
    id: 'airport-transfers',
    number: '03',
    slug: 'airport-transfers',
    title: 'Airport Transfers',
    shortDescription:
      'Punctual pickups and drops for Lal Bahadur Shastri International Airport (VNS), Lucknow, Ayodhya, and Prayagraj.',
    fullDescription:
      'Remove the uncertainty from flight arrivals and departures. Share your flight details during enquiry so pickups can be scheduled around your arrival window with meet-and-greet coordination outside the terminal.',
    highlights: [
      'Direct service between VNS Airport and Varanasi city or ghat-side drops',
      'Early-morning and late-night flight coverage',
      'Space planning for international check-in luggage',
      'Available for individual, family, and VIP corporate arrivals',
    ],
    defaultServiceType: 'Airport Transfer',
  },
  {
    id: 'railway-station-transfers',
    number: '04',
    slug: 'railway-station-transfers',
    title: 'Railway Station Transfers',
    shortDescription:
      'Coordinated transfers from Varanasi Junction (BSB), Banaras Station (BSBS), and DDU Junction (Mughalsarai).',
    fullDescription:
      'Whether arriving on Vande Bharat Express or overnight mail trains, our chauffeurs coordinate station transfers across all major rail hubs serving Varanasi, ensuring smooth luggage handling to your hotel or onward destination.',
    highlights: [
      'Coverage for BSB Cantt, BSBS Manduadih, and DDU Junction',
      'Group tempo travellers and coaches for pilgrimage rail arrivals',
      'Prompt onward dispatch to Sarnath, Prayagraj, or Ayodhya',
      'Clear meeting-point coordination by phone prior to arrival',
    ],
    defaultServiceType: 'Railway Station Transfer',
  },
  {
    id: 'one-way-trips',
    number: '05',
    slug: 'one-way-trips',
    title: 'One-Way Trips',
    shortDescription:
      'Direct point-to-point intercity drops between Varanasi, Ayodhya, Prayagraj, Lucknow, and Bodh Gaya.',
    fullDescription:
      'Ideal when continuing your journey by flight or train from a neighbouring city. One-way intercity enquiries let you travel comfortably door-to-door without returning to your starting point.',
    highlights: [
      'Popular routes: Varanasi to Ayodhya, Prayagraj, Lucknow, and Bodh Gaya',
      'Direct hotel-to-hotel or station-to-airport drop',
      'No hidden detour obligations on confirmed routes',
      'Sedan, SUV, and MUV options depending on passenger count',
    ],
    defaultServiceType: 'One-Way Trip',
  },
  {
    id: 'round-trips',
    number: '06',
    slug: 'round-trips',
    title: 'Round Trips',
    shortDescription:
      'Seamless return journeys with dedicated vehicle retention for day excursions, family visits, and weekend retreats.',
    fullDescription:
      'Keep one vehicle and chauffeur throughout your trip for effortless sightseeing, unhurried temple visits, and flexible return timing—whether it is a same-day Sarnath trip or a five-day heritage circuit.',
    highlights: [
      'Same vehicle stays with you throughout the journey',
      'Ideal for Vindhyachal, Chitrakoot, and Prayagraj day returns',
      'Flexible pacing for senior citizens and families with children',
      'Custom overnight halt scheduling on multi-day returns',
    ],
    defaultServiceType: 'Round Trip',
  },
  {
    id: 'corporate-transportation',
    number: '07',
    slug: 'corporate-transportation',
    title: 'Corporate Transportation',
    shortDescription:
      'Executive sedans, delegation fleets, and event logistics for visiting teams, conferences, and leadership travel.',
    fullDescription:
      'Represent your organisation with composed, punctual mobility. Travel Info Centre coordinates single-executive airport pickups, multi-day client itineraries, university delegations, and conference shuttles across Varanasi and Uttar Pradesh.',
    highlights: [
      'Executive sedans, premium SUVs, and coordinated multi-car convoys',
      'Single-point desk coordination for HR and admin teams',
      'Formal invoicing and structured billing terms on request',
      'Discreet, uniformed chauffeur presentation standards',
    ],
    defaultServiceType: 'Corporate Transportation',
  },
  {
    id: 'group-transportation',
    number: '08',
    slug: 'group-transportation',
    title: 'Group Transportation',
    shortDescription:
      'Tempo travellers, mini buses, and full-size coaches designed for weddings, alumni meets, and large yatra groups.',
    fullDescription:
      'Keep extended families, corporate teams, and devotional yatras travelling together in comfort. We help match passenger counts and luggage needs with spacious multi-row cabins and luggage-ready coaches.',
    highlights: [
      'Sample classes from 12-seater travellers up to 45-seater coaches',
      'Dedicated pickup coordination for wedding guest movements',
      'Ample storage for luggage, musical instruments, or yatra kits',
      'Coordinated convoy scheduling for multi-bus events',
    ],
    defaultServiceType: 'Group Transportation',
  },
  {
    id: 'pilgrimage-tours',
    number: '09',
    slug: 'pilgrimage-tours',
    title: 'Pilgrimage Tours',
    shortDescription:
      'Thoughtfully paced Kashi, Ayodhya, Prayagraj, Gaya, and Buddhist circuit itineraries rooted in local tradition.',
    fullDescription:
      'Drawing on over 25 years in Varanasi, we design calm, dignified pilgrimage journeys—balancing early-morning darshan windows, boat rides, rest intervals, and senior-friendly road transport.',
    highlights: [
      'Kashi – Prayagraj – Ayodhya sacred triangle planning',
      'Buddhist circuit covering Sarnath and Bodh Gaya',
      'Senior-friendly pacing with convenient vehicle drop points',
      'Guidance on seasonal festivals, timings, and local etiquette',
    ],
    defaultServiceType: 'Pilgrimage Tour',
  },
  {
    id: 'customized-holiday-packages',
    number: '10',
    slug: 'customized-holiday-packages',
    title: 'Customized Holiday Packages',
    shortDescription:
      'Tailor-made road journeys combining heritage architecture, cultural experiences, stays, and private transport.',
    fullDescription:
      'Prefer a slower morning by the ghats or a private stop in Lucknow before heading to Agra? Share your preferred dates, hotel tier, and interests, and our team prepares a custom itinerary proposal built around your pace.',
    highlights: [
      'Flexible day-by-day route and sightseeing customization',
      'Optional hotel enquiry coordination across budget to luxury tiers',
      'Tailored for solo travellers, couples, families, and NRIs',
      'Dedicated trip-desk phone support throughout planning',
    ],
    defaultServiceType: 'Customized Holiday Package',
  },
];
