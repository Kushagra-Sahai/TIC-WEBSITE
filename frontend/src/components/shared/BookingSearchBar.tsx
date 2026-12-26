import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, Users, ArrowRight } from 'lucide-react';
import { PICKUP_LOCATIONS, POPULAR_DROP_LOCATIONS } from '../../data/company';
import { buildBookingUrl } from '../../lib/utils';

export function BookingSearchBar() {
  const navigate = useNavigate();
  const [pickup, setPickup] = useState<string>(PICKUP_LOCATIONS[0]);
  const [destination, setDestination] = useState<string>(POPULAR_DROP_LOCATIONS[2]);
  const [journeyDate, setJourneyDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [passengers, setPassengers] = useState<string>('4');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(buildBookingUrl({ pickup, destination, journeyDate, passengers }));
  };

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Quick journey search"
      className="bg-white border border-[#102C52]/12 shadow-xl rounded-sm p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-3">
          <label
            htmlFor="hero-pickup"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#102C52] mb-1.5"
          >
            <MapPin className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            Pickup Location
          </label>
          <select
            id="hero-pickup"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white px-3 text-sm text-[#102C52] focus:border-[#C8A65D] focus:outline-none"
          >
            {PICKUP_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="hero-destination"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#102C52] mb-1.5"
          >
            <MapPin className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            Destination
          </label>
          <select
            id="hero-destination"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white px-3 text-sm text-[#102C52] focus:border-[#C8A65D] focus:outline-none"
          >
            {POPULAR_DROP_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="hero-date"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#102C52] mb-1.5"
          >
            <Calendar className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            Travel Date
          </label>
          <input
            id="hero-date"
            type="date"
            value={journeyDate}
            onChange={(e) => setJourneyDate(e.target.value)}
            className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white px-3 text-sm text-[#102C52] tabular-nums focus:border-[#C8A65D] focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="hero-passengers"
            className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#102C52] mb-1.5"
          >
            <Users className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            Passengers
          </label>
          <select
            id="hero-passengers"
            value={passengers}
            onChange={(e) => setPassengers(e.target.value)}
            className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white px-3 text-sm text-[#102C52] tabular-nums focus:border-[#C8A65D] focus:outline-none"
          >
            {['1', '2', '3', '4', '6', '7', '12', '17', '26', '45'].map((n) => (
              <option key={n} value={n}>
                {n} {n === '1' ? 'Passenger' : 'Passengers'}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            className="inline-flex w-full min-h-[44px] items-center justify-center gap-2 rounded-sm bg-[#102C52] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors whitespace-nowrap cursor-pointer"
          >
            Plan Journey
            <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
          </button>
        </div>
      </div>
    </form>
  );
}
