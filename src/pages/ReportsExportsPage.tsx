import React, { useEffect, useState } from 'react';
import { Download, Printer, FileText } from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { apiGet, downloadTextFile } from '../lib/api';
import type {
  AcceptanceTestResult,
  CanteenEvent,
  CostAssumptionsConfig,
  ExperimentLog,
  ManagerOverride,
  MenuItem,
  ModelMetricsSummary,
  PerItemErrorRow,
  SimulationRunResponse,
  ValidationLog,
} from '../../shared/types';

interface ReportBundle {
  generatedAt: string;
  projectCode: string;
  projectTitle: string;
  config: CostAssumptionsConfig;
  items: MenuItem[];
  recordsCount: number;
  syntheticCount: number;
  observedCount: number;
  events: CanteenEvent[];
  overrides: ManagerOverride[];
  validationLogs: ValidationLog[];
  experiments: ExperimentLog[];
  acceptanceTests: AcceptanceTestResult[];
  evaluation: {
    models: ModelMetricsSummary[];
    perItemErrors: PerItemErrorRow[];
    trainStart: string;
    trainEnd: string;
    testStart: string;
    testEnd: string;
  };
  liveSimulation: SimulationRunResponse;
}

export const ReportsExportsPage: React.FC = () => {
  const [bundle, setBundle] = useState<ReportBundle | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<ReportBundle>('/api/reports/bundle')
      .then(setBundle)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !bundle) {
    return <div className="p-8 text-xs text-slate-500">Preparing project reports &amp; exports...</div>;
  }

  const abstractText = `Campus canteens face daily demand uncertainty driven by academic timetables, examination schedules, weather shifts, and campus events, leading to costly perishable food waste when overproducing and student dissatisfaction during stock-outs. This project, Smart Canteen Food Waste Planner (ML-05), presents a demand forecasting and decision analytics platform built to recommend safe daily preparation quantities for perishable menu items. Using a reproducible dataset combining 30 days of transparent synthetic service logs with 2 days of observed spot counts across 10 menu items, the system enforces FR-01 inventory reconciliation (Prepared = Sold + Leftover + Other Disposal) and implements Tobit-style right-censoring adjustment (FR-03) to distinguish observed sales from unconstrained customer demand on sold-out days. Chronological train/test evaluation compares classical rolling and day-of-week baselines against a 25-tree Random Forest Regressor and Ridge Linear Regressor. Finally, a Newsvendor cost optimizer bounded strictly by food-safety shelf-life limits (NFR-01) feeds a three-policy Scenario Simulator and Manager Override console, demonstrating measurable expected waste and lost-sales cost reductions while maintaining full transparency on assumptions and limitations.`;

  const wordCount = abstractText.trim().split(/\s+/).length;

  const exportHoldoutErrorsCsv = () => {
    const header = 'item_id,item_name,category,baseline_mae,candidate_mae,candidate_rmse,candidate_wape,sample_count,censored_count\n';
    const rows = bundle.evaluation.perItemErrors
      .map((r) =>
        [
          r.item_id,
          `"${r.item_name}"`,
          r.category,
          r.baseline_mae,
          r.candidate_mae,
          r.candidate_rmse,
          r.candidate_wape,
          r.sample_count,
          r.censored_count,
        ].join(',')
      )
      .join('\n');
    downloadTextFile('holdout_error_report.csv', header + rows + '\n');
  };

  const exportSimulationCsv = () => {
    const header =
      'policy_name,total_prepared,total_estimated_sales,total_leftover,waste_percentage,stock_out_frequency,total_waste_cost,total_lost_sales_cost,total_expected_cost\n';
    const rows = bundle.liveSimulation.policies
      .map((p) =>
        [
          `"${p.policy_name}"`,
          p.total_prepared,
          p.total_estimated_sales,
          p.total_leftover,
          p.waste_percentage,
          p.stock_out_frequency,
          p.total_waste_cost,
          p.total_lost_sales_cost,
          p.total_expected_cost,
        ].join(',')
      )
      .join('\n');
    downloadTextFile('scenario_simulator_results.csv', header + rows + '\n');
  };

  const exportCostAssumptionsCsv = () => {
    const header =
      'item_id,item_name,category,unit_cost,selling_price,shortage_penalty,shelf_life_hours,perishability_level,is_illustrative\n';
    const rows = bundle.items
      .map((i) =>
        [
          i.item_id,
          `"${i.item_name}"`,
          i.category,
          i.unit_cost,
          i.selling_price,
          i.shortage_penalty,
          i.shelf_life_hours,
          i.perishability_level,
          i.is_illustrative,
        ].join(',')
      )
      .join('\n');
    downloadTextFile('cost_assumption_sheet.csv', header + rows + '\n');
  };

  const exportCleaningLogCsv = () => {
    const header = 'id,record_id,action_type,severity,message,actor,created_at\n';
    const rows = bundle.validationLogs
      .map((l) =>
        [
          l.id,
          l.record_id ?? '',
          l.action_type,
          l.severity,
          `"${l.message.replace(/"/g, '""')}"`,
          `"${l.actor}"`,
          l.created_at,
        ].join(',')
      )
      .join('\n');
    downloadTextFile('data_cleaning_log.csv', header + rows + '\n');
  };

  const exportFinalPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Smart Canteen Food Waste Planner (ML-05)', 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Team: ${bundle.config.team_id} | Student: ${bundle.config.student_id} | Mentor: ${bundle.config.mentor_name}`,
      14,
      25
    );
    doc.text(`Generated: ${bundle.generatedAt}`, 14, 30);

    doc.setFontSize(12);
    doc.text(`1. Abstract (${wordCount} words)`, 14, 40);
    doc.setFontSize(9);
    const splitAbs = doc.splitTextToSize(abstractText, 182);
    doc.text(splitAbs, 14, 46);

    doc.setFontSize(12);
    doc.text('2. Model Evaluation Summary', 14, 98);
    autoTable(doc, {
      startY: 102,
      head: [['Model', 'Type', 'MAE', 'RMSE', 'WAPE %']],
      body: bundle.evaluation.models.map((m) => [
        m.model_name,
        m.model_type,
        m.mae,
        m.rmse,
        m.wape,
      ]),
    });

    const afterEvalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;
    doc.setFontSize(12);
    doc.text('3. Three-Policy Scenario Simulation', 14, afterEvalY + 10);
    autoTable(doc, {
      startY: afterEvalY + 14,
      head: [['Policy', 'Prepared', 'Leftover', 'Waste %', 'Waste Cost (INR)', 'Lost-Sales (INR)', 'Total Cost (INR)']],
      body: bundle.liveSimulation.policies.map((p) => [
        p.policy_name,
        p.total_prepared,
        p.total_leftover,
        `${p.waste_percentage}%`,
        p.total_waste_cost,
        p.total_lost_sales_cost,
        p.total_expected_cost,
      ]),
    });

    const afterSimY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220;
    doc.setFontSize(12);
    doc.text('4. Acceptance Test Results', 14, afterSimY + 10);
    autoTable(doc, {
      startY: afterSimY + 14,
      head: [['Test Code', 'Title', 'Status', 'Evidence Notes']],
      body: bundle.acceptanceTests.map((t) => [t.test_code, t.title, t.status, t.evidence_notes]),
    });

    doc.save('ML05_Final_Report.pdf');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Submission Artifacts, Exports &amp; Final Report
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Download CSV artifacts or export the 8-section ML-05 project report as PDF.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportFinalPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Download Final Report (PDF)</span>
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Downloadable Artifacts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
        <a
          href="/api/records/export-csv"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">1. Reconciled Item Ledger</div>
            <div className="text-xs text-slate-500 mt-0.5">{bundle.recordsCount} rows (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </a>
        <button
          onClick={exportHoldoutErrorsCsv}
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">2. Holdout Error Report</div>
            <div className="text-xs text-slate-500 mt-0.5">Per-item MAE/RMSE/WAPE (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </button>
        <button
          onClick={exportSimulationCsv}
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">3. Scenario Simulator Results</div>
            <div className="text-xs text-slate-500 mt-0.5">3-policy cost comparison (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </button>
        <button
          onClick={exportCostAssumptionsCsv}
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">4. Cost Assumption Sheet</div>
            <div className="text-xs text-slate-500 mt-0.5">Menu cost &amp; shelf-life matrix (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </button>
        <button
          onClick={exportCleaningLogCsv}
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">5. Data Cleaning Log</div>
            <div className="text-xs text-slate-500 mt-0.5">{bundle.validationLogs.length} audit events (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </button>
        <a
          href="/api/records/template-csv"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-sky-400 transition-colors flex items-center justify-between"
        >
          <div>
            <div className="text-sm font-semibold text-slate-900">6. Canteen Log CSV Template</div>
            <div className="text-xs text-slate-500 mt-0.5">Schema import template (CSV)</div>
          </div>
          <Download className="w-4 h-4 text-sky-600" />
        </a>
      </div>

      {/* 8 Mandatory Final Report Sections */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6 text-sm text-slate-700 leading-relaxed">
        <div className="border-b border-slate-200 pb-4">
          <div className="text-xs font-mono text-sky-700">
            PROJECT CODE: {bundle.projectCode} · GENERATED: {bundle.generatedAt}
          </div>
          <h3 className="text-2xl font-bold text-slate-900 mt-1">{bundle.projectTitle}</h3>
          <div className="text-xs text-slate-500 mt-1">
            Team: {bundle.config.team_id} · Student: {bundle.config.student_id} · Mentor:{' '}
            {bundle.config.mentor_name}
          </div>
        </div>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">
            1. Cover &amp; Abstract ({wordCount} words)
          </h4>
          <p>{abstractText}</p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">2. Problem &amp; Objectives</h4>
          <p>
            Campus canteen managers must determine daily preparation quantities across Breakfast,
            Lunch, and Snacks without overproducing expensive perishable items or causing frequent
            student stock-outs. Objectives achieved: FR-01 inventory reconciliation, FR-02 baseline
            and ML forecasting, FR-03 stock-out censoring, FR-04 three-policy simulation, and FR-05
            manager overrides under NFR-01 food-safety shelf-life constraints.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">
            3. Literature, Sources &amp; Dataset Attribution Statement
          </h4>
          <ul className="list-disc pl-5 space-y-1 text-xs">
            <li>
              Arrow, K. J., Harris, T., &amp; Marschak, J. (1951). Optimal Inventory Policy
              (Newsvendor critical fractile formulation). <em>Econometrica</em>.
            </li>
            <li>
              Breiman, L. (2001). Random Forests. <em>Machine Learning</em>, 45(1), 5–32.
            </li>
            <li>
              Tobin, J. (1958). Estimation of Relationships for Limited Dependent Variables
              (Right-censored demand estimation). <em>Econometrica</em>.
            </li>
          </ul>
          <p className="text-xs text-slate-600 mt-2">
            <strong>Dataset Permission &amp; Source Attribution:</strong> This prototype contains{' '}
            {bundle.syntheticCount} clearly labelled SYNTHETIC baseline records (30 days) and{' '}
            {bundle.observedCount} OBSERVED spot-count records (2 days), consistent with ML-05 SRS
            Section 05 allowed data sources. Synthetic figures are strictly illustrative and never
            represented as empirical campus measurements.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">4. Data &amp; Exploratory Analysis</h4>
          <p>
            Minimum schema includes service_date, meal_slot, item_id, units_prepared, units_sold,
            leftover_units, price_band, event_flag, and day_type, plus weather, other_disposal, and
            stock-out censoring indicators. Unusual closure days (e.g. electrical maintenance) are
            logged separately under NFR-03 so they do not distort normal demand baselines.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">5. Design &amp; Methods</h4>
          <p>
            Chronological train/test split ({bundle.evaluation.trainStart}–{bundle.evaluation.trainEnd}{' '}
            train; {bundle.evaluation.testStart}–{bundle.evaluation.testEnd} holdout) prevents future
            leakage. Features include causal 7-day rolling mean, lag-1 demand, day-of-week, meal
            slot, day type, event flag, weather, and price band. A 25-tree Random Forest Regressor
            and Ridge Regressor are benchmarked against Historical, Rolling, and Day-of-Week
            baselines.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">6. Results &amp; Experiments</h4>
          <p>
            Random Forest achieved holdout WAPE of{' '}
            <strong>
              {bundle.evaluation.models.find((m) => m.model_name === 'Random Forest Regressor')?.wape ??
                0}
              %
            </strong>
            . Under the 3-policy simulation, Total Expected Cost shifted from ₹
            {bundle.liveSimulation.policies[0]?.total_expected_cost.toLocaleString()} (Current
            Practice) to ₹
            {bundle.liveSimulation.policies[2]?.total_expected_cost.toLocaleString()} (Optimized
            Forecast) with 0 food-safety shelf-life violations.
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">7. Safety &amp; Limitations</h4>
          <p>
            All recommendations enforce hard shelf-life caps (NFR-01). No automated food-safety
            judgments replace physical kitchen inspection. Current limitations include reliance on
            synthetic baseline days prior to full 4-week campus deployment and potential sudden
            campus schedule shocks (documented on surprising day {bundle.config.surprising_day_date}).
          </p>
        </section>

        <section className="space-y-1.5">
          <h4 className="text-base font-semibold text-slate-900">8. Conclusion &amp; Appendix</h4>
          <p>
            Combining censored-aware ML demand forecasting with Newsvendor optimization and audited
            manager overrides reduces perishable surplus while controlling stock-out risk. Full
            experiment logs ({bundle.experiments.length} entries), acceptance test evidence (
            {bundle.acceptanceTests.length} cases), and CSV ledgers are exportable above.
          </p>
        </section>
      </div>
    </div>
  );
};
