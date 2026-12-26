import { z } from 'zod';

const indianPhoneRegex = /^[+]?[\d\s()-]{10,15}$/;

export const bookingFormSchema = z
  .object({
    customerName: z.string().trim().min(2, 'Please enter your full name (at least 2 characters).'),
    phone: z
      .string()
      .trim()
      .regex(indianPhoneRegex, 'Please enter a valid 10–15 digit phone number.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    serviceType: z.string().trim().min(1, 'Please select a service type.'),
    pickupLocation: z.string().trim().min(2, 'Please specify a pickup location.'),
    destination: z.string().trim().min(2, 'Please specify your destination.'),
    journeyDate: z.string().trim().min(1, 'Please select a journey date.'),
    returnDate: z.string().trim().optional(),
    passengerCount: z
      .number({ message: 'Please enter a valid number of passengers.' })
      .int('Passenger count must be a whole number.')
      .min(1, 'At least 1 passenger is required.')
      .max(60, 'For groups larger than 60, please contact us directly.'),
    vehiclePreference: z.string().trim().min(1, 'Please choose a vehicle preference.'),
    additionalRequirements: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) => {
      if (!data.returnDate) return true;
      return data.returnDate >= data.journeyDate;
    },
    {
      message: 'Return date cannot be earlier than the journey date.',
      path: ['returnDate'],
    }
  );

export type BookingFormValues = z.infer<typeof bookingFormSchema>;

export const contactFormSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name.'),
  phone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, 'Please enter a valid phone number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  subject: z.string().trim().min(3, 'Please enter a brief subject.'),
  message: z.string().trim().min(10, 'Please share a few details (at least 10 characters).'),
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;

export const hotelEnquirySchema = z.object({
  guestName: z.string().trim().min(2, 'Please enter your name.'),
  phone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, 'Please enter a valid phone number.'),
  email: z.string().trim().email('Please enter a valid email address.'),
  city: z.string().trim().min(2, 'Please select a city.'),
  checkIn: z.string().trim().min(1, 'Please select a check-in date.'),
  checkOut: z.string().trim().min(1, 'Please select a check-out date.'),
  rooms: z.number({ message: 'Please enter a valid number of rooms.' }).int().min(1, 'At least 1 room is required.').max(30),
  category: z.string().trim().min(1, 'Please select a preferred hotel category.'),
  notes: z.string().trim().max(600).optional(),
}).refine((data) => data.checkOut >= data.checkIn, {
  message: 'Check-out date cannot be before check-in date.',
  path: ['checkOut'],
});

export type HotelEnquiryValues = z.infer<typeof hotelEnquirySchema>;

export const quickEnquirySchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.'),
  phone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, 'Please enter a valid phone number.'),
  travelDate: z.string().trim().min(1, 'Please choose a preferred date.'),
  travelers: z.number({ message: 'Please enter a valid traveller count.' }).int().min(1).max(60),
  notes: z.string().trim().max(500).optional(),
});

export type QuickEnquiryValues = z.infer<typeof quickEnquirySchema>;
