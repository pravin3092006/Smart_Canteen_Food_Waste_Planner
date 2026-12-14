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
import { AlertOctagon } from 'lucide-react';
import { apiGet } from '../lib/api';
import type { DailyRecord, ModelMetricsSummary } from '../../shared/types';

interface WasteAnalyticsResponse {
  censoredRecords: DailyRecord[];
  censoringComparison: {
    withCensoring?: ModelMetricsSummary;
    withoutCensoring?: ModelMetricsSummary;
  };
  itemSummary: Array<{
    item_id: string;
    item_name: string;
    category: string;
    perishability_level: string;
    prepared: number;
    sold: number;
    leftover: number;
    censored_days: number;
    est_unmet_units: number;
    waste_cost: number;
    lost_sales_cost: number;
  }>;
}

export const WasteAnalyticsPage: React.FC = () => {
  const [data, setData] = useState<WasteAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<WasteAnalyticsResponse>('/api/waste-analytics')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-xs text-slate-500">Loading stock-out censoring analytics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Waste Analytics &amp; Stock-Out Censoring (FR-03)
        </h2>
        <p className="text-xs text-slate-600 mt-1 max-w-4xl">
          When an item sells out completely (Prepared = Sold, Leftover = 0), observed sales are{' '}
          <strong>right-censored</strong>—customer demand may have exceeded prepared quantity.
          Treating censored sales as complete demand biases forecasts downward and causes recurring
          shortages on high-demand items.
        </p>
      </div>

      {/* Censoring Impact Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Censored Stock-Out Observations</div>
          <div className="mt-1 text-2xl font-semibold text-red-700 tabular-nums">
            {data?.censoredRecords.length ?? 0}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Records where Leftover = 0 &amp; Sold ≥ Prepared
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Naive Sales-Only Forecast WAPE</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            {data?.censoringComparison.withoutCensoring?.wape ?? 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Downward-biased by truncated stock-out observations
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Censor-Adjusted Forecast WAPE</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {data?.censoringComparison.withCensoring?.wape ?? 0}%
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Trained on Tobit-adjusted unconstrained demand
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-4">
          Item-Wise Waste Cost vs Lost-Sales Cost (₹)
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={data?.itemSummary ?? []}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="item_name" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={55} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="waste_cost" name="Waste Cost (₹)" fill="#d97706" radius={[3, 3, 0, 0]} />
            <Bar dataKey="lost_sales_cost" name="Lost-Sales Cost (₹)" fill="#dc2626" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Stock-Out Censoring Analysis Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <AlertOctagon className="w-4 h-4 text-red-600" />
          <h3 className="text-base font-semibold text-slate-900">
            Censored Stock-Out Observations (Observed Sales vs Estimated Unconstrained Demand)
          </h3>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-3 px-4">Service Date</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Slot / Day</th>
                <th className="py-3 px-4 text-right">Prepared</th>
                <th className="py-3 px-4 text-right">Observed Sales</th>
                <th className="py-3 px-4 text-right">Leftover</th>
                <th className="py-3 px-4 text-right">Est. Unconstrained Demand</th>
                <th className="py-3 px-4 text-right">Unmet Demand</th>
                <th className="py-3 px-4">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {(data?.censoredRecords ?? []).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono-tabular">{r.service_date}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{r.item_name}</td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {r.meal_slot} · {r.day_type}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular">{r.units_prepared}</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-red-700 font-semibold">
                    {r.units_sold} (Sold Out)
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular">0</td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-sky-700 font-semibold">
                    {Math.round(r.unconstrained_demand_est)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular text-amber-700">
                    +{Math.max(0, Math.round(r.unconstrained_demand_est - r.units_sold))}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500">{r.data_source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
