import React, { useEffect, useState } from 'react';
import { Upload, Plus, Download, AlertTriangle, CheckCircle2, Wrench, X } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { DailyRecord, DayType, MealSlot, MenuItem, ValidationLog } from '../../shared/types';

export const HistoricalDataPage: React.FC = () => {
  const [records, setRecords] = useState<DailyRecord[]>([]);
  const [logs, setLogs] = useState<ValidationLog[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'SYNTHETIC' | 'OBSERVED'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VALID' | 'ERROR' | 'CORRECTED'>('ALL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [correctTarget, setCorrectTarget] = useState<DailyRecord | null>(null);
  const [correctionForm, setCorrectionForm] = useState({
    units_prepared: 0,
    units_sold: 0,
    leftover_units: 0,
    other_disposal: 0,
    reason: '',
  });

  const [manualForm, setManualForm] = useState({
    service_date: '2026-12-11',
    meal_slot: 'Lunch' as MealSlot,
    item_id: 'ITM-05',
    units_prepared: 115,
    units_sold: 108,
    leftover_units: 7,
    other_disposal: 0,
    price_band: 'Premium',
    event_flag: 0,
    day_type: 'Weekday' as DayType,
    weather: 'Clear',
    data_source: 'OBSERVED' as 'SYNTHETIC' | 'OBSERVED',
  });

  const [csvText, setCsvText] = useState('');
  const [csvSource, setCsvSource] = useState<'OBSERVED' | 'SYNTHETIC'>('OBSERVED');
  const [csvResult, setCsvResult] = useState<{
    imported: number;
    validRows: number;
    reconciliationWarnings: number;
    skippedDuplicates: number;
    rejectedRows: number;
    errors: string[];
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [recRes, itemsRes] = await Promise.all([
        apiGet<{ records: DailyRecord[]; validationLogs: ValidationLog[] }>('/api/records'),
        apiGet<MenuItem[]>('/api/menu'),
      ]);
      setRecords(recRes.records);
      setLogs(recRes.validationLogs);
      setMenuItems(itemsRes);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const validCount = records.filter((r) => r.reconciliation_status === 'VALID').length;
  const correctedCount = records.filter((r) => r.reconciliation_status === 'CORRECTED').length;
  const errorCount = records.filter((r) => r.reconciliation_status === 'ERROR').length;
  const syntheticCount = records.filter((r) => r.data_source === 'SYNTHETIC').length;
  const observedCount = records.filter((r) => r.data_source === 'OBSERVED').length;

  const filteredRecords = records.filter((r) => {
    if (sourceFilter !== 'ALL' && r.data_source !== sourceFilter) return false;
    if (statusFilter !== 'ALL' && r.reconciliation_status !== statusFilter) return false;
    return true;
  });

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiSend('/api/records', 'POST', manualForm);
      setShowAddModal(false);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCsvFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file);
  };

  const handleCsvUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const res = await apiSend<typeof csvResult>('/api/records/upload-csv', 'POST', {
        csvText,
        dataSource: csvSource,
      });
      setCsvResult(res);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const openCorrection = (r: DailyRecord) => {
    setCorrectTarget(r);
    setCorrectionForm({
      units_prepared: r.units_prepared,
      units_sold: r.units_sold,
      leftover_units: r.leftover_units,
      other_disposal: r.other_disposal,
      reason: '',
    });
  };

  const handleCorrectionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctTarget) return;
    setError('');
    try {
      await apiSend(`/api/records/${correctTarget.id}/correct`, 'PUT', correctionForm);
      setCorrectTarget(null);
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Historical Canteen Logs &amp; FR-01 Reconciliation
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Invariant: Prepared = Sold + Leftover + Other Disposal · Raw records are preserved
            unaltered inside audit snapshots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="/api/records/template-csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>CSV Template</span>
          </a>
          <a
            href="/api/records/export-csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </a>
          <button
            onClick={() => {
              setCsvResult(null);
              setShowCsvModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload CSV</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Daily Record</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Valid Reconciled</div>
          <div className="mt-1 text-xl font-semibold text-emerald-700 tabular-nums">{validCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Reconciliation Errors</div>
          <div className="mt-1 text-xl font-semibold text-red-700 tabular-nums">{errorCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Authorized Corrections</div>
          <div className="mt-1 text-xl font-semibold text-sky-700 tabular-nums">{correctedCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">SYNTHETIC Rows</div>
          <div className="mt-1 text-xl font-semibold text-slate-800 tabular-nums">{syntheticCount}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">OBSERVED Spot Counts</div>
          <div className="mt-1 text-xl font-semibold text-emerald-700 tabular-nums">{observedCount}</div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['ALL', 'SYNTHETIC', 'OBSERVED'] as const).map((src) => (
            <button
              key={src}
              onClick={() => setSourceFilter(src)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sourceFilter === src ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {src === 'ALL' ? 'All Sources' : src}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          {(['ALL', 'VALID', 'ERROR', 'CORRECTED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'ALL' ? 'All Statuses' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600 z-10">
              <tr>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Slot</th>
                <th className="py-3 px-3">Item</th>
                <th className="py-3 px-3 text-right">Prepared</th>
                <th className="py-3 px-3 text-right">Sold</th>
                <th className="py-3 px-3 text-right">Leftover</th>
                <th className="py-3 px-3 text-right">Disposal</th>
                <th className="py-3 px-3">Day / Event</th>
                <th className="py-3 px-3">Data Source</th>
                <th className="py-3 px-3">FR-01 Status</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    Loading records...
                  </td>
                </tr>
              ) : (
                filteredRecords.slice().reverse().slice(0, 120).map((r) => (
                  <tr
                    key={r.id}
                    className={`hover:bg-slate-50 ${r.reconciliation_status === 'ERROR' ? 'bg-red-50/40' : ''}`}
                  >
                    <td className="py-2.5 px-3 font-mono-tabular text-slate-700">{r.service_date}</td>
                    <td className="py-2.5 px-3 text-slate-600">{r.meal_slot}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-slate-900">{r.item_name}</span>
                      <span className="text-slate-400 ml-1 font-mono-tabular">({r.item_id})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{r.units_prepared}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{r.units_sold}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{r.leftover_units}</td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular">{r.other_disposal}</td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {r.day_type}
                      {r.event_flag ? ' · Event' : ''}
                      {r.is_closure_day ? ' · Closure' : ''}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={
                          r.data_source === 'OBSERVED'
                            ? 'text-emerald-700 font-semibold'
                            : 'text-slate-500 font-medium'
                        }
                      >
                        {r.data_source}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      {r.reconciliation_status === 'VALID' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                        </span>
                      ) : r.reconciliation_status === 'CORRECTED' ? (
                        <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Corrected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> Mismatch
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={() => openCorrection(r)}
                        className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-medium"
                      >
                        <Wrench className="w-3 h-3" />
                        <span>Correct</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Data Cleaning & Validation Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          Data Cleaning &amp; Validation Audit Log
        </h3>
        <div className="space-y-2 max-h-60 overflow-y-auto text-xs">
          {logs.length === 0 ? (
            <div className="text-slate-500">No validation events logged yet.</div>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-b border-slate-100 last:border-0"
              >
                <div className="text-slate-700">
                  <span
                    className={`font-semibold mr-2 ${
                      l.severity === 'ERROR'
                        ? 'text-red-700'
                        : l.severity === 'WARNING'
                        ? 'text-amber-700'
                        : 'text-sky-700'
                    }`}
                  >
                    [{l.action_type}]
                  </span>
                  {l.message}
                </div>
                <div className="text-slate-400 font-mono-tabular whitespace-nowrap shrink-0">
                  {l.actor} · {l.created_at}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Manual Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleManualSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Enter Daily Canteen Record</h3>
              <button type="button" onClick={() => setShowAddModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label>
                <span className="font-medium text-slate-700">Service Date</span>
                <input
                  type="date"
                  required
                  value={manualForm.service_date}
                  onChange={(e) => setManualForm({ ...manualForm, service_date: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Meal Slot</span>
                <select
                  value={manualForm.meal_slot}
                  onChange={(e) => setManualForm({ ...manualForm, meal_slot: e.target.value as MealSlot })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Snacks">Snacks</option>
                </select>
              </label>
              <label>
                <span className="font-medium text-slate-700">Menu Item</span>
                <select
                  value={manualForm.item_id}
                  onChange={(e) => setManualForm({ ...manualForm, item_id: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {menuItems.map((m) => (
                    <option key={m.item_id} value={m.item_id}>
                      {m.item_name} ({m.item_id})
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="font-medium text-slate-700">Data Source</span>
                <select
                  value={manualForm.data_source}
                  onChange={(e) =>
                    setManualForm({ ...manualForm, data_source: e.target.value as 'OBSERVED' | 'SYNTHETIC' })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="OBSERVED">OBSERVED (Real Canteen Log)</option>
                  <option value="SYNTHETIC">SYNTHETIC (Test/Demo)</option>
                </select>
              </label>
              <label>
                <span className="font-medium text-slate-700">Units Prepared</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={manualForm.units_prepared}
                  onChange={(e) => setManualForm({ ...manualForm, units_prepared: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Units Sold</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={manualForm.units_sold}
                  onChange={(e) => setManualForm({ ...manualForm, units_sold: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Leftover Units</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={manualForm.leftover_units}
                  onChange={(e) => setManualForm({ ...manualForm, leftover_units: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Other Disposal</span>
                <input
                  type="number"
                  min="0"
                  required
                  value={manualForm.other_disposal}
                  onChange={(e) => setManualForm({ ...manualForm, other_disposal: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Day Type</span>
                <select
                  value={manualForm.day_type}
                  onChange={(e) => setManualForm({ ...manualForm, day_type: e.target.value as DayType })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Weekday">Weekday</option>
                  <option value="Weekend">Weekend</option>
                  <option value="Exam">Exam</option>
                  <option value="Event">Event</option>
                  <option value="Holiday">Holiday</option>
                </select>
              </label>
              <label>
                <span className="font-medium text-slate-700">Weather</span>
                <select
                  value={manualForm.weather}
                  onChange={(e) => setManualForm({ ...manualForm, weather: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Clear">Clear</option>
                  <option value="Humid">Humid</option>
                  <option value="Rainy">Rainy</option>
                  <option value="Heavy Rain">Heavy Rain</option>
                </select>
              </label>
            </div>
            {manualForm.units_prepared !==
              manualForm.units_sold + manualForm.leftover_units + manualForm.other_disposal && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                FR-01 Warning: Prepared ({manualForm.units_prepared}) does not equal Sold + Leftover +
                Other Disposal ({manualForm.units_sold + manualForm.leftover_units + manualForm.other_disposal}).
                Saving will flag a reconciliation mismatch.
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg">
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CSV Upload Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCsvUpload}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-xl p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Upload Daily Canteen CSV</h3>
              <button type="button" onClick={() => setShowCsvModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Required columns: service_date, meal_slot, item_id, units_prepared, units_sold,
              leftover_units, price_band, event_flag, day_type.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label>
                <span className="font-medium text-slate-700">Choose CSV File</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvFile}
                  className="mt-1 block w-full text-xs text-slate-600"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Dataset Provenance</span>
                <select
                  value={csvSource}
                  onChange={(e) => setCsvSource(e.target.value as 'OBSERVED' | 'SYNTHETIC')}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="OBSERVED">OBSERVED (Canteen Approved)</option>
                  <option value="SYNTHETIC">SYNTHETIC (Illustrative/Holdout)</option>
                </select>
              </label>
            </div>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="Or paste CSV content here..."
              className="w-full p-3 text-xs font-mono border border-slate-200 rounded-lg"
            />
            {csvResult && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                <div className="font-semibold text-slate-900">
                  Import Summary: {csvResult.imported} imported · {csvResult.validRows} valid ·{' '}
                  {csvResult.reconciliationWarnings} FR-01 warnings · {csvResult.skippedDuplicates}{' '}
                  duplicates skipped · {csvResult.rejectedRows} rejected
                </div>
                {csvResult.errors.map((err, idx) => (
                  <div key={idx} className="text-amber-700">
                    {err}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={!csvText.trim()}
                className="px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg disabled:opacity-50"
              >
                Validate &amp; Import
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Authorized Manual Correction Modal */}
      {correctTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCorrectionSubmit}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Authorized Correction ({correctTarget.service_date} · {correctTarget.item_name})
              </h3>
              <button type="button" onClick={() => setCorrectTarget(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Original raw snapshot is preserved in the database audit trail.
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label>
                <span className="font-medium text-slate-700">Prepared</span>
                <input
                  type="number"
                  min="0"
                  value={correctionForm.units_prepared}
                  onChange={(e) =>
                    setCorrectionForm({ ...correctionForm, units_prepared: Number(e.target.value) })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Sold</span>
                <input
                  type="number"
                  min="0"
                  value={correctionForm.units_sold}
                  onChange={(e) =>
                    setCorrectionForm({ ...correctionForm, units_sold: Number(e.target.value) })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Leftover</span>
                <input
                  type="number"
                  min="0"
                  value={correctionForm.leftover_units}
                  onChange={(e) =>
                    setCorrectionForm({ ...correctionForm, leftover_units: Number(e.target.value) })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium text-slate-700">Other Disposal</span>
                <input
                  type="number"
                  min="0"
                  value={correctionForm.other_disposal}
                  onChange={(e) =>
                    setCorrectionForm({ ...correctionForm, other_disposal: Number(e.target.value) })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </div>
            <label className="block text-xs">
              <span className="font-medium text-slate-700">Mandatory Audit Reason</span>
              <input
                required
                placeholder="e.g., Recounted kitchen tray leftover log"
                value={correctionForm.reason}
                onChange={(e) => setCorrectionForm({ ...correctionForm, reason: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectTarget(null)}
                className="px-4 py-2 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-medium bg-sky-600 text-white rounded-lg">
                Save Audited Correction
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
