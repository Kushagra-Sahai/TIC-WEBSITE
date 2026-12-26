import type { BlogPost, FaqItem, GalleryItem, Testimonial } from '../types/travel';
import { MEDIA } from './media';

export const TESTIMONIALS: Testimonial[] = [
  {
    id: 'test-1',
    name: 'Rajeshwar Kulkarni',
    role: 'Retired Bank Executive',
    city: 'Pune',
    journey: 'Kashi – Prayagraj – Ayodhya Triangle',
    quote:
      'Our parents travelled with us across all three sacred cities. The chauffeur remained unhurried, knew exactly where to drop us near the ghats to avoid long walks, and kept the vehicle spotless every morning.',
    rating: 5,
  },
  {
    id: 'test-2',
    name: 'Ananya Chatterjee',
    role: 'Corporate Events Lead',
    city: 'Kolkata',
    journey: 'Varanasi Executive Delegation',
    quote:
      'Coordinating airport arrivals for twelve visiting delegates across different flights is rarely effortless. Travel Info Centre kept a single calm desk contact, clean sedans, and crisp timing throughout our three-day summit.',
    rating: 5,
  },
  {
    id: 'test-3',
    name: 'Dr. Vikramaditya Nair',
    role: 'University Faculty',
    city: 'Bengaluru',
    journey: 'Sarnath & Bodh Gaya Trail',
    quote:
      'We wanted a thoughtful Buddhist circuit without rushed sightseeing. Their itinerary balanced quiet dawn visits at Sarnath with smooth highway halts on the way to Bodh Gaya. Honest guidance from first call to airport drop.',
    rating: 5,
  },
  {
    id: 'test-4',
    name: 'Meenakshi & Suresh Agarwal',
    role: 'Family Travellers',
    city: 'New Delhi',
    journey: 'Ayodhya Dham Yatra',
    quote:
      'Having dependable local roots in Varanasi truly makes a difference. From early station pickup at Cantt to peaceful timing for Saryu Aarti, everything felt thoughtfully organised rather than rushed.',
    rating: 5,
  },
];

export const FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'Booking & Enquiries',
    question: 'How do I request a vehicle or tour package quote?',
    answer:
      'Use our online Booking Enquiry form or call our Varanasi desk directly on 0542-4543026, 9795903030, or 8081947598. Share your travel dates, pickup hub, passenger count, and route so we can share a tailored sample tariff and vehicle recommendation.',
  },
  {
    id: 'faq-2',
    category: 'Booking & Enquiries',
    question: 'Does submitting the website booking form confirm my reservation?',
    answer:
      'No. Submitting the form saves an enquiry to our self-hosted system and returns a reference. Our team will contact you to verify details and availability before a booking is confirmed.',
  },
  {
    id: 'faq-3',
    category: 'Fleet & Vehicles',
    question: 'Are the vehicles listed on the website confirmed actual fleet inventory?',
    answer:
      'The vehicle catalogue on this website uses sample placeholder categories and specifications to help you choose between sedans, SUVs, MUVs, luxury cars, tempo travellers, mini buses, and coaches. Specific models and availability are confirmed on enquiry.',
  },
  {
    id: 'faq-4',
    category: 'Transfers & Sightseeing',
    question: 'Do you arrange early-morning Varanasi Airport and railway station pickups?',
    answer:
      'Yes, pre-arranged pickups and drops can be coordinated for Lal Bahadur Shastri International Airport (VNS), Varanasi Junction (BSB), Banaras Station (BSBS), and DDU Junction (Mughalsarai), including dawn arrivals for sunrise boating.',
  },
  {
    id: 'faq-5',
    category: 'Pilgrimage & Routes',
    question: 'Can senior citizens comfortably cover Varanasi, Prayagraj, and Ayodhya in one trip?',
    answer:
      'Yes. We generally recommend a 4-night / 5-day pace for senior travellers so each city has comfortable morning darshan windows, midday rest breaks, and shorter highway stretches rather than exhausting back-to-back drives.',
  },
  {
    id: 'faq-6',
    category: 'Corporate & Groups',
    question: 'Do you support corporate delegations, conferences, and hotel enquiries?',
    answer:
      'Yes. Alongside transportation, we accept enquiry requests for multi-vehicle corporate delegations, wedding guest shuttles, and preferred hotel coordination across budget, heritage, and luxury tiers in Varanasi and nearby destinations.',
  },
];

