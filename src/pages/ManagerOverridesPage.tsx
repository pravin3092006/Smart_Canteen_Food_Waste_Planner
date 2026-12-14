import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, Save } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { ManagerOverride, PrepRecommendation } from '../../shared/types';

export const ManagerOverridesPage: React.FC = () => {
  const [recs, setRecs] = useState<PrepRecommendation[]>([]);
  const [overrides, setOverrides] = useState<ManagerOverride[]>([]);
  const [draftQty, setDraftQty] = useState<Record<string, number>>({});
  const [draftReason, setDraftReason] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [recRes, ovRes] = await Promise.all([
        apiGet<{ targetDate: string; recommendations: PrepRecommendation[] }>('/api/recommendations'),
        apiGet<ManagerOverride[]>('/api/overrides'),
      ]);
      setRecs(recRes.recommendations);
      setOverrides(ovRes);
      const qInit: Record<string, number> = {};
      recRes.recommendations.forEach((r) => {
        qInit[r.item_id] = r.recommended_qty;
      });
      setDraftQty(qInit);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const estimateCostsForQty = (r: PrepRecommendation, qty: number) => {
    const diff = qty - r.expected_demand;
    const estLeftover = Math.max(0, diff + r.expected_leftover * 0.5);
    const estShortage = Math.max(0, r.expected_demand - qty);
    const wasteCost = Number((estLeftover * r.unit_cost).toFixed(2));
    const shortageCost = Number(
      (estShortage * (Math.max(0, r.selling_price - r.unit_cost) + r.shortage_penalty)).toFixed(2)
    );
    const delta = Number((wasteCost + shortageCost - r.total_expected_cost).toFixed(2));
    return { wasteCost, shortageCost, delta };
  };

  const handleSave = async (r: PrepRecommendation, acceptModel = false) => {
    const qty = acceptModel ? r.recommended_qty : draftQty[r.item_id] ?? r.recommended_qty;
    const reason =
      acceptModel && !(draftReason[r.item_id] || '').trim()
        ? 'Accepted model recommendation within shelf-life bounds.'
        : (draftReason[r.item_id] || '').trim();

    if (!reason) {
      setError(`Please enter an explanation before saving override for ${r.item_name}.`);
      return;
    }

    setSavingId(r.item_id);
    setError('');
    try {
      const costs = estimateCostsForQty(r, qty);
      await apiSend('/api/overrides', 'POST', {
        target_date: r.target_date,
        meal_slot: r.meal_slot,
        item_id: r.item_id,
        recommended_qty: r.recommended_qty,
        lower_estimate: r.lower_demand,
        upper_estimate: r.upper_demand,
        manager_qty: qty,
        reason,
        expected_waste_cost: costs.wasteCost,
        expected_shortage_cost: costs.shortageCost,
        cost_impact: costs.delta,
      });
      setDraftReason((prev) => ({ ...prev, [r.item_id]: '' }));
      await loadData();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Manager Decision &amp; Override Workbench (FR-05)
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Review model recommendations alongside prediction intervals, adjust quantities when local
          campus context requires it, and persist audit-logged explanations.
        </p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Item &amp; Interval</th>
                <th className="py-3 px-4 text-right">Model Rec</th>
                <th className="py-3 px-4">Manager Selected Qty</th>
                <th className="py-3 px-4 text-right">Est. Waste / Shortage</th>
                <th className="py-3 px-4">Override Reason</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {recs.map((r) => {
                const qty = draftQty[r.item_id] ?? r.recommended_qty;
                const c = estimateCostsForQty(r, qty);
                return (
                  <tr key={r.item_id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 text-sm">{r.item_name}</div>
                      <div className="text-slate-500 font-mono-tabular">
                        Interval: [{r.lower_demand}, {r.upper_demand}] · Cap: {r.shelf_life_cap}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-700 text-sm">
                      {r.recommended_qty}
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQty((p) => ({ ...p, [r.item_id]: Math.max(0, qty - 5) }))
                          }
                          className="p-1.5 border border-slate-200 rounded hover:bg-slate-100"
                          title="Decrease by 5"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="0"
                          value={qty}
                          onChange={(e) =>
                            setDraftQty((p) => ({ ...p, [r.item_id]: Number(e.target.value) }))
                          }
                          className="w-16 px-2 py-1 text-center font-mono-tabular border border-slate-200 rounded"
                        />
                        <button
                          type="button"
                          onClick={() => setDraftQty((p) => ({ ...p, [r.item_id]: qty + 5 }))}
                          className="p-1.5 border border-slate-200 rounded hover:bg-slate-100"
                          title="Increase by 5"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular">
                      <div>₹{c.wasteCost.toFixed(0)} / ₹{c.shortageCost.toFixed(0)}</div>
                      <div className={c.delta > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                        {c.delta >= 0 ? `+₹${c.delta}` : `-₹${Math.abs(c.delta)}`} vs model
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        placeholder="Enter manager rationale..."
                        value={draftReason[r.item_id] || ''}
                        onChange={(e) =>
                          setDraftReason((p) => ({ ...p, [r.item_id]: e.target.value }))
                        }
                        className="w-full min-w-[190px] px-2.5 py-1.5 border border-slate-200 rounded-lg"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleSave(r, true)}
                          disabled={savingId === r.item_id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md font-medium whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Accept</span>
                        </button>
                        <button
                          onClick={() => handleSave(r, false)}
                          disabled={savingId === r.item_id}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-white bg-sky-600 hover:bg-sky-700 rounded-md font-medium whitespace-nowrap"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>Save Override</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Override History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Persisted Override Audit Log (Model vs Manager Comparison)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="py-3 px-4">Date &amp; Time</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4 text-right">Model Rec</th>
                <th className="py-3 px-4 text-right">Manager Qty</th>
                <th className="py-3 px-4 text-right">Delta</th>
                <th className="py-3 px-4 text-right">Cost Impact</th>
                <th className="py-3 px-4">Manager Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overrides.map((o) => {
                const diff = o.manager_qty - o.recommended_qty;
                return (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-500">
                      {o.target_date} · {o.created_at}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {o.item_name || o.item_id}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular">{o.recommended_qty}</td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular font-semibold text-sky-700">
                      {o.manager_qty}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular">
                      {diff >= 0 ? `+${diff}` : diff}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular">
                      {o.cost_impact >= 0 ? `+₹${o.cost_impact}` : `-₹${Math.abs(o.cost_impact)}`}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{o.reason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
