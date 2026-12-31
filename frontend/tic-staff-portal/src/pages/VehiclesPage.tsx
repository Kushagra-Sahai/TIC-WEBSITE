import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import type { PortalVehicle } from '../types';
import { canPerform, formatINR } from '../lib/calculations';
import { StatusText } from '../components/StatusText';
import { PortalModal } from '../components/PortalModal';

export function VehiclesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, permissions, vehicles, setVehicles, bookings, logActivity, notify } = usePortal();

  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [createOpen, setCreateOpen] = useState(false);
  const [reg, setReg] = useState('');
  const [model, setModel] = useState('');
  const [providerId, setProviderId] = useState('');
  const [providers, setProviders] = useState<Array<{ id: string; name: string }>>([]);
  const [category, setCategory] = useState('SUV');
  const [passengers, setPassengers] = useState(6);
  const [ratePerKm, setRatePerKm] = useState(18);
  const [rateLocal, setRateLocal] = useState('₹4,000 / 8 hr');

  const canCreate = user ? canPerform(permissions, user.role, 'create') : false;

  useEffect(() => {
    let active = true;
    const providerTimer = setInterval(() => {
      fetch('/duty-slip/api/providers', { credentials: 'include', cache: 'no-store' })
        .then((response) => response.ok ? response.json() : Promise.reject())
        .then((payload) => {
          if (!active) return;
          setProviders(payload.providers || []);
          setProviderId((current) => current || payload.defaultProviderId || payload.providers?.[0]?.id || '');
        })
        .catch(() => undefined);
    }, 10000);
    Promise.all([
      fetch('/duty-slip/api/cars', { credentials: 'include', cache: 'no-store' }),
      fetch('/duty-slip/api/providers', { credentials: 'include', cache: 'no-store' }),
    ]).then(async ([carsResponse, providersResponse]) => {
        if (!carsResponse.ok || !providersResponse.ok) throw new Error('Could not load the shared Duty Slip fleet.');
        const [payload, providerPayload] = await Promise.all([carsResponse.json(), providersResponse.json()]);
        if (!active) return;
        setProviders(providerPayload.providers || []);
        setProviderId(providerPayload.defaultProviderId || providerPayload.providers?.[0]?.id || '');
        const sharedVehicles: PortalVehicle[] = (payload.cars || []).map((car: {
          car_number: string; model?: string; isActive?: boolean; providerName?: string;
        }) => ({
          id: `duty-slip-car-${car.car_number}`,
          registrationNumber: car.car_number,
          model: car.model || 'Model not recorded',
          category: car.providerName || 'Duty Slip Fleet',
          passengers: 4,
          luggage: 'Not recorded',
          ac: false,
          amenities: [],
          rateLocal: 'Not recorded',
          ratePerKm: 0,
          availability: car.isActive === false ? 'Inactive' : 'Available',
          maintenanceStatus: 'Managed in Duty Slip fleet',
          lastServiceDate: '',
          odometerKm: 0,
          photoLabel: 'Fleet vehicle',
        }));
        setVehicles(sharedVehicles);
      })
      .catch(() => undefined);
    return () => { active = false; clearInterval(providerTimer); };
  }, [setVehicles]);

  if (id) {
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle) {
      return (
        <div className="bg-white border border-slate-200 rounded-sm p-8 text-center">
          <p className="text-sm text-slate-600">Vehicle record not found.</p>
          <button
            type="button"
            onClick={() => navigate('/staff/vehicles')}
            className="mt-4 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white"
          >
            Back to Fleet
          </button>
        </div>
      );
    }

    const linkedTrips = bookings.filter((b) => b.vehicleId === vehicle.id);
    const updateStatus = async (availability: PortalVehicle['availability']) => {
      try {
        const response = await fetch(`/duty-slip/api/cars/${encodeURIComponent(vehicle.registrationNumber)}`, {
          method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: availability !== 'Inactive' }),
        });
        if (!response.ok) throw new Error('Vehicle update failed.');
        setVehicles((prev) => prev.map((v) => (v.id === vehicle.id ? { ...v, availability } : v)));
        logActivity('Updated Vehicle Status', 'Fleet', `${vehicle.registrationNumber} -> ${availability}`);
        notify('Vehicle status updated', `${vehicle.registrationNumber} set to ${availability}.`);
      } catch {
        notify('Vehicle update failed', 'Check the connection and try again.', 'error');
      }
    };

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => navigate('/staff/vehicles')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Fleet Inventory
        </button>

        <div className="bg-white border border-slate-200 rounded-sm p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-slate-500">{vehicle.registrationNumber}</p>
            <h1 className="text-2xl font-bold text-[#0B1D35] mt-0.5">{vehicle.model}</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {vehicle.category} · {vehicle.passengers} Seats · {vehicle.ac ? 'AC' : 'Non-AC'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusText status={vehicle.availability} />
            <select
              value={vehicle.availability}
              onChange={(e) => updateStatus(e.target.value as PortalVehicle['availability'])}
              className="h-9 rounded-sm border border-slate-300 bg-white px-2.5 text-xs"
            >
              <option value="Available">Available</option>
              <option value="On Trip">On Trip</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-sm p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-[#0B1D35] border-b border-slate-200 pb-2">
              Specifications & Maintenance
            </h2>
            <div className="flex justify-between"><span className="text-slate-500">Luggage</span><span className="font-medium">{vehicle.luggage}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Local Package</span><span className="font-medium">{vehicle.rateLocal}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Outstation Rate</span><span className="font-medium tabular-nums">₹{vehicle.ratePerKm}/km</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Odometer</span><span className="font-medium tabular-nums">{vehicle.odometerKm.toLocaleString('en-IN')} km</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Last Service</span><span className="font-medium tabular-nums">{vehicle.lastServiceDate}</span></div>
            <div className="pt-2 border-t border-slate-100">
              <span className="text-slate-500">Maintenance Note:</span>
              <p className="font-medium text-slate-800 mt-0.5">{vehicle.maintenanceStatus}</p>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-sm p-5">
            <h2 className="text-sm font-bold text-[#0B1D35] mb-3">Linked Trip History</h2>
            {linkedTrips.length === 0 ? (
              <p className="text-xs text-slate-500">No bookings currently linked to this vehicle.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2 text-left">Ref</th>
                      <th className="px-3 py-2 text-left">Customer</th>
                      <th className="px-3 py-2 text-left">Date</th>
                      <th className="px-3 py-2 text-left">Status</th>
                      <th className="px-3 py-2 text-right">Fare</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {linkedTrips.map((t) => (
                      <tr key={t.id}>
                        <td className="px-3 py-2.5 font-mono font-semibold text-[#102C52]">
                          <Link to={`/staff/bookings/${t.id}`} className="hover:underline">{t.reference}</Link>
                        </td>
                        <td className="px-3 py-2.5">{t.customerName}</td>
                        <td className="px-3 py-2.5 tabular-nums">{t.travelDate}</td>
                        <td className="px-3 py-2.5"><StatusText status={t.status} /></td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{formatINR(t.quotedFare)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reg.trim() || !model.trim() || !providerId) {
      notify('Choose a car provider', 'Add or select an active provider first.', 'error');
      return;
    }
    try {
      const response = await fetch('/duty-slip/api/cars', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ car_number: reg.trim().toUpperCase(), model: model.trim(), providerId, isActive: true }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save vehicle.');
    } catch (error) {
      notify('Vehicle was not saved', error instanceof Error ? error.message : 'Try again.', 'error');
      return;
    }
    const item: PortalVehicle = {
      id: `duty-slip-car-${reg.trim().toUpperCase()}`,
      registrationNumber: reg.trim().toUpperCase(),
      model: model.trim(),
      category,
      passengers: Number(passengers) || 4,
      luggage: '3 Bags',
      ac: true,
      amenities: ['AC', 'First-Aid Kit'],
      rateLocal,
      ratePerKm: Number(ratePerKm) || 15,
      availability: 'Available',
      maintenanceStatus: 'Newly Added — Ready',
      lastServiceDate: new Date().toISOString().slice(0, 10),
      odometerKm: 0,
      photoLabel: category,
    };
    setVehicles((prev) => [item, ...prev]);
    logActivity('Added Vehicle', 'Fleet', item.registrationNumber);
    notify('Vehicle added', `${item.registrationNumber} added to the shared fleet.`);
    setCreateOpen(false);
    setReg('');
    setModel('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0B1D35]">Vehicle Fleet Inventory</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Sample operational inventory. Availability updates sync with dispatch assignments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex border border-slate-300 rounded-sm overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 font-medium ${viewMode === 'table' ? 'bg-[#102C52] text-white' : 'bg-white text-slate-600'}`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 font-medium ${viewMode === 'grid' ? 'bg-[#102C52] text-white' : 'bg-white text-slate-600'}`}
            >
              Grid
            </button>
          </div>
          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-sm bg-[#102C52] text-white hover:bg-[#0B1D35]"
            >
              <Plus className="h-4 w-4" /> Add Vehicle
            </button>
          )}
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="bg-white border border-slate-200 rounded-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Reg. No</th>
                  <th className="px-4 py-3 text-left font-semibold">Model & Category</th>
                  <th className="px-4 py-3 text-left font-semibold">Capacity</th>
                  <th className="px-4 py-3 text-right font-semibold">Rate / km</th>
                  <th className="px-4 py-3 text-right font-semibold">Odometer</th>
                  <th className="px-4 py-3 text-left font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#102C52]">
                      {v.registrationNumber}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{v.model}</div>
                      <div className="text-xs text-slate-500">{v.category}</div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 tabular-nums">
                      {v.passengers} pax · {v.ac ? 'AC' : 'Non-AC'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs font-semibold">
                      ₹{v.ratePerKm}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs text-slate-600">
                      {v.odometerKm.toLocaleString('en-IN')} km
                    </td>
                    <td className="px-4 py-3"><StatusText status={v.availability} /></td>
                    <td className="px-4 py-3 text-right">
                      <Link to={`/staff/vehicles/${v.id}`} className="text-xs font-semibold text-[#102C52] hover:text-[#C8A65D]">
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vehicles.map((v) => (
            <div key={v.id} className="bg-white border border-slate-200 rounded-sm p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#102C52]">{v.registrationNumber}</span>
                  <StatusText status={v.availability} />
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-2">{v.model}</h3>
                <p className="text-xs text-slate-500">{v.category} · {v.passengers} seats · {v.luggage}</p>
                <p className="text-xs text-slate-600 mt-2">{v.maintenanceStatus}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <span className="font-semibold tabular-nums">₹{v.ratePerKm}/km</span>
                <Link to={`/staff/vehicles/${v.id}`} className="font-semibold text-[#102C52] hover:text-[#C8A65D]">
                  Open Record
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <PortalModal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Fleet Vehicle">
        <form onSubmit={handleAdd} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Registration No. *</label>
              <input required value={reg} onChange={(e) => setReg(e.target.value)} placeholder="UP65 XX 0000" className="w-full h-9 rounded-sm border border-slate-300 px-3 uppercase" />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Car Provider *</label>
              <select required value={providerId} onChange={(e) => setProviderId(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5">
                <option value="">Select provider</option>
                {providers.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 bg-white px-2.5">
                <option>Economy Sedan</option>
                <option>Premium Sedan</option>
                <option>SUV</option>
                <option>MUV</option>
                <option>Luxury Cars</option>
                <option>Tempo Traveller</option>
                <option>Mini Bus</option>
                <option>Coach Bus</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Vehicle Model *</label>
              <input required value={model} onChange={(e) => setModel(e.target.value)} placeholder="e.g. Innova Hycross" className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Seats</label>
              <input type="number" min={2} value={passengers} onChange={(e) => setPassengers(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Rate / km (INR)</label>
              <input type="number" min={1} value={ratePerKm} onChange={(e) => setRatePerKm(Number(e.target.value))} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
            <div className="col-span-2">
              <label className="block font-semibold mb-1">Local Tariff Label</label>
              <input value={rateLocal} onChange={(e) => setRateLocal(e.target.value)} className="w-full h-9 rounded-sm border border-slate-300 px-3" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 border border-slate-300 rounded-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-sm bg-[#102C52] text-white font-semibold">Add Vehicle</button>
          </div>
        </form>
      </PortalModal>
    </div>
  );
}
