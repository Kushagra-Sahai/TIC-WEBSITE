import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalDestinationItem, PortalPackageItem } from '../types';
import { formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

export function PackagesManagePage() {
  const { packages, setPackages, notify, logActivity } = usePortal();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Varanasi Tours');
  const [duration, setDuration] = useState('2N / 3D');
  const [destination, setDestination] = useState('Varanasi');
  const [price, setPrice] = useState(8500);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: PortalPackageItem = {
      id: `pp-${Date.now()}`,
      name: name.trim(),
      category,
      duration,
      destination,
      price: Number(price) || 0,
      inclusions: 'Private AC vehicle, driver allowance',
      exclusions: 'Hotels, meals, entry tickets',
      published: false,
    };
    setPackages((prev) => [item, ...prev]);
    logActivity('Added Package', 'Packages', item.name);
    notify('Package created', `${item.name} saved as draft.`);
    setOpen(false);
    setName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Tour Packages Catalog</h1>
          <p className="text-sm text-slate-600 mt-0.5">Manage sample packages and toggle publish visibility.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white"
        >
          <Plus className="h-4 w-4" /> Add Package
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Package</th>
                <th className="px-4 py-3 text-left font-semibold">Destination</th>
                <th className="px-4 py-3 text-left font-semibold">Duration</th>
                <th className="px-4 py-3 text-right font-semibold">Starting Price</th>
                <th className="px-4 py-3 text-left font-semibold">Visibility</th>
                <th className="px-4 py-3 text-right font-semibold">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {packages.map((pkg) => (
                <tr key={pkg.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{pkg.name}</div>
                    <div className="text-xs text-slate-500">{pkg.category}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{pkg.destination}</td>
                  <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">{pkg.duration}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatINR(pkg.price)}</td>
                  <td className="px-4 py-3"><StatusText status={pkg.published ? 'Published' : 'Draft'} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setPackages((prev) =>
                          prev.map((p) => (p.id === pkg.id ? { ...p, published: !p.published } : p))
                        );
                        notify('Package updated', `${pkg.name} marked ${!pkg.published ? 'Published' : 'Draft'}.`);
                      }}
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-sm text-[#102C52] hover:bg-slate-50"
                    >
                      {pkg.published ? 'Unpublish' : 'Publish'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PortalModal open={open} onClose={() => setOpen(false)} title="Add Tour Package">
        <form onSubmit={handleAdd} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Package Name *</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Duration</label>
              <input value={duration} onChange={(e) => setDuration(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Destination</label>
              <input value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Starting Price (INR)</label>
              <input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}

export function DestinationsManagePage() {
  const { destinations, setDestinations, notify } = usePortal();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [region, setRegion] = useState('Eastern UP');
  const [distance, setDistance] = useState('140 km');
  const [bestSeason, setBestSeason] = useState('Oct – Mar');
  const [highlights, setHighlights] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const item: PortalDestinationItem = {
      id: `pd-${Date.now()}`,
      name: name.trim(),
      region,
      distanceFromVaranasi: distance,
      bestSeason,
      highlights: highlights.trim() || 'Sacred & cultural landmarks',
      published: false,
    };
    setDestinations((prev) => [item, ...prev]);
    notify('Destination added', `${item.name} saved as draft.`);
    setOpen(false);
    setName('');
    setHighlights('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Destinations Catalog</h1>
          <p className="text-sm text-slate-600 mt-0.5">Manage regional destination guides and visibility.</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white"
        >
          <Plus className="h-4 w-4" /> Add Destination
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Destination</th>
                <th className="px-4 py-3 text-left font-semibold">Region & Distance</th>
                <th className="px-4 py-3 text-left font-semibold">Best Season</th>
                <th className="px-4 py-3 text-left font-semibold">Visibility</th>
                <th className="px-4 py-3 text-right font-semibold">Toggle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {destinations.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{d.name}</div>
                    <div className="text-xs text-slate-500 truncate max-w-xs">{d.highlights}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{d.region} · {d.distanceFromVaranasi}</td>
                  <td className="px-4 py-3 text-xs text-slate-700">{d.bestSeason}</td>
                  <td className="px-4 py-3"><StatusText status={d.published ? 'Published' : 'Draft'} /></td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setDestinations((prev) =>
                          prev.map((item) => (item.id === d.id ? { ...item, published: !item.published } : item))
                        )
                      }
                      className="px-2.5 py-1 text-xs font-semibold border border-slate-300 rounded-sm text-[#102C52] hover:bg-slate-50"
                    >
                      {d.published ? 'Unpublish' : 'Publish'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PortalModal open={open} onClose={() => setOpen(false)} title="Add Destination">
        <form onSubmit={handleAdd} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">City / Destination *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Region</label>
              <input value={region} onChange={(e) => setRegion(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Distance from Varanasi</label>
              <input value={distance} onChange={(e) => setDistance(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Best Season</label>
              <input value={bestSeason} onChange={(e) => setBestSeason(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Key Highlights</label>
              <input value={highlights} onChange={(e) => setHighlights(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Save</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
