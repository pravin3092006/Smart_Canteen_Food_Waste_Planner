import React, { useEffect, useState } from 'react';
import { Play, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type { AcceptanceTestResult, CanteenEvent, MenuItem } from '../../shared/types';

export const AcceptanceTestsPage: React.FC = () => {
  const [tests, setTests] = useState<AcceptanceTestResult[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [events, setEvents] = useState<CanteenEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningCode, setRunningCode] = useState<string | null>(null);
  const [error, setError] = useState('');

  const [at01Item, setAt01Item] = useState('ITM-05');
  const [at02Event, setAt02Event] = useState<number>(4);
  const [at03Item, setAt03Item] = useState('ITM-05');
  const [at03Penalty, setAt03Penalty] = useState(90);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [tRes, mRes, eRes] = await Promise.all([
        apiGet<AcceptanceTestResult[]>('/api/acceptance-tests'),
        apiGet<MenuItem[]>('/api/menu'),
        apiGet<CanteenEvent[]>('/api/events'),
      ]);
      setTests(tRes);
      setItems(mRes);
      setEvents(eRes);
      const planned = eRes.find((e) => e.status === 'PLANNED') ?? eRes[eRes.length - 1];
      if (planned) setAt02Event(planned.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const runTest = async (code: 'AT-01' | 'AT-02' | 'AT-03') => {
    setRunningCode(code);
    setError('');
    try {
      const payload =
        code === 'AT-01'
          ? { test_code: code, itemId: at01Item }
          : code === 'AT-02'
          ? { test_code: code, eventId: at02Event }
          : { test_code: code, itemId: at03Item, customShortagePenalty: at03Penalty };

      await apiSend<AcceptanceTestResult>('/api/acceptance-tests/run', 'POST', payload);
      const updated = await apiGet<AcceptanceTestResult[]>('/api/acceptance-tests');
      setTests(updated);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRunningCode(null);
    }
  };

  const renderEvidence = (t: AcceptanceTestResult) => {
    try {
      const parsed = JSON.parse(t.actual_result_json || '{}');
      if (!parsed || Object.keys(parsed).length === 0) return null;

      if (t.test_code === 'AT-01') {
        return (
          <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
              <div>
                <div className="text-slate-500">Stock-Out Date</div>
                <div className="font-semibold text-slate-900">
                  {parsed.service_date} ({parsed.meal_slot})
                </div>
              </div>
              <div>
                <div className="text-slate-500">Prepared / Observed</div>
                <div className="font-semibold text-red-700">
                  {parsed.units_prepared} / {parsed.observed_sales} (Leftover: {parsed.leftover_units})
                </div>
              </div>
              <div>
                <div className="text-slate-500">Censored Indicator</div>
                <div className="font-semibold text-amber-700">
                  {parsed.is_censored ? 'YES (Right-Censored)' : 'NO'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Unconstrained Est.</div>
                <div className="font-semibold text-sky-700">
                  {parsed.estimated_unconstrained_demand} units (Band:{' '}
                  {parsed.uncertainty_band?.join('–')})
                </div>
              </div>
            </div>
            <p className="text-slate-700">{parsed.explanation}</p>
          </div>
        );
      }

      if (t.test_code === 'AT-02') {
        return (
          <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-3">
            <div className="text-slate-700">
              Event tested: <strong>{parsed.event_name}</strong> ({parsed.event_date}, multiplier ×
              {parsed.demand_multiplier})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-1.5 pr-3">Item</th>
                    <th className="py-1.5 px-3 text-right">Forecast (With Event)</th>
                    <th className="py-1.5 px-3 text-right">Forecast (Cancelled)</th>
                    <th className="py-1.5 px-3 text-right">Prep (With Event)</th>
                    <th className="py-1.5 px-3 text-right">Prep (Cancelled)</th>
                    <th className="py-1.5 pl-3 text-right">Qty Delta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70">
                  {(parsed.comparisons || []).map((c: Record<string, string | number>) => (
                    <tr key={String(c.item_id)}>
                      <td className="py-1.5 pr-3 font-medium text-slate-900">{c.item_name}</td>
                      <td className="py-1.5 px-3 text-right font-mono-tabular">{c.forecast_with_event}</td>
                      <td className="py-1.5 px-3 text-right font-mono-tabular text-sky-700">
                        {c.forecast_without_event}
                      </td>
                      <td className="py-1.5 px-3 text-right font-mono-tabular">{c.prep_with_event}</td>
                      <td className="py-1.5 px-3 text-right font-mono-tabular font-semibold">
                        {c.prep_without_event}
                      </td>
                      <td className="py-1.5 pl-3 text-right font-mono-tabular text-amber-700 font-semibold">
                        {c.delta_qty}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-slate-700">{parsed.explanation}</p>
          </div>
        );
      }

      if (t.test_code === 'AT-03') {
        return (
          <div className="mt-3 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
              <div>
                <div className="text-slate-500">Item &amp; Penalty Shift</div>
                <div className="font-semibold text-slate-900">
                  ₹{parsed.original_penalty} → ₹{parsed.modified_penalty}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Recommended Qty</div>
                <div className="font-semibold text-sky-700">
                  {parsed.before?.recommended_qty} → {parsed.after?.recommended_qty} (Cap:{' '}
                  {parsed.shelf_life_cap})
                </div>
              </div>
              <div>
                <div className="text-slate-500">Stock-Out Risk</div>
                <div className="font-semibold text-emerald-700">
                  {parsed.before?.stock_out_risk}% → {parsed.after?.stock_out_risk}%
                </div>
              </div>
              <div>
                <div className="text-slate-500">Waste Cost Trade-off</div>
                <div className="font-semibold text-amber-700">
                  ₹{parsed.before?.expected_waste_cost} → ₹{parsed.after?.expected_waste_cost}
                </div>
              </div>
            </div>
            <p className="text-slate-700">{parsed.explanation}</p>
          </div>
        );
      }
    } catch {
      return null;
    }
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            SRS Acceptance Tests (AT-01, AT-02, AT-03) &amp; Checkpoints
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Execute repeatable live validation against your SQLite dataset and persist evidence
            logs for project review.
          </p>
        </div>
        <button
          onClick={async () => {
            await runTest('AT-01');
            await runTest('AT-02');
            await runTest('AT-03');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg self-start whitespace-nowrap"
        >
          <Play className="w-3.5 h-3.5" />
          <span>Run All Acceptance Tests</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 text-xs text-slate-500">Loading acceptance tests...</div>
      ) : (
        <div className="space-y-4">
          {tests.map((t) => (
            <div key={t.test_code} className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-tabular text-xs font-semibold text-sky-700">
                      {t.test_code}
                    </span>
                    <h3 className="text-base font-semibold text-slate-900">{t.title}</h3>
                    {t.status === 'PASSED' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" /> PASSED
                      </span>
                    ) : t.status === 'FAILED' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                        <XCircle className="w-4 h-4" /> FAILED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock className="w-4 h-4" /> NOT RUN
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    <strong>Condition:</strong> {t.input_condition} · <strong>Expected:</strong>{' '}
                    {t.expected_evidence}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-400">
                    Last executed: {t.executed_at}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
                  {t.test_code === 'AT-01' && (
                    <select
                      value={at01Item}
                      onChange={(e) => setAt01Item(e.target.value)}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {items.map((m) => (
                        <option key={m.item_id} value={m.item_id}>
                          {m.item_name}
                        </option>
                      ))}
                    </select>
                  )}
                  {t.test_code === 'AT-02' && (
                    <select
                      value={at02Event}
                      onChange={(e) => setAt02Event(Number(e.target.value))}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    >
                      {events.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          {ev.event_name} ({ev.event_date})
                        </option>
                      ))}
                    </select>
                  )}
                  {t.test_code === 'AT-03' && (
                    <>
                      <select
                        value={at03Item}
                        onChange={(e) => setAt03Item(e.target.value)}
                        className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                      >
                        {items.map((m) => (
                          <option key={m.item_id} value={m.item_id}>
                            {m.item_name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        value={at03Penalty}
                        onChange={(e) => setAt03Penalty(Number(e.target.value))}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-lg"
                        title="Mentor shortage penalty (₹)"
                      />
                    </>
                  )}
                  <button
                    onClick={() => runTest(t.test_code)}
                    disabled={runningCode === t.test_code}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{runningCode === t.test_code ? 'Running...' : 'Run Test'}</span>
                  </button>
                </div>
              </div>

              {renderEvidence(t)}
            </div>
          ))}
        </div>
      )}

      {/* Mentor Checkpoints CP-1 to CP-5 */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">
          ML-05 Mentor Checkpoints &amp; Evidence Mapping
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
          {[
            { cp: 'CP-1', desc: 'Verify inventory reconciliation (FR-01) and identify censored days (FR-03).' },
            { cp: 'CP-2', desc: 'Approve event calendar and prohibit fabricated observed sales on cancelled events.' },
            { cp: 'CP-3', desc: 'Check baseline metrics, forecast intervals, and by-item holdout errors.' },
            { cp: 'CP-4', desc: 'Defend waste vs stock-out penalty choices and Newsvendor trade-offs.' },
            { cp: 'CP-5', desc: 'Vary perishability or penalty live during simulator / AT-03 demonstration.' },
          ].map((c) => (
            <div key={c.cp} className="border border-slate-200 rounded-lg p-3.5 space-y-1">
              <div className="font-mono-tabular font-semibold text-sky-700">{c.cp}</div>
              <p className="text-slate-600 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
