# ForestShield — AI-Powered Forest Monitoring & Deforestation Detection Platform

ForestShield automates Copernicus Sentinel-2 satellite observation discovery, cloud-masked NDVI vegetation analysis, K-means clustering with Elbow validation, temporal deforestation change detection, configurable alerting, and PDF reporting—backed by an AWS serverless architecture and a local end-to-end execution stack.

> **Decision-Support Disclaimer:** Automated detections are explicitly labeled as **potential vegetation changes** unless independently verified through field survey or expert review.

## Architecture Overview

- **`apps/web`** — React 19 + TypeScript + Tailwind CSS v4 + Motion (`motion/react`) + Leaflet interactive monitoring dashboard with a cohesive 3-color dark botanical theme (`#0B1410` Deep Canopy, `#F3F6F1` Alabaster Bone, `#10B981` Canopy Emerald).
- **`apps/api`** — NestJS REST & WebSocket API with JWT authentication, Role-Based Access Control (`Administrator`, `Forest Researcher`, `Monitoring Officer`), GeoJSON validation, asynchronous job orchestration, alert suppression rules, and S3-compatible object storage.
- **`services/geospatial`** — Python geospatial & ML engine (`NumPy`, `SciPy`, `scikit-learn`, `Pillow`, `ReportLab`, optional `rasterio`/`STAC`): Sentinel-2 discovery, Red/NIR alignment, cloud masking, safe NDVI calculation, Elbow-validated K-means clustering, temporal polygon extraction, and PDF report synthesis.
- **`infra/aws`** — AWS CloudFormation/SAM infrastructure templates, Step Functions ASL workflow definition, and Lambda / SageMaker handler specifications.
- **`docs`** — System architecture, API reference, user guide, and test plan.

## Quick Start

### 1. Python Geospatial & ML Engine
```powershell
python -m pip install -r services/geospatial/requirements.txt
python -m pytest services/geospatial/tests -v
```

### 2. Backend API (NestJS)
```powershell
npm --prefix apps/api install
npm --prefix apps/api run start:dev
```

### 3. Frontend Dashboard (React + Vite)
```powershell
npm --prefix apps/web install
npm --prefix apps/web run dev
```

## Demo Accounts (Seeded on Startup)
- **Administrator:** `admin@forestshield.org` / `ForestAdmin!2026`
- **Forest Researcher:** `researcher@forestshield.org` / `ForestResearch!2026`
- **Monitoring Officer:** `officer@forestshield.org` / `ForestOfficer!2026`
