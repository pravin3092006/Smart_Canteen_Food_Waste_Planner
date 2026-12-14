import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import { apiGet } from '../lib/api';
import type { ForecastRecord, ModelMetricsSummary } from '../../shared/types';

interface ForecastResponse {
  evaluation: {
    models: ModelMetricsSummary[];
    holdoutPredictions: ForecastRecord[];
    trainStart: string;
    trainEnd: string;
    testStart: string;
    testEnd: string;
    totalNonClosureDays: number;
  };
  nextDay: {
    targetDate: string;
    forecasts: ForecastRecord[];
  };
}

const MODELS = [
  'Random Forest Regressor',
  'Ridge Linear Regressor',
  'Day-of-Week Average',
  'Rolling 7-Day Average',
  'Historical Average',
  'Seasonal Baseline',
];

export const DemandForecastPage: React.FC = () => {
  const [selectedModel, setSelectedModel] = useState('Random Forest Regressor');
  const [useCensoring, setUseCensoring] = useState(true);
  const [targetDate, setTargetDate] = useState('2026-12-12');
  const [data, setData] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadForecasts = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        model: selectedModel,
        censoring: String(useCensoring),
        targetDate,
      });
      const res = await apiGet<ForecastResponse>(`/api/forecasts?${params.toString()}`);
      setData(res);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecasts();
  }, [selectedModel, useCensoring, targetDate]);

  const activeMetric = data?.evaluation.models.find((m) => m.model_name === selectedModel);

  // Aggregate holdout actual vs predicted by date for chart
  const holdoutByDate = React.useMemo(() => {
    if (!data) return [];
    const map = new Map<string, { date: string; actual: number; predicted: number }>();
    for (const p of data.evaluation.holdoutPredictions) {
      const entry = map.get(p.forecast_date) ?? { date: p.forecast_date, actual: 0, predicted: 0 };
      entry.actual += p.actual_demand ?? 0;
      entry.predicted += p.predicted_demand;
      map.set(p.forecast_date, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Demand Forecasting Engine (FR-02)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Strict chronological train/test split (no future leakage) · Closure days excluded ·
            Prediction intervals estimated per item.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex items-center gap-2">
            <span className="text-slate-600 font-medium">Model:</span>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-800"
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2">
            <span className="text-slate-600 font-medium">Forecast Date:</span>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white text-slate-800"
            />
          </label>
          <label className="inline-flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={useCensoring}
              onChange={(e) => setUseCensoring(e.target.checked)}
              className="rounded text-sky-600"
            />
            <span className="text-slate-700 font-medium">Stock-out censoring adjustment</span>
          </label>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {activeMetric?.warning && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center gap-3 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{activeMetric.warning}</span>
        </div>
      )}

      {/* Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Active Model</div>
          <div className="mt-1 text-base font-semibold text-slate-900">{selectedModel}</div>
          <div className="mt-1 text-xs text-slate-500">
            Train: {data?.evaluation.trainStart} to {data?.evaluation.trainEnd}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Holdout MAE</div>
          <div className="mt-1 text-2xl font-semibold text-sky-700 tabular-nums">
            {loading ? '...' : activeMetric?.mae ?? 0} units
          </div>
          <div className="mt-1 text-xs text-slate-500">Mean Absolute Error</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Holdout RMSE</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {loading ? '...' : activeMetric?.rmse ?? 0} units
          </div>
          <div className="mt-1 text-xs text-slate-500">Root Mean Squared Error</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">Holdout WAPE</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {loading ? '...' : `${activeMetric?.wape ?? 0}%`}
          </div>
          <div className="mt-1 text-xs text-slate-500">Weighted Abs. Percentage Error</div>
        </div>
      </div>

      {/* Holdout Chart */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900">
          Chronological Holdout: Actual Unconstrained Demand vs Predicted
        </h3>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Test window: {data?.evaluation.testStart} to {data?.evaluation.testEnd} ({data?.evaluation.totalNonClosureDays} non-closure days total)
        </p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={holdoutByDate}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="actual" name="Actual Demand" stroke="#0f172a" strokeWidth={2} />
            <Line type="monotone" dataKey="predicted" name="Predicted Demand" stroke="#0284c7" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Next-Service Forecasts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Item-Level Forecasts for {data?.nextDay.targetDate || targetDate}
            </h3>
            <p className="text-xs text-slate-500">
              Includes 80% prediction interval (Lower – Upper) and event feature flag status.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Meal Slot</th>
                <th className="py-3 px-4 text-right">Lower Estimate</th>
                <th className="py-3 px-4 text-right">Predicted Demand</th>
                <th className="py-3 px-4 text-right">Upper Estimate</th>
                <th className="py-3 px-4">Event Flag</th>
                <th className="py-3 px-4">Model Used</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(data?.nextDay.forecasts ?? []).map((f) => (
                <tr key={f.item_id} className="hover:bg-slate-50">
                  <td className="py-3 px-4">
                    <div className="font-medium text-slate-900">{f.item_name}</div>
                    <div className="text-xs text-slate-500">{f.category} · {f.item_id}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{f.meal_slot}</td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                    {f.lower_estimate}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-700">
                    {f.predicted_demand}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-600">
                    {f.upper_estimate}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    {f.event_applied ? (
                      <span className="text-amber-700 font-medium">Planned Event Uplift</span>
                    ) : (
                      <span className="text-slate-500">Standard Day</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600">{f.model_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
