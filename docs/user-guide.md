# ForestShield User & Operations Guide

## 1. Signing In & Roles
Open the web platform (`http://localhost:5173` locally) and sign in with your assigned role:
- **Administrator:** Manages users, roles, alert threshold/suppression policies, regions, analyses, and reports.
- **Forest Researcher:** Defines/draws regions, launches Sentinel-2 NDVI + K-means analyses, inspects charts, and generates PDF reports.
- **Monitoring Officer:** Reviews monitored regions, inspects evidence layers, updates alert verification status (`FIELD_VERIFIED` / `FALSE_POSITIVE`), and downloads reports.

## 2. Monitoring Workflow
1. Navigate to **Map & Analysis**.
2. Select an existing forest region or click **Draw on Map** / enter coordinates / search a place to save a new polygon (validated in EPSG:4326).
3. Choose a start date, end date, maximum cloud cover %, and ΔNDVI sensitivity threshold, then click **Run NDVI & K-Means Pipeline**.
4. Watch live stage telemetry via WebSockets; once `COMPLETED`, scrub across observation dates on the map and toggle **NDVI Raster**, **Loss Mask**, and **Candidate Patches**.
5. Inspect the **K-Means Elbow Validation** chart and cluster breakdown table.
6. Switch to **Alerts** to triage candidate detections, or **Reports** to generate and download a timestamped PDF evidence pack.

## 3. Operational Handover Notes
- Local persistent data is stored in `storage/db/forestshield.sqlite` and `storage/s3/`.
- Automated detections carry `POTENTIAL_CHANGE_UNVERIFIED` until reviewed by an authorized officer.
