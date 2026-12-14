import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { Filter, RotateCcw, AlertTriangle } from 'lucide-react';
import { apiGet } from '../lib/api';
import type { DashboardSummary, MenuItem } from '../../shared/types';

const LINE_COLORS = ['#0284c7', '#16a34a', '#d97706', '#dc2626'];

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [itemId, setItemId] = useState('ALL');
  const [mealSlot, setMealSlot] = useState('ALL');
  const [dayType, setDayType] = useState('ALL');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (itemId !== 'ALL') params.set('itemId', itemId);
      if (mealSlot !== 'ALL') params.set('mealSlot', mealSlot);
      if (dayType !== 'ALL') params.set('dayType', dayType);
      const [summary, menu] = await Promise.all([
        apiGet<DashboardSummary>(`/api/dashboard?${params.toString()}`),
        apiGet<MenuItem[]>('/api/menu'),
      ]);
      setData(summary);
      setMenuItems(menu);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [startDate, endDate, itemId, mealSlot, dayType]);

  const resetFilters = () => {
    setStartDate('');
    setEndDate('');
    setItemId('ALL');
    setMealSlot('ALL');
    setDayType('ALL');
  };

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-red-700 text-sm">
        Failed to load dashboard analytics: {error}
      </div>
    );
  }

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              Canteen Demand &amp; Food Waste Overview
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Calculated live from SQLite · {k?.synthetic_count ?? 0} synthetic records ·{' '}
              {k?.observed_count ?? 0} observed spot-count records
              {k && k.reconciliation_errors > 0 ? (
                <span className="text-amber-700 font-medium">
                  {' '}
                  · {k.reconciliation_errors} FR-01 reconciliation warning(s)
                </span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Filter className="w-3.5 h-3.5" />
              <span>Filters:</span>
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Start date filter"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date filter"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            />
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              aria-label="Menu item filter"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Menu Items</option>
              {menuItems.map((m) => (
                <option key={m.item_id} value={m.item_id}>
                  {m.item_name}
                </option>
              ))}
            </select>
            <select
              value={mealSlot}
              onChange={(e) => setMealSlot(e.target.value)}
              aria-label="Meal slot filter"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Slots</option>
              <option value="Breakfast">Breakfast</option>
              <option value="Lunch">Lunch</option>
              <option value="Snacks">Snacks</option>
            </select>
            <select
              value={dayType}
              onChange={(e) => setDayType(e.target.value)}
              aria-label="Day type filter"
              className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="ALL">All Day Types</option>
              <option value="Weekday">Weekday</option>
              <option value="Weekend">Weekend</option>
              <option value="Exam">Exam</option>
              <option value="Event">Event</option>
              <option value="Holiday">Holiday</option>
            </select>
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Food Prepared"
          value={loading ? '...' : k?.total_prepared.toLocaleString() ?? '0'}
          sub="Units across selected filter"
        />
        <KpiCard
          label="Total Food Sold"
          value={loading ? '...' : k?.total_sold.toLocaleString() ?? '0'}
          sub="Observed completed sales"
          tone="positive"
        />
        <KpiCard
          label="Total Leftover Food"
          value={loading ? '...' : k?.total_leftover.toLocaleString() ?? '0'}
          sub="Unsold perishable surplus"
          tone="warning"
        />
        <KpiCard
          label="Food Waste Percentage"
          value={loading ? '...' : `${k?.waste_percentage ?? 0}%`}
          sub="Leftover / Total prepared"
          tone={(k?.waste_percentage ?? 0) > 12 ? 'warning' : 'positive'}
        />
        <KpiCard
          label="Estimated Waste Cost"
          value={loading ? '...' : `₹${(k?.estimated_waste_cost ?? 0).toLocaleString()}`}
          sub="Leftover units × Unit cost"
          tone="warning"
        />
        <KpiCard
          label="Estimated Lost-Sales Cost"
          value={loading ? '...' : `₹${(k?.estimated_lost_sales_cost ?? 0).toLocaleString()}`}
          sub="Censored unmet demand + penalty"
          tone="danger"
        />
        <KpiCard
          label="Forecast Accuracy (100 - WAPE)"
          value={loading ? '...' : `${k?.forecast_accuracy ?? 0}%`}
          sub="Random Forest chronological holdout"
          tone="accent"
        />
        <KpiCard
          label="Stock-Out Events"
          value={loading ? '...' : String(k?.stock_out_events ?? 0)}
          sub={`${k?.censored_observations ?? 0} right-censored observations`}
          tone={(k?.stock_out_events ?? 0) > 0 ? 'danger' : 'positive'}
        />
      </div>

      {k && k.reconciliation_errors > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-5 py-3.5 flex items-center gap-3 text-sm text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            <strong>FR-01 Alert:</strong> {k.reconciliation_errors} historical record(s) have a
            Prepared = Sold + Leftover + Other Disposal reconciliation mismatch. Review and correct
            them in <strong>Historical Data</strong> without altering raw snapshots.
          </span>
        </div>
      )}

      {/* 6 Interactive Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Chart 1: Daily Prepared vs Sold vs Leftover */}
        <ChartCard
          title="Daily Prepared vs Sold vs Leftover"
          subtitle="Daily aggregate units across selected menu items and meal slots"
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.daily_series ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="service_date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="prepared" name="Prepared" fill="#0284c7" radius={[3, 3, 0, 0]} />
              <Bar dataKey="sold" name="Sold" fill="#16a34a" radius={[3, 3, 0, 0]} />
              <Bar dataKey="leftover" name="Leftover" fill="#d97706" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Chart 2: Food Waste Trend */}
        <ChartCard
          title="Food Waste Percentage Trend"
          subtitle="Daily leftover percentage relative to total prepared units"
        >
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data?.daily_series ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="service_date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} unit="%" />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="waste_pct"
                name="Waste %"
                stroke="#d97706"
                fill="#fef3c7"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Chart 3: Item-wise Waste Comparison */}
        <ChartCard
          title="Item-Wise Waste vs Stock-Outs"
          subtitle="Total leftover units and waste cost by menu item"
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.item_waste ?? []} layout="vertical" margin={{ left: 30 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis dataKey="item_name" type="category" width={120} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="leftover" name="Leftover Units" fill="#d97706" radius={[0, 3, 3, 0]} />
              <Bar dataKey="stock_outs" name="Stock-Out Days" fill="#dc2626" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Chart 4: Demand Trend by Menu Item */}
        <ChartCard
          title="Demand Trend by Key Menu Items"
          subtitle="Unconstrained demand trajectory across top 4 tracked items"
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data?.item_demand_trend ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="service_date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {(data?.tracked_items ?? []).map((ti, idx) => (
                <Line
                  key={ti.item_id}
                  type="monotone"
                  dataKey={ti.item_name}
                  stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                  strokeWidth={2}
                  dot={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Chart 5: Waste Cost by Food Category */}
        <ChartCard
          title="Waste Cost vs Lost-Sales Cost by Category"
          subtitle="Economic trade-off across menu categories (₹)"
        >
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.category_waste_cost ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="waste_cost" name="Waste Cost (₹)" fill="#d97706" radius={[3, 3, 0, 0]} />
              <Bar dataKey="lost_sales_cost" name="Lost-Sales Cost (₹)" fill="#dc2626" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Chart 6: Actual Demand vs Predicted Demand */}
        <ChartCard
          title="Actual Unconstrained Demand vs Predicted Demand"
          subtitle="Chronological aggregate demand comparison"
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data?.daily_series ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="service_date" tick={{ fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="actual_demand"
                name="Actual Demand (Censor-Adjusted)"
                stroke="#0f172a"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="predicted_demand"
                name="Predicted Demand"
                stroke="#0284c7"
                strokeWidth={2}
                strokeDasharray="4 4"
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'danger' | 'accent';
}> = ({ label, value, sub, tone = 'neutral' }) => {
  const toneClass =
    tone === 'positive'
      ? 'text-emerald-700'
      : tone === 'warning'
      ? 'text-amber-700'
      : tone === 'danger'
      ? 'text-red-700'
      : tone === 'accent'
      ? 'text-sky-700'
      : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className={`mt-2 text-2xl font-semibold tabular-nums ${toneClass}`}>{value}</div>
      <div className="mt-1 text-xs text-slate-500">{sub}</div>
    </div>
  );
};

const ChartCard: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div className="bg-white border border-slate-200 rounded-xl p-5">
    <div className="mb-4">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
    </div>
    {children}
  </div>
);
