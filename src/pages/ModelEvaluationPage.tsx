import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Plus, X } from 'lucide-react';
import { apiGet, apiSend } from '../lib/api';
import type {
  ErrorExample,
  ExperimentLog,
  ForecastRecord,
  ModelMetricsSummary,
  PerItemErrorRow,
} from '../../shared/types';

interface EvalResponse {
  evalBundle: {
    models: ModelMetricsSummary[];
    holdoutPredictions: ForecastRecord[];
    perItemErrors: PerItemErrorRow[];
    errorExamples: ErrorExample[];
    trainStart: string;
    trainEnd: string;
    testStart: string;
    testEnd: string;
  };
  experiments: ExperimentLog[];
}

export const ModelEvaluationPage: React.FC = () => {
  const [tab, setTab] = useState<'evaluation' | 'journal'>('evaluation');
  const [data, setData] = useState<EvalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showExpModal, setShowExpModal] = useState(false);

  const [expForm, setExpForm] = useState({
    experiment_code: 'EXP-003',
    dataset_version: 'v1.2',
    model_name: 'Random Forest Regressor',
    train_split: '2026-11-09 to 2026-12-02',
    test_split: '2026-12-03 to 2026-12-10',
    mae: 7.9,
    rmse: 10.4,
    wape: 8.7,
    results_summary: '',
    observations: '',
    changes_made: '',
  });

  const loadEval = async () => {
    setLoading(true);
    try {
      const res = await apiGet<EvalResponse>('/api/evaluation');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEval();
  }, []);

  const handleAddExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiSend('/api/experiments', 'POST', expForm);
    setShowExpModal(false);
    await loadEval();
  };

  if (loading || !data) {
    return <div className="p-8 text-xs text-slate-500">Evaluating chronological holdout models...</div>;
  }

  const { evalBundle, experiments } = data;
  const scatterData = evalBundle.holdoutPredictions.map((p) => ({
    actual: p.actual_demand ?? 0,
    predicted: p.predicted_demand,
    label: `${p.item_name} (${p.forecast_date})`,
  }));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Model Evaluation &amp; Experiment Journal
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Reproducible chronological split · Train: {evalBundle.trainStart} to{' '}
            {evalBundle.trainEnd} · Holdout Test: {evalBundle.testStart} to {evalBundle.testEnd}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            onClick={() => setTab('evaluation')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              tab === 'evaluation' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Metrics &amp; Error Analysis
          </button>
          <button
            onClick={() => setTab('journal')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md ${
              tab === 'journal' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
            }`}
          >
            Experiment Journal ({experiments.length})
          </button>
        </div>
      </div>

      {tab === 'evaluation' ? (
        <>
          {/* Model Comparison Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Baseline vs Candidate Model Comparison
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="py-3 px-4">Model Name</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Train Range</th>
                    <th className="py-3 px-4">Test Range</th>
                    <th className="py-3 px-4 text-right">MAE</th>
                    <th className="py-3 px-4 text-right">RMSE</th>
                    <th className="py-3 px-4 text-right">WAPE</th>
                    <th className="py-3 px-4">Reliability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {evalBundle.models.map((m) => (
                    <tr key={m.model_name} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900 text-sm">{m.model_name}</td>
                      <td className="py-3 px-4 text-slate-600">{m.model_type}</td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-500">
                        {m.train_start} → {m.train_end} ({m.train_rows})
                      </td>
                      <td className="py-3 px-4 font-mono-tabular text-slate-500">
                        {m.test_start} → {m.test_end} ({m.test_rows})
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold">{m.mae}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular">{m.rmse}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-semibold text-sky-700">
                        {m.wape}%
                      </td>
                      <td className="py-3 px-4">
                        {m.is_reliable ? (
                          <span className="text-emerald-700 font-medium">Validated</span>
                        ) : (
                          <span className="text-amber-700 font-medium">Provisional</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Scatter Plot */}
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                Holdout Actual vs Predicted Demand (Random Forest)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Each point represents an item-slot observation in the chronological test set.
              </p>
              <ResponsiveContainer width="100%" height={280}>
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" dataKey="actual" name="Actual Demand" tick={{ fontSize: 11 }} />
                  <YAxis type="number" dataKey="predicted" name="Predicted Demand" tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter name="Holdout Predictions" data={scatterData} fill="#0284c7" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            {/* Per-Item Prediction Errors */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h3 className="text-base font-semibold text-slate-900">
                  Per-Item Prediction Error Breakdown
                </h3>
              </div>
              <div className="overflow-x-auto max-h-[320px]">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3">Item</th>
                      <th className="py-2.5 px-3 text-right">Baseline MAE</th>
                      <th className="py-2.5 px-3 text-right">RF MAE</th>
                      <th className="py-2.5 px-3 text-right">RF WAPE</th>
                      <th className="py-2.5 px-3 text-right">Censored</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {evalBundle.perItemErrors.map((row) => (
                      <tr key={row.item_id}>
                        <td className="py-2 px-3 font-medium text-slate-900">{row.item_name}</td>
                        <td className="py-2 px-3 text-right font-mono-tabular text-slate-500">
                          {row.baseline_mae}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular font-semibold text-sky-700">
                          {row.candidate_mae}
                        </td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{row.candidate_wape}%</td>
                        <td className="py-2 px-3 text-right font-mono-tabular">{row.censored_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 3+ Prediction Error Examples */}
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-base font-semibold text-slate-900 mb-3">
              Notable Prediction Error Examples &amp; Diagnostic Explanations
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {evalBundle.errorExamples.slice(0, 6).map((ex, i) => (
                <div key={i} className="border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{ex.item_name}</span>
                    <span className="font-mono-tabular text-slate-500">{ex.service_date}</span>
                  </div>
                  <div className="font-mono-tabular text-slate-700">
                    Actual: <strong>{ex.actual_demand}</strong> · Pred:{' '}
                    <strong>{ex.predicted_demand}</strong> · Error:{' '}
                    <span className="text-red-700 font-semibold">{ex.abs_error} ({ex.pct_error}%)</span>
                  </div>
                  <p className="text-slate-600 leading-relaxed">{ex.explanation}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowExpModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Log New Experiment</span>
            </button>
          </div>
          <div className="space-y-3">
            {experiments.map((exp) => (
              <div key={exp.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    {exp.experiment_code} · {exp.model_name}
                  </div>
                  <div className="font-mono-tabular text-slate-500">
                    {exp.experiment_date} · Dataset {exp.dataset_version} · MAE {exp.mae} · RMSE{' '}
                    {exp.rmse} · WAPE {exp.wape}%
                  </div>
                </div>
                <div className="text-slate-600">
                  <strong>Splits:</strong> Train ({exp.train_split}) / Test ({exp.test_split})
                </div>
                <div className="text-slate-800">
                  <strong>Results:</strong> {exp.results_summary}
                </div>
                <div className="text-slate-600">
                  <strong>Observations:</strong> {exp.observations}
                </div>
                <div className="text-sky-800">
                  <strong>Changes Made:</strong> {exp.changes_made}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showExpModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddExperiment}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Record Experiment Entry</h3>
              <button type="button" onClick={() => setShowExpModal(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label>
                <span className="font-medium">Experiment Code</span>
                <input
                  required
                  value={expForm.experiment_code}
                  onChange={(e) => setExpForm({ ...expForm, experiment_code: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium">Model Name</span>
                <input
                  required
                  value={expForm.model_name}
                  onChange={(e) => setExpForm({ ...expForm, model_name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium">MAE</span>
                <input
                  type="number"
                  step="0.1"
                  value={expForm.mae}
                  onChange={(e) => setExpForm({ ...expForm, mae: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
              <label>
                <span className="font-medium">WAPE (%)</span>
                <input
                  type="number"
                  step="0.1"
                  value={expForm.wape}
                  onChange={(e) => setExpForm({ ...expForm, wape: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </label>
            </div>
            <label className="block">
              <span className="font-medium">Results Summary</span>
              <input
                required
                value={expForm.results_summary}
                onChange={(e) => setExpForm({ ...expForm, results_summary: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="font-medium">Observations</span>
              <input
                value={expForm.observations}
                onChange={(e) => setExpForm({ ...expForm, observations: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <label className="block">
              <span className="font-medium">Changes Made</span>
              <input
                value={expForm.changes_made}
                onChange={(e) => setExpForm({ ...expForm, changes_made: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowExpModal(false)}
                className="px-4 py-2 bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg">
                Save Experiment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
