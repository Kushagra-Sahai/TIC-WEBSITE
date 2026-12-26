import type { PackageCategory, TourPackage } from '../types/travel';
import { MEDIA } from './media';

export const PACKAGE_CATEGORIES: (PackageCategory | 'All')[] = [
  'All',
  'Varanasi Tours',
  'Ayodhya Tours',
  'Prayagraj Tours',
  'Spiritual Tourism',
  'Uttar Pradesh Tourism',
  'Multi-City Tours',
  'Custom Holiday Packages',
];

export const TOUR_PACKAGES: TourPackage[] = [
  {
    id: 'pkg-kashi-darshan',
    slug: 'kashi-darshan-2n-3d',
    title: 'Classic Kashi & Sarnath Darshan',
    category: 'Varanasi Tours',
    destination: 'Varanasi & Sarnath',
    duration: '2 Nights / 3 Days',
    days: 3,
    image: MEDIA.heroVaranasi,
    pricePlaceholder: '₹8,500 onwards / person (Sample)',
    summary:
      'Experience timeless Varanasi ghats, sunrise boating, Kashi Vishwanath Corridor, evening Ganga Aarti, and peaceful Buddhist ruins at Sarnath.',
    bestSeason: 'October – March',
    highlights: [
      'Sunrise boat ride along Assi to Manikarnika Ghats',
      'Evening Ganga Aarti viewing from Dashashwamedh Ghat',
      'Guided temple visits: Kashi Vishwanath, Kal Bhairav, Sankat Mochan',
      'Half-day heritage excursion to Dhamek Stupa & Sarnath Museum',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Arrival in Varanasi & Evening Ganga Aarti',
        description:
          'Airport or railway station pickup in a private AC vehicle. Check in and unwind before heading toward the historic Dashashwamedh riverfront for the luminous evening Ganga Aarti.',
      },
      {
        day: 2,
        title: 'Subah-e-Banaras, Temples & Heritage Lanes',
        description:
          'Begin before dawn with a serene wooden boat ride as sunlight warms the sandstone palaces. Continue to Kashi Vishwanath Dham, Annapurna Temple, Tulsi Manas Mandir, and Banaras Hindu University.',
      },
      {
        day: 3,
        title: 'Sarnath Excursion & Departure',
        description:
          'Drive to Sarnath to explore the Dhamek Stupa, Chaukhandi Stupa, and archaeological museum (closed Fridays). Afternoon transfer to airport or railway station for onward departure.',
      },
    ],
    inclusions: [
      'Private AC vehicle for transfers and sightseeing (per chosen class)',
      'Driver allowances, fuel, and parking placeholders',
      'Itinerary coordination desk support from Varanasi',
    ],
    exclusions: [
      'Hotel accommodation (optional on request)',
      'Boat ride tickets, temple VIP slips, and monument entry fees',
      'Meals, personal expenses, and guide fees unless requested',
    ],
  },
  {
    id: 'pkg-ayodhya-dham',
    slug: 'ayodhya-dham-yatra-1n-2d',
    title: 'Ayodhya Dham Sacred Journey',
    category: 'Ayodhya Tours',
    destination: 'Ayodhya',
    duration: '1 Night / 2 Days',
    days: 2,
    image: MEDIA.ayodhyaTemple,
    pricePlaceholder: '₹6,800 onwards / person (Sample)',
    summary:
      'A calm, well-paced pilgrimage from Varanasi to Ayodhya covering Shri Ram Janmabhoomi Mandir, Hanuman Garhi, Kanak Bhawan, and Saryu Aarti.',
    bestSeason: 'Year-round (Peak: Oct – Mar)',
    highlights: [
      'Direct private road transfer from Varanasi via Purvanchal route',
      'Evening Saryu River Aarti at Ram Ki Paidi',
      'Morning darshan at Hanuman Garhi, Ram Janmabhoomi & Kanak Bhawan',
      'Flexible rest breaks ideal for senior citizens',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Varanasi to Ayodhya & Saryu Aarti',
        description:
          'Morning pickup and comfortable highway drive to Ayodhya (approx. 4.5–5 hours). Check in, refresh, and visit Ram Ki Paidi and Nageshwarnath Temple ahead of the evening Saryu Aarti.',
      },
      {
        day: 2,
        title: 'Ayodhya Temples & Return / Onward Drop',
        description:
          'Begin with morning visits to Hanuman Garhi, Shri Ram Janmabhoomi Mandir, Dashrath Mahal, and Kanak Bhawan. Afternoon return transfer to Varanasi or drop at Ayodhya Airport/Station.',
      },
    ],
    inclusions: [
      'Chauffeur-driven AC sedan, SUV, or traveller',
      'Pickup and drop from Varanasi city/airport/station',
      'Highway route & rest-stop coordination',
    ],
    exclusions: [
      'Hotel stay and meals',
      'Special darshan passes and locker/guide charges',
      'Toll and state-tax adjustments if route changes',
    ],
  },
  {
    id: 'pkg-prayagraj-sangam',
    slug: 'prayagraj-triveni-sangam-day-tour',
    title: 'Prayagraj Triveni Sangam Excursion',
    category: 'Prayagraj Tours',
    destination: 'Prayagraj',
    duration: 'Same Day / 1 Night Option',
    days: 1,
    image: MEDIA.spiritualAarti,
    pricePlaceholder: '₹4,900 onwards / vehicle (Sample)',
    summary:
      'Discover the sacred confluence of the Ganga, Yamuna, and mythical Saraswati along with Bade Hanuman Ji, Anand Bhawan, and historic forts.',
    bestSeason: 'November – February',
    highlights: [
      'Early morning drive from Varanasi to Triveni Sangam',
      'Time allocated for sacred Sangam boat excursion and snan',
      'Visits to Bade Hanuman Ji Temple & Alopi Devi Shakti Peeth',
      'Heritage halt at Anand Bhawan and Chandrashekhar Azad Park',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Varanasi – Prayagraj – Varanasi',
        description:
          'Depart Varanasi early morning (approx. 2.5–3 hours drive). Reach Triveni Sangam for boat hire and sacred dip, followed by Bade Hanuman Ji, Akshayavat viewings, Anand Bhawan, and return by evening.',
      },
    ],
    inclusions: [
      'Dedicated AC round-trip vehicle from Varanasi',
      'Door-to-door pickup and drop service',
    ],
    exclusions: [
      'Sangam boat fees and priest dakshina',
      'Monument tickets, parking, and meals',
    ],
  },
  {
    id: 'pkg-sacred-triangle',
    slug: 'varanasi-prayagraj-ayodhya-triangle',
    title: 'Kashi – Prayagraj – Ayodhya Sacred Triangle',
    category: 'Spiritual Tourism',
    destination: 'Varanasi, Prayagraj & Ayodhya',
    duration: '4 Nights / 5 Days',
    days: 5,
    image: MEDIA.ayodhyaTemple,
    pricePlaceholder: '₹15,900 onwards / person (Sample)',
    summary:
      'Our signature Uttar Pradesh spiritual circuit connecting three timeless river cities with unhurried darshan pacing and private chauffeur comfort.',
    bestSeason: 'October – March',
    highlights: [
      'Complete Varanasi ghats, Ganga Aarti, and Sarnath coverage',
      'Sacred confluence visit at Prayagraj Triveni Sangam',
      'Dedicated full day for Ayodhya Dham temples and Saryu Aarti',
      'Ideal for multi-generational family yatras',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Arrive Varanasi & Dashashwamedh Aarti',
        description: 'Warm welcome at airport or rail hub, hotel check-in, and serene evening witnessing the riverfront Ganga Aarti.',
      },
      {
        day: 2,
        title: 'Kashi Morning Boat, Temples & Sarnath',
        description: 'Sunrise boat cruise, Kashi Vishwanath Dham, Sankat Mochan, BHU New Vishwanath Temple, and afternoon visit to Sarnath.',
      },
      {
        day: 3,
        title: 'Varanasi to Prayagraj',
        description: 'Drive to Prayagraj for Triveni Sangam, Bade Hanuman Ji Temple, and Anand Bhawan. Overnight stay in Prayagraj.',
      },
      {
        day: 4,
        title: 'Prayagraj to Ayodhya',
        description: 'Morning drive onward to Ayodhya. Evening stroll along Ram Ki Paidi and attend Saryu Aarti.',
      },
      {
        day: 5,
        title: 'Ayodhya Darshan & Return',
        description: 'Morning darshan at Shri Ram Janmabhoomi, Hanuman Garhi, and Kanak Bhawan, followed by transfer to Ayodhya Airport/Station or return to Varanasi.',
      },
    ],
    inclusions: [
      'Dedicated AC vehicle for all 5 days',
      'Chauffeur accommodation and route planning',
      'Flexible sightseeing pacing with senior-friendly drop zones',
    ],
    exclusions: [
      'Hotel accommodations and meals (custom quotes available)',
      'Boat fees, guide charges, and monument entry tickets',
      'Train or air tickets',
    ],
  },
  {
    id: 'pkg-buddhist-circuit',
    slug: 'sarnath-bodh-gaya-buddhist-trail',
    title: 'Sarnath & Bodh Gaya Buddhist Heritage Trail',
    category: 'Spiritual Tourism',
    destination: 'Varanasi, Sarnath & Bodh Gaya',
    duration: '3 Nights / 4 Days',
    days: 4,
    image: MEDIA.spiritualAarti,
    pricePlaceholder: '₹12,400 onwards / person (Sample)',
    summary:
      'Trace the serene milestones of the Buddha from the first sermon at Sarnath to enlightenment under the Bodhi Tree at Bodh Gaya.',
    bestSeason: 'October – March',
    highlights: [
      'Quiet morning visit to Dhamek Stupa & Mulagandha Kuti Vihar',
      'Private drive from Varanasi to Bodh Gaya across the Grand Trunk route',
      'Mahabodhi Temple Complex, Bodhi Tree, and international monasteries',
      'Optional extension to Rajgir and Nalanda ruins',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Varanasi Arrival & Evening Riverfront',
        description: 'Arrival transfer and calm evening boat/ghat orientation in Varanasi.',
      },
      {
        day: 2,
        title: 'Sarnath & Drive to Bodh Gaya',
        description: 'Morning exploration of Sarnath stupas and museum before departing by private highway vehicle to Bodh Gaya (approx. 5.5–6 hours).',
      },
      {
        day: 3,
        title: 'Bodh Gaya Monasteries & Meditation',
        description: 'Spend a reflective day visiting Mahabodhi Temple, Great Buddha Statue, Sujata Garh, and international monastic complexes.',
      },
      {
        day: 4,
        title: 'Return to Varanasi or Gaya Departure',
        description: 'Transfer to Gaya Airport/Railway Station or comfortable highway return to Varanasi.',
      },
    ],
    inclusions: [
      'Private AC vehicle throughout the circuit',
      'Inter-state permit assistance placeholders',
      'Experienced Buddhist-circuit chauffeur',
    ],
    exclusions: [
      'Hotels, meals, and optional monastery donations',
      'Foreign language guide services (arranged on request)',
    ],
  },
  {
    id: 'pkg-up-heritage',
    slug: 'up-heritage-lucknow-agra',
    title: 'Royal Heritage: Varanasi, Lucknow & Agra',
    category: 'Uttar Pradesh Tourism',
    destination: 'Varanasi, Lucknow & Agra',
    duration: '5 Nights / 6 Days',
    days: 6,
    image: MEDIA.tajAgra,
    pricePlaceholder: '₹19,500 onwards / person (Sample)',
    summary:
      'Bridge sacred Ganga ghats, Nawabi architectural finesse in Lucknow, and marble Mughal grandeur in Agra on one curated road journey.',
    bestSeason: 'October – March',
    highlights: [
      'Varanasi ghats, classical music heritage, and Sarnath',
      'Bara Imambara, Rumi Darwaza & old Lucknow culinary trail',
      'Sunrise viewing of the Taj Mahal and Agra Fort',
      'Dedicated expressway vehicle with experienced highway driver',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Varanasi Arrival & Evening Aarti',
        description: 'Pickup and transfer to hotel; serene evening viewing along the illuminated ghats.',
      },
      {
        day: 2,
        title: 'Varanasi Ghats & Sarnath',
        description: 'Sunrise river cruise, temple heritage walk, and afternoon excursion to Sarnath.',
      },
      {
        day: 3,
        title: 'Drive to Lucknow',
        description: 'Scenic highway transfer to Lucknow. Evening visit to Hazratganj and local Awadhi craft bazaars.',
      },
      {
        day: 4,
        title: 'Lucknow Monuments & Architecture',
        description: 'Tour Bara Imambara, Chota Imambara, Rumi Darwaza, and the British Residency grounds.',
      },
      {
        day: 5,
        title: 'Expressway Drive to Agra',
        description: 'Smooth drive along the Agra–Lucknow Expressway. Evening visit to Mehtab Bagh sunset viewpoint.',
      },
      {
        day: 6,
        title: 'Taj Mahal Sunrise, Agra Fort & Departure',
        description: 'Early visit to the Taj Mahal followed by Agra Fort and onward drop at Agra/Delhi rail or air hubs.',
      },
    ],
    inclusions: [
      'Chauffeur-driven AC touring vehicle for 6 days',
      'Expressway route scheduling & concierge desk support',
    ],
    exclusions: [
      'Monument tickets, Taj Mahal entry passes, and hotels',
      'Meals, shopping, and personal expenses',
    ],
  },
  {
    id: 'pkg-braj-agra',
    slug: 'agra-mathura-vrindavan-circuit',
    title: 'Taj, Mathura & Vrindavan Multi-City Tour',
    category: 'Multi-City Tours',
    destination: 'Agra, Mathura & Vrindavan',
    duration: '3 Nights / 4 Days',
    days: 4,
    image: MEDIA.tajAgra,
    pricePlaceholder: '₹13,200 onwards / person (Sample)',
    summary:
      'Combine Mughal architectural icons with the devotional temples of Braj Bhoomi across Agra, Mathura, and Vrindavan.',
    bestSeason: 'October – March',
    highlights: [
      'Sunrise Taj Mahal and Agra Fort exploration',
      'Shri Krishna Janmabhoomi & Dwarkadhish Temple in Mathura',
      'Banke Bihari, Prem Mandir & ISKCON Vrindavan evening aarti',
      'Optional extension to Govardhan & Fatehpur Sikri',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Arrival in Agra & Sunset Views',
        description: 'Pickup from Agra rail hub or airport; evening visit to Agra Fort and Mehtab Bagh.',
      },
      {
        day: 2,
        title: 'Taj Mahal & Transfer to Mathura',
        description: 'Early Taj Mahal visit followed by drive to Mathura for Janmabhoomi darshan and Vishram Ghat.',
      },
      {
        day: 3,
        title: 'Vrindavan Temples',
        description: 'Full day covering Banke Bihari Temple, ISKCON, Nidhivan, and illuminated evening at Prem Mandir.',
      },
      {
        day: 4,
        title: 'Departure Transfer',
        description: 'Comfortable transfer back to Mathura/Agra junction or onward toward Delhi NCR.',
      },
    ],
    inclusions: [
      'Private AC vehicle for entire Braj–Agra itinerary',
      'Dedicated chauffeur throughout',
    ],
    exclusions: [
      'Hotel accommodation, guide fees, and meals',
      'Entry tickets and temple photography charges',
    ],
  },
  {
    id: 'pkg-chitrakoot-retreat',
    slug: 'chitrakoot-prayagraj-heritage',
    title: 'Chitrakoot & Prayagraj Cultural Escape',
    category: 'Multi-City Tours',
    destination: 'Prayagraj & Chitrakoot',
    duration: '2 Nights / 3 Days',
    days: 3,
    image: MEDIA.heroVaranasi,
    pricePlaceholder: '₹9,800 onwards / person (Sample)',
    summary:
      'Venture beyond crowded tourist trails to the serene river steps of Ram Ghat, Kamadgiri hill forests, and sacred Triveni Sangam.',
    bestSeason: 'September – March',
    highlights: [
      'Quiet evening lamps at Ram Ghat along the Mandakini River',
      'Gupt Godavari caves, Sati Anusuya, and Hanumandhara',
      'Stopover at Prayagraj Triveni Sangam en route',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Varanasi to Chitrakoot via Prayagraj',
        description: 'Morning departure with brief Sangam halt in Prayagraj; arrive Chitrakoot by evening for Ram Ghat.',
      },
      {
        day: 2,
        title: 'Sacred Groves & Hills of Chitrakoot',
        description: 'Explore Kamadgiri parikrama area, Gupt Godavari, Sphatik Shila, and Hanumandhara viewpoint.',
      },
      {
        day: 3,
        title: 'Return Journey to Varanasi',
        description: 'Unhurried breakfast and scenic drive back to Varanasi station or airport.',
      },
    ],
    inclusions: ['Private AC car/SUV with experienced chauffeur', 'Flexible sightseeing pacing'],
    exclusions: ['Hotels, boat fees, ropeway tickets, and meals'],
  },
  {
    id: 'pkg-custom-bespoke',
    slug: 'custom-north-india-holiday',
    title: 'Tailor-Made North India Road Journey',
    category: 'Custom Holiday Packages',
    destination: 'Custom Route (UP, Bihar & Beyond)',
    duration: 'Flexible Duration',
    days: 7,
    image: MEDIA.luxurySedan,
    pricePlaceholder: 'Custom Quote on Enquiry',
    summary:
      'Design your own pace across ghats, temples, heritage hotels, and historic cities with a private chauffeur and dedicated Varanasi planning desk.',
    bestSeason: 'All Seasons',
    highlights: [
      '100% customizable dates, pickup city, and hotel class',
      'Dedicated private vehicle matched to group size and luggage',
      'Suitable for NRI family homecomings, photography tours, and weddings',
      'Direct phone planning with Travel Info Centre desk',
    ],
    itinerary: [
      {
        day: 1,
        title: 'Share Your Preferred Dates & Cities',
        description: 'Submit your destinations, arrival airport/station, and pace preferences via our enquiry form or phone.',
      },
      {
        day: 2,
        title: 'Receive a Tailored Route Proposal',
        description: 'Our Varanasi team suggests practical drive times, vehicle classes, optional hotel tiers, and seasonal guidance.',
      },
      {
        day: 3,
        title: 'Travel at Your Own Rhythm',
        description: 'Enjoy seamless road coordination with one point of contact from arrival through final departure.',
      },
    ],
    inclusions: ['Custom route consultation', 'Private vehicle class recommendation'],
    exclusions: ['All final costs confirmed on bespoke itinerary quote'],
  },
];
