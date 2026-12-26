export type VehicleCategory =
  | 'Economy Sedan'
  | 'Premium Sedan'
  | 'SUV'
  | 'MUV'
  | 'Luxury Cars'
  | 'Tempo Traveller'
  | 'Mini Bus'
  | 'Coach Bus';

export type PackageCategory =
  | 'Varanasi Tours'
  | 'Ayodhya Tours'
  | 'Prayagraj Tours'
  | 'Spiritual Tourism'
  | 'Uttar Pradesh Tourism'
  | 'Multi-City Tours'
  | 'Custom Holiday Packages';

export interface Vehicle {
  id: string;
  slug: string;
  name: string;
  category: VehicleCategory;
  passengers: number;
  luggage: string;
  ac: boolean;
  transmission: string;
  fuelType: string;
  image: string;
  silhouetteType?: 'traveller' | 'minibus' | 'coach' | 'economy';
  gallery: string[];
  summary: string;
  description: string;
  features: string[];
  sampleRateLocal: string;
  sampleRateOutstation: string;
  idealFor: string[];
}

export interface ItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface TourPackage {
  id: string;
  slug: string;
  title: string;
  category: PackageCategory;
  destination: string;
  duration: string;
  days: number;
  image: string;
  pricePlaceholder: string;
  summary: string;
  bestSeason: string;
  highlights: string[];
  itinerary: ItineraryDay[];
  inclusions: string[];
  exclusions: string[];
}

export interface Destination {
  id: string;
  slug: string;
  name: string;
  region: string;
  tagline: string;
  distanceFromVaranasi: string;
  bestTimeToVisit: string;
  image: string;
  hasDedicatedPhoto: boolean;
  overview: string;
  significance: string;
  attractions: {
    name: string;
    description: string;
  }[];
  travelTips: string[];
  relatedPackageSlugs: string[];
}

export interface ServiceItem {
  id: string;
  number: string;
  slug: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  highlights: string[];
  defaultServiceType: string;
}

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  category: string;
  date: string;
  readTime: string;
  author: string;
  image: string;
  excerpt: string;
  content: string[];
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  city: string;
  journey: string;
  quote: string;
  rating: number;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  location: string;
  category: 'Ghats & Heritage' | 'Temples & Pilgrimage' | 'Fleet & Comfort' | 'North India Circuits';
  image: string;
  caption: string;
}

export interface BookingPrefill {
  pickup?: string;
  destination?: string;
  journeyDate?: string;
  passengers?: string;
  vehicle?: string;
  serviceType?: string;
  packageTitle?: string;
}
