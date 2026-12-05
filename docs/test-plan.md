# ForestShield Test Plan & Acceptance Verification Matrix

## 1. Automated Test Suites
1. **Python Geospatial & ML Engine (`services/geospatial/tests/test_geospatial_pipeline.py`)**
   - Safe NDVI handling of zero denominators, `nodata`, and Sentinel-2 SCL cloud/shadow classes.
   - Sentinel-2 L2A scene discovery and metadata retention.
   - K-means spatial-temporal clustering, Elbow `k`-selection, candidate GeoJSON polygon extraction, and unverified status tagging.
   - Full CLI pipeline execution and ReportLab PDF generation.
2. **NestJS Unit & Integration Suites (`apps/api`)**
   - `regions.validator.spec.ts`: GeoJSON WGS84 validation, geodesic area calculation, and area limit enforcement.
   - `alerts.service.spec.ts`: Configurable threshold filtering and duplicate alert cooldown suppression.
   - `test/app.e2e-spec.ts`: End-to-end RBAC enforcement across all 3 roles, region creation, seeded job inspection, and live PDF generation + download.

## 2. Acceptance Criteria Coverage (PRD Section 13)
- `AC-01` Auth & RBAC: Verified via JWT login & `RolesGuard` e2e tests.
- `AC-02` Region & Date Selection: Verified via GeoJSON validator & interactive Leaflet map drawing.
- `AC-03` Sentinel-2 Discovery: Verified via STAC client & persisted `SatelliteImages` records.
- `AC-04` NDVI & Nodata Handling: Verified via `test_ndvi_handles_zero_denom_nodata_and_clouds`.
- `AC-05` Map NDVI Visualization: Verified via georeferenced `ImageOverlay` in `MapWorkspaceView`.
- `AC-06` Temporal ML Change Detection: Verified via K-means Elbow + GeoJSON candidate patches.
- `AC-07` Alerts & Suppression: Verified via `AlertsService` & `AlertsView`.
- `AC-08` PDF Reporting: Verified via `POST /api/reports` & `GET /api/reports/:id/download`.
- `AC-09` Historical Comparison: Verified via `HistoryView` & `/api/analysis/regions/:id/history`.
- `AC-10` Retry & Error Logging: Verified via Step Functions ASL + NestJS retry pipeline.
- `AC-11 / AC-12` Build, Load & Handover: Verified via production builds, test runs, AWS IaC templates, and docs.
