export type MealSlot = 'Breakfast' | 'Lunch' | 'Snacks';
export type DayType = 'Weekday' | 'Weekend' | 'Exam' | 'Event' | 'Holiday';
export type PerishabilityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type DataSourceType = 'SYNTHETIC' | 'OBSERVED';
export type ReconciliationStatus = 'VALID' | 'ERROR' | 'CORRECTED';
export type EventStatus = 'PLANNED' | 'CANCELLED' | 'COMPLETED';
export type RiskTolerance = 'CONSERVATIVE' | 'BALANCED' | 'SERVICE_FIRST';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  team_id: string;
  account_status: AccountStatus;
  created_at: string;
}

export interface MenuItem {
  item_id: string;
  item_name: string;
  category: string;
  unit_cost: number;
  selling_price: number;
  shelf_life_hours: number;
  perishability_level: PerishabilityLevel;
  shortage_penalty: number;
  preparation_unit: string;
  is_active: number;
  is_illustrative: number;
  created_at: string;
  updated_at: string;
}

export interface DailyRecord {
  id: number;
  service_date: string;
  meal_slot: MealSlot;
  item_id: string;
  item_name?: string;
  category?: string;
  unit_cost?: number;
  selling_price?: number;
  shortage_penalty?: number;
  units_prepared: number;
  units_sold: number;
  leftover_units: number;
  other_disposal: number;
  price_band: string;
  event_flag: number;
  day_type: DayType;
  weather: string;
  stock_out: number;
  is_censored: number;
  unconstrained_demand_est: number;
  is_closure_day: number;
  data_source: DataSourceType;
  reconciliation_status: ReconciliationStatus;
  reconciliation_note: string;
  raw_snapshot_json: string;
  created_at: string;
}

export interface CanteenEvent {
  id: number;
  event_name: string;
  event_date: string;
  event_type: string;
  expected_attendance: number;
  demand_multiplier: number;
  status: EventStatus;
  notes: string;
  created_at: string;
}

export interface ForecastRecord {
  id?: number;
  forecast_date: string;
  meal_slot: MealSlot;
  item_id: string;
  item_name?: string;
  category?: string;
  model_name: string;
  predicted_demand: number;
  lower_estimate: number;
  upper_estimate: number;
  actual_demand: number | null;
  observed_sales?: number | null;
  is_censored_actual?: boolean;
  mae: number;
  rmse: number;
  wape: number;
  train_start: string;
  train_end: string;
  event_applied: number;
  created_at?: string;
}

export interface ModelMetricsSummary {
  model_name: string;
  model_type: 'Baseline' | 'Candidate ML';
  mae: number;
  rmse: number;
  wape: number;
  train_start: string;
  train_end: string;
  test_start: string;
  test_end: string;
  train_rows: number;
  test_rows: number;
  is_reliable: boolean;
  warning?: string;
}

export interface PerItemErrorRow {
  item_id: string;
  item_name: string;
  category: string;
  baseline_mae: number;
  candidate_mae: number;
  candidate_rmse: number;
  candidate_wape: number;
  sample_count: number;
  censored_count: number;
}

export interface ErrorExample {
  service_date: string;
  meal_slot: MealSlot;
  item_id: string;
  item_name: string;
  actual_demand: number;
  predicted_demand: number;
  abs_error: number;
  pct_error: number;
  is_censored: boolean;
  day_type: string;
  event_flag: number;
  explanation: string;
}

export interface PrepRecommendation {
  id?: number;
  target_date: string;
  meal_slot: MealSlot;
  item_id: string;
  item_name: string;
  category: string;
  unit_cost: number;
  selling_price: number;
  shortage_penalty: number;
  shelf_life_hours: number;
  perishability_level: PerishabilityLevel;
  expected_demand: number;
  lower_demand: number;
  upper_demand: number;
  recommended_qty: number;
  shelf_life_cap: number;
  safety_clamped: boolean;
  expected_leftover: number;
  stock_out_risk: number;
  expected_waste_cost: number;
  expected_lost_sales_cost: number;
  total_expected_cost: number;
  confidence_label: 'High' | 'Moderate' | 'Low';
  assumptions_text: string;
  model_used: string;
  event_applied: boolean;
}

