import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Play, Info } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { PerishabilityLevel, SimulationRunResponse } from '../../shared/types';

interface SavedSimulationRow {
  id: number;
  scenario_name: string;
  policy_name: string;
  total_expected_cost: number;
  waste_percentage: number;
  stock_out_frequency: number;
  created_at: string;
}

export const ScenarioSimulatorPage: React.FC = () => {
  const [scenarioName, setScenarioName] = useState('Balanced Canteen Policy Review');
  const [unitCostMult, setUnitCostMult] = useState(1.0);
  const [penaltyMult, setPenaltyMult] = useState(1.0);
  const [perishability, setPerishability] = useState<PerishabilityLevel>('HIGH');
  const [demandVariation, setDemandVariation] = useState(0);
  const [eventCondition, setEventCondition] = useState<'ACTUAL' | 'WITH_EVENT' | 'NO_EVENT'>('ACTUAL');

  const [result, setResult] = useState<SimulationRunResponse | null>(null);
  const [history, setHistory] = useState<SavedSimulationRow[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const runSimulation = async (saveRun: boolean) => {
    setRunning(true);
    setError('');
    try {
      const sim = await apiSend<SimulationRunResponse>('/api/simulations/run', 'POST', {
        scenarioName,
        unitCostMultiplier: unitCostMult,
        shortagePenaltyMultiplier: penaltyMult,
        perishabilityAssumption: perishability,
        demandVariationPct: demandVariation,
        eventCondition,
        saveRun,
      });
      setResult(sim);
      const hist = await apiGet<SavedSimulationRow[]>('/api/simulations');
      setHistory(hist);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    runSimulation(false);
  }, []);

  const currentCost = result?.policies.find((p) => p.policy_name === 'Current Practice')?.total_expected_cost ?? 0;
  const optCost = result?.policies.find((p) => p.policy_name === 'Optimized Forecast')?.total_expected_cost ?? 0;
  const savings = currentCost - optCost;

  return (
    <div className="space-y-6">
      {/* Parameter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Three-Policy Scenario Simulator (FR-04)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Compare Current Practice, Baseline Forecast, and Optimized Forecast under configurable
              cost, shortage penalty, perishability, and event conditions.
            </p>
          </div>
          <button
            onClick={() => runSimulation(true)}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg disabled:opacity-50 whitespace-nowrap self-start"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{running ? 'Running...' : 'Run & Save Simulation'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <label className="block">
            <span className="font-medium text-slate-700">Scenario Name</span>
            <input
              value={scenarioName}
              onChange={(e) => setScenarioName(e.target.value)}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">
              Unit Cost Multiplier ({unitCostMult.toFixed(2)}×)
            </span>
            <input
              type="range"
              min="0.6"
              max="1.6"
              step="0.05"
              value={unitCostMult}
              onChange={(e) => setUnitCostMult(Number(e.target.value))}
              className="mt-2 w-full accent-sky-600"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">
              Shortage Penalty Multiplier ({penaltyMult.toFixed(2)}×)
            </span>
            <input
              type="range"
              min="0.5"
              max="3.0"
              step="0.1"
              value={penaltyMult}
              onChange={(e) => setPenaltyMult(Number(e.target.value))}
              className="mt-2 w-full accent-sky-600"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Perishability Assumption</span>
            <select
              value={perishability}
              onChange={(e) => setPerishability(e.target.value as PerishabilityLevel)}
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="HIGH">HIGH (Strict batch cap)</option>
              <option value="MEDIUM">MEDIUM (Moderate shelf-life)</option>
              <option value="LOW">LOW (Extended shelf-life)</option>
            </select>
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">
              Demand Variation Shock ({demandVariation > 0 ? `+${demandVariation}` : demandVariation}%)
            </span>
            <input
              type="range"
              min="-30"
              max="40"
              step="5"
              value={demandVariation}
              onChange={(e) => setDemandVariation(Number(e.target.value))}
              className="mt-2 w-full accent-sky-600"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700">Event Condition</span>
            <select
              value={eventCondition}
              onChange={(e) =>
                setEventCondition(e.target.value as 'ACTUAL' | 'WITH_EVENT' | 'NO_EVENT')
              }
              className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ACTUAL">Actual Historical Event Flags</option>
              <option value="WITH_EVENT">Simulate Campus Event Active (+25%)</option>
              <option value="NO_EVENT">Simulate Event Cancelled (-20%)</option>
            </select>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => runSimulation(false)}
            className="px-4 py-2 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-lg"
          >
            Preview Updated Trade-Off
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Policy Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Policy Comparison ({result?.horizon_days ?? 0}-Day Holdout Window)
            </h3>
            <p className="text-xs text-slate-500">
              Total Expected Cost = Waste Cost + Lost-Sales Cost · Safety violations must remain 0.
            </p>
          </div>
          <div className="text-sm font-semibold tabular-nums text-emerald-700">
            Estimated Net Savings vs Current: ₹{savings.toFixed(2)}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Policy</th>
                <th className="py-3 px-4 text-right">Prepared</th>
                <th className="py-3 px-4 text-right">Est. Sales</th>
                <th className="py-3 px-4 text-right">Leftover</th>
                <th className="py-3 px-4 text-right">Waste %</th>
                <th className="py-3 px-4 text-right">Stock-Out Freq</th>
                <th className="py-3 px-4 text-right">Waste Cost</th>
                <th className="py-3 px-4 text-right">Lost-Sales Cost</th>
                <th className="py-3 px-4 text-right">Total Expected Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(result?.policies ?? []).map((p) => (
                <tr key={p.policy_name} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-slate-900">{p.policy_name}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {p.total_prepared.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {p.total_estimated_sales.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-amber-700">
                    {p.total_leftover.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">{p.waste_percentage}%</td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {p.stock_out_frequency}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    ₹{p.total_waste_cost.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    ₹{p.total_lost_sales_cost.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-700">
                    ₹{p.total_expected_cost.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cost Trade-off Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Waste Cost vs Lost-Sales Cost Across Policies (₹)
        </h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={result?.policies ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="policy_name" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="total_waste_cost" name="Waste Cost (₹)" fill="#d97706" radius={[4, 4, 0, 0]} />
            <Bar
              dataKey="total_lost_sales_cost"
              name="Lost-Sales Cost (₹)"
              fill="#dc2626"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* NFR-02 Mandatory Disclosures */}
      {result?.disclosures && (
        <div className="bg-slate-900 text-slate-200 rounded-xl p-5 space-y-2 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Info className="w-4 h-4 text-cyan-400" />
            <span>NFR-02 Savings &amp; Cost Assumption Disclosures</span>
          </div>
          <div>
            <strong className="text-cyan-300">Cost Assumptions:</strong>{' '}
            {result.disclosures.cost_assumptions}
          </div>
          <div>
            <strong className="text-cyan-300">Calculation Method:</strong>{' '}
            {result.disclosures.calculation_method}
          </div>
          <div>
            <strong className="text-cyan-300">Time Horizon &amp; Data Source:</strong>{' '}
            {result.disclosures.time_horizon} · {result.disclosures.data_source}
          </div>
          <div>
            <strong className="text-cyan-300">Limitations:</strong>{' '}
            {result.disclosures.limitations}
          </div>
        </div>
      )}

      {/* Saved Runs */}
      {history.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Saved Simulation Logs (SQLite)
          </h3>
          <div className="overflow-x-auto max-h-56">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 px-3">Scenario</th>
                  <th className="py-2 px-3">Policy</th>
                  <th className="py-2 px-3 text-right">Waste %</th>
                  <th className="py-2 px-3 text-right">Stock-Out %</th>
                  <th className="py-2 px-3 text-right">Total Expected Cost</th>
                  <th className="py-2 px-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.slice(0, 12).map((h) => (
                  <tr key={h.id}>
                    <td className="py-2 px-3 font-medium text-slate-800">{h.scenario_name}</td>
                    <td className="py-2 px-3 text-slate-600">{h.policy_name}</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">{h.waste_percentage}%</td>
                    <td className="py-2 px-3 text-right font-mono-tabular">
                      {h.stock_out_frequency}%
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular font-medium">
                      ₹{h.total_expected_cost.toLocaleString()}
                    </td>
                    <td className="py-2 px-3 text-right font-mono-tabular text-slate-400">
                      {h.created_at}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
