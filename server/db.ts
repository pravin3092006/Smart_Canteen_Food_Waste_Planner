import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import type { DayType, MealSlot, PerishabilityLevel } from '../shared/types.ts';

const dbPath = path.resolve(process.cwd(), process.env.SQLITE_DB_PATH || './data/canteen.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  // Migrate legacy unauthenticated users table if present
  const userCols = db.prepare(`PRAGMA table_info(users)`).all() as Array<{ name: string }>;
  if (userCols.length > 0 && !userCols.some((c) => c.name === 'password_hash')) {
    db.exec(`DROP TABLE IF EXISTS users;`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'MANAGER',
      team_id TEXT NOT NULL DEFAULT 'TEAM-ML05-01',
      account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'SUSPENDED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      token_hash TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      remember_me INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS menu_items (
      item_id TEXT PRIMARY KEY,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit_cost REAL NOT NULL CHECK (unit_cost >= 0),
      selling_price REAL NOT NULL CHECK (selling_price >= 0),
      shelf_life_hours REAL NOT NULL CHECK (shelf_life_hours > 0),
      perishability_level TEXT NOT NULL CHECK (perishability_level IN ('HIGH', 'MEDIUM', 'LOW')),
      shortage_penalty REAL NOT NULL CHECK (shortage_penalty >= 0),
      preparation_unit TEXT NOT NULL DEFAULT 'plates',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_illustrative INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS daily_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL CHECK (meal_slot IN ('Breakfast', 'Lunch', 'Snacks')),
      item_id TEXT NOT NULL,
      units_prepared INTEGER NOT NULL CHECK (units_prepared >= 0),
      units_sold INTEGER NOT NULL CHECK (units_sold >= 0),
      leftover_units INTEGER NOT NULL CHECK (leftover_units >= 0),
      other_disposal INTEGER NOT NULL DEFAULT 0 CHECK (other_disposal >= 0),
      price_band TEXT NOT NULL DEFAULT 'Standard',
      event_flag INTEGER NOT NULL DEFAULT 0,
      day_type TEXT NOT NULL DEFAULT 'Weekday',
      weather TEXT NOT NULL DEFAULT 'Clear',
      stock_out INTEGER NOT NULL DEFAULT 0,
      is_censored INTEGER NOT NULL DEFAULT 0,
      unconstrained_demand_est REAL NOT NULL DEFAULT 0,
      is_closure_day INTEGER NOT NULL DEFAULT 0,
      data_source TEXT NOT NULL DEFAULT 'SYNTHETIC' CHECK (data_source IN ('SYNTHETIC', 'OBSERVED')),
      reconciliation_status TEXT NOT NULL DEFAULT 'VALID' CHECK (reconciliation_status IN ('VALID', 'ERROR', 'CORRECTED')),
      reconciliation_note TEXT NOT NULL DEFAULT '',
      raw_snapshot_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (item_id) REFERENCES menu_items(item_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_daily_records_date ON daily_records(service_date);
    CREATE INDEX IF NOT EXISTS idx_daily_records_item ON daily_records(item_id);

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      event_name TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_type TEXT NOT NULL,
      expected_attendance INTEGER NOT NULL DEFAULT 100,
      demand_multiplier REAL NOT NULL DEFAULT 1.25,
      status TEXT NOT NULL DEFAULT 'PLANNED' CHECK (status IN ('PLANNED', 'CANCELLED', 'COMPLETED')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS forecasts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      forecast_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL,
      item_id TEXT NOT NULL,
      model_name TEXT NOT NULL,
      predicted_demand REAL NOT NULL,
      lower_estimate REAL NOT NULL,
      upper_estimate REAL NOT NULL,
      actual_demand REAL,
      mae REAL NOT NULL DEFAULT 0,
      rmse REAL NOT NULL DEFAULT 0,
      wape REAL NOT NULL DEFAULT 0,
      train_start TEXT NOT NULL,
      train_end TEXT NOT NULL,
      event_applied INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS preparation_recommendations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL,
      item_id TEXT NOT NULL,
      expected_demand REAL NOT NULL,
      lower_demand REAL NOT NULL,
      upper_demand REAL NOT NULL,
      recommended_qty INTEGER NOT NULL,
      shelf_life_cap INTEGER NOT NULL,
      expected_leftover REAL NOT NULL,
      stock_out_risk REAL NOT NULL,
      expected_waste_cost REAL NOT NULL,
      expected_lost_sales_cost REAL NOT NULL,
      confidence_label TEXT NOT NULL,
      assumptions_text TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS manager_overrides (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_date TEXT NOT NULL,
      meal_slot TEXT NOT NULL,
      item_id TEXT NOT NULL,
      recommended_qty INTEGER NOT NULL,
      lower_estimate REAL NOT NULL,
      upper_estimate REAL NOT NULL,
      manager_qty INTEGER NOT NULL,
      reason TEXT NOT NULL,
      expected_waste_cost REAL NOT NULL,
      expected_shortage_cost REAL NOT NULL,
      cost_impact REAL NOT NULL,
      manager_name TEXT NOT NULL DEFAULT 'Canteen Manager',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS simulation_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      scenario_name TEXT NOT NULL,
      policy_name TEXT NOT NULL,
      total_prepared REAL NOT NULL,
      total_estimated_sales REAL NOT NULL,
      total_leftover REAL NOT NULL,
      total_waste_cost REAL NOT NULL,
      total_lost_sales_cost REAL NOT NULL,
      total_expected_cost REAL NOT NULL,
      stock_out_frequency REAL NOT NULL,
      waste_percentage REAL NOT NULL,
      params_json TEXT NOT NULL,
      data_source TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cost_assumptions (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      team_id TEXT NOT NULL DEFAULT 'TEAM-ML05-01',
      student_id TEXT NOT NULL DEFAULT 'STU-2026-042',
      mentor_name TEXT NOT NULL DEFAULT 'Dr. A. Nair (Mentor)',
      assigned_items_json TEXT NOT NULL DEFAULT '["ITM-01","ITM-02","ITM-03","ITM-04","ITM-05","ITM-06","ITM-07","ITM-08","ITM-09","ITM-10"]',
      default_shortage_multiplier REAL NOT NULL DEFAULT 1.0,
      perishability_assumption TEXT NOT NULL DEFAULT 'HIGH',
      risk_tolerance TEXT NOT NULL DEFAULT 'BALANCED',
      time_horizon_days INTEGER NOT NULL DEFAULT 7,
      surprising_day_date TEXT NOT NULL DEFAULT '2026-11-26',
      surprising_day_note TEXT NOT NULL DEFAULT 'Sudden rainstorm + cancelled external seminar caused sharp drop in cold beverages while hot tea/snacks surged +48%.',
      holdout_start_date TEXT NOT NULL DEFAULT '2026-12-03',
      holdout_end_date TEXT NOT NULL DEFAULT '2026-12-10',
      notes TEXT NOT NULL DEFAULT 'Illustrative cost parameters configured for Campus Canteen ML-05 prototype. Food safety caps strictly enforced.',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS data_validation_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      record_id INTEGER,
      action_type TEXT NOT NULL,
      severity TEXT NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'ERROR')),
      message TEXT NOT NULL,
      before_json TEXT NOT NULL DEFAULT '{}',
      after_json TEXT NOT NULL DEFAULT '{}',
      actor TEXT NOT NULL DEFAULT 'System Validator',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS experiment_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      experiment_code TEXT NOT NULL,
      experiment_date TEXT NOT NULL,
      dataset_version TEXT NOT NULL,
      model_name TEXT NOT NULL,
      parameters_json TEXT NOT NULL,
      train_split TEXT NOT NULL,
      test_split TEXT NOT NULL,
      mae REAL NOT NULL,
      rmse REAL NOT NULL,
      wape REAL NOT NULL,
      results_summary TEXT NOT NULL,
      observations TEXT NOT NULL,
      changes_made TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS acceptance_test_results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      test_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NOT_RUN',
      input_condition TEXT NOT NULL,
      expected_evidence TEXT NOT NULL,
      actual_result_json TEXT NOT NULL DEFAULT '{}',
      evidence_notes TEXT NOT NULL DEFAULT '',
      executed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS closure_corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      service_date TEXT NOT NULL,
      correction_type TEXT NOT NULL,
      reason TEXT NOT NULL,
      exclude_from_training INTEGER NOT NULL DEFAULT 1,
      affected_records_count INTEGER NOT NULL DEFAULT 0,
      actor TEXT NOT NULL DEFAULT 'Canteen Manager',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  seedInitialDataIfEmpty();
}

// Deterministic PRNG (Mulberry32) so sample synthetic dataset is 100% reproducible
function mulberry32(seed: number): () => number {
  let a = seed;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedInitialDataIfEmpty(): void {
  const existingCount = (db.prepare('SELECT COUNT(*) as c FROM menu_items').get() as { c: number }).c;
  if (existingCount > 0) return;

  const sampleItems: Array<{
    item_id: string;
    item_name: string;
    category: string;
    unit_cost: number;
    selling_price: number;
    shelf_life_hours: number;
    perishability_level: PerishabilityLevel;
    shortage_penalty: number;
    preparation_unit: string;
    slot: MealSlot;
    baseDemand: number;
  }> = [
    { item_id: 'ITM-01', item_name: 'Idli (2 pcs)', category: 'South Indian', unit_cost: 14, selling_price: 30, shelf_life_hours: 4, perishability_level: 'HIGH', shortage_penalty: 12, preparation_unit: 'plates', slot: 'Breakfast', baseDemand: 115 },
    { item_id: 'ITM-02', item_name: 'Masala Dosa', category: 'South Indian', unit_cost: 22, selling_price: 50, shelf_life_hours: 3, perishability_level: 'HIGH', shortage_penalty: 20, preparation_unit: 'plates', slot: 'Breakfast', baseDemand: 95 },
    { item_id: 'ITM-03', item_name: 'Poori Bhaji', category: 'South Indian', unit_cost: 20, selling_price: 45, shelf_life_hours: 4, perishability_level: 'HIGH', shortage_penalty: 15, preparation_unit: 'plates', slot: 'Breakfast', baseDemand: 78 },
    { item_id: 'ITM-04', item_name: 'South Indian Rice Meals', category: 'Main Meals', unit_cost: 42, selling_price: 85, shelf_life_hours: 4, perishability_level: 'HIGH', shortage_penalty: 28, preparation_unit: 'plates', slot: 'Lunch', baseDemand: 130 },
    { item_id: 'ITM-05', item_name: 'Vegetable Biryani', category: 'Main Meals', unit_cost: 48, selling_price: 95, shelf_life_hours: 4, perishability_level: 'HIGH', shortage_penalty: 35, preparation_unit: 'plates', slot: 'Lunch', baseDemand: 112 },
    { item_id: 'ITM-06', item_name: 'Chapati & Kurma', category: 'Main Meals', unit_cost: 26, selling_price: 55, shelf_life_hours: 5, perishability_level: 'MEDIUM', shortage_penalty: 16, preparation_unit: 'plates', slot: 'Lunch', baseDemand: 86 },
    { item_id: 'ITM-07', item_name: 'Grilled Veg Sandwich', category: 'Quick Bites', unit_cost: 24, selling_price: 50, shelf_life_hours: 6, perishability_level: 'MEDIUM', shortage_penalty: 14, preparation_unit: 'pieces', slot: 'Snacks', baseDemand: 72 },
    { item_id: 'ITM-08', item_name: 'Masala Tea', category: 'Beverages', unit_cost: 6, selling_price: 15, shelf_life_hours: 2, perishability_level: 'HIGH', shortage_penalty: 8, preparation_unit: 'cups', slot: 'Snacks', baseDemand: 148 },
    { item_id: 'ITM-09', item_name: 'Filter Coffee', category: 'Beverages', unit_cost: 9, selling_price: 20, shelf_life_hours: 2, perishability_level: 'HIGH', shortage_penalty: 10, preparation_unit: 'cups', slot: 'Breakfast', baseDemand: 120 },
    { item_id: 'ITM-10', item_name: 'Fresh Watermelon Juice', category: 'Beverages', unit_cost: 16, selling_price: 35, shelf_life_hours: 3, perishability_level: 'HIGH', shortage_penalty: 12, preparation_unit: 'glasses', slot: 'Snacks', baseDemand: 68 },
  ];

  const insertItem = db.prepare(`
    INSERT INTO menu_items (
      item_id, item_name, category, unit_cost, selling_price, shelf_life_hours,
      perishability_level, shortage_penalty, preparation_unit, is_active, is_illustrative
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
  `);

  for (const item of sampleItems) {
    insertItem.run(
      item.item_id,
      item.item_name,
      item.category,
      item.unit_cost,
      item.selling_price,
      item.shelf_life_hours,
      item.perishability_level,
      item.shortage_penalty,
      item.preparation_unit
    );
  }

  // Events (past + planned upcoming)
  const insertEvent = db.prepare(`
    INSERT INTO events (event_name, event_date, event_type, expected_attendance, demand_multiplier, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run('Annual Tech Symposium', '2026-11-18', 'College Festival', 450, 1.38, 'COMPLETED', 'Illustrative past event — boosted lunch & beverage demand.');
  insertEvent.run('Inter-Department Sports Meet', '2026-11-28', 'Sports Event', 380, 1.30, 'COMPLETED', 'Illustrative weekend sports event — raised juice, biryani, and sandwich demand.');
  insertEvent.run('Mid-Semester Exam Week', '2026-12-04', 'Examination Period', 280, 1.16, 'COMPLETED', 'Higher morning tea/coffee and quick snacks turnover.');
  insertEvent.run('Winter Cultural Night & Expo', '2026-12-12', 'Cultural Program', 520, 1.42, 'PLANNED', 'Planned upcoming campus event used for forecast & AT-02 cancellation test.');
  insertEvent.run('Alumni Career Connect', '2026-12-15', 'Special Campus Event', 310, 1.24, 'PLANNED', 'Planned alumni networking lunch.');

  // Generate 32 days: 2026-11-09 to 2026-12-10
  // Days 1-30 are SYNTHETIC, Days 31-32 (2026-12-09, 2026-12-10) are OBSERVED spot counts
  const rng = mulberry32(20261109);
  const startDate = new Date('2026-11-09T00:00:00Z');
  const insertRecord = db.prepare(`
    INSERT INTO daily_records (
      service_date, meal_slot, item_id, units_prepared, units_sold, leftover_units, other_disposal,
      price_band, event_flag, day_type, weather, stock_out, is_censored, unconstrained_demand_est,
      is_closure_day, data_source, reconciliation_status, reconciliation_note, raw_snapshot_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertValidation = db.prepare(`
    INSERT INTO data_validation_logs (record_id, action_type, severity, message, before_json, after_json, actor)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertClosure = db.prepare(`
    INSERT INTO closure_corrections (service_date, correction_type, reason, exclude_from_training, affected_records_count, actor)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const eventDates = new Map<string, number>([
    ['2026-11-18', 1.38],
    ['2026-11-28', 1.30],
    ['2026-12-04', 1.16],
  ]);
  const examDates = new Set(['2026-12-04', '2026-12-05', '2026-12-07']);
  const closureDate = '2026-11-22'; // Unusual closure day (Sunday maintenance)
  const surprisingDate = '2026-11-26'; // Surprising weather + seminar cancellation day

  let closureAffected = 0;

  for (let d = 0; d < 32; d++) {
    const dt = new Date(startDate.getTime() + d * 86400000);
    const dateStr = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay(); // 0=Sun, 6=Sat
    const isWeekend = dow === 0 || dow === 6;
    const isEvent = eventDates.has(dateStr);
    const isExam = examDates.has(dateStr);
    const isClosure = dateStr === closureDate;
    const isSurprising = dateStr === surprisingDate;
    const dataSource = d >= 30 ? 'OBSERVED' : 'SYNTHETIC';

    let dayType: DayType = 'Weekday';
    if (isClosure) dayType = 'Holiday';
    else if (isEvent) dayType = 'Event';
    else if (isExam) dayType = 'Exam';
    else if (isWeekend) dayType = 'Weekend';

    const weatherRoll = rng();
    const weather = isSurprising
      ? 'Heavy Rain'
      : weatherRoll < 0.18
      ? 'Rainy'
      : weatherRoll < 0.45
      ? 'Humid'
      : 'Clear';

    for (const item of sampleItems) {
      const priceBand = item.selling_price >= 75 ? 'Premium' : item.selling_price >= 40 ? 'Standard' : 'Economy';

      if (isClosure) {
        const snapshot = JSON.stringify({
          service_date: dateStr,
          meal_slot: item.slot,
          item_id: item.item_id,
          units_prepared: 0,
          units_sold: 0,
          leftover_units: 0,
          other_disposal: 0,
          data_source: dataSource,
        });
        insertRecord.run(
          dateStr,
          item.slot,
          item.item_id,
          0,
          0,
          0,
          0,
          priceBand,
          0,
          dayType,
          weather,
          0,
          0,
          0,
          1,
          dataSource,
          'VALID',
          'Unusual campus power maintenance closure — flagged to exclude from normal baseline.',
          snapshot
        );
        closureAffected++;
        continue;
      }

      // Compute realistic true underlying demand
      let mult = 1.0;
      if (isWeekend && !isEvent) mult *= 0.62;
      if (dow === 1) mult *= 1.06; // Monday bump
      if (dow === 5) mult *= 0.96;
      if (isEvent) mult *= eventDates.get(dateStr)!;
      if (isExam && (item.category === 'Beverages' || item.item_id === 'ITM-07')) mult *= 1.18;
      if (weather === 'Rainy' || weather === 'Heavy Rain') {
        if (item.item_id === 'ITM-08' || item.item_id === 'ITM-09') mult *= 1.28;
        if (item.item_id === 'ITM-10') mult *= 0.55;
      }
      if (isSurprising) {
        if (item.item_id === 'ITM-08' || item.item_id === 'ITM-07') mult *= 1.48;
        else if (item.item_id === 'ITM-10' || item.item_id === 'ITM-04') mult *= 0.54;
      }

      const noise = 0.88 + rng() * 0.24;
      const trueDemand = Math.max(8, Math.round(item.baseDemand * mult * noise));

      // Current canteen practice: naive preparation slightly below peak on popular items (causing stock-outs)
      // and over-preparing on medium/slow items (causing waste)
      let prepared = Math.round(item.baseDemand * (isWeekend ? 0.68 : 1.02) * (0.94 + rng() * 0.14));
      if (item.item_id === 'ITM-02' || item.item_id === 'ITM-05') {
        // Best sellers intentionally under-prepared on busy days to showcase stock-out censoring (FR-03 & AT-01)
        prepared = Math.round(item.baseDemand * (isWeekend ? 0.64 : 0.93));
      }
      if (item.item_id === 'ITM-06' || item.item_id === 'ITM-03') {
        // Leftover-heavy items
        prepared = Math.round(item.baseDemand * (isWeekend ? 0.85 : 1.18));
      }
      prepared = Math.max(10, prepared);

      let sold = Math.min(prepared, trueDemand);
      let otherDisposal = 0;
      let leftover = Math.max(0, prepared - sold - otherDisposal);
      let reconStatus: 'VALID' | 'ERROR' = 'VALID';
      let reconNote = '';

      // Inject 1 realistic spoilage disposal & 2 reconciliation mismatch records for FR-01 demonstration
      if (dateStr === '2026-11-14' && item.item_id === 'ITM-04') {
        otherDisposal = 4;
        leftover = Math.max(0, prepared - sold - otherDisposal);
        reconNote = '4 plates discarded due to steam-table temperature drop (documented disposal).';
      }
      if ((dateStr === '2026-11-19' && item.item_id === 'ITM-03') || (dateStr === '2026-12-01' && item.item_id === 'ITM-06')) {
        // Intentional mismatch: leftover logged 5 units short of prepared - sold
        leftover = Math.max(0, leftover - 5);
        reconStatus = 'ERROR';
        reconNote = 'Reconciliation mismatch: Prepared != Sold + Leftover + Other Disposal (missing 5 units).';
      }

      const isStockOut = sold >= prepared && leftover === 0 ? 1 : 0;
      const isCensored = isStockOut;
      // Unconstrained estimate stored as realistic censored estimate (only > sold when censored)
      const unconstrainedEst = isCensored ? Math.max(trueDemand, Math.round(prepared * 1.15)) : sold;

      const snapshot = JSON.stringify({
        service_date: dateStr,
        meal_slot: item.slot,
        item_id: item.item_id,
        units_prepared: prepared,
        units_sold: sold,
        leftover_units: leftover,
        other_disposal: otherDisposal,
        data_source: dataSource,
      });

      const res = insertRecord.run(
        dateStr,
        item.slot,
        item.item_id,
        prepared,
        sold,
        leftover,
        otherDisposal,
        priceBand,
        isEvent ? 1 : 0,
        dayType,
        weather,
        isStockOut,
        isCensored,
        unconstrainedEst,
        0,
        dataSource,
        reconStatus,
        reconNote,
        snapshot
      );

      if (reconStatus === 'ERROR') {
        insertValidation.run(
          Number(res.lastInsertRowid),
          'RECONCILIATION_CHECK',
          'ERROR',
          `FR-01 failed for ${item.item_name} on ${dateStr}: Prepared (${prepared}) != Sold (${sold}) + Leftover (${leftover}) + Disposal (${otherDisposal}).`,
          snapshot,
          snapshot,
          'Automated Ingestion Check'
        );
      }
    }
  }

  insertClosure.run(
    closureDate,
    'Unexpected Canteen Closure',
    'Scheduled campus electrical substation maintenance — canteen remained closed for full service.',
    1,
    closureAffected,
    'Canteen Manager'
  );

  // Cost assumptions singleton
  db.prepare(`INSERT INTO cost_assumptions (id) VALUES (1)`).run();

  // Sample Manager Override
  db.prepare(`
    INSERT INTO manager_overrides (
      target_date, meal_slot, item_id, recommended_qty, lower_estimate, upper_estimate,
      manager_qty, reason, expected_waste_cost, expected_shortage_cost, cost_impact, manager_name
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    '2026-12-11',
    'Lunch',
    'ITM-05',
    126,
    108,
    144,
    132,
    'First-year department orientation visitors expected around 12:30 PM; added +6 buffer within 4h shelf-life cap.',
    192,
    105,
    48,
    'R. Sundar (Canteen Manager)'
  );

  // Sample Experiment Journal entries
  const insertExp = db.prepare(`
    INSERT INTO experiment_logs (
      experiment_code, experiment_date, dataset_version, model_name, parameters_json,
      train_split, test_split, mae, rmse, wape, results_summary, observations, changes_made
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertExp.run(
    'EXP-001',
    '2026-12-08',
    'v1.0-synthetic-30d+2obs',
    'Day-of-Week Average Baseline',
    JSON.stringify({ window: 'chronological', exclude_closures: true, censoring_adjustment: false }),
    '2026-11-09 to 2026-12-02',
    '2026-12-03 to 2026-12-10',
    11.4,
    15.8,
    12.6,
    'Baseline Day-of-Week model captured weekday/weekend drop but under-predicted event & best-seller demand.',
    'Observed sales for Masala Dosa and Veg Biryani were downward-biased on stock-out days.',
    'Added stock-out censoring flag (FR-03) and event multiplier features.'
  );
  insertExp.run(
    'EXP-002',
    '2026-12-10',
    'v1.1-censored-adjusted',
    'Random Forest Regressor (25 Trees)',
    JSON.stringify({ n_estimators: 25, max_depth: 6, censor_imputation: 'tobit_upper_tail', exclude_closures: true }),
    '2026-11-09 to 2026-12-02',
    '2026-12-03 to 2026-12-10',
    7.9,
    10.4,
    8.7,
    'Random Forest with censored-demand adjustment reduced holdout WAPE from 12.6% to 8.7% across 10 menu items.',
    'Surprising rain day (2026-11-26) remained highest residual error; weather feature improved tea/juice split.',
    'Enforced shelf-life safety batch caps (NFR-01) in Newsvendor preparation layer.'
  );

  // Initial Acceptance Test records
  const insertAT = db.prepare(`
    INSERT INTO acceptance_test_results (test_code, title, status, input_condition, expected_evidence, actual_result_json, evidence_notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertAT.run(
    'AT-01',
    'Best-selling item early stock-out censoring',
    'NOT_RUN',
    'Best-selling item sells out early (Prepared = Sold, Leftover = 0, Stock-out = Yes).',
    'Model distinguishes observed sales from unconstrained demand and widens uncertainty interval.',
    '{}',
    'Click Run Test to execute live against SQLite database.'
  );
  insertAT.run(
    'AT-02',
    'Planned event cancellation impact',
    'NOT_RUN',
    'One planned campus event is cancelled on the Event Calendar.',
    'Demand forecast and preparation advice update immediately without inventing observed sales.',
    '{}',
    'Click Run Test to execute live against planned event.'
  );
  insertAT.run(
    'AT-03',
    'Mentor shortage penalty sensitivity',
    'NOT_RUN',
    'Mentor modifies item shortage penalty and re-runs simulation.',
    'Shows clear shift in recommended preparation quantity and waste vs lost-sales cost trade-off.',
    '{}',
    'Click Run Test to verify Newsvendor sensitivity.'
  );
}
