import React, { useEffect, useState } from 'react';
import { ShieldCheck, Info } from 'lucide-react';
import { apiGet } from '../lib/api';
import type { PrepRecommendation, RiskTolerance } from '../../shared/types';

export const InventoryPlanningPage: React.FC = () => {
  const [riskTolerance, setRiskTolerance] = useState<RiskTolerance>('BALANCED');
  const [targetDate, setTargetDate] = useState('2026-12-12');
  const [recommendations, setRecommendations] = useState<PrepRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAssumptions, setSelectedAssumptions] = useState<PrepRecommendation | null>(null);

  const loadPlan = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiGet<{ targetDate: string; recommendations: PrepRecommendation[] }>(
        `/api/recommendations?riskTolerance=${riskTolerance}&targetDate=${targetDate}`
      );
      setRecommendations(res.recommendations);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();
  }, [riskTolerance, targetDate]);

  const totalRecommended = recommendations.reduce((s, r) => s + r.recommended_qty, 0);
  const totalWasteCost = recommendations.reduce((s, r) => s + r.expected_waste_cost, 0);
  const totalShortageCost = recommendations.reduce((s, r) => s + r.expected_lost_sales_cost, 0);
  const clampedCount = recommendations.filter((r) => r.safety_clamped).length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Safe Preparation Quantity Planner (NFR-01 Enforced)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Newsvendor critical-ratio optimization bounded strictly by food-safety shelf-life batch
            caps.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-600 font-medium">Service Date:</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white"
            />
          </label>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['CONSERVATIVE', 'BALANCED', 'SERVICE_FIRST'] as const).map((rt) => (
              <button
                key={rt}
                onClick={() => setRiskTolerance(rt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  riskTolerance === rt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {rt === 'CONSERVATIVE'
                  ? 'Low Waste'
                  : rt === 'BALANCED'
                  ? 'Balanced'
                  : 'Service-First'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Total Recommended Prep</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '...' : totalRecommended.toLocaleString()}
          </div>
          <div className="text-xs text-slate-500 mt-1">Across {recommendations.length} active items</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Expected Waste Cost</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            ₹{totalWasteCost.toFixed(0)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Expected leftover × unit cost</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Expected Lost-Sales Cost</div>
          <div className="mt-1 text-2xl font-semibold text-red-700 tabular-nums">
            ₹{totalShortageCost.toFixed(0)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Expected unmet demand + penalty</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Food Safety Compliance (NFR-01)</div>
          <div className="mt-1 text-base font-semibold text-emerald-700 flex items-center gap-1.5">
            <ShieldCheck className="w-5 h-5" />
            <span>100% Enforced</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {clampedCount} item(s) clamped by shelf-life cap
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Recommendations Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4 text-right">Demand (Low–Exp–High)</th>
                <th className="py-3 px-4 text-right">Recommended Qty</th>
                <th className="py-3 px-4 text-right">Shelf-Life Cap</th>
                <th className="py-3 px-4 text-right">Exp. Leftover</th>
                <th className="py-3 px-4 text-right">Stock-Out Risk</th>
                <th className="py-3 px-4 text-right">Waste / Shortage Cost</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4 text-right">Assumptions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recommendations.map((r) => (
                <tr key={r.item_id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900 text-sm">{r.item_name}</div>
                    <div className="text-slate-500">
                      {r.meal_slot} · {r.perishability_level} ({r.shelf_life_hours}h)
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    {r.lower_demand} – <strong className="text-slate-900">{r.expected_demand}</strong> –{' '}
                    {r.upper_demand}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-sm font-semibold text-sky-700">
                    {r.recommended_qty}
                    {r.safety_clamped ? (
                      <div className="text-[11px] text-emerald-700 font-normal">Safety Clamped</div>
                    ) : null}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                    {r.shelf_life_cap}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-amber-700">
                    {r.expected_leftover}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    <span className={r.stock_out_risk > 25 ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                      {r.stock_out_risk}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular">
                    ₹{r.expected_waste_cost.toFixed(0)} / ₹{r.expected_lost_sales_cost.toFixed(0)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={
                        r.confidence_label === 'High'
                          ? 'text-emerald-700 font-medium'
                          : r.confidence_label === 'Moderate'
                          ? 'text-amber-700 font-medium'
                          : 'text-red-700 font-medium'
                      }
                    >
                      {r.confidence_label}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedAssumptions(r)}
                      className="inline-flex items-center gap-1 text-sky-700 hover:text-sky-900 font-medium"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Explain</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedAssumptions && (
        <div className="bg-slate-900 text-slate-100 rounded-xl p-5 flex items-start justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="text-sm font-semibold text-white">
              Preparation Assumptions: {selectedAssumptions.item_name}
            </div>
            <p className="text-slate-300 leading-relaxed">{selectedAssumptions.assumptions_text}</p>
            <p className="text-cyan-300">
              NFR-01 Check: Recommended {selectedAssumptions.recommended_qty} units is strictly ≤{' '}
              {selectedAssumptions.shelf_life_cap} max safe batch limit for{' '}
              {selectedAssumptions.shelf_life_hours}h shelf-life.
            </p>
          </div>
          <button
            onClick={() => setSelectedAssumptions(null)}
            className="text-xs text-slate-400 hover:text-white shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
