# ForestShield REST & WebSocket API Reference

Base URL: `/api` (default local port `4000`). Protected routes require `Authorization: Bearer <jwt>`.

## 1. Authentication (`/api/auth`)
- `POST /api/auth/login` — Authenticate with `{ email, password }`; returns `{ access_token, user }`.
- `GET /api/auth/me` — Return current authenticated user profile.
- `POST /api/auth/logout` — Client sign-out confirmation.

## 2. Users (`/api/users`) — `ADMINISTRATOR` only
- `GET /api/users` — List platform user accounts.
- `POST /api/users` — Create user `{ name, email, password, role }`.
- `PATCH /api/users/:id` — Update user `role`, `status`, or `name`.

## 3. Regions (`/api/regions`)
- `GET /api/regions` — List monitored regions.
- `GET /api/regions/:id` — Get region geometry, bbox, and area.
- `POST /api/regions` (`ADMINISTRATOR`, `FOREST_RESEARCHER`) — Validate EPSG:4326 GeoJSON `Polygon` or `bbox`, check area bounds (`5 ha – 500,000 ha`), and persist.
- `DELETE /api/regions/:id` (`ADMINISTRATOR`) — Delete monitored region.

## 4. Satellite Analysis & Models (`/api/analysis`)
- `POST /api/analysis/jobs` (`ADMINISTRATOR`, `FOREST_RESEARCHER`) — Start async pipeline `{ region_id, start_date, end_date, max_cloud_cover, delta_threshold, allow_network }`.
- `GET /api/analysis/jobs` — List analysis jobs (optional `?regionId=`).
- `GET /api/analysis/jobs/:id` — Get single job status & progress.
- `GET /api/analysis/jobs/:id/results` — Return job metadata, Sentinel-2 scenes, NDVI layers, and ML change result.
- `GET /api/analysis/regions/:regionId/history` — Return longitudinal observations & ML results.
- `GET /api/analysis/models` — List `ModelRegistry` entries.

## 5. Alerts (`/api/alerts`)
- `GET /api/alerts` — List alerts (optional `?regionId=&status=`).
- `PATCH /api/alerts/:id/status` (`ADMINISTRATOR`, `MONITORING_OFFICER`) — Transition alert workflow status (`OPEN`, `ACKNOWLEDGED`, `FIELD_VERIFIED`, `FALSE_POSITIVE`, `RESOLVED`).
- `GET /api/alerts/rules` — Retrieve active threshold and suppression window configuration.
- `PUT /api/alerts/rules` (`ADMINISTRATOR`) — Update alert threshold & suppression policy.

## 6. PDF Reports (`/api/reports`)
- `GET /api/reports` — List generated reports.
- `POST /api/reports` (`ADMINISTRATOR`, `FOREST_RESEARCHER`) — Generate PDF report `{ job_id, email_to? }`.
- `GET /api/reports/:id/download` — Stream `application/pdf` report file.

## 7. WebSocket Telemetry (`/ws`)
- `job:update` — Emitted at `QUEUED`, `DISCOVERING`, `PROCESSING_NDVI`, `CLUSTERING`, `COMPLETED`, and `FAILED` stages.
- `alert:created` — Emitted when a non-suppressed alert is created.
