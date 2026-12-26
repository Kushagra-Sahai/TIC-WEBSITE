import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookingUrl,
  buildWhatsAppUrl,
  filterDestinations,
  filterPackages,
  filterVehicles,
  generateEnquiryReference,
} from './utils';
import { bookingFormSchema, contactFormSchema, hotelEnquirySchema } from './validation';
import { VEHICLES } from '../data/vehicles';
import { TOUR_PACKAGES } from '../data/packages';
import { DESTINATIONS } from '../data/destinations';

test('filterVehicles filters accurately by category and search query', () => {
  const suvs = filterVehicles(VEHICLES, 'SUV', '');
  assert.ok(suvs.length >= 1);
  assert.ok(suvs.every((v) => v.category === 'SUV'));

  const travellerSearch = filterVehicles(VEHICLES, 'All', '17 Seater');
  assert.equal(travellerSearch.length, 1);
  assert.equal(travellerSearch[0].slug, 'maharaja-tempo-traveller-17');

  const empty = filterVehicles(VEHICLES, 'Luxury Cars', 'Submarine');
  assert.equal(empty.length, 0);
});

test('filterPackages filters accurately by category and destination keyword', () => {
  const ayodhya = filterPackages(TOUR_PACKAGES, 'Ayodhya Tours', '');
  assert.ok(ayodhya.length >= 1);
  assert.ok(ayodhya.every((p) => p.category === 'Ayodhya Tours'));

  const sangam = filterPackages(TOUR_PACKAGES, 'All', 'Sangam');
  assert.ok(sangam.length >= 1);
});

test('filterDestinations matches destination names and attractions', () => {
  const all = filterDestinations(DESTINATIONS, '');
  assert.equal(all.length, 10);

  const sarnath = filterDestinations(DESTINATIONS, 'Dhamek');
  assert.equal(sarnath.length, 1);
  assert.equal(sarnath[0].slug, 'sarnath');
});

test('buildBookingUrl encodes prefill query parameters cleanly', () => {
  const url = buildBookingUrl({
    pickup: 'Varanasi Airport (VNS)',
    destination: 'Ayodhya',
    passengers: '4',
  });
  assert.ok(url.startsWith('/booking?'));
  assert.ok(url.includes('destination=Ayodhya'));
  assert.ok(url.includes('passengers=4'));
});

test('buildWhatsAppUrl prefixes Indian 10-digit numbers with 91', () => {
  const url = buildWhatsAppUrl('9795903030', 'Hello TIC');
  assert.equal(url, 'https://wa.me/919795903030?text=Hello%20TIC');
});

test('generateEnquiryReference returns TIC-prefixed code', () => {
  const ref = generateEnquiryReference();
  assert.match(ref, /^TIC-\d{6}-\d{4}$/);
});

test('bookingFormSchema validates correct input and rejects invalid return date', () => {
  const valid = bookingFormSchema.safeParse({
    customerName: 'Aarav Mishra',
    phone: '9795903030',
    email: 'aarav@example.com',
    serviceType: 'Outstation Travel',
    pickupLocation: 'Varanasi Airport (VNS)',
    destination: 'Ayodhya',
    journeyDate: '2026-12-28',
    returnDate: '2026-12-30',
    passengerCount: 4,
    vehiclePreference: 'SUV',
    additionalRequirements: 'Early pickup preferred',
  });
  assert.equal(valid.success, true);

  const invalidDate = bookingFormSchema.safeParse({
    customerName: 'Aarav Mishra',
    phone: '9795903030',
    email: 'aarav@example.com',
    serviceType: 'Outstation Travel',
    pickupLocation: 'Varanasi Airport (VNS)',
    destination: 'Ayodhya',
    journeyDate: '2026-12-30',
    returnDate: '2026-12-28',
    passengerCount: 4,
    vehiclePreference: 'SUV',
  });
  assert.equal(invalidDate.success, false);
});

test('contactFormSchema and hotelEnquirySchema enforce required constraints', () => {
  const badContact = contactFormSchema.safeParse({
    name: 'A',
    phone: '123',
    email: 'not-an-email',
    subject: 'Hi',
    message: 'Short',
  });
  assert.equal(badContact.success, false);

  const badHotel = hotelEnquirySchema.safeParse({
    guestName: 'Meera Joshi',
    phone: '8081947598',
    email: 'meera@example.com',
    city: 'Varanasi',
    checkIn: '2026-12-28',
    checkOut: '2026-12-26',
    rooms: 2,
    category: 'Heritage & Riverfront Luxury',
  });
  assert.equal(badHotel.success, false);
});