export interface ManagerOverride {
  id: number;
  target_date: string;
  meal_slot: MealSlot;
  item_id: string;
  item_name?: string;
  recommended_qty: number;
  lower_estimate: number;
  upper_estimate: number;
  manager_qty: number;
  reason: string;
  expected_waste_cost: number;
  expected_shortage_cost: number;
  cost_impact: number;
  manager_name: string;
  created_at: string;
}

export interface SimulationPolicyResult {
  policy_name: 'Current Practice' | 'Baseline Forecast' | 'Optimized Forecast';
  total_prepared: number;
  total_estimated_sales: number;
  total_leftover: number;
  total_waste_cost: number;
  total_lost_sales_cost: number;
  total_expected_cost: number;
  stock_out_frequency: number;
  waste_percentage: number;
  safety_violations: number;
}

export interface SimulationRunResponse {
  scenario_name: string;
  horizon_days: number;
  data_source: string;
  policies: SimulationPolicyResult[];
  disclosures: {
    cost_assumptions: string;
    calculation_method: string;
    time_horizon: string;
    data_source: string;
    limitations: string;
  };
  per_item_breakdown: Array<{
    item_id: string;
    item_name: string;
    current_cost: number;
    baseline_cost: number;
    optimized_cost: number;
    savings_vs_current: number;
  }>;
}

export interface CostAssumptionsConfig {
  id: number;
  team_id: string;
  student_id: string;
  mentor_name: string;
  assigned_items_json: string;
  default_shortage_multiplier: number;
  perishability_assumption: PerishabilityLevel;
  risk_tolerance: RiskTolerance;
  time_horizon_days: number;
  surprising_day_date: string;
  surprising_day_note: string;
  holdout_start_date: string;
  holdout_end_date: string;
  notes: string;
  updated_at: string;
}

export interface ValidationLog {
  id: number;
  record_id: number | null;
  action_type: string;
  severity: 'INFO' | 'WARNING' | 'ERROR';
  message: string;
  before_json: string;
  after_json: string;
  actor: string;
  created_at: string;
}

export interface ExperimentLog {
  id: number;
  experiment_code: string;
  experiment_date: string;
  dataset_version: string;
  model_name: string;
  parameters_json: string;
  train_split: string;
  test_split: string;
  mae: number;
  rmse: number;
  wape: number;
  results_summary: string;
  observations: string;
  changes_made: string;
  created_at: string;
}

export interface AcceptanceTestResult {
  id: number;
  test_code: 'AT-01' | 'AT-02' | 'AT-03';
  title: string;
  status: 'PASSED' | 'FAILED' | 'NOT_RUN';
  input_condition: string;
  expected_evidence: string;
  actual_result_json: string;
  evidence_notes: string;
  executed_at: string;
}

export interface ClosureCorrection {
  id: number;
  service_date: string;
  correction_type: string;
  reason: string;
  exclude_from_training: number;
  affected_records_count: number;
  actor: string;
  created_at: string;
}

export interface DashboardSummary {
  kpis: {
    total_prepared: number;
    total_sold: number;
    total_leftover: number;
    waste_percentage: number;
    estimated_waste_cost: number;
    estimated_lost_sales_cost: number;
    forecast_accuracy: number;
    stock_out_events: number;
    censored_observations: number;
    reconciliation_errors: number;
    synthetic_count: number;
    observed_count: number;
  };
  daily_series: Array<{
    service_date: string;
    prepared: number;
    sold: number;
    leftover: number;
    waste_pct: number;
    actual_demand: number;
    predicted_demand: number;
  }>;
  item_waste: Array<{
    item_id: string;
    item_name: string;
    category: string;
    prepared: number;
    sold: number;
    leftover: number;
    waste_pct: number;
    waste_cost: number;
    stock_outs: number;
  }>;
  category_waste_cost: Array<{
    category: string;
    waste_cost: number;
    lost_sales_cost: number;
  }>;
  item_demand_trend: Array<Record<string, string | number>>;
  tracked_items: Array<{ item_id: string; item_name: string }>;
}