export const BLOG_POSTS: BlogPost[] = [
  {
    id: 'blog-1',
    slug: 'planning-sunrise-boat-ride-varanasi',
    title: 'Planning an Unhurried Sunrise Boat Ride Along Varanasi’s Ghats',
    category: 'Varanasi Guide',
    date: 'February 2026',
    readTime: '5 min read',
    author: 'TIC Editorial Desk',
    image: MEDIA.heroVaranasi,
    excerpt:
      'Optimal arrival times, starting ghats, seasonal mist tips, and how to pair your morning cruise with Kashi Vishwanath darshan.',
    content: [
      'Few travel moments rival drifting gently along the Ganges as first light brushes the sandstone balconies of Varanasi’s crescent riverfront. Whether visiting for the first time or returning after decades, a calm departure time transforms the experience.',
      'Aim to meet your chauffeur 30 to 40 minutes before sunrise—typically around 5:00 AM in spring and autumn, or closer to 5:45 AM in December and January. Assi Ghat offers wide approach roads and hosts the morning Subah-e-Banaras recital, making it an easy starting point for families and senior travellers.',
      'Most morning cruises glide slowly north toward Dashashwamedh and Manikarnika before turning back as city bells echo across the water. Pair the return with a relaxed Banarasi breakfast and avoid scheduling long intercity drives immediately afterward so you can savour the calm of old Kashi.',
    ],
  },
  {
    id: 'blog-2',
    slug: 'kashi-prayagraj-ayodhya-route-guide',
    title: 'Designing the Kashi – Prayagraj – Ayodhya Sacred Triangle',
    category: 'Pilgrimage Planning',
    date: 'January 2026',
    readTime: '6 min read',
    author: 'TIC Editorial Desk',
    image: MEDIA.ayodhyaTemple,
    excerpt:
      'Realistic highway drive times, overnight halt suggestions, and practical packing reminders for multi-generational family yatras.',
    content: [
      'With improved Uttar Pradesh expressways and smoother approach roads, combining Varanasi, Prayagraj, and Ayodhya in a single road journey has become one of North India’s most rewarding pilgrimage circuits.',
      'For comfortable pacing, start with two nights in Varanasi covering the ghats, temples, and Sarnath. Drive 2.5 to 3 hours west to Prayagraj for Triveni Sangam and Bade Hanuman Ji—staying overnight avoids fatigue—before continuing northeast to Ayodhya for Saryu Aarti and morning temple darshan.',
      'When travelling with senior citizens or large families, choose an SUV, MUV, or 12-seater Tempo Traveller with high-roof cabin space and plan clean highway rest stops midway through each leg.',
    ],
  },
  {
    id: 'blog-3',
    slug: 'evening-ganga-aarti-etiquette',
    title: 'Evening Ganga Aarti: Best Viewing Perspectives & Etiquette',
    category: 'Culture & Heritage',
    date: 'December 2025',
    readTime: '4 min read',
    author: 'TIC Editorial Desk',
    image: MEDIA.spiritualAarti,
    excerpt:
      'Choosing between ghat steps and river viewing, dressing respectfully, and timing your return pickup smoothly.',
    content: [
      'Every dusk at Dashashwamedh Ghat, synchronized brass oil lamps, conch shells, and chanting draw hundreds of travellers to the water’s edge. Reaching at least 45 minutes prior to start time ensures serene seating and unhurried photography.',
      'Travellers seeking a quieter vantage point or travelling with elderly relatives often appreciate viewing the ceremony from a moored wooden boat just offshore—offering full sightlines without navigating dense stairways.',
      'Because central lanes turn pedestrian-only each evening, coordinate a clear post-aarti pickup landmark with your chauffeur in advance, leaving plenty of time for a calm walk back from the riverfront.',
    ],
  },
  {
    id: 'blog-4',
    slug: 'choosing-right-vehicle-north-india-roadtrip',
    title: 'Choosing the Right Vehicle Class for Uttar Pradesh Road Journeys',
    category: 'Fleet Tips',
    date: 'November 2025',
    readTime: '4 min read',
    author: 'TIC Editorial Desk',
    image: MEDIA.luxurySuv,
    excerpt:
      'How to balance passenger count, luggage volume, senior accessibility, and highway legroom before requesting a travel quote.',
    content: [
      'Selecting the ideal vehicle class isn’t merely counting seats—suitcase size, daily drive duration, and step-in comfort for senior passengers matter equally on multi-day circuits.',
      'Couples and business travellers flying into Varanasi Airport typically favour an Economy or Executive Sedan for effortless city transfers. Families of four to six with checked baggage enjoy noticeably better fatigue-free ergonomics inside a three-row MUV or Premium Highway SUV.',
      'Groups of eight or more almost always prefer staying together inside a high-roof Tempo Traveller or Mini Coach rather than coordinating separate cars—keeping conversation, timings, and guide commentary unified throughout the journey.',
    ],
  },
];

