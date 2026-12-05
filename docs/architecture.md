# ForestShield Technical Architecture

## 1. System Overview
ForestShield implements an event-driven, multi-stage geospatial analytics pipeline aligned with the Client Project Requirement Document (v1.0).

```
[React + Leaflet + Motion UI]
        │  REST (HTTPS/JWT) + WebSocket (/ws)
        ▼
[NestJS API Gateway & Orchestrator]
   ├── Auth & RBAC (Admin, Forest Researcher, Monitoring Officer)
   ├── Region Validation (WGS84 / EPSG:4326, area & vertex checks)
   ├── Job State Machine (QUEUED → DISCOVERING → NDVI → CLUSTERING → COMPLETED)
   ├── Alert Engine (Configurable thresholds + suppression cooldowns)
   └── Persistence (SQLite/TypeORM locally; DynamoDB + S3 in AWS)
        │  Subprocess / Step Functions + Lambda + SageMaker
        ▼
[Python Geospatial & ML Engine]
   ├── Sentinel-2 STAC Discovery (Earth Search L2A + offline fallback)
   ├── Band Alignment & Cloud/SCL Masking (Red B04, NIR B08)
   ├── Safe NDVI Computation: (NIR - Red) / (NIR + Red)
   ├── Feature Extraction + K-Means Clustering (Elbow k-selection)
   ├── Temporal Delta Comparison & Candidate Loss Polygons
   └── Georeferenced Raster Overlay + ReportLab PDF Report
```

## 2. Database Schema (PRD Section 10 Alignment)
All nine core entities are modeled identically across local persistence and AWS DynamoDB table definitions:
- `Users` (`user_id`, `name`, `email`, `role`, `status`, `created_at`)
- `Regions` (`region_id`, `name`, `geometry`, `area`, `crs`, `created_by`)
- `SatelliteImages` (`image_id`, `region_id`, `product_id`, `capture_date`, `cloud_cover`, `processing_level`, `source`, `s3_uri`)
- `NDVIResults` (`result_id`, `region_id`, `observation_date`, `summary_stats`, `raster_uri`)
- `MLResults` (`result_id`, `model_version`, `cluster_config`, `change_score`, `geometry_uri`)
- `Jobs` (`job_id`, `region_id`, `status`, `started_at`, `completed_at`, `error_code`)
- `Alerts` (`alert_id`, `region_id`, `severity`, `status`, `detected_at`, `evidence_ref`)
- `Reports` (`report_id`, `region_id`, `report_period`, `s3_uri`, `generated_at`)
- `ModelRegistry` (`model_version`, `algorithm`, `parameters`, `metrics`, `created_at`)

## 3. UI Three-Color Design System
- **Ground & Surface (`#0B1410` / `#101D17`):** Deep Canopy Void for low-glare geospatial inspection.
- **Typography & Hairlines (`#F3F6F1` / `#9CB0A3`):** Crisp Alabaster Bone for high-contrast WCAG AA readability.
- **Primary Signal Accent (`#10B981`):** Canopy Emerald for interactive controls, active status telemetry, and vegetation health indicators.
