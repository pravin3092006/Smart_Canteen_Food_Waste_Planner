import React, { useEffect, useState } from 'react';
import { Plus, Ban, Trash2, CheckCircle2, X } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { CanteenEvent, EventStatus } from '../../shared/types';

interface CancellationComparisonRow {
  item_id: string;
  item_name: string;
  forecast_with_event: number;
  forecast_without_event: number;
  prep_with_event: number;
  prep_without_event: number;
  qty_delta: number;
  cost_impact: number;
}

export const EventCalendarPage: React.FC = () => {
  const [events, setEvents] = useState<CanteenEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    event_name: '',
    event_date: '2026-12-16',
    event_type: 'College Festival',
    expected_attendance: 350,
    demand_multiplier: 1.3,
    status: 'PLANNED' as EventStatus,
    notes: '',
  });

  const [cancelImpact, setCancelImpact] = useState<{
    event: CanteenEvent;
    comparison: CancellationComparisonRow[];
    note: string;
  } | null>(null);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const data = await apiGet<CanteenEvent[]>('/api/events');
      setEvents(data);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiSend('/api/events', 'POST', form);
      setShowModal(false);
      setForm({
        event_name: '',
        event_date: '2026-12-16',
        event_type: 'College Festival',
        expected_attendance: 350,
        demand_multiplier: 1.3,
        status: 'PLANNED',
        notes: '',
      });
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCancelEvent = async (ev: CanteenEvent) => {
    setError('');
    try {
      const res = await apiSend<{
        event: CanteenEvent;
        comparison: CancellationComparisonRow[];
        note: string;
      }>(`/api/events/${ev.id}/cancel`, 'POST');
      setCancelImpact(res);
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleReactivate = async (ev: CanteenEvent) => {
    try {
      await apiSend(`/api/events/${ev.id}`, 'PUT', { status: 'PLANNED' });
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiSend(`/api/events/${id}`, 'DELETE');
      await loadEvents();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Campus Event Calendar &amp; AT-02 Cancellation Impact
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Manage festivals, sports, exams, and cultural programs. Cancelling a planned event
            updates forecasting features without inventing observed sales.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Add Campus Event</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Cancel Impact Panel (AT-02) */}
      {cancelImpact && (
        <div className="bg-white border border-sky-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                AT-02 Impact Analysis: &ldquo;{cancelImpact.event.event_name}&rdquo; Cancelled (
                {cancelImpact.event.event_date})
              </h3>
              <p className="text-xs text-sky-800 mt-0.5">{cancelImpact.note}</p>
            </div>
            <button onClick={() => setCancelImpact(null)} className="text-xs text-slate-500 hover:text-slate-900">
              Close
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2.5 px-3">Menu Item</th>
                  <th className="py-2.5 px-3 text-right">Forecast With Event</th>
                  <th className="py-2.5 px-3 text-right">Forecast Without Event</th>
                  <th className="py-2.5 px-3 text-right">Prep With Event</th>
                  <th className="py-2.5 px-3 text-right">Prep Without Event</th>
                  <th className="py-2.5 px-3 text-right">Qty Change</th>
                  <th className="py-2.5 px-3 text-right">Expected Cost Impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cancelImpact.comparison.map((row) => (
                  <tr key={row.item_id}>
                    <td className="py-2 px-3 font-medium text-slate-900">{row.item_name}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{row.forecast_with_event}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular text-sky-700 font-semibold">
                      {row.forecast_without_event}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{row.prep_with_event}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-semibold">
                      {row.prep_without_event}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular text-amber-700 font-semibold">
                      {row.qty_delta}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular">
                      ₹{row.cost_impact.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Events Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Event Name</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 text-right">Expected Attendance</th>
                <th className="py-3 px-4 text-right">Demand Multiplier</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-400">
                    Loading events...
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-tabular text-xs text-slate-700">
                      {ev.event_date}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{ev.event_name}</div>
                      {ev.notes && <div className="text-xs text-slate-500">{ev.notes}</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{ev.event_type}</td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs">
                      {ev.expected_attendance}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-xs font-medium">
                      ×{ev.demand_multiplier.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <span
                        className={
                          ev.status === 'PLANNED'
                            ? 'text-sky-700 font-semibold'
                            : ev.status === 'CANCELLED'
                            ? 'text-red-700 font-semibold'
                            : 'text-emerald-700 font-medium'
                        }
                      >
                        {ev.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2 text-xs">
                        {ev.status === 'PLANNED' && (
                          <button
                            onClick={() => handleCancelEvent(ev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md font-medium"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancel Event</span>
                          </button>
                        )}
                        {ev.status === 'CANCELLED' && (
                          <button
                            onClick={() => handleReactivate(ev)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md font-medium"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Restore</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(ev.id)}
                          className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50"
                          title="Delete event"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Event Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAdd}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Schedule Campus Event</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="font-medium text-slate-700">Event Name</span>
                <input
                  required
                  value={form.event_name}
                  onChange={(e) => setForm({ ...form, event_name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700">Event Date</span>
                  <input
                    type="date"
                    required
                    value={form.event_date}
                    onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Event Type</span>
                  <select
                    value={form.event_type}
                    onChange={(e) => setForm({ ...form, event_type: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="College Festival">College Festival</option>
                    <option value="Sports Event">Sports Event</option>
                    <option value="Cultural Program">Cultural Program</option>
                    <option value="Examination Period">Examination Period</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Special Campus Event">Special Campus Event</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700">Expected Attendance</span>
                  <input
                    type="number"
                    min="0"
                    value={form.expected_attendance}
                    onChange={(e) =>
                      setForm({ ...form, expected_attendance: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="font-medium text-slate-700">Demand Uplift Multiplier</span>
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="2.5"
                    value={form.demand_multiplier}
                    onChange={(e) =>
                      setForm({ ...form, demand_multiplier: Number(e.target.value) })
                    }
                    className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </label>
              </div>
              <label className="block">
                <span className="font-medium text-slate-700">Notes</span>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg">
                Save Event
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
