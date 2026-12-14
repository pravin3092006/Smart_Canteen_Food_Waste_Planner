# Smart Canteen Food Waste Planner (ML-05)

Demand forecasting, stock-out censoring, safe preparation optimization, and three-policy scenario simulation for campus canteens.

## Project Focus & Functional Traceability
- **FR-01 (Inventory Reconciliation)**: Verifies `Prepared = Sold + Leftover + Other Disposal`, preserves original raw records unchanged, logs validation warnings, and supports authorized audited corrections.
- **FR-02 (Demand Forecasting)**: Evaluates Historical Average, Rolling 7-Day Average, Day-of-Week Average, Seasonal Baseline (with insufficient-data guard), 25-tree Random Forest Regressor, and Ridge Linear Regressor using strict chronological train/test splits.
- **FR-03 (Stock-Out Censoring)**: Detects sold-out observations (`Leftover = 0` and `Sold >= Prepared`) and applies truncated-normal conditional expectation so forecasts are not biased downward.
- **FR-04 (Three-Policy Scenario Simulator)**: Compares Current Practice, Baseline Forecast, and Optimized Forecast across customizable unit costs, shortage penalties, perishability assumptions, demand variation, and campus event conditions.
- **FR-05 (Manager Overrides)**: Displays prediction intervals alongside recommendations and logs manager quantity overrides with mandatory rationale and expected cost impact.
- **NFR-01 / NFR-02 / NFR-03**: Enforces hard shelf-life safety batch caps, declares cost/horizon/source disclosures on every savings estimate, and supports manual closure-day exclusions.

## Folder Structure
- `server.ts` — Express REST API server + Vite dev/production middleware on port 3000
- `server/db.ts` — SQLite schema (13 relational tables) and deterministic illustrative seed generator
- `server/mlEngine.ts` — Chronological evaluation, Random Forest & Ridge regressors, Tobit censoring, Newsvendor prep planner, and 3-policy simulator
- `shared/types.ts` — Shared TypeScript interfaces across frontend and backend
- `src/components/Layout.tsx` — Dark navy sidebar shell with 13 functional modules
- `src/pages/*` — All 13 interactive views (Dashboard, Menu Management, Historical Data, Demand Forecast, Inventory Planning, Waste Analytics, Scenario Simulator, Event Calendar, Manager Overrides, Model Evaluation & Experiment Journal, Acceptance Tests, Reports & Exports, Settings)
- `data/sample_synthetic_dataset.csv` — Illustrative CSV import sample matching the ML-05 minimum schema

## Local Installation & Running
```bash
npm install
cp .env.example .env
npm run dev
```
The full-stack application (API + React frontend) starts on `http://localhost:3000`.

To build for production:
```bash
npm run build
npm start
```

## Dataset Source Attribution
Sample data seeded on first boot contains 30 days of clearly labelled **SYNTHETIC** baseline records plus 2 days of **OBSERVED** spot-count records across 10 illustrative menu items. Users can upload approved canteen CSV logs or replace entries without altering raw audit snapshots.