export const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'gal-1',
    title: 'Golden Sunrise over the Ghats',
    location: 'Varanasi, Uttar Pradesh',
    category: 'Ghats & Heritage',
    image: MEDIA.heroVaranasi,
    caption: 'Calm morning boats lining sandstone heritage palaces along the sacred Ganges.',
  },
  {
    id: 'gal-2',
    title: 'Twilight Ganga Aarti',
    location: 'Dashashwamedh Ghat, Varanasi',
    category: 'Temples & Pilgrimage',
    image: MEDIA.spiritualAarti,
    caption: 'Warm brass lamps glowing against the deep indigo dusk sky beside the river steps.',
  },
  {
    id: 'gal-3',
    title: 'Carved Nagara Temple Courtyard',
    location: 'Ayodhya, Uttar Pradesh',
    category: 'Temples & Pilgrimage',
    image: MEDIA.ayodhyaTemple,
    caption: 'Late-afternoon light sweeping across intricate sandstone colonnades and spires.',
  },
  {
    id: 'gal-4',
    title: 'Executive Chauffeur Arrival',
    location: 'Heritage Hotel Portico',
    category: 'Fleet & Comfort',
    image: MEDIA.luxurySedan,
    caption: 'Sample luxury saloon arrival curated for corporate delegations and discerning guests.',
  },
  {
    id: 'gal-5',
    title: 'Grand Highway SUV Class',
    location: 'Intercity Touring Corridor',
    category: 'Fleet & Comfort',
    image: MEDIA.luxurySuv,
    caption: 'Spacious sample touring SUV suited for comfortable family and executive highway circuits.',
  },
  {
    id: 'gal-6',
    title: 'Dawn Reflection at Agra',
    location: 'Agra, Uttar Pradesh',
    category: 'North India Circuits',
    image: MEDIA.tajAgra,
    caption: 'Timeless marble symmetry mirrored along calm cypress-lined garden pools at sunrise.',
  },
];

export const HOTEL_TIERS = [
  {
    title: 'Budget & Pilgrim Stays',
    priceRange: 'Sample ₹2,000 – ₹4,000 / night',
    description:
      'Clean, well-located hotels and guesthouses suited for practical pilgrimage trips, quick overnight halts, and group yatra budgets.',
    features: ['Clean AC Rooms', 'Early Check-In Requests', 'Convenient Station Access'],
  },
  {
    title: 'Comfort & Business Hotels',
    priceRange: 'Sample ₹4,500 – ₹8,500 / night',
    description:
      'Well-appointed 3- and 4-star stays balancing contemporary amenities, in-house dining, and quiet city locations for families and corporate travellers.',
    features: ['Breakfast Options', 'Elevator & Senior Access', 'Wi-Fi & Meeting Spaces'],
  },
  {
    title: 'Heritage & Riverfront Luxury',
    priceRange: 'Sample ₹10,000+ / night',
    description:
      'Distinguished boutique palaces and 5-star properties celebrating architectural heritage, serene courtyards, and gracious hospitality.',
    features: ['Curated River Views', 'Fine Regional Dining', 'Private Chauffeur Portico'],
  },
];
