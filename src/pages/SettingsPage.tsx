import React, { useEffect, useState } from 'react';
import { Save, CalendarX } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type {
  ClosureCorrection,
  CostAssumptionsConfig,
  DailyRecord,
  PerishabilityLevel,
  RiskTolerance,
} from '../../shared/types';

export const SettingsPage: React.FC<{ onConfigUpdated?: (teamId: string) => void }> = ({
  onConfigUpdated,
}) => {
  const [config, setConfig] = useState<CostAssumptionsConfig | null>(null);
  const [closures, setClosures] = useState<ClosureCorrection[]>([]);
  const [surprisingRecords, setSurprisingRecords] = useState<DailyRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const [closureForm, setClosureForm] = useState({
    service_date: '2026-11-22',
    correction_type: 'Unexpected Canteen Closure',
    reason: '',
    exclude_from_training: true,
  });

  const loadSettings = async () => {
    try {
      const res = await apiGet<{
        config: CostAssumptionsConfig;
        closures: ClosureCorrection[];
        surprisingRecords: DailyRecord[];
      }>('/api/config');
      setConfig(res.config);
      setClosures(res.closures);
      setSurprisingRecords(res.surprisingRecords);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSaving(true);
    setSavedMsg('');
    setError('');
    try {
      const updated = await apiSend<CostAssumptionsConfig>('/api/config', 'PUT', config);
      setConfig(updated);
      setSavedMsg('Team configuration and holdout settings saved to SQLite.');
      onConfigUpdated?.(updated.team_id);
      await loadSettings();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogClosure = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiSend('/api/closures', 'POST', closureForm);
      setClosureForm({ ...closureForm, reason: '' });
      await loadSettings();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (!config) {
    return <div className="p-8 text-xs text-slate-500">Loading configuration...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Team Configuration, Surprising Day &amp; Closure Corrections (NFR-03)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure team/student assignment parameters, mentor holdout dates, surprising demand
          documentation, and unusual closure-day exclusions.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-800">
          {savedMsg}
        </div>
      )}

      {/* Unique Team Constraint Form */}
      <form
        onSubmit={handleSaveConfig}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">
            Unique Team &amp; Cost Matrix Settings
          </h3>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="block">
            <span className="font-medium text-slate-700">Team ID</span>
            <input
              value={config.team_id}
              onChange={(e) => setConfig({ ...config, team_id: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Student ID</span>
            <input
              value={config.student_id}
              onChange={(e) => setConfig({ ...config, student_id: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Mentor Name</span>
            <input
              value={config.mentor_name}
              onChange={(e) => setConfig({ ...config, mentor_name: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Default Shortage Penalty Multiplier</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={config.default_shortage_multiplier}
              onChange={(e) =>
                setConfig({ ...config, default_shortage_multiplier: Number(e.target.value) })
              }
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Perishability Assumption</span>
            <select
              value={config.perishability_assumption}
              onChange={(e) =>
                setConfig({
                  ...config,
                  perishability_assumption: e.target.value as PerishabilityLevel,
                })
              }
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Manager Risk Tolerance</span>
            <select
              value={config.risk_tolerance}
              onChange={(e) =>
                setConfig({ ...config, risk_tolerance: e.target.value as RiskTolerance })
              }
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="CONSERVATIVE">Conservative (Minimize Waste)</option>
              <option value="BALANCED">Balanced</option>
              <option value="SERVICE_FIRST">Service-First (Minimize Stock-Outs)</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Holdout Start Date</span>
            <input
              type="date"
              value={config.holdout_start_date}
              onChange={(e) => setConfig({ ...config, holdout_start_date: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Holdout End Date</span>
            <input
              type="date"
              value={config.holdout_end_date}
              onChange={(e) => setConfig({ ...config, holdout_end_date: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Surprising Demand Day</span>
            <input
              type="date"
              value={config.surprising_day_date}
              onChange={(e) => setConfig({ ...config, surprising_day_date: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="block">
            <span className="font-medium text-slate-700">Assigned Item Set (JSON)</span>
            <input
              value={config.assigned_items_json}
              onChange={(e) => setConfig({ ...config, assigned_items_json: e.target.value })}
              className="mt-1 w-full px-3 py-2 font-mono border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Surprising Demand Day Observation</span>
            <input
              value={config.surprising_day_note}
              onChange={(e) => setConfig({ ...config, surprising_day_note: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
        </div>
      </form>

      {/* Surprising Day Impact Snapshot */}
      {surprisingRecords.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">
            Surprising Demand Day Impact ({config.surprising_day_date})
          </h3>
          <p className="text-xs text-slate-600">{config.surprising_day_note}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="py-2 px-3">Item</th>
                  <th className="py-2 px-3">Weather</th>
                  <th className="py-2 px-3 text-right">Prepared</th>
                  <th className="py-2 px-3 text-right">Sold</th>
                  <th className="py-2 px-3 text-right">Leftover</th>
                  <th className="py-2 px-3 text-right">Est. Demand</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {surprisingRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 px-3 font-medium text-slate-900">{r.item_name}</td>
                    <td className="py-2 px-3 text-slate-600">{r.weather}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{r.units_prepared}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{r.units_sold}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{r.leftover_units}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-semibold text-sky-700">
                      {Math.round(r.unconstrained_demand_est)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NFR-03 Unusual Closure Day Correction */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarX className="w-4 h-4 text-amber-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Unusual Closure / Partial Service Day Correction (NFR-03)
          </h3>
        </div>
        <form onSubmit={handleLogClosure} className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs items-end">
          <label className="block">
            <span className="font-medium text-slate-700">Service Date</span>
            <input
              type="date"
              required
              value={closureForm.service_date}
              onChange={(e) => setClosureForm({ ...closureForm, service_date: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Correction Type</span>
            <select
              value={closureForm.correction_type}
              onChange={(e) => setClosureForm({ ...closureForm, correction_type: e.target.value })}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="Unexpected Canteen Closure">Unexpected Canteen Closure</option>
              <option value="Partial Service">Partial Service</option>
              <option value="College Holiday">College Holiday</option>
              <option value="Unusual Operating Hours">Unusual Operating Hours</option>
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="font-medium text-slate-700">Audit Reason</span>
            <div className="mt-1 flex gap-2">
              <input
                required
                placeholder="e.g., Campus electrical shutdown during lunch slot"
                value={closureForm.reason}
                onChange={(e) => setClosureForm({ ...closureForm, reason: e.target.value })}
                className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                Flag Day
              </button>
            </div>
          </label>
        </form>

        <div className="space-y-2 text-xs pt-2">
          {closures.map((c) => (
            <div
              key={c.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2 border-t border-slate-100"
            >
              <div>
                <span className="font-mono-tabular font-semibold text-slate-900 mr-2">
                  {c.service_date}
                </span>
                <span className="font-medium text-amber-800 mr-2">{c.correction_type}:</span>
                <span className="text-slate-600">{c.reason}</span>
              </div>
              <div className="text-slate-400 font-mono-tabular whitespace-nowrap">
                {c.affected_records_count} rows excluded from baseline · {c.actor}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
